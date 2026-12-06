import {captionFromWire} from '../../api'
import type {Video} from '../../api'

import {computed, nextTick, ref, watch, type Ref} from 'vue'

type VideoDependencies = {
  video: Ref<Video | undefined>
  act: (action: () => Promise<void>, success?: string) => Promise<void>
  ai: (kind: string, text: string, context?: string, direction?: string) => Promise<string>
}

export function useVideoStudy({video, act, ai}: VideoDependencies) {
const player=ref<HTMLVideoElement>()
const transcript=ref<HTMLElement>()
const time=ref(0)
const loop=ref<number|null>(null)
const speed=ref(.8)
const showChinese=ref(true)
const cues=computed(()=>video.value?.subtitle?.map(captionFromWire)||[])
const showCue=computed(()=>cues.value.findLastIndex(cue=>time.value*1000>=cue.startMs && time.value*1000<cue.endMs) ?? -1)
const selectedCue=ref(0)
const explanations=ref<Record<string,string>>({})
function stepCue(offset:number){
  const count=video.value?.subtitle?.length||0
  const next=selectedCue.value+offset
  if(next>=0&&next<count)seek(next,loop.value!==null)
}
async function explainCue(index:number,text:string){
  const key=video.value?.id+'-'+index
  if(explanations.value[key])return
  await act(async()=>{explanations.value[key]=await ai('sentence',text)})
}
const caption=computed(()=>cues.value[showCue.value])
watch(showCue,async index=>{
  if(index<0)return
  selectedCue.value=index
  await nextTick()
  const panel=transcript.value,row=panel?.querySelector<HTMLElement>('.cue.active')
  if(!panel || !row)return
  const bounds=panel.getBoundingClientRect(),active=row.getBoundingClientRect()
  const header=panel.querySelector<HTMLElement>('.transcript-header')?.offsetHeight||0
  if(active.top<bounds.top+header || active.bottom>bounds.bottom){
    panel.scrollTop+=active.top-bounds.top-header-Math.max(0,(panel.clientHeight-header-active.height)/2)
  }
})
function videoReady() { if(player.value && video.value){ player.value.currentTime=video.value.position; player.value.playbackRate=speed.value } }
function timeUpdate() {
  if(!player.value) return
  const cue=loop.value===null?undefined:cues.value[loop.value]
  if(cue && player.value.currentTime*1000>=cue.endMs) player.value.currentTime=cue.startMs/1000
  time.value=player.value.currentTime
}
function seek(index:number, looping=false) {
  const cue=cues.value[index]
  if(!player.value || !cue) return
  selectedCue.value=index;loop.value=looping?index:null; player.value.currentTime=cue.startMs/1000
  void player.value.play().catch(()=>{})
}
function changeSpeed(){ if(player.value) player.value.playbackRate=speed.value }

function stopVideo(){player.value?.pause();loop.value=null}
function resetVideo(){stopVideo();time.value=0;selectedCue.value=0}
return {resetVideo,cues,stopVideo,player, transcript, time, loop, speed, showChinese, showCue, selectedCue, explanations, stepCue, explainCue, caption, videoReady, timeUpdate, seek, changeSpeed}
}
