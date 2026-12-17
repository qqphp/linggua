import {computed, onBeforeUnmount, onMounted, ref, type Ref} from 'vue'
import type {EngineSettings} from '../../api'
import {consonants, vowels} from '../../content'
import {useRecording} from './useRecording'

export function useSounds(deps: {
  engine:Ref<EngineSettings>
  failure:Ref<string>
  busy:Ref<boolean>
  act:(action:()=>Promise<void>,success?:string)=>Promise<void>
  route:Ref<string>
  activity:(kind:string,label:string)=>Promise<void>
}) {
const voices=ref<SpeechSynthesisVoice[]>([])
const dialect=ref<'US'|'GB'>('US')
const sound=ref(vowels[1])
const practiceSentence=computed(()=>sound.value[0]===vowels[1][0]?'Sit down and take a seat — this is the cheapest chip.':
  "Listen to " + sound.value[2] + ", then listen to " + sound.value[3] + ".")
const practicePairs=computed(()=>sound.value[0]===vowels[1][0]?
  [['sit','seat'],['ship','sheep'],['chip','cheap'],['fill','feel']]:[[sound.value[2],sound.value[3]]])
const phonemeGroups = [{ label: '元音', items: vowels }, { label: '辅音', items: consonants }]
function loadVoices(){voices.value=window.speechSynthesis?.getVoices() || []}
onMounted(()=>{
  window.speechSynthesis?.addEventListener('voiceschanged',loadVoices)
  loadVoices()
})
onBeforeUnmount(()=>window.speechSynthesis?.removeEventListener('voiceschanged',loadVoices))
const capture=useRecording({busy:deps.busy,failure:deps.failure,act:deps.act,
  isActive:()=>deps.route.value==='sounds/practice',
  onRecorded:()=>{void deps.activity('sound',sound.value[2]).catch(()=>{})}})
const voiceList = (variant:'US'|'GB') => voices.value.filter(x=>x.localService && x.lang.toLowerCase()==='en-'+variant.toLowerCase())
function speak(text:string, variant=dialect.value, rate=deps.engine.value.rate){
  const options=voiceList(variant)
  const selected=variant==='US'?deps.engine.value.voice_us:deps.engine.value.voice_gb
  const voice=options.find(x=>x.voiceURI===selected) || options[0]
  if(!voice){deps.failure.value='当前浏览器没有此口音的本机英语语音，请在 Windows 的「语言和区域」安装对应英语语音包。';return}
  const utterance=new SpeechSynthesisUtterance(text)
  utterance.voice=voice; utterance.lang=voice.lang; utterance.rate=rate
  utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error)) deps.failure.value='朗读失败，请检查系统语音设置。'}
  speechSynthesis.cancel(); speechSynthesis.speak(utterance)
}
return {...capture,speak,dialect,sound,phonemeGroups,practiceSentence,practicePairs,vowels}
}
