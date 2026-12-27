import {wordAudio} from '../vocabulary/wordAudio'
import type {EngineSettings} from '../../api'

import {computed, nextTick, ref} from 'vue'

import AudioPlayer from '../../components/AudioPlayer.vue'

import type {Ref, ComputedRef} from 'vue'

export function useSpeech(deps: {page:ComputedRef<string>;busy:Ref<boolean>;engine:Ref<EngineSettings>;speak:(text: string, variant?: "US" | "GB", rate?: number) => void;act:(action: () => Promise<void>, success?: string) => Promise<void>}) {
function stopSpeech(){
  speechRequest?.abort()
  voicePlayback?.pause()
  speechPlayer.value?.pause()
  window.speechSynthesis?.cancel()
  if(readAudio.value){URL.revokeObjectURL(readAudio.value);readAudio.value=''}
}
const readAudio=ref('')
const speechGenerating=ref(false)
const speechPlayer=ref<InstanceType<typeof AudioPlayer>>()
const hasSpeechPlayer=computed(()=>deps.page.value==='article')
let speechRequest:AbortController|undefined
let voicePlayback:HTMLAudioElement|undefined
async function generateSpeech(text:string, play=true){
  if(deps.busy.value)return
  const wordPage=['vocabulary','words','review'].includes(deps.page.value)
  if(!wordPage && !deps.engine.value.tts_ready){deps.speak(text);return}
  if(wordPage)stopSpeech()
  await deps.act(async()=>{
    const controller=new AbortController();speechRequest=controller;speechGenerating.value=true
    try {
    let blob=wordPage?await wordAudio(text,controller.signal):undefined
    if(controller.signal.aborted)return
    if(!blob){
      if(deps.page.value==='vocabulary')throw new Error('暂无本地发音。')
      if(!deps.engine.value.tts_ready){deps.speak(text);return}
      const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text}),signal:controller.signal})
      if(!response.ok){const error=await response.json();throw new Error(error.detail)}
      blob=await response.blob()
    }
    if(controller.signal.aborted)return
    voicePlayback?.pause();speechPlayer.value?.pause()
    if(readAudio.value)URL.revokeObjectURL(readAudio.value)
    readAudio.value=URL.createObjectURL(blob)
    if(play){
      if(hasSpeechPlayer.value){await nextTick();await speechPlayer.value?.play()}
      else {voicePlayback=new Audio(readAudio.value);voicePlayback.playbackRate=deps.engine.value.rate;await voicePlayback.play()}
    }
    } catch(error){if(!controller.signal.aborted)throw error}
    finally {speechGenerating.value=false;if(speechRequest===controller)speechRequest=undefined}
  })
}

return {stopSpeech,readAudio,speechGenerating,speechPlayer,hasSpeechPlayer,generateSpeech}
}
