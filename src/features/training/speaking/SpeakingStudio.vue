<script setup lang="ts">
import {computed,ref} from 'vue'
import Glyph from '../../../components/Glyph.vue'
import {useClip} from '../../daily/useClip'
import {topics} from '../../path/units'
import PronunciationCoach from './PronunciationCoach.vue'
import type {TrainingLesson} from '../training'
import {starters,transfer} from './prompts'

const {lesson}=defineProps<{lesson:TrainingLesson}>()
const emit=defineEmits<{complete:[independent:boolean];hint:[]}>()
const topic=lesson.code==='A0'?topics.find(t=>t.id===lesson.id):undefined
const starter=topic && starters[topic.id]
const task=starter?starter[4]:transfer[lesson.id]
const tip=topic?topic.tip:lesson.help[2]
const stages=['示范跟读','角色对话','自由表达']
const step=ref(0)
const stage=computed(()=>Math.floor(step.value/2))
const turn=computed(()=>step.value%2)
const question=computed(()=>starter?starter[turn.value*2]:lesson.speak[turn.value*2])
const cue=computed(()=>starter?starter[turn.value*2+1]:lesson.help[turn.value])
const answer=computed(()=>topic?topic.models[turn.value][0]:lesson.speak[turn.value*2+1])
const shown=ref(false),assisted=ref(false),checking=ref(false),done=ref(false)
const slow=ref(false)
const coach=ref<InstanceType<typeof PronunciationCoach>>()
const recording=computed(()=>coach.value?.recording)
const model=computed(()=>stage.value===0 || shown.value)
const line=computed(()=>({start:0,end:Infinity,en:model.value?answer.value:question.value,zh:'',tip:''}))
const source=computed(()=>{
  if(!topic)return ''
  const index=topic.models.findIndex(([en])=>en===line.value.en)
  return index<0?'':'/assets/path/'+topic.id+'-'+index+'.mp3'
})
const {player,play,stop,playing,spoken,error}=useClip(source,line)
function listen(){
  coach.value?.pause()
  if(playing.value)stop()
  else void play(slow.value ? .75 : 1)
}
function hint(){
  if(!assisted.value)emit('hint')
  assisted.value=true
  shown.value=true
}
function advance(){
  stop()
  if(stage.value===2){checking.value=true;return}
  shown.value=false
  step.value++
}
function finish(independent:boolean){
  done.value=true
  emit('complete',independent && !assisted.value)
}
</script>

