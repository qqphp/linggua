<script setup lang="ts">
import {computed} from 'vue'
import {drills} from '../path/progress'
import {skills} from '../path/units'
import type {PathState} from '../path/usePath'
import TaskIcon from '../daily/TaskIcon.vue'
import {sections} from './training'
import AssessmentPanel from './AssessmentPanel.vue'

const {path,stage,part}=defineProps<{path:PathState;stage?:string;part?:string}>()
const emit=defineEmits<{practice:[item:{skill:number;label:string}]}>()
const {stages}=path.journey
const selected=stages[Number(stage)-1] || stages.find(s=>s.due) ||
  stages.find(s=>s.count<4 && (s.life || s.ready || s.count)) || stages.filter(s=>s.count).at(-1)!
const block=computed(()=>path.journey.stages[stages.indexOf(selected)])
const skill=drills.indexOf(part || '')
const check=computed(()=>block.value.parts[skill])
const pending=computed(()=>{
  const parts=block.value.parts
  const due=parts.findIndex(c=>c.due)
  return due>=0?due:parts.findIndex(c=>!c.result)
})
const next=computed(()=>block.value.link+(pending.value<0?'':'/'+drills[pending.value]))
// Each row points the four skills back to the most relevant scene in that test form.
const reviewScenes=[
  [2,2,3,1],[3,3,3,2],[4,5,5,6],[6,6,4,5],
  [7,9,9,8],[9,7,9,9],[11,11,12,12],[12,12,11,11],
  [20,13,23,24],[19,18,21,21],[30,33,31,25],[32,35,36,27]
]
const practice=computed(()=>path.training.map((p,i)=>{
  const check=block.value.parts[i]
  if(selected.life && check.result && check.result.score<2){
    const form=check.stage*2+(check.result.attempts-1)%2
    return p.life[reviewScenes[form][i]-1]
  }
  const lessons=(selected.life?p.life:p.tasks).slice(selected.start,selected.end+1)
  return lessons.find(t=>!t.result?.independent) || lessons[0]
}))
const weakest=computed(()=>block.value.parts.findIndex(c=>c.result && c.result.score<2))
const dates=computed(()=>block.value.parts.map(c=>c.result?.due).filter(Boolean).sort())
if(skill>=0)emit('practice',{skill,label:'综合测评 · '+selected.title+' · '+skills[skill]})
</script>
<template>
<div class="evaluation">
  <div class="heading"><div><small>{{selected.life?'生活场景':'分级专项'}} · 第 {{stages.indexOf(selected)+1}} 站</small><h2>{{selected.title}}</h2></div>
    <strong>{{block.count===4?'最近成绩 '+block.score+' / 8':'已完成 '+block.count+' / 4 项'}}</strong>
  </div>
  <nav aria-label="选择测评阶段">
    <a v-for="(s,i) in path.journey.stages" :key="s.link" :href="s.link" :aria-current="selected.link===s.link?'page':undefined">
      <small>{{s.due?'到期复测':s.passed?'复测通过':'第 '+(i+1)+' 站'}}</small>{{s.title}}
    </a>
  </nav>
  <template v-if="skill<0">
    <section class="intro">
      <div v-if="pending>=0">
        <h3>{{block.due?'到时间了，换一套题试试':block.count?'接着完成剩余项目':'合上提示，试试能否独立完成'}}</h3>
        <p v-if="block.life">对应生活场景第 {{block.start+1}}–{{block.end+1}} 课。{{block.ready?'已练完这组场景。':'建议先练完这组场景，也可以提前试试。'}}</p>
        <p v-else>与本级听说读写的阶段检验共用成绩。{{block.ready?'本级四项练习已完成。':'每项有 '+(block.end-block.start+1)+' 组练习，也可以先测一测。'}}</p>
      </div>
      <div v-else>
        <h3>{{block.passed?'四项均已通过间隔复测':weakest>=0?'下一步，先巩固'+skills[weakest]:'四项都完成了，隔一周再试试'}}</h3>
        <p>初测 {{block.parts.reduce((sum,c)=>sum+(c.result?.first || 0),0)}} / 8 · 最近 {{block.score}} / 8 {{dates.length?' · 下次复测 '+dates[0]:''}}</p>
      </div>
      <a v-if="pending>=0" class="cta" :href="next">{{block.due?'复测':block.count?'继续':'开始'}}{{skills[pending]}} →</a>
      <a v-else-if="weakest>=0" class="cta" :href="practice[weakest].link">回练{{skills[weakest]}} →</a>
      <a v-else-if="path.journey.next" class="cta" :href="path.journey.next.link">继续跟学 →</a>
      <a v-else class="cta" href="#stats">查看学习记录 →</a>
    </section>
    <p><a :href="'#challenge/unseen/'+(stages.indexOf(selected)+1)">陌生材料测评 · 听辨与复述 →</a>　{{path.log.course?.['challenge/unseen/'+(stages.indexOf(selected)+1)]?.independent?'上次独立听辨完成':'单独记录，不计入四项成绩'}}</p>
    <div class="report">
      <article v-for="(c,i) in block.parts" :key="c.id">
        <TaskIcon :index="[0,1,3,4][i]"/>
        <div><h3>{{skills[i]}}</h3><small>{{i%2?'对照示范自评':'自动判题'}}</small></div>
        <div class="score"><b>{{c.result?'最近 '+c.result.score+' / 2':'未测'}}</b>
          <small v-if="c.result">初测 {{c.result.first}} / 2 · {{c.due?'今天复测':c.result.due?c.result.due+' 复测':'复测通过'}}</small>
        </div>
        <footer><a :href="practice[i].link">练习 · {{practice[i].lesson.title}}</a>
          <a :href="block.link+'/'+drills[i]">{{c.due?'去复测':c.result?'看成绩':'去测评'}} →</a></footer>
      </article>
    </div>
    <p>每项 2 分。未满分的项目隔天换题，满分的项目一周后再测。口语和写作由你按两条标准自评。成绩用于安排练习，不能作为等级证明。</p>
    <a v-if="path.journey.next && path.journey.next.link!==block.link" :href="path.journey.next.link">接着学 · {{path.journey.next.title}} →</a>
  </template>
  <template v-else>
    <a :href="block.link">← 返回四项报告</a>
    <AssessmentPanel :check="check" :path="path" :skill="skill" :next="next" :retry="practice[skill].link" :life="block.life"
      :next-label="pending>=0?'下一项 · '+skills[pending]:'查看四项报告'"
      :style="{'--ink-skill':sections[skill].color,'--tint':sections[skill].tint}"/>
  </template>
