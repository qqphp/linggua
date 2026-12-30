<script setup lang="ts">
import {computed,nextTick,onBeforeUnmount,ref} from 'vue'
import Glyph from '../../../components/Glyph.vue'
import {api} from '../../../api'
import {useClip} from '../../daily/useClip'
import type {LifeUnit} from '../life'
import PronunciationCoach from './PronunciationCoach.vue'

const {unit,textReady,previous}=defineProps<{unit:LifeUnit;textReady:boolean;previous?:string}>()
const emit=defineEmits<{complete:[independent:boolean];hint:[];transcript:[value:string]}>()
interface Reply {reply:string;zh:string;feedback:string;example:string}
const exchanges=ref<(Reply & {answer:string})[]>([])
const draft=ref(''),failure=ref('')
const voiceMode=ref(false)
let active=true
onBeforeUnmount(()=>{active=false})
const prompt=['请追问一个具体细节','请合理改变一个条件，让学生再次回应','请换一种问法核对对方的意思']
const ai=ref(false),sending=ref(false),done=ref(false)
const round=ref(0),total=unit.lines.length/2
const checked=ref(false),shown=ref(false),helped=ref(false)
const last=computed(()=>exchanges.value.at(-1))
const partner=computed(()=>ai.value && last.value?
  {en:last.value.reply,zh:last.value.zh,src:''}:unit.lines[ai.value?0:round.value*2])
const model=computed(()=>unit.lines[round.value*2+1])
const coach=ref<InstanceType<typeof PronunciationCoach>>()
const locked=computed(()=>sending.value || coach.value?.recording || coach.value?.busy)
const slow=ref(false)
const readingAnswer=ref(false)
const sentence=computed(()=>readingAnswer.value?model.value:partner.value)
const line=computed(()=>({...sentence.value,start:0,end:Infinity,tip:''}))
const {player,play,stop,playing,error}=useClip(computed(()=>sentence.value.src),line)
async function listen(answer=false){
  if(playing.value && readingAnswer.value===answer){stop();return}
  stop()
  coach.value?.pause()
  readingAnswer.value=answer
  await nextTick()
  await play(slow.value ? .75 : 1)
}
function mode(chat:boolean){
  stop()
  readingAnswer.value=false
  ai.value=chat
}
function show(){
  if(!helped.value)emit('hint')
  helped.value=true
  shown.value=true
}
function next(){
  stop()
  if(ai.value || round.value===total-1){
    done.value=true
    emit('complete',!helped.value)
    return
  }
  readingAnswer.value=false
  shown.value=checked.value=false
  round.value++
}
async function send(){
  const text=draft.value.trim()
  if(!textReady || !text || locked.value)return
  stop()
  coach.value?.pause()
  const turns=exchanges.value.slice(-4).map(t=>'B '+t.answer+'\nA '+t.reply).join('\n')
  const context=unit.code+' · '+unit.title+'。'+unit.goal+' 你扮演 A，学生扮演 B。'+prompt[Math.floor(Math.random()*prompt.length)]+'。开场白 A '+unit.lines[0].en+'\n'+turns.slice(-2300)
  sending.value=true
  failure.value=''
  try{
    const reply=await api<Reply>('help',{kind:'dialogue',text,context})
    if(!active)return
    exchanges.value.push({...reply,answer:text})
    emit('transcript',exchanges.value.map(t=>'我 · '+t.answer+'\n对方 · '+t.reply+'\n建议 · '+t.feedback).join('\n\n'))
    draft.value=''
    if(voiceMode.value && ai.value && !document.hidden)await listen()
  }catch(e){failure.value=(e as Error).message}
  finally{sending.value=false}
}
</script>

