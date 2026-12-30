<script setup lang="ts">
import {onBeforeUnmount,onMounted,ref,watch} from 'vue'
import Glyph from '../../../components/Glyph.vue'
import {useRecording} from '../../sounds/useRecording'

const props=defineProps<{target?:string;dialogue?:boolean;disabled?:boolean;voiceMode?:boolean}>()
const emit=defineEmits<{stop:[];transcript:[text:string]}>()
interface Feedback {
  text:string
  changes:{expected:string;heard:string}[]
  word:string
  symbol:string
  tip:string
  pauseAfter:string
}
const result=ref<Feedback>()
const busy=ref(false),failure=ref(''),checking=ref(false)
const sample=ref<HTMLAudioElement>()
const {audio,recording,record,recordedPlayer,resetRecording}=useRecording({
  busy,failure,isActive:()=>!document.hidden,
  async act(action){
    busy.value=true
    failure.value=''
    try{await action()}catch(e){failure.value=(e as Error).message}
    finally{busy.value=false}
  }
})
function pause(){
  recordedPlayer.value?.pause()
  sample.value?.pause()
}
defineExpose({pause,recording,busy})
function pauseHidden(){
  if(!document.hidden)return
  pause()
  if(recording.value)void record()
  else if(busy.value)resetRecording(false)
}
function playSound(){
  emit('stop')
  pause()
  const player=sample.value!
  player.currentTime=0
  void player.play().catch(e=>{if(e.name!=='AbortError')failure.value='音标示范暂时无法播放。'})
}
let request:AbortController|undefined
watch([audio,()=>props.target],()=>{
  request?.abort()
  checking.value=false
  result.value=undefined
  if(props.voiceMode && audio.value && !document.hidden)void check()
})
onMounted(()=>document.addEventListener('visibilitychange',pauseHidden))
onBeforeUnmount(()=>{
  request?.abort()
  document.removeEventListener('visibilitychange',pauseHidden)
  pause()
})
async function check(){
  if(checking.value)return
  const controller=request=new AbortController()
  const signal=controller.signal
  checking.value=true
  failure.value=''
  try{
    const data=await (await fetch(audio.value,{signal})).arrayBuffer()
    const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(data)
    const values=decoded.getChannelData(0)
    const pcm=new Int16Array(values.length)
    for(let i=0;i<values.length;i++)pcm[i]=Math.max(-32768,Math.min(32767,values[i]*32768))
    const response=await fetch('/api/pronunciation',{
      method:'POST',signal,body:pcm.buffer,
      headers:{'Content-Type':'audio/pcm','X-Reference':encodeURIComponent(props.target || '')}
    })
    const feedback=await response.json()
    if(signal.aborted)return
    if(!response.ok){failure.value=feedback.detail || '本地识别暂不可用。';return}
    result.value=feedback
    if(props.voiceMode && feedback.text)emit('transcript',feedback.text)
  }catch{
    if(!signal.aborted)failure.value='无法读取这段录音或连接本机服务，请重录后再试。'
  }finally{
    if(!signal.aborted)checking.value=false
  }
}
</script>
<template>
<div class="mic">
  <div class="row">
    <button class="record" :class="{live:recording}" :disabled="busy || disabled" @click="emit('stop');pause();record()">
      <Glyph name="mic"/>{{busy?'等待授权':recording?'停止录音':audio?'重新录音':'开始录音'}}
    </button>
    <small>{{recording?'正在录音，最长 30 秒':'录音仅供本轮回听和本机检测。也可以直接开口。'}}</small>
  </div>
  <p v-if="failure" role="alert">{{failure}}</p>
  <template v-if="audio && !recording">
    <div class="row">
      <audio ref="recordedPlayer" :src="audio" controls aria-label="回听我的回答" @play="emit('stop');sample?.pause()"/>
      <button v-if="!result" :disabled="busy || checking || disabled" @click="check">{{checking?'本机识别中…':'听听系统识别出了什么'}}</button>
    </div>
    <small v-if="!result">本地 Vosk 模型首次使用可能需下载约 40 MB。录音不会发给云端。</small>
    <div v-else class="feedback" role="status">
      <p>本机听到　<strong lang="en">{{result.text}}</strong></p>
      <button v-if="dialogue" class="secondary" :disabled="disabled" @click="emit('transcript',result.text)">填入回答框，核对后再发送</button>
      <template v-if="target">
        <p v-if="!result.changes.length">和示范用词一致或读音相同。</p>
        <p v-for="(part,i) in result.changes" :key="i">
          <template v-if="part.expected">示范中的 <mark lang="en">{{part.expected}}</mark> {{part.heard?'听成了 '+part.heard:'没有识别出来'}}。</template>
          <template v-else>比示范多听到了 <mark lang="en">{{part.heard}}</mark>。</template>
        </p>
      </template>
      <p v-if="result.pauseAfter">在 {{result.pauseAfter}} 后停顿超过一秒。若句意还没说完，试着把前后两个词连起来。</p>
      <div v-if="result.symbol" class="row">
        <b lang="en">{{result.word}}</b>
        <audio ref="sample" :src="'/assets/sounds/US/phonemes/'+result.symbol+'.mp3'"/>
        <button class="secondary" @click="playSound"><Glyph name="sound"/>听 /{{result.symbol}}/ 示范</button>
      </div>
      <p>{{result.tip}} 试着重录一遍，再对照识别结果。</p>
      <small>识别可能听错。练习建议来自词典读音，无法测出你实际发出的单个音素。</small>
    </div>
  </template>
</div>
</template>
<style scoped>
.mic,.feedback{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.mic{border-top:1px solid var(--line);padding-top:16px}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
button{gap:7px;min-height:42px}
.record{background:#b8432c;border-radius:24px;padding-inline:18px}
.live{background:#992326}
.record svg{font-size:17px}
audio[controls]{width:100%;min-width:0;flex:1 1 240px;height:44px}
.feedback{border-radius:14px;padding:16px;background:#f0f7f4;justify-items:start;overflow-wrap:anywhere}
strong,b{font-size:1.1rem}
mark{color:#8a351c;background:#ffe1cd;padding:1px 4px;border-radius:4px}
[role=alert]{color:#943d22}
</style>
