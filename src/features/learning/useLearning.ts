import type {Video, Article} from '../../api'

import {ref} from 'vue'
import {api} from '../../api'

import type {Ref, ComputedRef} from 'vue'

export function useLearning(deps: {page:ComputedRef<string>;route:Ref<string, string>;player:Ref<HTMLVideoElement | undefined, HTMLVideoElement | undefined>;video:Ref<Video | undefined, Video | undefined>;article:Ref<Article | undefined, Article | undefined>;recording:Ref<boolean, boolean>;currentWord:ComputedRef<{ phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }>;lessonData:ComputedRef<{ category: string; title: string; hint: string; examples: string[][]; questions: { text: string; options: string[]; answer: string; why: string; }[]; }>;sound:Ref<string[], string[]>;dialect:Ref<"US" | "GB", "US" | "GB">;failure:Ref<string, string>}) {
const paragraph=ref(0)
let lastReadActivity = 0
function isReadingActive(){return Date.now()-lastReadActivity<45000}
const touchReading = () => { lastReadActivity=Date.now() }
let lastPracticeActivity=0,lastPracticeRoute=''
const practiceKind:Record<string,string>={video:'video',review:'word',grammar:'grammar',sounds:'sound',translation:'translate'}
function touchPractice(){
  if(practiceKind[deps.page.value] || deps.page.value==='lesson'){lastPracticeActivity=Date.now();lastPracticeRoute=deps.route.value}
}
async function activity(kind:string,label:string,seconds=0,item='',position=0) {
  await api('activity',{kind,label,seconds,item,position})
}
async function persistProgress() {
  if(document.hidden) return
  if(deps.page.value==='lesson' && lastPracticeRoute===deps.route.value && Date.now()-lastPracticeActivity<45000)
    await activity('video','每日视频课',5)
  if(deps.page.value==='video' && deps.player.value && deps.video.value && ((!deps.player.value.paused && !deps.player.value.seeking) ||
    (lastPracticeRoute===deps.route.value && (Date.now()-lastPracticeActivity<45000 || deps.recording.value))))
    await activity('video',deps.video.value.title,5,deps.video.value.id,deps.player.value.currentTime)
  if(deps.page.value==='article' && deps.article.value && isReadingActive())
    await activity('article',deps.article.value.title,5,String(deps.article.value.id),paragraph.value)
  if(deps.page.value!=='video' && practiceKind[deps.page.value] && lastPracticeRoute===deps.route.value && (Date.now()-lastPracticeActivity<45000 || deps.recording.value)){
    const label=deps.page.value==='review'?deps.currentWord.value?.term:deps.page.value==='grammar'?deps.lessonData.value.title:deps.page.value==='sounds'?'音标 /'+deps.sound.value[deps.dialect.value==='US'?1:0]+'/':'翻译工作台'
    if(label)await activity(practiceKind[deps.page.value],label,5)
  }
}
function savePosition() {
  const position = deps.player.value?.currentTime
  if(deps.video.value && position !== undefined && position>0)
    void activity('video',deps.video.value.title,0,deps.video.value.id,position).catch(()=>{})
}
async function selectParagraph(index:number){
  paragraph.value=index; touchReading()
  if(deps.article.value) await activity('article',deps.article.value.title,0,String(deps.article.value.id),index)
}
function readCaught(index:number){ void selectParagraph(index).catch(error=>deps.failure.value=error.message) }

return {paragraph,touchReading,touchPractice,activity,persistProgress,savePosition,selectParagraph,readCaught}
}