</div>
</template>
<style scoped>
.evaluation{max-width:1080px;margin:auto;padding:24px;display:grid;gap:18px;grid-template-columns:minmax(0,1fr);line-height:1.65}
.heading,.intro,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
h2{font-size:clamp(22px,3vw,30px)}
small,p{color:var(--muted)}
a{text-decoration:none}a:hover{text-decoration:underline}a,.heading strong{color:#08734f;font-weight:700}
nav,.report{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
nav a{display:flex;align-items:center;gap:10px}
nav a,article,.intro{padding:14px;background:#fff;border:1px solid var(--line);border-radius:14px}
nav a{font-size:14px;color:inherit}
nav small,.score small{display:block;font-weight:500}
nav [aria-current],nav a:hover{background:#e4f8ef;border-color:#11805a;color:#066541}
.intro{padding:24px;background:#104c40;color:#fff}
.intro p{color:#d3ece4}
.cta{background:#ebfff3;padding:9px 17px;border-radius:9px;color:#06543d}
.report{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
article{display:grid;align-items:center;grid-template-columns:48px 1fr auto;gap:12px;padding:20px}
article>:first-child{width:46px;height:46px}
.score{text-align:right}
footer{grid-column:1/-1;border-top:1px solid var(--line);padding-top:12px;font-size:14px}
footer a:first-child{font-weight:500;color:var(--muted)}
@media(max-width:1100px){nav a{display:block}.report{grid-template-columns:1fr}}
@media(max-width:640px){.evaluation{padding:14px;gap:12px}nav{gap:5px}nav a{padding:7px 4px;font-size:12px;text-align:center}article{padding:10px}.intro{padding:16px}article{gap:6px}.score small{max-width:134px}}
</style>
