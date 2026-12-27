<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
import type {PathState} from '../path/usePath'
import {grammarAudioPath} from '../grammar/audio'
import {useRecording} from '../sounds/useRecording'
import {wordCount,formatTip} from './writing/coaching'
import lifeChecks from './lifeChecks.json'
import materials from './assessments.json'

type Check=Pick<PathState['training'][number]['checks'][number],'id'|'stage'|'title'|'result'|'due'>
const {check,skill,path,next,retry,life,nextLabel}=defineProps<{check:Check;skill:number;path:PathState;next?:string;nextLabel?:string;retry:string;life?:boolean}>()
const previous=check.result
const form=(previous?.attempts || 0)%2
const item=(life?lifeChecks:materials)[check.stage*2+form]
const self=skill===1 || skill===3
const task=skill===1?item.speak:item.write
const questions=(skill===0?item.listen:item.read).map(line=>{
  const [question,answer,b,c,why]=skill===0?line.slice(1,6):line
  const options=[b,c]
  options.splice(Math.floor(Math.random()*3),0,answer)
  return {question,answer,options,why,script:skill===0?line[0]:'',src:line[6] || grammarAudioPath(line[0])}
})
const picks=ref(['','']),listened=ref([false,false])
const submitted=ref(false),marked=ref(false)
const met=ref([false,false])
const draft=ref(''),minimum=(life?[2,3,4,5,8,12]:[3,4,5,6,8,12,25,40,50])[check.stage]
const count=computed(()=>wordCount(draft.value))
const score=computed(()=>self?met.value.filter(Boolean).length:questions.filter((q,i)=>q.answer===picks.value[i]).length)
const failure=ref(''),busy=ref(false)
const {audio,recordedPlayer,recording,record,resetRecording}=useRecording({
  busy,failure,isActive:()=>!document.hidden && !marked.value,
  async act(action){
    busy.value=true;failure.value=''
    try{await action()}catch(e){failure.value=(e as Error).message}finally{busy.value=false}
  }
})
const panel=ref<HTMLElement>()
function pauseOthers(current?:EventTarget|null){
  panel.value?.querySelectorAll('audio').forEach(a=>{if(a!==current)a.pause()})
}
function hide(){
  if(!document.hidden)return
  pauseOthers()
  if(recording.value)void record()
  else if(busy.value)resetRecording(false)
}
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{pauseOthers();document.removeEventListener('visibilitychange',hide)})
function finish(){
  pauseOthers()
  if(path.saveAssessment(check.id,score.value))marked.value=true
}
</script>

