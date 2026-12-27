import data from './dialogues.json'

export const lifeCodes=['A0','A1','A2']
export const lifeTitles=['零基础','A1 · 入门','A2 · 日常交流']
export const lifeModes=['情景听力','情景对话','分级故事','实用写作']
export const lifeUnits=data.map(({title,goal,tip,lines,questions},index)=>{
  const id='life-'+String(index+1).padStart(2,'0')
  return {id,index,title,goal,tip,questions,code:lifeCodes[Math.floor(index/12)],
    lines:lines.map(([en,zh],i)=>({en,zh,src:'/assets/life/'+id+'-'+i+'.mp3'}))}
})
export type LifeUnit=typeof lifeUnits[number]