<template>
<section class="studio" aria-label="口语练习">
  <ol aria-label="口语练习进度">
    <li v-for="(label,i) in stages" :key="label" :aria-current="stage===i && !done?'step':undefined">
      <Glyph v-if="done || stage>i" name="tick"/><b v-else>{{i+1}}</b>{{label}}
    </li>
  </ol>
  <p v-if="done" role="status">本课口语练习完成。下次试试换一个细节，再讲给朋友听。</p>
  <template v-else>
    <h2 aria-live="polite">{{checking?'回想刚才的回答':stage===0?'听一句，跟着说一次':stage===1?'接住对方的话':'换个情境，自己说'}}<small v-if="stage<2">{{turn+1}} / 2</small></h2>
    <p v-if="stage===1 && lesson.guide && !topic" class="context"><b>对话背景</b>　<span lang="en">{{lesson.guide}}</span></p>
    <div v-if="stage<2" class="dialogue">
      <p v-if="!topic || stage===1" class="partner">
        <small>对方</small><strong lang="en">{{question}}</strong>
        <span v-if="topic || shown || !stage">{{cue}}</span>
      </p>
      <p v-if="model" class="reply">
        <small>{{stage===0?'跟我说':'回答示范'}}</small><strong lang="en">{{answer}}</strong>
        <span v-if="topic">{{topic.models[turn][1]}}</span>
      </p>
      <div class="row">
        <audio v-if="source" ref="player" :src="source" preload="metadata"/>
        <button class="listen" :disabled="recording || coach?.busy" @click="listen">
          <Glyph name="sound"/>{{playing?'停止播放':model?'听示范':'听对方说'}}
        </button>
        <button class="secondary" :aria-pressed="slow" @click="stop();slow=!slow">慢速 0.75×</button>
        <small>{{spoken?'系统朗读':'本地示范'}}</small>
      </div>
      <p v-if="error" role="alert">{{error.replace('视频','本地示范')}} 也可以照着英文练习。</p>
      <p v-if="!stage || shown" class="context">{{tip}}</p>
    </div>
    <p v-else class="task">{{task}}</p>
    <PronunciationCoach :key="step" ref="coach" :target="stage<2 && model?answer:''" @stop="stop"/>
    <div v-if="checking" class="checklist">
      <p>{{tip}}</p>
      <p>我说清了题目要求吗？停顿有没有切断关键短语？试着连贯地再说一次。</p>
      <small>按你的实际感受自评，系统不评判发音。{{assisted?'本轮用过提示，会记录为需要帮助。':''}}</small>
    </div>
    <p v-else-if="stage===2 && shown" class="context">{{tip}}</p>
    <footer>
      <template v-if="checking">
        <button v-if="!assisted" class="secondary" :disabled="recording" @click="finish(false)">还需要帮助</button>
        <button :disabled="recording" @click="finish(true)">{{assisted?'借助提示完成':'我能独立说出'}}<Glyph name="tick"/></button>
      </template>
      <template v-else>
        <button v-if="stage && !shown" class="plain" :disabled="recording" @click="hint">{{stage===1?'看回答示范':'看表达提示'}}</button>
        <button :disabled="recording" @click="advance">{{['跟读好了，下一句','开始角色对话','答好了，继续对话','试试自由表达','说好了，开始自查'][step]}}<Glyph name="next"/></button>
      </template>
    </footer>
  </template>
</section>
</template>

<style scoped>
.studio,.dialogue,.checklist{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
.studio{padding:clamp(16px,3vw,28px);border:1px solid var(--line);border-radius:18px;background:white;overflow-wrap:anywhere;font-size:15px;gap:18px}
ol,.row,footer,h2,li{display:flex;align-items:center;gap:10px}
ol{margin:0;padding:0;list-style:none;color:var(--muted);font-weight:600;font-size:14px}
li{flex:1;gap:6px;padding-bottom:12px;border-bottom:3px solid var(--line)}
li b,li svg{display:grid;place-items:center;border-radius:50%;width:22px;height:22px;background:#eef3f1;font-size:13px}
li svg{padding:4px;color:#04724d;background:var(--lime)}
li[aria-current]{color:#a23925;border-color:#ec8066}
li[aria-current] b{background:#ffebe4}
h2{font-size:clamp(18px,2vw,23px);justify-content:space-between}
.context{color:#53655f;font-size:14px}
.partner,.reply,.task{justify-self:start;padding:14px 19px;border-radius:4px 16px 16px;background:#f0f6f4;max-width:92%}
.reply,.task{background:#fff2ec;border-radius:16px 4px 16px 16px;justify-self:end}
.task{max-width:100%;justify-self:stretch;border-radius:14px;font-size:17px;font-weight:600}
.partner small,.reply small{font-weight:600;display:block;color:#166549}
.reply small{color:#a33923}
strong{display:block;font-size:clamp(19px,2vw,24px);line-height:1.45}
.dialogue span{display:block;margin-top:4px;color:#52645e}
.row,footer{flex-wrap:wrap}
button{min-height:42px;gap:7px}
.listen{color:#8e321f;background:#ffe9df}
[role=alert]{color:#943d22}
.checklist{gap:7px}
footer button:last-child{margin-left:auto}
@media(max-width:520px){
  .studio{gap:14px;font-size:14px}
  ol,li{gap:4px;font-size:12px}
  li{justify-content:center}
  li b,li svg{width:18px;height:18px;font-size:11px}
  .partner,.reply{padding:11px 14px;max-width:98%}
  .row{gap:7px}
  .row button{padding-inline:10px}
  footer{gap:5px}
  footer button:last-child{width:100%}
}
</style>
