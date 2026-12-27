<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import type {LifeUnit} from './life'

const {unit}=defineProps<{unit:LifeUnit}>()
const emit=defineEmits<{complete:[independent:boolean];hint:[]}>()
const {lines}=unit
const player=ref<HTMLAudioElement>()
const current=ref(0),playing=ref(false),whole=ref(false),slow=ref(false)
const transcript=ref(false),bilingual=ref(unit.code==='A0'),helped=ref(false),failure=ref(false)
const heard=ref<boolean[]>(lines.map(()=>false))
const ready=computed(()=>heard.value.every(Boolean))
const selected=ref(['',''])
const done=ref(false)
const questions=unit.questions.map(([prompt,answer,other,reason])=>({
  prompt,answer,reason,choices:Math.random()<.5?[answer,other]:[other,answer]
}))
function help(){
  if(done.value || helped.value)return
  helped.value=true
  emit('hint')
}
function stop(){
  playing.value=false
  player.value?.pause()
}
function error(){
  stop()
  failure.value=true
}
async function play(i:number,all=false){
  const audio=player.value!
  stop()
  failure.value=false
  current.value=i
  whole.value=all
  if(!lines[i].src){error();return}
  audio.src=lines[i].src
  audio.playbackRate=slow.value ? .75 : 1
  playing.value=true
  try{await audio.play()}catch(e){if((e as Error).name!=='AbortError')error()}
}
function advance(){
  if(!playing.value)return
  const i=current.value
  heard.value[i]=true
  if(whole.value && i+1<lines.length)void play(i+1,true)
  else stop()
}
function choose(i:number,value:string){
  selected.value[i]=value
  if(value!==questions[i].answer)help()
  if(questions.every((q,j)=>selected.value[j]===q.answer)){
    stop()
    done.value=true
    transcript.value=true
    emit('complete',!helped.value)
  }
}
function hide(){if(document.hidden)stop()}
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{stop();document.removeEventListener('visibilitychange',hide)})
</script>
<template>
<section class="listen-dialogue">
  <h3>{{unit.goal}}</h3>
  <p class="guide">{{ready?'选出两处关键信息。没听清的句子可以单独重听。':unit.code==='A0'?'第一次听不懂很正常。可以先看中英对照，点句子跟读，再收起提示听一遍。':'先完整听一遍，再答下面两题。需要时可以慢放或看提示。'}}</p>
  <audio ref="player" @ended="advance" @error="error"/>
  <div class="tape">
    <div class="bar">
      <button class="play" @click="playing?stop():play(0,true)">
        <Glyph v-if="!playing" name="play"/>{{playing?'停止播放':ready?'重听对话':'播放对话'}}
      </button>
      <strong aria-live="polite">{{current%2?'B':'A'}} · 第 {{current+1}} / {{lines.length}} 句</strong>
      <button class="speed" :aria-pressed="slow" @click="slow=!slow;player!.playbackRate=slow ? .75 : 1">{{slow?'恢复原速':'慢速 0.75×'}}</button>
    </div>
    <div class="clips" aria-label="逐句重听">
      <button v-for="(_,i) in lines" :key="i" :aria-label="'重听第 '+(i+1)+' 句'" :class="{played:heard[i],active:current===i && playing}" @click="play(i)">{{i+1}}</button>
    </div>
    <div class="bar">
      <small>点数字单独听一句</small>
      <button class="plain" :aria-expanded="transcript" @click="transcript=!transcript;if(transcript)help()">{{transcript?'收起对话':done?'查看对话':unit.code==='A0'?'先学中英对照':'看原文提示'}}</button>
    </div>
  </div>
  <p v-if="failure" role="alert">本句音频暂未就绪。可以先查看原文，或从「精听与听写」继续练习。</p>
  <div v-if="transcript" class="lines">
    <p v-if="!done" class="tip">{{unit.tip}} 用了提示的题，明天会再练一次。</p>
    <button class="plain" @click="bilingual=!bilingual">{{bilingual?'只看英文':'中英对照'}}</button>
    <button v-for="(line,i) in lines" :key="i" class="line" :class="{active:i===current && playing}" @click="play(i)">
      <b>{{i%2?'B':'A'}}</b><span><span lang="en">{{line.en}}</span><small v-if="bilingual">{{line.zh}}</small></span><Glyph name="sound"/>
    </button>
  </div>
  <div v-for="(q,i) in questions" :key="i" class="question">
    <b>{{i+1}}. {{q.prompt}}</b>
    <div class="choices">
      <button v-for="choice in q.choices" :key="choice" class="secondary" :disabled="!ready || selected[i]===q.answer"
        :aria-pressed="selected[i]===choice" :class="{correct:selected[i]===choice && choice===q.answer}" @click="choose(i,choice)">{{choice}}</button>
    </div>
    <p v-if="selected[i]" role="status">{{selected[i]===q.answer?'答对了。':'再听一次。'}}{{q.reason}}</p>
  </div>
  <p v-if="done" class="tip">听力要点 · {{unit.tip}}</p>
</section>
</template>
<style scoped>
.listen-dialogue{display:grid;gap:16px;line-height:1.55;min-width:0;grid-template-columns:minmax(0,1fr);padding:clamp(16px,2vw,28px);border:1px solid var(--line);border-radius:18px;background:white}
h3{font-size:21px}
.guide{font-size:14px;color:var(--muted);margin-top:-8px}
.bar,.clips,.choices,.line{display:flex;align-items:center;gap:10px}
.tape{color:#225b86;background:#e9f5ff;border-radius:16px;padding:16px 18px 10px}
.bar{justify-content:space-between;flex-wrap:wrap;font-size:14px}
.play,.speed,.clips button{font-size:14px;padding:10px 14px}
.play,.clips button.active{background:#126fa9}.play{gap:7px}
.speed,.clips button{color:#235d84;background:white}
.speed[aria-pressed=true]{background:#204f76;color:white}
.clips{margin:17px 0 5px;gap:5px}
.clips button{flex:1;min-height:34px;padding:4px 0;border-radius:9px;border-bottom:3px solid #c9e3f6}
.clips .played{border-color:#1289cb}.clips .active{color:white}
.bar .plain,.lines .plain{color:#175e8d;padding:4px;min-height:32px;font-size:13px}
.line{background:#f3f7fa;padding:10px 12px;margin-top:6px;text-align:left;white-space:normal;justify-content:flex-start;font-size:17px;font-weight:500;color:var(--ink);width:100%;line-height:1.5}
.line b{color:#1671af}.line:nth-child(odd) b{color:#b15729}
.line svg{margin-left:auto;flex-shrink:0}
.line small{display:block;color:var(--muted)}
.line.active{background:#dceefa}
.choices{margin-top:10px;align-items:stretch}
.choices button{flex:1;white-space:normal;line-height:1.5}
.choices [aria-pressed=true]{background:#fff2db;color:#9c5711}
.choices button.correct{background:#e3f7ef;opacity:1;color:#08754d;border-color:#66b990}
.question p,.tip{margin-top:7px;color:#176447;font-size:14px}
[role=alert]{color:#9f4510}
@media(max-width:580px){.tape{padding:12px}.speed{order:2}.bar strong{order:3;font-size:12px}.play,.speed{font-size:13px;padding:9px}.choices{display:grid;grid-template-columns:minmax(0,1fr)}.bar small{font-size:12px}.bar{gap:5px}h3{font-size:18px}}
</style>
