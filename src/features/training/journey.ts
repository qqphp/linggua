import {drills,type Log} from '../path/progress'
import {bands,bandNames,type trainingPlan} from './training'
import {lifeUnits,lifeModes} from './life'
import phonics from './phonics.json'

export const phonicsLink=(i:number)=>'#sounds/phonics/'+(i+1)
export const testLink=(stage:number)=>'#evaluate/'+(stage+1)
const stageNames=['见面与介绍','心情、家乡和数量','点单与询价','出行与约见','A1 · 身边生活','A2 · 日常交流']
export const stageEnds=[2,5,8,11,23,35]

export function journeyPlan(log:Log,plans:ReturnType<typeof trainingPlan>[],today:string){
  const spelling=phonics.map((item,i)=>{
    const id='phonics/'+(i+1)
    const result=log.course?.[id]
    return {...item,id,result,link:phonicsLink(i),retry:!!result && !result.independent && result.date<today}
  })
  const stages=plans[0].checks.map((check,i)=>{
    const life=i<stageEnds.length
    const start=life?(stageEnds[i-1]??-1)+1:check.start
    const end=life?stageEnds[i]:check.end
    const title=life?stageNames[i]:check.code+' · '+bandNames[bands.indexOf(check.code)]
    const parts=life?drills.map(skill=>{
      const id='life/'+(i+1)+'/'+skill
      const result=log.assessments?.[id]
      return {id,stage:i,title,result,due:!!result?.due && result.due<=today}
    }):plans.map(p=>p.checks[i])
    const ready=plans.every(p=>life?p.life.slice(start,end+1).every(t=>t.result):p.checks[i].ready)
    const due=parts.some(c=>c.due)
    const count=parts.filter(c=>c.result).length
    const passed=parts.every(c=>c.result && !c.result.due)
    return {life,start,end,parts,ready,due,count,passed,title,link:testLink(i),
      score:parts.reduce((sum,c)=>sum+(c.result?.score||0),0)}
  })
  const steps=lifeUnits.flatMap((unit,i)=>{
    const items=plans.map((p,k)=>{
      const t=p.life[i]
      return {mode:lifeModes[k],name:unit.title,link:t.link,retry:t.retry,done:!!t.result}
    })
    if(i%2===0){
      const lesson=spelling[i/2]
      items.unshift({mode:'自然拼读',name:lesson.title,link:lesson.link,retry:lesson.retry,done:!!lesson.result})
    }
    const stage=stages.find(s=>s.life && s.end===i)
    if(stage)items.push({mode:'综合测评',name:stage.title,link:stage.link,retry:stage.due,done:stage.count===4})
    return items.map(t=>({...t,title:t.mode+' · '+t.name}))
  })
  const next=steps.find(t=>t.retry) || steps.find(t=>!t.done)
  return {stages,spelling,steps,next,done:steps.filter(t=>t.done).length}
}
