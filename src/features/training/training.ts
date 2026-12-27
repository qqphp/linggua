import levels from '../../../linggua/course.json'
import {lifeUnits} from './life'
import {scenes} from '../path/scenes'
import {topics,units,unitSize} from '../path/units'
import {drills,taskId,type Log} from '../path/progress'
import recordings from './listening.json'
import {grammarAudioPath} from '../grammar/audio'

export interface TrainingLesson {
  code:string
  id:string
  title:string
  checkpoint:boolean
  speak:string[]
  help:string[]
  guide:string
  words:string[][]
  en:string
  zh:string
  read:string[]
  write:string[]
  min:number
}

const foundation=topics.map((topic,i)=>{
  const scene=scenes[topic.id]
  const [en,...read]=scene.read
  return {id:topic.id,code:'A0',title:topic.title,checkpoint:(i+1)%unitSize===0,min:1,
    en,zh:scene.translation,read,words:scene.words,write:topic.write,speak:[],guide:'',help:['','',topic.tip]}
})
export const lessons:TrainingLesson[]=[...foundation,...levels.flatMap(({code,units,checkpoint,min})=>
  [...units,checkpoint].map(({id,title,speak,guide,words,en,zh,read,write,help})=>({
    code,id,title:title.replace('纠错视频里的','纠错材料里的'),checkpoint:id===checkpoint.id,min,speak,guide,words,en,zh,read,help,
    write:[write[0].replace('视频里的','背景材料里的'),write[1]]
  })))]
export const bands=['A0','A1','A2','B1','B2','C1']
export const bandNames=['零基础','入门','初级','中级','进阶','高级']
export const sections=[
  {title:'听力',color:'#176eaa',tint:'#e8f4ff',goals:['分辨相似短句','听清日常指令','抓住人物和时间','跟上事件顺序','听出长句重点','判断隐含立场']},
  {title:'口语',color:'#ae4e3b',tint:'#ffede7',goals:['开口说第一句','主动表达需求','应对日常问答','复述个人经历','陈述和回应观点','主持深入讨论']},
  {title:'阅读',color:'#107952',tint:'#e0f6eb',goals:['读懂短对话','定位关键事实','理解生活信息','理清事件因果','辨别观点和证据','推断作者意图']},
  {title:'写作',color:'#995712',tint:'#fff2d9',goals:['写对第一个句子','写出完整短句','写清一条消息','组织叙事段落','论证个人观点','综合材料写作']}
]

const listening=[...foundation.map((lesson,i)=>({
  ...lesson,pair:topics[i].models.map(([en,zh],j)=>({
    en,zh,question:'听到的是哪句话？',answer:zh,other:topics[i].models[1-j][1],
    src:'/assets/path/'+lesson.id+'-'+j+'.mp3'
  })),tip:topics[i].tip
})),...recordings.map(({title,code,pair,tip},i)=>({
  ...lessons[foundation.length+i],id:'audio-'+(i+1),code,title,tip,
  pair:pair.map(line=>({...line,src:grammarAudioPath(line.en)}))
}))]
export type ListeningLesson=typeof listening[number]
export const lessonForAudio=(lesson:TrainingLesson)=>listening.find(item=>item.code===lesson.code && item.id===lesson.id)!
export const lessonLink=(skill:number,l:TrainingLesson)=>'#practice/'+drills[skill]+'/'+l.code+'/'+l.id

export function trainingPlan(log:Log,today:string,skill:number){
  const tasks=(skill===0?listening:lessons).map((lesson,index)=>{
    const id='training/'+drills[skill]+'/'+lesson.code+'/'+lesson.id
    const result=lesson.code==='A0'?log.practice?.[taskId(topics[index],skill)]:log.course?.[id]
    const assisted=log.assisted[lesson.code==='A0'?'practice:'+taskId(topics[index],skill):id]
    return {lesson,id,link:lessonLink(skill,lesson),index,result,assisted,
      retry:!!result && !result.independent && result.date<today}
  })
  const checks=tasks.filter(t=>t.lesson.checkpoint).map((end,stage)=>{
    const code=end.lesson.code
    const start=tasks.findIndex(t=>t.lesson.code===code)+(code==='A0'?stage*unitSize:0)
    const id=drills[skill]+'/'+end.lesson.id
    const result=log.assessments?.[id]
    return {id,stage,code,start,end:end.index,link:end.link+'/check',result,
      title:code==='A0'?units[stage].name:code+' · '+sections[skill].goals[bands.indexOf(code)],
      ready:tasks.slice(start,end.index+1).every(t=>t.result),due:!!result?.due && result.due<=today}
  })
  const life=lifeUnits.map(lesson=>{
    const id='life/'+drills[skill]+'/'+lesson.id
    const result=log.course?.[id]
    return {lesson,id,link:'#practice/'+drills[skill]+'/life/'+lesson.id.slice(-2),index:lesson.index,
      result,assisted:log.assisted[id],retry:!!result && !result.independent && result.date<today}
  })
  const pending=checks.find(c=>c.due) || checks.find(c=>c.ready && !c.result)
  return {tasks,life,checks,pending,next:tasks.find(t=>t.retry) || tasks.find(t=>!t.result),
    done:tasks.filter(t=>t.result).length,independent:tasks.filter(t=>t.result?.independent).length}
}
