import type {Topic} from './units'

export interface Result {
  first:boolean
  independent:boolean
  reviews:number
  level:number
  due:string
}
export type Log = {
  results:Record<string,Result>
  assisted:Record<string,boolean>
  days:Record<string,number>
}

export const emptyLog=():Log=>({results:{},assisted:{},days:{}})
export const taskId=(topic:Topic,skill:number)=>topic.id+'-'+skill
export const intervals=[1,3,7,14]

export function grade(previous:Result|undefined,independent:boolean,date:string):Result {
  const level=previous && independent?previous.level+1:0
  const due=new Date(date+'T12:00:00')
  due.setDate(due.getDate()+(intervals[level]||0))
  return {first:previous?.first??independent,independent,level,reviews:(previous?.reviews??-1)+1,
    due:level<intervals.length?due.toLocaleDateString('sv-SE'):''}
}

export function schedule(log:Log,date:string,topics:Topic[],skills:string[]){
  const tasks=topics.flatMap(topic=>skills.map((_,skill)=>{
    const id=taskId(topic,skill)
    return {id,topic,skill,result:log.results[id]}
  }))
  const due=tasks.filter(t=>t.result?.due && t.result.due<=date)
    .sort((a,b)=>Number(a.result.independent)-Number(b.result.independent)||a.result.due.localeCompare(b.result.due))
  const nextDate=tasks.map(t=>t.result?.due).filter(d=>d && d>date).sort()[0]
  const stages=topics.map(topic=>tasks.filter(t=>t.topic===topic && t.result).length)
  const current=stages.findIndex(n=>n<skills.length)
  const summary=skills.map((name,i)=>{
    const done=tasks.filter(t=>t.skill===i && t.result)
    const reviewed=done.filter(t=>t.result.reviews>0)
    return {name,total:done.length,first:done.filter(t=>t.result.first).length,
      reviewed:reviewed.length,recalled:reviewed.filter(t=>t.result.independent).length}
  })
  return {due,nextDate,stages,current,summary,completed:stages.filter(n=>n===skills.length).length}
}

function words(s:string){
  return s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[.,!?，。！？]/g,' ').trim().split(/\s+/)
}
export function checkWriting(input:string,answers:string[]){
  const given=words(input)
  let best=0
  for(const answer of answers){
    const target=words(answer)
    let i=0
    while(i<target.length && given[i]===target[i])i++
    if(i===target.length && i===given.length)return ''
    best=Math.max(best,i)
  }
  return '和本题指定的表达还不一致。请检查第 '+(best+1)+' 个词的拼写或位置。'
}
