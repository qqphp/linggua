<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref,watch} from 'vue'
import Glyph from '../../components/Glyph.vue'
import {lessonForAudio,type TrainingLesson} from './training'

const {lesson,active}=defineProps<{lesson:TrainingLesson;active:boolean}>()
const emit=defineEmits<{complete:[independent:boolean];hint:[]}>()
const {pair,tip}=lessonForAudio(lesson)
const beginner=lesson.code==='A0'
const round=ref(0)
const line=computed(()=>pair[round.value===0?0:1])
const player=ref<HTMLAudioElement>()
const playing=ref(false),heard=ref(false),slow=ref(false),failed=ref(false)
const show=ref(false),correct=ref(false),mistake=ref(false),helped=ref(false)
const elapsed=ref(0),duration=ref(0)
const answer=ref('')
const index=ref(0)
const options=computed(()=>{
  const {answer,other}=line.value
  return Math.random()<.5?[answer,other]:[other,answer]
})
const normalize=(value:string)=>value.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9:]+/g,' ').trim()
const words=computed(()=>normalize(line.value.en).split(' '))
const easy=['A0','A1','A2'].includes(lesson.code)
const tiles=wordsForTiles()
function wordsForTiles(){
  const tokens=pair[1].en.replace(/[.!?]+$/,'').split(' ')
  return tokens.length>1?tokens.slice(1).concat(tokens[0]):tokens[0].split('').reverse()
}
const chosen=ref<number[]>([])
function choose(i:number){
  if(chosen.value.includes(i))return
  chosen.value.push(i)
  answer.value=chosen.value.map(j=>tiles[j]).join(words.value.length===1?'':' ')
  mistake.value=false
}
function clear(){answer.value='';chosen.value=[];mistake.value=false}
function time(seconds:number){return seconds.toFixed(1)}
function stop(){player.value?.pause();playing.value=false}
watch(()=>active,visible=>{if(!visible)stop()})
async function play(){
  const audio=player.value!
  if(playing.value){stop();return}
  failed.value=false
  if(audio.ended || audio.currentTime>=audio.duration-.05)audio.currentTime=0
  audio.playbackRate=slow.value ? .75 : 1
  try{await audio.play()}catch{failed.value=true}
}
function hint(){helped.value=true;emit('hint')}
function check(value:string){
  if(round.value===2){
    const input=normalize(value).split(' ')
    index.value=words.value.findIndex((word,i)=>input[i]!==word)
    correct.value=index.value===-1 && input.length===words.value.length
  }else correct.value=value===line.value.answer
  mistake.value=!correct.value
  if(!correct.value){hint();return}
  if(round.value===2)emit('complete',!helped.value)
}
function more(){
  stop()
  player.value!.currentTime=0
  elapsed.value=0
  round.value++
  show.value=heard.value=correct.value=mistake.value=false
}
function hide(){if(document.hidden)stop()}
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{stop();document.removeEventListener('visibilitychange',hide)})
</script>
<template>
<section class="ear">
  <div class="steps"><span v-for="(name,i) in ['听第一句','听第二句','听写复现']" :key="name" :class="{active:i===round,done:i<round}">{{i<round?'✓':i+1}}　{{name}}</span></div>
  <h2>{{round===2?'再听第二句，还原英文':line.question}}</h2>
  <div class="deck">
    <audio ref="player" :src="line.src" preload="metadata" @loadedmetadata="duration=player!.duration"
      @timeupdate="elapsed=player!.currentTime" @playing="playing=true" @pause="playing=false"
      @ended="heard=true" @error="failed=true"/>
    <div class="bar">
      <button class="trigger" :aria-label="playing?'暂停录音':heard?'重播录音':'播放录音'" @click="play"><span v-if="playing">Ⅱ</span><Glyph v-else name="play"/></button>
      <div class="wave" aria-hidden="true"><i v-for="i in 64" :key="i" :class="{on:i/64<=elapsed/duration}" :style="{height:(9+Math.abs(Math.sin(i*4.1)*Math.cos(i/7))*34)+'px'}"/></div>
      <span>{{time(elapsed)}} / {{time(duration)}} 秒</span>
    </div>
    <div class="control">
      <button :aria-pressed="slow" @click="slow=!slow;player!.playbackRate=slow ? .75 : 1">{{slow?'恢复原速':'慢速 0.75×'}}</button>
      <button v-if="!correct" :aria-pressed="show" @click="show=!show;if(show)hint()">{{show?'收起原文':'看原文提示'}}</button>
    </div>
  </div>
  <p v-if="failed" role="alert">录音播放失败，请重新播放或刷新本页。</p>
  <p v-else-if="!heard && !show" class="sub">{{beginner?'先完整听一遍。没听清可以慢放，再听多少次都可以。':'听完录音再作答。可以重播，也可以放慢速度。'}}</p>
  <div v-if="show || correct" class="script"><strong lang="en">{{line.en}}</strong><p>{{line.zh}}</p></div>
  <div v-if="round<2" class="answers">
    <button v-for="choice in options" :key="choice" :disabled="!heard || correct" class="secondary" :class="{right:correct && choice===line.answer}" @click="check(choice)">{{choice}}</button>
  </div>
  <form v-else-if="!correct" @submit.prevent="check(answer)">
    <input v-model="answer" lang="en" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="听写答案" placeholder="输入听到的英语，忽略大小写和句末标点" @input="mistake=false;chosen=[]">
    <div v-if="easy && heard" class="tiles">
      <button v-for="(word,i) in tiles" :key="i" class="secondary" type="button" :disabled="chosen.includes(i)" @click="choose(i)">{{word}}</button>
      <button type="button" class="plain" @click="clear">重拼</button>
    </div>
    <button :disabled="!heard || !answer.trim()">核对听写</button>
  </form>
  <p v-if="mistake" role="alert">{{round!==2?'再听一次，注意句子中的关键信息。':index<0?'最后多写了词，再听一遍。':'从第 '+(index+1)+' 个词开始有出入，再听听这个位置。'}}</p>
  <template v-if="correct">
    <p v-if="round===2" class="tip">听写正确。{{tip}}</p>
    <button v-else class="advance" @click="more">{{round===0?'听下一句':'开始听写'}} <Glyph name="next"/></button>
  </template>
