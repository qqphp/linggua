import type {EngineSettings} from '../../api'

import {useRecording} from './useRecording'

import type {Ref} from 'vue'

export function useSounds(deps: {voices:Ref<{ readonly default: boolean; readonly lang: string; readonly localService: boolean; readonly name: string; readonly voiceURI: string; }[], SpeechSynthesisVoice[] | { readonly default: boolean; readonly lang: string; readonly localService: boolean; readonly name: string; readonly voiceURI: string; }[]>;dialect:Ref<"US" | "GB", "US" | "GB">;engine:Ref<EngineSettings>;failure:Ref<string>;busy:Ref<boolean>;act:(action: () => Promise<void>, success?: string) => Promise<void>;route:Ref<string>;activity:(kind: string, label: string, seconds?: number, item?: string, position?: number) => Promise<void>;sound:Ref<string[], string[]>}) {
const capture=useRecording({busy:deps.busy,failure:deps.failure,act:deps.act,
  isActive:()=>deps.route.value==='sounds/practice',
  onRecorded:()=>{void deps.activity('sound',deps.sound.value[2]).catch(()=>{})}})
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
return {...capture,speak}
}
