import {computed,onBeforeUnmount,onMounted,ref,type Ref,type UnwrapRef} from 'vue'
import {journeyPlan} from '../training/journey'
import {trainingPlan} from '../training/training'
import levels from '../../../linggua/course.json'
import {assess,coursePlan,drillLink,emptyLog,grade,practicePlan,schedule,taskId,type Log} from './progress'
import {skills,topics,type Topic} from './units'

export const courseUnits=levels.flatMap(({units,checkpoint,...level})=>
  [...units,checkpoint].map(unit=>({...unit,level,checkpoint:unit===checkpoint})))
export {levels}

const key='linggua.path.v1'
export function usePath(date:Ref<string>,failure:Ref<string>){
  const log=ref(emptyLog())
  function load():Log{
    const raw=localStorage.getItem(key)
    if(!raw)return emptyLog()
    const saved=JSON.parse(raw)
    if(!saved.results || !saved.assisted || !saved.days)throw new Error()
    return saved
  }
  function sync(){
    try{log.value=load()}
    catch{failure.value='无法读取主课进度，请检查浏览器本地存储。'}
  }
  onMounted(()=>{sync();window.addEventListener('storage',sync)})
  onBeforeUnmount(()=>window.removeEventListener('storage',sync))
  const plan=computed(()=>schedule(log.value,date.value,topics,skills))
  const current=computed(()=>topics[plan.value.current])
  const practice=computed(()=>practicePlan(log.value,topics,date.value))
  const course=computed(()=>coursePlan(log.value,courseUnits,date.value))
  const training=computed(()=>skills.map((_,i)=>trainingPlan(log.value,date.value,i)))
  const journey=computed(()=>journeyPlan(log.value,training.value,date.value))
  const recommended=computed(()=>training.value.flatMap(plan=>plan.next?[plan.next]:[])
    .sort((a,b)=>Number(b.retry)-Number(a.retry) || a.index-b.index)[0])
  const resume=computed(()=>{
    if(current.value)return '#study/'+current.value.id
    const next=practice.value.retry[0] || practice.value.remaining[0]
    return next?drillLink(next.topic,next.skill):recommended.value?.link || '#stats'
  })
  const start=computed(()=>current.value && plan.value.stages[plan.value.current]?resume.value:
    plan.value.due.length?'#study/review':resume.value)

  function submit(topic:Topic,skill:number,outcome:'hint'|'pass'|'helped',mode:'lesson'|'review'|'practice'){
    const id=taskId(topic,skill)
    const review=mode==='review'
    const hintId=mode==='practice'?'practice:'+id:id
    try{
      const saved=load()
      const previous=saved.results[id]
      const today=new Date().toLocaleDateString('sv-SE')
      if(mode!=='practice' && (review?(!previous?.due || previous.due>today):!!previous)){log.value=saved;return true}
      if(outcome==='hint')saved.assisted[hintId]=true
      else{
        const independent=outcome==='pass' && !saved.assisted[hintId]
        delete saved.assisted[hintId]
        if(mode==='practice'){
          saved.practice??={}
          const last=saved.practice[id]
          if(!last || (!last.independent && last.date<today))saved.days[today]=(saved.days[today]||0)+5
          saved.practice[id]={independent,date:today}
        }else{
          saved.results[id]=grade(previous,independent,today)
          if(review || skill===skills.length-1)saved.days[today]=(saved.days[today]||0)+(review?5:40)
        }
      }
      localStorage.setItem(key,JSON.stringify(saved))
      log.value=saved
      return true
    }catch{failure.value='进度未保存，请允许浏览器使用本地存储后重试。';return false}
  }
  function saveAssessment(id:string,score:number){
    try{
      const saved=load()
      saved.assessments??={}
      const previous=saved.assessments[id]
      const today=new Date().toLocaleDateString('sv-SE')
      if(previous && (!previous.due || previous.due>today)){log.value=saved;return true}
      saved.assessments[id]=assess(previous,score,today)
      localStorage.setItem(key,JSON.stringify(saved))
      log.value=saved
      return true
    }catch{failure.value='检验结果未保存，请检查浏览器本地存储。';return false}
  }
  function saveCourse(id:string,action:'hint'|'draft'|'pass'|'helped'|'text',draft=''){
    try{
      const saved=load()
      if(action==='draft'){
        saved.drafts??={}
        saved.drafts[id]=draft
      }else if(action==='hint')saved.assisted[id]=true
      else{
        const today=new Date().toLocaleDateString('sv-SE')
        saved.course??={}
        const last=saved.course[id]
        if(!last)saved.days[today]=(saved.days[today]||0)+5
        if(!last?.independent && (!last || action!=='text')){
          saved.course[id]={independent:action==='pass' && !saved.assisted[id],date:today,textOnly:action==='text'}
        }
        delete saved.assisted[id]
      }
      localStorage.setItem(key,JSON.stringify(saved))
      log.value=saved
      return true
    }catch{failure.value='进度未保存，请检查浏览器本地存储。';return false}
  }
  return {log,plan,practice,course,training,journey,recommended,current,resume,start,submit,saveCourse,saveAssessment}
}
export type PathState=UnwrapRef<ReturnType<typeof usePath>>