</section>
</template>
<style scoped>
.ear{display:grid;gap:18px;min-width:0;background:white;padding:clamp(15px,2.3vw,32px);border:1px solid var(--line);border-radius:18px}
.steps,.answers,.bar,.control,.tiles{display:flex;align-items:center;gap:10px}
.steps span{color:#758588;border-bottom:3px solid #e8eeec;padding-bottom:12px;flex:1;font-size:14px}
.steps .active,.steps .done{color:#176eaa;border-color:#3198cd;font-weight:700}
.ear h2{font-size:clamp(19px,2vw,24px);line-height:1.45}
.deck{border-radius:16px;background:#e9f5ff;padding:20px}
.bar{gap:19px}
.trigger{border-radius:50%;width:58px;height:58px;background:#156fa7;padding:0;flex:none;font-size:21px}
.trigger svg{width:24px;height:24px}
.bar>span{white-space:nowrap;color:#286389;font-variant-numeric:tabular-nums;font-size:13px}
.wave{display:flex;align-items:center;flex:1;gap:3px;min-width:0;overflow:hidden;height:48px}
.wave i{background:#a6cde5;flex:1;border-radius:3px;min-width:1px}
.wave i.on{background:#156fa7}
.control{margin-top:16px;justify-content:space-between}
.control button{background:white;color:#275b77;padding:7px 12px;font-size:13px;min-height:34px}
.control [aria-pressed=true]{background:#205b83;color:white}
.sub{color:var(--muted);font-size:14px}
.answers button{flex:1;min-height:56px;white-space:normal}
.answers .right{background:#e3f7ef;opacity:1}
.script{border-left:3px solid #70b3da;padding-left:15px;line-height:1.65}
.script strong{font-size:19px}
.script p{color:#57716e}
.advance{justify-self:end}
form{display:grid;gap:12px}
.tiles{flex-wrap:wrap;gap:6px}
.tiles button{padding:7px 11px}
[role=alert]{color:#995712}
.tip{color:#12724e}
@media(max-width:570px){.answers{display:grid}.steps span{font-size:12px;white-space:nowrap}.steps{gap:4px}.deck{padding:13px}.bar{gap:10px}.trigger{width:46px;height:46px}.wave{gap:1px}.bar>span{font-size:11px}.control button{padding:6px 9px}}
</style>
