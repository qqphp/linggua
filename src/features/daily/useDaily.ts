import {storeProgress} from '../learning/progressStore'
import {computed, onMounted, onBeforeUnmount, ref, type Ref} from 'vue'
import type {Library} from '../../api'
import {usePath} from '../path/usePath'
import {calendar, coffeeId, complete, dateKey, lessons, plan, type History} from './course'

const key='linggua.daily.v1'
export function useDaily(lib:Ref<Library>,failure:Ref<string>){
  const date=ref(dateKey(new Date()))
  const history=ref<History>({})
  function sync(){
    date.value=dateKey(new Date())
    try {history.value=JSON.parse(localStorage.getItem(key) || '{}')}
    catch {failure.value='无法读取进度，请允许浏览器使用本地存储。'}
  }
  let timer=0
  onMounted(()=>{
    sync()
    timer=window.setInterval(()=>{if(dateKey(new Date())!==date.value)sync()},15000)
    window.addEventListener('focus',sync)
    window.addEventListener('storage',sync)
  })
  onBeforeUnmount(()=>{
    clearInterval(timer)
    window.removeEventListener('focus',sync)
    window.removeEventListener('storage',sync)
  })
  const coffee=computed(()=>lib.value.videos.some(v=>v.id===coffeeId))
  const day=computed(()=>plan(history.value,date.value,coffee.value))
  const lesson=computed(()=>lessons[day.value.lesson])
  const path=usePath(date,failure)
  const progress=computed(()=>calendar(history.value,date.value,path.log.value.days))
  const done=computed(()=>complete(day.value))
  const stage=computed(()=>done.value?3:Math.min(Math.floor(day.value.step/3),2))
  const number=computed(()=>Object.entries(history.value).filter(([key,d])=>key<date.value && complete(d)).length+1)
  function advance(step:number){
    if(dateKey(new Date())!==date.value){sync();return false}
    if(step===day.value.step && !done.value){
      const next={...history.value,[date.value]:{...day.value,step:step+1}}
      try {storeProgress(key,JSON.stringify(next))}
      catch {failure.value='进度未保存，请允许浏览器使用本地存储后重试。';return false}
      history.value=next
    }
    return true
  }
  return {date,day,lesson,stage,progress,number,done,advance,path}
}

export type Daily=import('vue').UnwrapRef<ReturnType<typeof useDaily>>
