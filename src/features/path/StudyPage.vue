<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import Glyph from '../../components/Glyph.vue'
import Exercise from './Exercise.vue'
import WritingProject from './WritingProject.vue'
import {skills,topics,units,unitSize} from './units'
import type {PathState} from './usePath'
import {taskId} from './progress'

const props=defineProps<{path:PathState;section:string}>()
const emit=defineEmits<{save:[en:string,zh:string,source:string];practice:[item:{skill:number;label:string}|undefined]}>()
const review=props.section==='review'
const index=topics.findIndex(t=>t.id===props.section)
const topic=topics[index]
const unit=Math.floor(index/unitSize)
const checkpoint=!!topic && (index+1)%unitSize===0
const stage=props.path.plan.stages[index]
const replay=stage===skills.length
const invalid=!review && (!topic || (props.path.current && index>props.path.plan.current))
if(invalid)location.replace('#home')
const queue=review?props.path.plan.due.slice(0,4):skills.map((_,skill)=>({topic,skill}))
const step=ref(review?0:stage && !replay?stage:checkpoint?0:-1)
const task=computed(()=>queue[Math.max(0,step.value)])
const results=ref<{label:string;independent:boolean}[]>([])
const finished=computed(()=>step.value>=queue.length)
const answerId=computed(()=>taskId(task.value.topic,task.value.skill))
const assisted=computed(()=>!replay && !!props.path.log.assisted[answerId.value])
const nextLink=computed(()=>review && props.path.start==='#study/review'?'#home':props.path.start)
const nextLabel=computed(()=>{
  if(nextLink.value==='#home')return '回首页继续复习'
  if(nextLink.value==='#study/review')return '开始复习'
  if(props.path.current)return '下一课 · '+props.path.current.title
  if(props.path.practice.remaining.length)return '进入情境应用'
  return nextLink.value==='#stats'?'查看学习记录':'继续专项练习'
})
watch(step,()=>{
  if(invalid || (finished.value && !checkpoint)){emit('practice',undefined);return}
  const {topic,skill}=task.value || queue[skills.length-1]
  const name=finished.value?'自由写作':step.value===-1?'预习':skills[skill]
  emit('practice',{skill,label:topic.title+' · '+name+(review?'复习':'')})
},{immediate:true})
function hint(){
  if(!replay)props.path.submit(task.value.topic,task.value.skill,'hint',review?'review':'lesson')
}
function advance(independent:boolean){
  if(step.value>=0){
    const {topic,skill}=task.value
    if(!replay && !props.path.submit(topic,skill,independent?'pass':'helped',review?'review':'lesson'))return
    results.value.push({label:(review?topic.title+' · ':'')+skills[skill],independent})
  }
  step.value++
  window.scrollTo(0,0)
}
</script>
<template>
<div v-if="!invalid" class="session">
  <div class="crumb"><a href="#home"><Glyph name="back"/> 学习路线</a>
    <span>{{review?'间隔复习':units[unit].name+' · 第 '+(index+1)+' 课'}}{{replay?' · 重练':''}}</span>
  </div>
  <template v-if="!finished">
    <div class="rail">
      <div v-for="(item,i) in queue" :key="i" :class="{active:i===step,done:i<step}">
        <Glyph name="tick" v-if="i<step"/><template v-else>{{i+1}}　</template>{{skills[item.skill]}}
      </div>
    </div>
    <section class="sheet">
      <p class="tag" v-if="review || checkpoint">{{review?task.topic.title:'单元综合练习'}} · 先试着独立完成</p>
      <Exercise :key="step" :topic="task.topic" :skill="step===-1?-1:task.skill" :assisted="assisted" :last="step===queue.length-1"
        @save="(en,zh,title)=>emit('save',en,zh,title)" @next="advance" @hint="hint"/>
    </section>
    <p class="note">口语由你自评。查看提示或答错后再完成，会记录为需要帮助。{{replay?'重练不会改写原记录。':''}}</p>
  </template>
  <section class="sheet recap" v-else>
    <Glyph name="sprout"/>
    <h2>{{review?queue.length?'本轮复习完成':'目前没有到期题':replay?'重练完成':checkpoint?'单元综合练习完成':'学完了这一课'}}</h2>
    <p v-if="!review">{{units[unit].goal}} · {{topic.title}}</p>
    <template v-if="!review && !replay">
      <div v-for="(name,i) in skills" :key="name">
        <b>{{name}}{{i===1?'（自评）':''}}</b>
        <span>{{path.log.results[taskId(topic,i)]?.first?'独立完成':'需要帮助'}}</span>
      </div>
    </template>
    <template v-else>
      <div v-for="item in results" :key="item.label"><b>{{item.label}}</b><span>{{item.independent?'独立完成':'需要帮助'}}</span></div>
    </template>
    <WritingProject v-if="checkpoint && !review" :index="unit"/>
    <p v-if="replay">本次仅作巩固，原成绩与复习日期保持不变。</p>
    <p v-else-if="path.plan.due.length">还有 {{path.plan.due.length}} 项到期练习，回首页可以接着复习。</p>
    <p v-else-if="path.plan.nextDate">下次复习在 {{path.plan.nextDate}}，再试试不看提示能否完成。</p>
    <p v-if="!path.current">{{path.practice.remaining.length?'入门主课已完成。接下来把学过的表达用到新对话和短文里。':'入门和情境应用都已完成。接下来继续专项练习。'}}</p>
    <a class="start-btn" :href="nextLink">{{nextLabel}} <Glyph name="next"/></a>
    <a v-if="nextLink!=='#home'" href="#home">回到首页</a>
    <a v-else-if="path.current" :href="path.resume">开始新课 · {{path.current.title}}</a>
  </section>
</div>
</template>
<style scoped>
.session{max-width:760px;margin:12px auto 48px}
.crumb,.rail,.recap div{display:flex;justify-content:space-between;align-items:center;gap:12px;color:var(--muted)}
a{text-decoration:none;font-weight:600}
.rail{margin:26px 0 18px}
.rail div{flex:1;text-align:center;border-bottom:5px solid #e2eae7;padding-bottom:10px;font-size:16px;font-weight:600}
.rail .active,.rail .done{color:#09704e;border-color:#82d9b1}
.rail .active{border-color:#079262}
.sheet{background:#fff;border-radius:22px;border:1px solid var(--line);padding:clamp(18px,3vw,38px);box-shadow:0 7px 28px #294b3a06}
.tag{margin-bottom:15px}
.note{text-align:center;color:var(--muted);font-size:13px;margin-top:16px}
.recap{margin:26px auto;text-align:center;display:flex;align-items:center;flex-direction:column;gap:14px}
.recap>svg{width:64px;height:64px}
.recap h2{font-size:26px}
.recap div{width:min(100%,440px);padding:12px;border-bottom:1px solid var(--line);color:var(--ink)}
.recap span{flex:none;color:#087953}
.recap p{color:var(--muted)}
.recap .start-btn{margin:10px 0}
@media(max-width:540px){.rail{gap:5px;margin:20px 0 12px}.rail div{font-size:14px}.session{margin-top:2px}.crumb{font-size:13px}}
</style>
