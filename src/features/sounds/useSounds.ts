import type {EngineSettings} from '../../api'

import {ref} from 'vue'

import type {Ref} from 'vue'

export function useSounds(deps: {voices:Ref<{ readonly default: boolean; readonly lang: string; readonly localService: boolean; readonly name: string; readonly voiceURI: string; }[], SpeechSynthesisVoice[] | { readonly default: boolean; readonly lang: string; readonly localService: boolean; readonly name: string; readonly voiceURI: string; }[]>;dialect:Ref<"US" | "GB", "US" | "GB">;engine:Ref<EngineSettings>;failure:Ref<string>;busy:Ref<boolean>;act:(action: () => Promise<void>, success?: string) => Promise<void>;route:Ref<string>;activity:(kind: string, label: string, seconds?: number, item?: string, position?: number) => Promise<void>;sound:Ref<string[], string[]>}) {
const recording=ref(false)
const audio=ref('')
const recordedPlayer=ref<HTMLAudioElement>()
let recorder:MediaRecorder|undefined
let stream:MediaStream|undefined
let recordingLimit=0
let recordingCancelled=false
const voiceList = (variant:'US'|'GB') => deps.voices.value.filter(x=>x.localService && x.lang.toLowerCase()==='en-'+variant.toLowerCase())
function speak(text:string, variant=deps.dialect.value, rate=deps.engine.value.rate){
  const options=voiceList(variant)
  const selected=variant==='US'?deps.engine.value.voice_us:deps.engine.value.voice_gb
  const voice=options.find(x=>x.voiceURI===selected) || options[0]
  if(!voice){deps.failure.value='当前浏览器没有此口音的本机英语语音，请在 Windows 的「语言和区域」安装对应英语语音包。';return}
  const utterance=new SpeechSynthesisUtterance(text)
  utterance.voice=voice; utterance.lang=voice.lang; utterance.rate=rate
  utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error)) deps.failure.value='朗读失败，请检查系统语音设置。'}
  speechSynthesis.cancel(); speechSynthesis.speak(utterance)
}
function resetRecording(discardAudio=true){
  recordingCancelled=true
  if(recorder?.state==='recording') recorder.stop()
  stream?.getTracks().forEach(track=>track.stop())
  clearTimeout(recordingLimit); recording.value=false
  if(discardAudio && audio.value){ URL.revokeObjectURL(audio.value); audio.value='' }
}
async function record(){
  if(recording.value){recorder?.stop();return}
  if(deps.busy.value)return
  recordedPlayer.value?.pause();window.speechSynthesis?.cancel()
  resetRecording(false)
  await deps.act(async()=>{
    try {stream=await navigator.mediaDevices.getUserMedia({audio:true})}
    catch {throw new Error('无法访问麦克风，请检查 Edge 的站点权限和 Windows 麦克风设置。')}
    if(deps.route.value!=='sounds/practice'){stream.getTracks().forEach(track=>track.stop());return}
    try {recorder=new MediaRecorder(stream)}
    catch {stream.getTracks().forEach(track=>track.stop());throw new Error('此浏览器无法录音，请在 Microsoft Edge 中打开。')}
    const chunks:Blob[]=[]
    recordingCancelled=false
    recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
    recorder.onerror=()=>{resetRecording(false);deps.failure.value='录音中断，请检查设备后重试。之前的录音仍保留在本页。'}
    recorder.onstop=()=>{
      stream?.getTracks().forEach(track=>track.stop()); clearTimeout(recordingLimit); recording.value=false
      if(!recordingCancelled && chunks.length){
        const nextAudio=URL.createObjectURL(new Blob(chunks,{type:chunks[0].type}))
        if(audio.value)URL.revokeObjectURL(audio.value)
        audio.value=nextAudio
        void deps.activity('sound',deps.sound.value[2]).catch(()=>{})
      }
    }
    try {recorder.start()}
    catch {resetRecording(false);throw new Error('录音未能开始，请检查设备或浏览器后重试。')}
    recording.value=true;recordingLimit=window.setTimeout(()=>recorder?.stop(),30000)
  })
}

return {recording,audio,recordedPlayer,voiceList,speak,resetRecording,record}
}