<template>
<section ref="panel" class="check-panel">
  <header><strong>{{life?['听力','口语','阅读','写作'][skill]+' · ':''}}{{check.title}} · {{previous?'复测':'初测'}}</strong><span>{{self?'对照自评':'独立作答'}}</span></header>
  <template v-if="previous && !check.due && !marked">
    <h3>{{previous.due?'已安排下一次复测':'已通过间隔复测'}}</h3>
    <p>初测 {{previous.first}} / 2 · 最近一次 {{previous.score}} / 2 · {{previous.date}}</p>
    <p v-if="previous.due">{{previous.due}} 再来，届时会换一套题。</p>
  </template>
  <template v-else>
    <template v-if="!self">
      <p v-if="skill===2" class="passage" lang="en">{{item.text}}</p>
      <p v-else>每题先完整听一遍，再选择答案。可以重播。</p>
      <div v-for="(q,i) in questions" :key="q.question" class="question">
        <b>{{i+1}}. {{q.question}}</b>
        <audio v-if="skill===0" :src="q.src" controls preload="metadata" :aria-label="'第 '+(i+1)+' 题录音'"
          @play="pauseOthers($event.target)" @ended="listened[i]=true" @error="failure='录音加载失败，请刷新后再试。'"/>
        <button v-for="opt in q.options" :key="opt" class="secondary option" :aria-pressed="picks[i]===opt"
          :disabled="marked || (skill===0 && !listened[i])" @click="picks[i]=opt">{{opt}}</button>
        <div v-if="marked" class="explanation">
          <b>{{picks[i]===q.answer?'答对了':'再练一次 · 正确答案为「'+q.answer+'」'}}</b>
          <p v-if="q.script" lang="en">{{q.script}}</p>{{q.why}}
        </div>
      </div>
      <button v-if="!marked" :disabled="!picks.every(Boolean)" @click="finish">提交两题</button>
    </template>
    <template v-else>
      <h3>{{task[0]}}</h3>
      <template v-if="skill===1">
        <p>先自己说完整，再听回放。可以直接开口，录音仅供本轮回听。</p>
        <button v-if="!submitted" class="secondary" :disabled="busy" @click="record()">{{recording?'停止录音':audio?'重新录音':'开始录音'}}</button>
        <audio v-if="audio && !recording" ref="recordedPlayer" :src="audio" controls aria-label="回听我的回答"/>
      </template>
      <template v-else>
        <textarea v-model="draft" lang="en" :readonly="submitted" rows="5" aria-label="独立写作答案" placeholder="请用英语完成这次任务"/>
        <small>{{count}} 词 · 至少 {{minimum}} 词 · 本次检验只记录自评结果</small>
      </template>
      <button v-if="!submitted" :disabled="busy || recording || (skill===3 && count<minimum)" @click="submitted=true">{{skill===1?'说好了':'写好了'}}，对照示范</button>
      <template v-else>
        <div class="explanation">
          <strong>一种参考表达</strong><p lang="en">{{task[3]}}</p>
          <p v-if="skill===3 && formatTip(draft)">{{formatTip(draft)}}</p>
        </div>
        <p>只勾选看示范前自己做到的部分。{{skill===1?'发音准确度由你回听判断。':'内容和语法由你自己核对。'}}</p>
        <label v-for="(criterion,i) in task.slice(1,3)" :key="criterion">
          <input v-model="met[i]" type="checkbox" :disabled="marked">{{criterion}}
        </label>
        <button v-if="!marked" @click="finish">记录自评 · {{score}} / 2</button>
      </template>
    </template>
    <div v-if="marked && check.result" role="status" class="outcome">
      <h3>{{self?'本次自评':'本次答对'}} {{score}} / 2</h3>
      <p v-if="previous">初测 {{previous.first}} / 2 · 上次 {{previous.score}} / 2</p>
      <p v-if="check.result.due">{{score===2?'两项都完成了。隔一周换题再试。':'先回看本阶段的薄弱点，明天换题再试。'}}复测日期 {{check.result.due}}</p>
      <p v-else>间隔一周后，两项仍能独立完成。继续下一阶段。</p>
    </div>
  </template>
  <p v-if="failure" role="alert">{{failure}}</p>
  <footer v-if="marked || previous && !check.due">
    <a :href="retry">{{life?'回练这项技能':'回看本阶段练习'}}</a>
    <a v-if="next" :href="next">{{nextLabel || '继续学习'}} →</a>
    <a v-else href="#stats">查看学习记录 →</a>
  </footer>
</section>
</template>
<style scoped>
.check-panel,.question{display:grid;gap:14px;line-height:1.7;grid-template-columns:minmax(0,1fr)}
.check-panel{background:#fff;border:1px solid var(--line);border-radius:18px;padding:clamp(16px,2vw,28px);overflow-wrap:anywhere}
header,footer,label{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header,footer{justify-content:space-between;color:var(--ink-skill)}
header span{background:var(--tint);border-radius:9px;padding:4px 9px;font-size:13px}
audio{width:100%;max-width:460px}
.question{gap:9px;border-top:1px solid var(--line);padding-top:14px}
.option{justify-content:flex-start;text-align:left;white-space:normal}
.option[aria-pressed=true]{background:var(--tint);color:var(--ink-skill);border-color:var(--ink-skill);opacity:1}
.passage,[lang=en]{font-size:18px;line-height:1.8}
.explanation,.outcome,.passage{background:var(--tint);padding:16px;border-radius:13px}
label input{width:19px;height:19px;accent-color:var(--ink-skill)}
small{color:var(--muted)}
</style>
