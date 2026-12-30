import {ref,shallowRef} from 'vue'
import {api} from '../../api'
import {emptyLog,type Log} from '../path/progress'
import type {History} from '../daily/course'

export interface Snapshot {path:Log;daily:History;writing:Record<string,string>}
type Remote={revision:number;data:Snapshot|null}
const pathKey='linggua.path.v1', dailyKey='linggua.daily.v1', prefix='linggua.writing.v1.'
const revisionKey='linggua.progress.revision', pendingKey='linggua.progress.pending'
const backupKey='linggua.progress.before-restore'
export const status=ref(''),conflict=shallowRef<Snapshot>()
export const preview=shallowRef<Snapshot>()
let draftTimer=0
let revision=0,ready=false,saving=false,dirty=false
export function snapshot():Snapshot{
  const writing:Record<string,string>={}
  for(let i=0;i<4;i++){
    const text=localStorage.getItem(prefix+i)
    if(text!==null)writing[i]=text
  }
  return {path:JSON.parse(localStorage.getItem(pathKey)||'null')??emptyLog(),
    daily:JSON.parse(localStorage.getItem(dailyKey)||'{}'),writing}
}
export function summary(data:Snapshot){
  const log=data.path
  return [Object.keys(log.results).length+Object.keys(log.course||{}).length+' 项练习',
    Object.keys(log.assessments||{}).length+' 项测评',Object.keys(data.daily).length+' 天视频课',
    Object.keys(data.writing).length+Object.keys(log.drafts||{}).length+' 份作品与草稿',
    Object.values(log.days).reduce((n,v)=>n+v,0)+' 课程 XP'].join(' · ')
}
function apply(data:Snapshot){
  localStorage.setItem(pathKey,JSON.stringify(data.path))
  localStorage.setItem(dailyKey,JSON.stringify(data.daily))
  for(let i=0;i<4;i++){
    if(i in data.writing)localStorage.setItem(prefix+i,data.writing[i])
    else localStorage.removeItem(prefix+i)
  }
  localStorage.setItem(revisionKey,String(revision))
  localStorage.removeItem(pendingKey)
}
async function push(data:Snapshot){
  const response=await api<{revision:number}>('study-progress',{data,revision},'PUT')
  revision=response.revision
  localStorage.setItem(revisionKey,String(revision))
}
export async function syncProgress(){
  if(!ready || saving || conflict.value)return
  window.clearTimeout(draftTimer)
  saving=true
  try{
    while(dirty){
      dirty=false
      status.value='正在保存到本机…'
      await push(snapshot())
    }
    localStorage.removeItem(pendingKey)
    status.value='已保存到本机'
  }catch(e){
    dirty=true
    status.value='本机同步未完成，浏览器副本已保留。'+(e as Error).message
    try{
      const remote=await api<Remote>('study-progress')
      if(remote.revision!==revision && remote.data){revision=remote.revision;conflict.value=remote.data}
    }catch{ /* 保留待同步标记 */ }
  }finally{saving=false}
}
export function retryProgress(){
  if(!ready)location.reload()
  else void syncProgress()
}
export function storeProgress(key:string,value:string,draft=false){
  localStorage.setItem(key,value)
  localStorage.setItem(pendingKey,'1')
  dirty=true
  if(!ready || conflict.value)return
  window.clearTimeout(draftTimer)
  if(draft)draftTimer=window.setTimeout(syncProgress,350)
  else void syncProgress()
}
export async function initializeProgress(){
  try{
    const remote=await api<Remote>('study-progress')
    revision=remote.revision
    const local=snapshot()
    const cached=localStorage.getItem(revisionKey)
    const existing=!!(localStorage.getItem(pathKey)||localStorage.getItem(dailyKey)||Object.keys(local.writing).length)
    if(remote.data && (!existing || (cached && Number(cached)<revision && !localStorage.getItem(pendingKey)))){
      if(existing)localStorage.setItem(backupKey,JSON.stringify(local))
      apply(remote.data)
    }else if(remote.data && existing && Number(cached)!==revision){
      conflict.value=remote.data
    }else if(existing && (!remote.data || localStorage.getItem(pendingKey))){
      if(!remote.data)localStorage.setItem(backupKey,JSON.stringify(local))
      dirty=true
    }
    ready=true
    status.value='已连接本机学习档案'
    await syncProgress()
  }catch{
    status.value='学习档案未连接，暂存于浏览器。请检查本机服务后刷新。'
  }
}
export function download(data=snapshot()){
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,data})],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download='Linggua-学习进度-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export async function inspect(file?:File){
  preview.value=undefined
  const record=file?JSON.parse(await file.text()):{version:1,data:JSON.parse(localStorage.getItem(backupKey)||'null')}
  if(record.version!==1 || !record.data)throw Error('没有有效的备份')
  await api('study-progress/validate',record.data)
  preview.value=record.data
}
export async function restore(data:Snapshot){
  if(saving||!ready)throw Error('请等待同步完成或刷新页面后再试')
  window.clearTimeout(draftTimer)
  saving=true
  try{
    localStorage.setItem(backupKey,JSON.stringify(data===conflict.value?snapshot():conflict.value||snapshot()))
    await push(data)
    apply(data)
    location.reload()
  }finally{saving=false}
}
if(typeof window!=='undefined' && window.addEventListener){
  window.addEventListener('online',syncProgress)
  window.addEventListener('pagehide',()=>{if(dirty && ready)void syncProgress()})
  window.addEventListener('storage',event=>{
    if(event.key===revisionKey && event.newValue && !dirty && !saving)revision=Number(event.newValue)
  })
}
