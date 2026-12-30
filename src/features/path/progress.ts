import type {Topic} from './units'

export interface Result {
  first:boolean
  independent:boolean
  reviews:number
  level:number
  due:string
}
export interface Assessment {
  date:string
  first:number
  score:number
  attempts:number
  due:string
}

export function assess(previous:Assessment|undefined,score:number,date:string):Assessment{
  const confirmed=previous?.score===2 && score===2 && previous.due<=date
  const next=new Date(date+'T12:00:00')
  next.setDate(next.getDate()+(score===2?7:1))
  return {date,first:previous?.first??score,score,attempts:(previous?.attempts??0)+1,
    due:confirmed?'':next.toLocaleDateString('sv-SE')}
}

export type Evidence='pass'|'helped'|'self'|'text'|'transfer'
export interface CourseResult {
  independent:boolean;date:string;textOnly?:boolean;first?:boolean
  evidence?:Evidence;attempts?:number;due?:string;level?:number
}
export interface Difficulty {
  label:string;link:string;reason:string;detail:string;date:string;due:string;count:number
}
export function afterDays(date:string,days:number){
  const next=new Date(date+'T12:00:00')
  next.setDate(next.getDate()+days)
  return next.toLocaleDateString('sv-SE')
}
export function courseResult(last:CourseResult|undefined,evidence:Evidence,date:string):CourseResult{
  if(evidence==='text' && last && !last.textOnly)return last
  const independent=evidence==='pass'||evidence==='transfer'
  const promoted=last && !last.textOnly && last.date<date && (!last.due || last.due<=date)
  const level=(independent || evidence==='self')?Math.min((last?.level||0)+(promoted?1:0),intervals.length):0
  const due=evidence==='text'||level===intervals.length?'':afterDays(date,intervals[level])
  return {independent,date,evidence,textOnly:evidence==='text',first:last?.first??last?.independent??independent,
    attempts:(last?.attempts??(last?1:0))+1,level,due:independent && last?.independent && !promoted && last.due!==undefined?last.due:due}
}
export function needsReview(result:CourseResult|undefined,date:string){
  if(!result || result.textOnly)return false
  return result.due!==undefined?!!result.due && result.due<=date:!result.independent && result.date<date
}

export type Log = {
  difficulties?:Record<string,Difficulty>
  startBand?:string
  assessments?:Record<string,Assessment>
  results:Record<string,Result>
  assisted:Record<string,boolean>
  days:Record<string,number>
  course?:Record<string,CourseResult>
  drafts?:Record<string,string>
  practice?:Record<string,{independent:boolean;date:string}>
}

export const emptyLog=():Log=>({results:{},assisted:{},days:{}})
export const taskId=(topic:Topic,skill:number)=>topic.id+'-'+skill
export const drills=['listen','speak','read','write']
export const drillLink=(topic:Topic,skill:number)=>'#practice/'+drills[skill]+'/'+topic.id

export function practicePlan(log:Log,topics:Topic[],date:string){
  const tasks=topics.flatMap(topic=>drills.map((_,skill)=>({
    topic,skill,result:log.practice?.[taskId(topic,skill)]
  })))
  const remaining=tasks.filter(task=>task.result===undefined)
  const retry=tasks.filter(t=>t.result && !t.result.independent && t.result.date<date)
  const stages=topics.map(topic=>tasks.filter(task=>task.topic===topic && task.result!==undefined).length)
  return {remaining,retry,stages,completed:stages.filter(n=>n===drills.length).length,
    counts:drills.map((_,skill)=>topics.length-remaining.filter(task=>task.skill===skill).length)}
}

export const courseSteps=['视频听力','词汇','口语','阅读','写作']
export function coursePlan<T extends {id:string}>(log:Log,units:T[],date:string){
  const items=units.map(unit=>{
    const tasks=courseSteps.map((name,index)=>{
      const id=unit.id+'/'+index
      const result=log.course?.[id]
      return {id,unit,index,name,result,link:'#course/'+id,retry:needsReview(result,date)}
    })
    const next=tasks.find(t=>t.retry) || tasks.find(t=>!t.result)
    return {unit,tasks,next,count:tasks.filter(t=>t.result && !t.result.textOnly).length}
  })
  const tasks=items.flatMap(item=>item.tasks)
  return {items,next:tasks.find(t=>t.retry) || tasks.find(t=>!t.result),total:tasks.length,
    pendingAudio:tasks.filter(t=>t.result?.textOnly),completed:tasks.filter(t=>t.result && !t.result.textOnly).length,independent:tasks.filter(t=>t.result?.independent).length}
}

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
