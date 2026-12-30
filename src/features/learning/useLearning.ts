import {ref, type Ref} from 'vue'
import {api, type Video, type Article} from '../../api'

export async function activity(kind:string,label:string,seconds=0,item='',position=0) {
  await api('activity',{kind,label,seconds,item,position})
}

export function useLearning(deps: {
  page:Ref<string>
  route:Ref<string>
  player:Ref<HTMLVideoElement | undefined>
  video:Ref<Video | undefined>
  article:Ref<Article | undefined>
  recording:Ref<boolean>
  practiceLabel:Ref<string | undefined>
  failure:Ref<string>
}) {
const paragraph=ref(0)
let lastReadActivity = 0
function isReadingActive(){return Date.now()-lastReadActivity<45000}
const touchReading = () => { lastReadActivity=Date.now() }
let lastPracticeActivity=0,lastPracticeRoute=''
const studyActivity=ref<{skill:number;label:string}>()
const practiceKind:Record<string,string>={video:'video',review:'word',vocabulary:'word',grammar:'grammar',sounds:'sound',translation:'translate'}
function touchPractice(){
  if(practiceKind[deps.page.value] || deps.page.value==='lesson' || ['study','practice','course','evaluate','challenge'].includes(deps.page.value)){lastPracticeActivity=Date.now();lastPracticeRoute=deps.route.value}
}
async function persistProgress() {
  if(document.hidden) return
  if(['study','practice','course','evaluate','challenge'].includes(deps.page.value) && studyActivity.value && lastPracticeRoute===deps.route.value && Date.now()-lastPracticeActivity<45000){
    const {skill,label}=studyActivity.value
    await activity(skill===4?'word':skill===2?'article':skill===3?'grammar':'sound',label,5)
  }
  else if(deps.page.value==='lesson' && lastPracticeRoute===deps.route.value && Date.now()-lastPracticeActivity<45000)
    await activity('video','每日视频课',5)
  else if(deps.page.value==='video' && deps.player.value && deps.video.value && ((!deps.player.value.paused && !deps.player.value.seeking) ||
    (lastPracticeRoute===deps.route.value && (Date.now()-lastPracticeActivity<45000 || deps.recording.value))))
    await activity('video',deps.video.value.title,5,deps.video.value.id,deps.player.value.currentTime)
  else if(deps.page.value==='article' && deps.article.value && isReadingActive())
    await activity('article',deps.article.value.title,5,String(deps.article.value.id),paragraph.value)
  else if(deps.page.value!=='video' && practiceKind[deps.page.value] && lastPracticeRoute===deps.route.value && (Date.now()-lastPracticeActivity<45000 || deps.recording.value)){
    const label=deps.practiceLabel.value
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
function readParagraph(index:number){ void selectParagraph(index).catch(error=>deps.failure.value=error.message) }

return {paragraph,touchReading,touchPractice,persistProgress,savePosition,selectParagraph,readParagraph,studyActivity}
}
