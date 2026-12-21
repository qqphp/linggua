import {computed,onBeforeUnmount,onMounted,ref,type Ref,type UnwrapRef} from 'vue'
import {emptyLog,grade,schedule,taskId,type Log} from './progress'
import {skills,topics,type Topic} from './units'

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
  const resume=computed(()=>current.value?'#study/'+current.value.id:'#clips')
  const start=computed(()=>current.value && plan.value.stages[plan.value.current]?resume.value:
    plan.value.due.length?'#study/review':resume.value)

  function submit(topic:Topic,skill:number,outcome:'hint'|'pass'|'helped',review:boolean){
    const id=taskId(topic,skill)
    try{
      const saved=load()
      const previous=saved.results[id]
      const today=new Date().toLocaleDateString('sv-SE')
      if(review?(!previous?.due || previous.due>today):!!previous){log.value=saved;return true}
      if(outcome==='hint')saved.assisted[id]=true
      else{
        saved.results[id]=grade(previous,outcome==='pass' && !saved.assisted[id],today)
        delete saved.assisted[id]
        if(review || skill===skills.length-1)saved.days[today]=(saved.days[today]||0)+(review?5:40)
      }
      localStorage.setItem(key,JSON.stringify(saved))
      log.value=saved
      return true
    }catch{failure.value='进度未保存，请允许浏览器使用本地存储后重试。';return false}
  }
  return {log,plan,current,resume,start,submit}
}
export type PathState=UnwrapRef<ReturnType<typeof usePath>>
