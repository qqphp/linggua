import {api,captionFromWire} from '../../api'
import type {Video} from '../../api'

import {computed, nextTick, ref, watch, type Ref} from 'vue'
import {useRecording} from '../sounds/useRecording'

type VideoDependencies = {
  video: Ref<Video | undefined>
  act: (action: () => Promise<void>, success?: string) => Promise<void>
  ai: (kind: string, text: string, context?: string, direction?: string) => Promise<string>
  busy: Ref<boolean>
  failure: Ref<string>
}

export function useVideoStudy({video, act, ai, busy, failure}: VideoDependencies) {
const player=ref<HTMLVideoElement>()
const transcript=ref<HTMLElement>()
const time=ref(0)
const loop=ref<number|null>(null)
const speed=ref(.8)
const mode=ref<'listen'|'intensive'|'dictation'|'shadow'>('intensive')
const subtitleMode=ref<'english'|'bilingual'|'hidden'>('english')
const pauseAtEnd=ref(false)
const followTranscript=ref(true)
const cueSearch=ref('')
const dictation=ref('')
const dictationChecked=ref(false)
const selectedTrackId=ref('')
const referenceTrackId=ref('')
const reviewing=ref(false)
const captionTracks=computed(()=>video.value?.caption_tracks?.length?video.value.caption_tracks:
  video.value?.subtitle?.length?[{id:'legacy',language:'en',label:'英语 · 学习字幕',primary:true,subtitle:video.value.subtitle}]:[])
const activeTrack=computed(()=>captionTracks.value.find(track=>track.id===selectedTrackId.value) ?? captionTracks.value[0])
const isEnglish=computed(()=>!activeTrack.value || activeTrack.value.language.split('-')[0]==='en')
const cues=computed(()=>(activeTrack.value?.primary?video.value?.subtitle:activeTrack.value?.subtitle)?.map(captionFromWire)||[])
watch(()=>video.value?.id,()=>{selectedTrackId.value='';referenceTrackId.value='';explanations.value={}})
watch(()=>activeTrack.value?.id,()=>{
  player.value?.pause();loop.value=null;selectedCue.value=0;cueSearch.value=''
  dictation.value='';dictationChecked.value=false;capture.resetRecording()
  if(!isEnglish.value){mode.value='intensive';subtitleMode.value='english'}
  else if(subtitleMode.value==='bilingual' && !activeTrack.value?.primary)subtitleMode.value='english'
  referenceTrackId.value=captionTracks.value.find(track=>track.id!==activeTrack.value?.id && track.language.split('-')[0]===(isEnglish.value?'zh':'en'))?.id || ''
  syncSeek()
})
async function reviewCaptions(){
  const current=video.value,track=activeTrack.value
  if(!current || !track || busy.value)return
  reviewing.value=true
  player.value?.pause();loop.value=null
  try {
    await act(async()=>{
      const updated=await api<Video>('video/'+current.id+'/captions/review',{track_id:track.id,reference_id:referenceTrackId.value})
      if(video.value===current){Object.assign(current,updated);explanations.value={};dictation.value='';dictationChecked.value=false}
    },'字幕已校对，原时间戳已保留')
  } finally {reviewing.value=false}
}
const showCue=computed(()=>cues.value.findLastIndex(cue=>time.value*1000>=cue.startMs && time.value*1000<cue.endMs) ?? -1)
const selectedCue=ref(0)
const practiceCue=computed(()=>cues.value[selectedCue.value])
const visibleCues=computed(()=>cues.value.map((cue,index)=>({cue,index})).filter(({cue})=>
  (cue.english+' '+cue.chinese).toLowerCase().includes(cueSearch.value.trim().toLowerCase())))
const textVisible=computed(()=>subtitleMode.value!=='hidden')
const normalizeAnswer=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}'\s]/gu,' ').replace(/\s+/g,' ').trim()
const dictationCorrect=computed(()=>!!practiceCue.value && normalizeAnswer(dictation.value)===normalizeAnswer(practiceCue.value.english))
const explanations=ref<Record<string,string>>({})
const capture=useRecording({busy,failure,act,isActive:()=>!!video.value})
watch(cues,value=>{if(video.value && !value.length)mode.value='listen'})
watch(selectedCue,()=>{dictation.value='';dictationChecked.value=false;capture.resetRecording()})
watch(mode,value=>{
  player.value?.pause();loop.value=null;capture.resetRecording()
  pauseAtEnd.value=value==='dictation'||value==='shadow'
  subtitleMode.value=value==='dictation'||value==='listen'?'hidden':'english'
  dictation.value='';dictationChecked.value=false
})
function checkDictation(){
  if(!dictation.value.trim())return
  player.value?.pause();dictationChecked.value=true
}
function record(){
  player.value?.pause();loop.value=null
  return capture.record()
}
function stepCue(offset:number){
  const count=cues.value.length
  const next=selectedCue.value+offset
  if(next>=0&&next<count)seek(next,loop.value!==null)
}
async function explainCue(index:number,text:string){
  const key=video.value?.id+'-'+index
  if(explanations.value[key])return
  await act(async()=>{explanations.value[key]=await ai('sentence',text)})
}
const caption=computed(()=>cues.value[showCue.value])
watch(showCue,index=>{if(index>=0)selectedCue.value=index})
function centerActiveCue(){
  if(!followTranscript.value)return
  const panel=transcript.value?.querySelector<HTMLElement>('.transcript-cues'),row=panel?.querySelector<HTMLElement>('.cue.active')
  if(!panel || !row)return
  const bounds=panel.getBoundingClientRect(),active=row.getBoundingClientRect()
  panel.scrollTop+=active.top-bounds.top-(panel.clientHeight-active.height)/2
}
watch([showCue,followTranscript,cueSearch,subtitleMode],async()=>{
  await nextTick()
  centerActiveCue()
})
watch(transcript,(panel,_,onCleanup)=>{
  if(!panel)return
  const observer=new ResizeObserver(centerActiveCue)
  observer.observe(panel)
  onCleanup(()=>observer.disconnect())
})
function videoReady() {
  if(player.value && video.value){
    player.value.currentTime=video.value.position; player.value.playbackRate=speed.value
    time.value=player.value.currentTime
    syncSeek()
  }
}
function syncSeek(){
  if(!player.value)return
  const position=player.value.currentTime*1000
  const index=cues.value.findLastIndex(cue=>position>=cue.startMs)
  selectedCue.value=Math.max(0,index)
  const cue=loop.value===null?undefined:cues.value[loop.value]
  if(cue && (position<cue.startMs || position>=cue.endMs))loop.value=null
  time.value=player.value.currentTime
}
function timeUpdate() {
  if(!player.value) return
  const cue=loop.value===null?(pauseAtEnd.value?practiceCue.value:undefined):cues.value[loop.value]
  if(cue && !player.value.seeking && player.value.currentTime*1000>=cue.endMs){
    if(loop.value!==null)player.value.currentTime=cue.startMs/1000
    else {player.value.pause();player.value.currentTime=Math.max(cue.startMs,cue.endMs-20)/1000}
  }
  time.value=player.value.currentTime
}
function onPlay(){
  capture.recordedPlayer.value?.pause()
  if(capture.recording.value)capture.resetRecording(false)
  const cue=practiceCue.value
  if(player.value && pauseAtEnd.value && cue && player.value.currentTime*1000>=cue.endMs-40)
    player.value.currentTime=cue.startMs/1000
}
function seek(index:number, looping=false) {
  const cue=cues.value[index]
  if(!player.value || !cue) return
  capture.recordedPlayer.value?.pause()
  if(capture.recording.value)capture.resetRecording(false)
  selectedCue.value=index;loop.value=looping?index:null; player.value.currentTime=cue.startMs/1000;time.value=player.value.currentTime
  void player.value.play().catch(error=>{if(error.name!=='AbortError')failure.value='播放未能开始，请点击视频中的播放按钮重试。'})
}
function changeSpeed(){ if(player.value) player.value.playbackRate=speed.value }

function stopVideo(){player.value?.pause();loop.value=null;capture.resetRecording()}
function resetVideo(){stopVideo();time.value=0;selectedCue.value=0;cueSearch.value='';dictation.value='';dictationChecked.value=false}
return {...capture,record,resetVideo,cues,stopVideo,player, transcript, time, loop, speed, showCue, selectedCue, explanations, stepCue, explainCue, caption, videoReady, timeUpdate, seek, changeSpeed,
  captionTracks,activeTrack,selectedTrackId,referenceTrackId,isEnglish,reviewing,reviewCaptions,
  mode,subtitleMode,pauseAtEnd,followTranscript,cueSearch,practiceCue,visibleCues,textVisible,dictation,dictationChecked,dictationCorrect,checkDictation,syncSeek,onPlay}
}
