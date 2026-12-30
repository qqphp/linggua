import {drills,needsReview,type Log} from '../path/progress'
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
    return {...item,id,result,link:phonicsLink(i),retry:needsReview(result,today)}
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
      first:parts.reduce((sum,c)=>sum+(c.result?.first||0),0),
      nextDate:parts.map(c=>c.result?.due).filter(Boolean).sort()[0],
      score:parts.reduce((sum,c)=>sum+(c.result?.score||0),0)}
  })
  type Step={mode:string;name:string;link:string;title:string;retry:boolean;done:boolean;band:string;scene?:number}
  const route:Step[]=[]
  function add(mode:string,name:string,link:string,band:string,scene?:number){
    const r=log.course?.[link.slice(1)]
    route.push({title:mode+' · '+name,mode,name,link,band,scene,retry:needsReview(r,today),done:!!r})
  }
  function exam(i:number){
    const stage=stages[i]
    route.push({title:'综合测评 · '+stage.title,mode:'综合测评',name:stage.title,link:stage.link,
      retry:stage.due,done:stage.count===4,band:bands[Math.max(0,i-3)]})
    add('陌生材料',stage.title,'#challenge/unseen/'+(i+1),bands[Math.max(0,i-3)])
  }
  const start=Math.max(0,bands.indexOf(log.startBand||'A0'))
  for(let i=0;i<lifeUnits.length;i++){
    const unit=lifeUnits[i]
    if(i%2===0){
      const lesson=spelling[i/2]
      route.push({mode:'自然拼读',name:lesson.title,title:'自然拼读 · '+lesson.title,link:lesson.link,retry:lesson.retry,
        done:!!lesson.result,band:unit.code,scene:i})
    }
    plans.forEach((plan,k)=>{
      const t=plan.life[i]
      route.push({title:lifeModes[k]+' · '+unit.title,mode:lifeModes[k],name:unit.title,link:t.link,band:unit.code,
        scene:i,retry:t.retry,done:!!t.result})
    })
    add('换个场景',unit.title,'#challenge/transfer/'+(i+1),unit.code,i)
    const s=stageEnds.indexOf(i)
    if(s>=0)exam(s)
  }
  for(let s=6;s<stages.length;s++){
    const stage=stages[s]
    for(let i=stage.start;i<=stage.end;i++){
      const lesson=plans[1].tasks[i].lesson
      add('连续精听',lesson.title,'#challenge/extended/'+(i-stages[6].start+1),lesson.code)
      plans.forEach((p,k)=>{
        const t=p.tasks[i]
        route.push({title:t.lesson.code+' · '+t.lesson.title,mode:['精听与听写','角色对话','分级精读','实用写作'][k],
          name:t.lesson.title,link:t.link,retry:t.retry,done:!!t.result,band:lesson.code})
      })
    }
    exam(s)
  }
  const steps=route.filter(t=>!t.link.startsWith('#challenge') && bands.indexOf(t.band)<3)
  const active=route.filter(t=>bands.indexOf(t.band)>=start)
  const due=route.filter(t=>t.retry)
  const next=due[0] || active.find(t=>!t.done)
  return {stages,spelling,steps,next,route,due,active,done:steps.filter(t=>t.done).length}

}
