import {storeProgress} from '../learning/progressStore'
import {computed,onBeforeUnmount,onMounted,ref,type Ref,type UnwrapRef} from 'vue'
import {journeyPlan} from '../training/journey'
import {trainingPlan} from '../training/training'
import levels from '../../../linggua/course.json'
import {courseResult,afterDays,type Evidence,assess,coursePlan,drillLink,emptyLog,grade,practicePlan,schedule,taskId,type Log} from './progress'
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
  const journey=computed(()=>{
    const base=journeyPlan(log.value,training.value,date.value)
    const issue=issues.value.find(item=>item.due && item.due<=date.value)
    const pending=plan.value.due[0]
    const retry=course.value.items.flatMap(item=>item.tasks).find(t=>t.retry)
    const extra=issue?{link:issue.link,name:issue.label,mode:issue.reason}:
      pending?{link:'#study/review',name:pending.topic.title,mode:'入门复习'}:
      retry?{link:retry.link,name:retry.unit.title,mode:'视频复习'}:undefined
    const next=base.due[0] || (extra?{...extra,title:extra.mode+' · '+extra.name,done:true,retry:true,band:'',scene:undefined}:base.next)
    return {...base,next}
  })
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
      storeProgress(key,JSON.stringify(saved))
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
      storeProgress(key,JSON.stringify(saved))
      log.value=saved
      return true
    }catch{failure.value='检验结果未保存，请检查浏览器本地存储。';return false}
  }
  function saveCourse(id:string,action:'hint'|'draft'|Evidence,draft=''){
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
        if((!last || last.textOnly) && action!=='text')saved.days[today]=(saved.days[today]||0)+5
        saved.course[id]=courseResult(last,action!=='text' && saved.assisted[id]?'helped':action,today)
        delete saved.assisted[id]
      }
      storeProgress(key,JSON.stringify(saved),action==='draft')
      log.value=saved
      return true
    }catch{failure.value='进度未保存，请检查浏览器本地存储。';return false}
  }
  function update(change:(data:Log)=>void){
    try{
      const saved=load()
      change(saved)
      storeProgress(key,JSON.stringify(saved))
      log.value=saved
      return true
    }catch{failure.value='未能保存学习记录。请检查浏览器存储。';return false}
  }
  function difficulty(id:string,label:string,link:string,reason:string,detail=''){
    return update(saved=>{
      saved.difficulties??={}
      const count=(saved.difficulties[id]?.count||0)+1
      saved.difficulties[id]={label,link,reason,detail,date:date.value,due:afterDays(date.value,1),count}
    })
  }
  function resolve(id:string){
    if(!log.value.difficulties?.[id]?.due)return true
    return update(saved=>{if(saved.difficulties?.[id])saved.difficulties[id].due=''})
  }
  const issues=computed(()=>Object.entries(log.value.difficulties||{}).map(([id,item])=>({...item,id}))
    .sort((a,b)=>Number(!a.due)-Number(!b.due)||a.due.localeCompare(b.due)||b.count-a.count))
  const startAt=(code:string)=>update(saved=>{saved.startBand=code})
  return {log,plan,practice,course,training,journey,recommended,current,resume,start,submit,saveCourse,saveAssessment,
    difficulty,resolve,issues,startAt,today:date}

}
export type PathState=UnwrapRef<ReturnType<typeof usePath>>
