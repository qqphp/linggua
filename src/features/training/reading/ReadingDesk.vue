<script setup lang="ts">
import {computed,nextTick,ref} from 'vue'
import Glyph from '../../../components/Glyph.vue'
import type {TrainingLesson} from '../training'
import {prepareReading} from './prompts'

const {lesson}=defineProps<{lesson:TrainingLesson}>()
const emit=defineEmits<{complete:[independent:boolean];hint:[];save:[en:string,zh:string,source:string,sentence:string]}>()
const {lines,evidence,tasks}=prepareReading(lesson)
for(const i of [0,2])if(Math.random()<.5)tasks[i].options.reverse()
const step=ref(0)
const task=computed(()=>tasks[step.value])
const heading=ref<HTMLElement>()
const choice=ref('')
const passed=computed(()=>choice.value===task.value.answer)
const done=computed(()=>passed.value && step.value===tasks.length-1)
const translated=ref(false)
const assisted=ref(false)
const selected=ref<{word:string;meaning:string;sentence:string}>()
function help(){
  if(done.value || assisted.value)return
  assisted.value=true
  emit('hint')
}
function lookup(term:{word:string;meaning:string},sentence:string){
  help()
  selected.value={...term,sentence}
}
function check(value:string){
  if(passed.value)return
  choice.value=value
  if(!passed.value)help()
  if(done.value)emit('complete',!assisted.value)
}
async function advance(){
  step.value++
  choice.value=''
  selected.value=undefined
  translated.value=false
  await nextTick()
  heading.value?.focus()
}
</script>
<template>
<section class="reading-desk">
  <ol aria-label="精读步骤">
    <li v-for="(t,i) in tasks" :key="t.name" :aria-current="step===i && !done?'step':undefined">
      <Glyph v-if="step>i || step===i && passed" name="tick"/><b v-else>{{i+1}}</b>{{t.name}}
    </li>
  </ol>
  <h2 ref="heading" tabindex="-1">{{task.question}}</h2>
  <div class="passage">
    <div v-for="(line,i) in lines" :key="i" class="sentence" :class="{evidence:step===1 && passed && i===evidence}">
      <span class="number">{{i+1}}</span>
      <div>
        <p lang="en"><template v-for="({part,term},j) in line.parts" :key="j"><button v-if="term" :aria-pressed="selected?.word===term.word && selected.sentence===line.text" @click="lookup(term,line.text)">{{part}}</button><template v-else>{{part}}</template></template></p>
        <p v-if="translated && line.translation" class="translation">{{line.translation}}</p>
        <div v-if="selected?.sentence===line.text" class="definition" role="status">
          <b lang="en">{{selected.word}}</b> {{selected.meaning}}
          <button class="plain" @click="emit('save',selected.word,selected.meaning,lesson.title,selected.sentence)"><Glyph name="save"/> 收藏到单词本</button>
        </div>
      </div>
    </div>
    <p v-if="translated && !lines[0].translation" class="translation">{{lesson.zh}}</p>
    <div class="support">
      <span>{{done?'可以自由查词和收藏':assisted?'已使用帮助，试着再读一次':'点下划线查词，查词或翻译会记为使用帮助'}}</span>
      <button class="plain" :aria-expanded="translated" @click="translated=!translated;help()">{{translated?'收起译文':'对照译文'}}</button>
    </div>
  </div>
  <div class="options" :class="{locate:step===1}">
    <button v-for="(option,i) in task.options" :key="option" class="secondary"
      :class="{right:choice===option && passed,wrong:choice===option && !passed}" :disabled="passed" @click="check(option)">
      <b v-if="step!==1">{{i?'B':'A'}}</b>{{option}}
    </button>
  </div>
  <p v-if="choice && !passed" class="retry" role="alert">再试一次。{{task.why}}</p>
  <div v-if="passed" class="feedback" role="status">
    <p><Glyph name="tick"/> {{step===1?'找到了！':'答对了！'}}{{task.why}}</p>
    <button v-if="!done" @click="advance">继续 · {{tasks[step+1].name}} <Glyph name="next"/></button>
  </div>
</section>
</template>
<style scoped>
.reading-desk{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;padding:clamp(16px,3vw,28px);border:1px solid var(--line);border-radius:18px;background:#fff;overflow-wrap:anywhere;font-size:15px}
ol,li,.definition,.support,button{display:flex;align-items:center;gap:8px}
ol{margin:0;padding:0;list-style:none;color:#60766f;font-size:14px;font-weight:600}
li{flex:1;padding-bottom:11px;border-bottom:3px solid var(--line)}
li[aria-current]{color:#09684e;border-color:#46c596}
li b,li svg,.number,.options b{display:grid;place-items:center;flex:none;border-radius:50%;width:22px;height:22px;background:#eff5f3;font-size:13px}
li svg{padding:4px;color:#08744e;background:#ddf8eb}
li[aria-current] b,.evidence .number{color:white;background:#09815d}
h2{font-size:clamp(18px,2vw,23px);scroll-margin-top:110px;outline:none}
.passage{background:#f1faf6;border-radius:14px;padding:16px 18px 10px}
.sentence{display:grid;grid-template-columns:22px minmax(0,1fr);gap:12px}
.sentence+.sentence{margin-top:10px}
.number{margin-top:5px;background:#daefe6;color:#2d6d57;font-weight:600}
p[lang]{font-size:clamp(18px,2vw,21px);line-height:1.75;color:#193a32}
p[lang] button{display:inline;font:inherit;min-height:0;padding:0;color:#076247;background:none;border:0;border-radius:4px;text-decoration:underline dotted #559e85;text-underline-offset:5px}
p[lang] button:hover,p[lang] button[aria-pressed=true]{background:#c3f0dc;color:#054934}
.translation{font-size:15px;color:#4c6a61;margin-top:6px}
.definition,.support{flex-wrap:wrap;gap:4px 8px;margin-top:12px}
.definition{background:#fff;padding:8px 12px;border-radius:10px}
.definition b{font-size:17px;color:#076247}
.support{border-top:1px solid #d5ebe1;padding-top:8px;font-size:13px;color:#4c6a61}
.plain{margin-left:auto;flex:none}
.options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.options.locate{grid-template-columns:repeat(auto-fit,minmax(75px,1fr))}
.options button{justify-content:flex-start;min-height:50px;padding:12px 14px;text-align:left;font-size:15px;font-weight:550}
.locate button{justify-content:center;padding:9px}
.options .right{border-color:#61c6a1;color:#076247;background:#e7faf1;opacity:1}
.options .wrong,.retry{background:#fff5e7;color:#914114}
.feedback{display:grid;justify-items:end;gap:14px;color:#076247}
.feedback p,.retry{width:100%;padding:12px 15px;border-radius:12px}
.feedback p{background:#ecf9f2}
.feedback button{min-height:43px;background:#098257;border-radius:12px;padding:11px 18px}
@media(max-width:540px){
  .reading-desk{gap:14px}
  ol,li{gap:4px;font-size:12px}
  li b,li svg{width:18px;height:18px;font-size:11px}
  .passage{padding:12px 12px 8px}
  .sentence{gap:7px}
  .support span{flex:1}
  .options{grid-template-columns:minmax(0,1fr)}
  .feedback button{width:100%}
}
</style>