<template>
<section class="life-speaking" aria-label="情景对话">
  <p v-if="done" role="status">你已完成 {{ai?exchanges.length:total}} 轮对话（自评）。试着把这段话用在生活中。</p>
  <template v-else>
    <div class="modes" role="group" aria-label="口语模式">
      <button :disabled="locked" :aria-pressed="!ai" @click="mode(false)">引导对话</button>
      <button :disabled="locked" :aria-pressed="ai" @click="mode(true)">AI 自由对话</button>
    </div>
    <details v-if="previous && !exchanges.length"><summary>回顾上次 AI 对话与修改建议</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere">{{previous}}</p></details>
    <small v-if="ai && textReady">发送后将回答与建议保存到本机学习档案。录音不会保存在档案中。</small>
    <p v-if="ai && !textReady" class="note">需要配置<a href="#settings">文字模型</a>才能让 AI 接话。你可以切回引导对话，录音和发音检测都能在本机完成。</p>
    <template v-else>
      <div class="row">
        <h3>{{ai?'按自己的想法回答':'听对方说，再接一句'}}</h3>
        <small>{{ai?'已交流 '+exchanges.length+' 轮':'第 '+(round+1)+' / '+total+' 轮'}}</small>
      </div>
      <label v-if="ai"><input type="checkbox" v-model="voiceMode"> 语音对练 · 录完自动本机识别，确认后发送，自动朗读回复</label>
      <details v-if="ai && last">
        <summary>查看前面的对话</summary>
        <p lang="en">A　{{unit.lines[0].en}}</p>
        <template v-for="(turn,i) in exchanges" :key="i">
          <p lang="en">B　{{turn.answer}}</p>
          <p v-if="i<exchanges.length-1" lang="en">A　{{turn.reply}}</p>
        </template>
      </details>
      <div v-if="ai && last" class="note" role="status">
        <b>你刚才的回答</b>　<span lang="en">{{last.answer}}</span>
        <p>{{last.feedback}}</p>
        <p>也可以说　<span lang="en">{{last.example}}</span></p>
      </div>
      <div class="partner">
        <small>A · 对方</small>
        <details v-if="ai && voiceMode" :key="exchanges.length"><summary>查看对方的话</summary>{{partner.en}} · {{partner.zh}}</details>
        <template v-else><strong lang="en">{{partner.en}}</strong><p>{{partner.zh}}</p></template>
      </div>
      <audio v-if="sentence.src" ref="player" :src="sentence.src" preload="metadata"/>
      <div class="row">
        <button :disabled="locked" class="secondary" @click="listen()"><Glyph name="sound"/>{{playing && !readingAnswer?'停止播放':ai && last?'系统朗读对方回复':'听对方说'}}</button>
        <button class="secondary" :aria-pressed="slow" @click="stop();slow=!slow">慢速 0.75×</button>
      </div>
      <p v-if="error" role="alert">{{error.replace('视频','本地示范')}}</p>
      <div v-if="!ai" class="reply">
        <small>B · 轮到你说</small>
        <strong v-if="shown || checked" lang="en">{{model.en}}</strong>
        <p>{{model.zh}}</p>
        <button v-if="shown || checked" :disabled="locked" class="plain" @click="listen(true)"><Glyph name="sound"/>{{playing && readingAnswer?'停止播放':'听回答示范'}}</button>
        <button v-else :disabled="locked" class="plain" @click="show">看回答示范</button>
      </div>
      <p v-if="!ai && (checked || shown)" class="note">{{unit.tip}}</p>
      <PronunciationCoach ref="coach" :key="ai?'chat'+exchanges.length:round" :target="ai?'':model.en"
        :dialogue="ai" :voice-mode="ai && voiceMode" :disabled="sending" @stop="stop" @transcript="draft=$event"/>
      <template v-if="ai">
        <label>先开口回答，再确认英文文字
          <textarea v-model="draft" lang="en" :disabled="sending" maxlength="1000" rows="2" placeholder="输入英文，或录音检测后填入识别结果"></textarea>
        </label>
        <small>点击发送后，回答和最近几轮文字会发给已配置的模型，可能产生费用并记入请求日志。请用虚构信息。</small>
        <p v-if="failure" role="alert">{{failure}}</p>
        <div class="row">
          <button v-if="exchanges.length>=total" :disabled="locked" class="secondary" @click="next">我已开口练习，完成对话</button>
          <button :disabled="locked || !draft.trim()" @click="send">{{sending?'正在等待回答…':'发送文字给 AI'}}<Glyph name="next"/></button>
        </div>
        <small v-if="exchanges.length<total">再交流 {{total-exchanges.length}} 轮即可完成本课。</small>
        <small v-else>如果刚才只打了字，打开前面的对话，把自己的回答大声说一遍，再确认完成。</small>
      </template>
      <template v-else>
        <small>{{checked?'对照示范，意思相同也可以。发音检测只比较示范中的用词。':'先按中文意思说一句，录音可选。完成后记录口语自评。'}}</small>
        <button v-if="!checked" :disabled="locked" @click="checked=true">说好了，核对示范</button>
        <button v-else :disabled="locked" @click="next">{{round+1===total?'完成情景对话':'下一轮'}}<Glyph name="next"/></button>
      </template>
    </template>
  </template>
</section>
</template>

<style scoped>
.life-speaking{display:grid;grid-template-columns:minmax(0,1fr);gap:15px;padding:clamp(15px,2.5vw,26px);border:1px solid var(--line);background:white;border-radius:18px;font-size:15px;overflow-wrap:anywhere}
.modes,.row{display:flex;align-items:center;flex-wrap:wrap;gap:9px}
button{min-height:42px;gap:7px}
.modes{padding:4px;border-radius:14px;background:#f4f6f5;gap:4px}
.modes button{color:#53635e;background:transparent;flex:1;padding:8px 3px}
.modes [aria-pressed=true]{background:white;color:#a23925;box-shadow:0 2px 5px #16342a12}
h3{font-size:18px;margin-right:auto}
.reply,.partner{max-width:95%;background:#eef6f3;border-radius:4px 16px 16px;padding:15px 18px;justify-self:start}
.reply{background:#fff0ea;justify-self:end;border-radius:16px 4px 16px 16px}
.reply small,.reply button{color:#a23925}
.partner small{color:#166549}
.reply button{padding:4px 0}
strong{display:block;font-size:clamp(19px,2vw,24px);line-height:1.45;margin:4px 0}
textarea{font-size:17px}
summary{cursor:pointer;color:#09704e}
details p{margin-top:6px}
.note{font-size:14px;color:#53655f;background:#f7f9f8;padding:13px;border-radius:12px}
[role=alert]{color:#943d22}
</style>
