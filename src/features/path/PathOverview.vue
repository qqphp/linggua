<script setup lang="ts">
import {computed,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import TaskIcon from '../daily/TaskIcon.vue'
import Cafe from './Cafe.vue'
import {skills,topics,units,unitSize} from './units'
import {drillLink,drills,taskId} from './progress'
import type {PathState} from './usePath'

const {path}=defineProps<{path:PathState}>()
const review=computed(()=>path.start==='#study/review')
const next=computed(()=>path.practice.retry[0] || path.practice.remaining[0])
const complete=computed(()=>path.start==='#stats')
const graduated=computed(()=>!path.current && !next.value && !review.value)
const topic=computed(()=>review.value?path.plan.due[0].topic:path.current || next.value?.topic || topics[0])
const index=computed(()=>topics.findIndex(t=>t.id===topic.value.id))
const unit=computed(()=>Math.floor(index.value/unitSize))
const stage=computed(()=>path.plan.stages[index.value])
const title=computed(()=>review.value?'回忆一下 · '+topic.value.title:graduated.value?path.recommended?.lesson.title || '本轮学习完成':topic.value.title)
const journey=computed(()=>path.journey)
const cue=computed(()=>{
  const step=journey.value.next
  if(!step)return '跟学已完成。查看各项表现，按复测日期回来再试。'
  if(step.retry)return '上次用了提示或到了复测时间。今天再独立试一次。'
  if(step.link.startsWith('#evaluate'))return '换一组材料，看看自己听得懂、说得出、读得懂、写得出多少。'
  if(step.link.startsWith('#sounds'))return '先跟着读音拼单词，再用同一个生活场景练听、说、读、写。'
  return '每次只练一步，完成后会自动推荐下一项。'
})
const action=computed(()=>review.value?'开始复习':!path.current?next.value?'继续情境应用':complete.value?'查看学习记录':'继续专项练习':stage.value?'继续学习':index.value?'开始新课':'开始第一课')
const open=ref<number>()
const phase=ref<number>()
const applied=computed(()=>(phase.value??(path.current?0:1))===1)
const active=computed(()=>open.value??(graduated.value?units.length-1:unit.value))
const counts=computed(()=>applied.value?path.practice.stages:path.plan.stages)
const total=skills.length
const completed=computed(()=>applied.value?path.practice.completed:path.plan.completed)
function link(i:number){
  const item=topics[i]
  if(!applied.value)return path.current && i>path.plan.current?undefined:'#study/'+item.id
  const skill=[...path.practice.retry,...path.practice.remaining].find(t=>t.topic.id===item.id)?.skill??0
  return drillLink(item,skill)
}
</script>
<template>
<div class="road">
  <section class="hero">
    <Cafe :word="['Hello!','Coffee?','Hi!','See you!'][unit]"/>
    <div class="copy">
      <div class="level"><Glyph name="sprout"/> 从零基础到 A2 <i/> 日常生活交流</div>
      <h2 v-if="journey.next">{{journey.next.mode}}<span> · </span>{{journey.next.name}}</h2>
      <h2 v-else>完成 A2 跟学</h2>
      <p>{{cue}}</p>
      <div class="hero-actions">
        <a class="start-btn" :href="journey.next?.link || '#evaluate'"><Glyph name="play"/>{{!journey.next?'查看测评':journey.next.retry?'去复习':journey.done?'继续跟学':'从零跟学'}}</a>
        <span>已完成 {{journey.done}} / {{journey.steps.length}} 步</span>
      </div>
    </div>
  </section>
  <div class="journey">
    <span><b>{{review?'入门课复习':'补充练习 · '+(graduated?'专项练习':path.current?'零基础入门':'情境应用')}}</b>{{title}}</span>
    <a :href="path.start">{{action}} <Glyph name="next"/></a>
  </div>
  <div class="columns">
    <section class="map">
      <div class="heading"><h2>补充练习目录</h2><small>完成 {{completed}} / {{topics.length}} {{applied?'组':'课'}}</small></div>
      <div class="paper">
        <div class="phases">
          <button v-for="(name,i) in ['零基础入门','情境应用']" :key="name" :aria-pressed="applied===(i===1)" @click="phase=i;open=undefined">0{{i+1}}　{{name}}</button>
        </div>
        <div v-for="(group,i) in units" :key="group.name" class="unit">
          <button :aria-expanded="active===i" @click="open=active===i?-1:i">
            <b>0{{i+1}}</b>
            <span>{{group.name}}<small>{{group.goal}}</small></span>
            <small>{{counts.slice(i*unitSize,(i+1)*unitSize).filter(n=>n===total).length}} / {{unitSize}}</small>
            <Glyph name="next"/>
          </button>
          <div v-if="active===i" class="topics">
            <template v-for="(item,j) in topics" :key="item.id">
              <component v-if="Math.floor(j/unitSize)===i" :is="link(j)?'a':'div'" :href="link(j)" :class="{now:!graduated && j===index && applied===!path.current}">
                <span>{{String(j+1).padStart(2,'0')}}</span>{{item.title}} <em v-if="!applied && (j+1)%unitSize===0">综合</em>
                <small v-if="counts[j]===total">重练 <Glyph name="tick"/></small>
                <Glyph v-else-if="!link(j)" name="lock"/>
                <small v-else>{{counts[j]?counts[j]+' / '+total:'开始'}} <Glyph name="next"/></small>
              </component>
            </template>
          </div>
        </div>
      </div>
    </section>
    <aside>
      <div class="heading"><h2>{{review?'这次复习':graduated?'练习回顾':'入门课练习'}}</h2><a href="#stats">查看学习表现 <Glyph name="next"/></a></div>
      <div v-if="graduated" class="paper side">
        <a v-for="(name,i) in skills" :key="name" :href="'#practice/'+drills[i]" class="row">
          <TaskIcon :index="[0,1,3,4][i]"/><b>{{name}}</b>{{path.practice.counts[i]}} 组已完成 <Glyph name="next"/>
        </a>
      </div>
      <div v-else class="paper side">
        <p v-if="!review && !path.current">接下来练{{skills[next.skill]}}。先不看答案，试试能否自己完成。</p>
        <p v-else>{{review?'上次需要帮助的题会优先出现，答对后逐步拉长复习间隔。':'先听本课的示范音频，再试着自己说一遍。'}}</p>
        <template v-if="review">
          <a v-for="task in path.plan.due.slice(0,4)" :key="task.id" href="#study/review" class="row">
            <TaskIcon :index="[0,1,3,4][task.skill]"/><b>{{skills[task.skill]}}</b>{{task.topic.title}}
          </a>
        </template>
        <template v-else>
          <component v-for="(name,i) in skills" :is="!path.current || i===stage?'a':'div'" :key="name" class="row"
            :href="path.current?i===stage?path.start:undefined:drillLink(topic,i)">
            <TaskIcon :index="[0,1,3,4][i]"/><b>{{name}}</b>
            <span>{{['听音辨意','开口回应','读懂短文','动手写句'][i]}}</span>
            <Glyph v-if="path.current?i<stage:path.log.practice?.[taskId(topic,i)]!==undefined" name="tick"/>
            <Glyph v-else-if="!path.current || i===stage" name="next"/>
          </component>
        </template>
      </div>
      <p v-if="path.practice.retry.length" class="note"><a :href="drillLink(path.practice.retry[0].topic,path.practice.retry[0].skill)">再练上次需要帮助的 {{path.practice.retry.length}} 项专项题 <Glyph name="next"/></a></p>
      <p class="note">{{path.plan.due.length?path.plan.due.length+' 项到期复习':path.plan.nextDate?'下次复习 · '+path.plan.nextDate:'课后自动安排复习，先练需要帮助的题。'}}</p>
      <small>课程进度保存在当前浏览器中。</small>
    </aside>
  </div>
</div>
</template>
<style scoped>
.journey,.journey span,.journey a{display:flex;align-items:center;gap:14px}
.journey{justify-content:space-between;margin-top:14px;padding:15px 20px;background:#fff;border:1px solid #cbe7db;border-radius:16px;color:#244439;text-decoration:none;font-size:15px}
.journey b,.journey a{color:#08734f}
.journey a{white-space:nowrap;gap:5px;font-weight:700}
.journey:hover{background:#effbf5}
@media(max-width:700px){.journey{padding:12px;font-size:13px}.journey span{align-items:flex-start;flex-direction:column;gap:3px}}

.road{max-width:1190px;margin:auto}
a{text-decoration:none;font-weight:600}
.hero{display:flex;position:relative;overflow:hidden;align-items:center;border-radius:25px;background:linear-gradient(110deg,#dff8ec,#d7f5eb 52%,#abe7f4);min-height:250px}
.copy{padding:32px 0 34px clamp(24px,3.1vw,50px);position:relative;width:51%}
.level,.hero-actions,.hero-actions span,.heading,.unit button,.topics>*,.row,.heading a{display:flex;align-items:center}
.level,.hero-actions span{gap:9px;font-size:14px;font-weight:600;color:#21664d}
.level i,.hero-actions i{width:4px;height:4px;border-radius:50%;background:#6eb79d}
.copy h2{font-size:clamp(30px,2.8vw,44px);font-weight:800;line-height:1.3;letter-spacing:-.04em;color:#103d33;margin:12px 0 8px;text-wrap:balance}
.copy p{font-size:16px;color:#385f52;text-wrap:pretty}
.hero-actions{gap:22px;margin-top:23px;flex-wrap:wrap}
.hero-actions span{color:#43685f;font-weight:500}
.columns{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(300px,1fr);gap:26px;margin-top:28px}
.heading{justify-content:space-between;margin-bottom:14px;gap:8px}
.heading h2{font-size:21px}
.heading a{font-size:13px;gap:4px}
.paper{background:#fff;border:1px solid #dfeae5;border-radius:19px;overflow:hidden;box-shadow:0 3px 10px #23473603}
.phases{display:flex;background:#f0f5f3;border-radius:13px;margin:18px 20px 0;padding:4px;gap:5px}
.phases button{background:none;color:#5b7168;flex:1;font-size:15px}
.phases [aria-pressed=true]{background:white;box-shadow:0 2px 6px #385e501a;color:#087952}
.unit+.unit{border-top:1px solid var(--line)}
.unit button{width:100%;text-align:left;padding:20px 22px;background:#fff;gap:14px;color:var(--ink);justify-content:flex-start;font-size:17px}
.unit b{background:#eef4f1;color:#49635a;border-radius:13px;padding:11px 13px}
.unit button[aria-expanded=true] b{background:#e1f8eb;color:#078351}
.unit button[aria-expanded=true] svg{transform:rotate(90deg)}
.unit button small{display:block;font-weight:400;margin-top:4px}
.unit button>small{margin-left:auto;white-space:nowrap}
.topics{padding:0 18px 14px}
.topics>*{gap:14px;padding:12px 16px;color:#758782;border-radius:12px;font-size:15px}
.topics a{color:var(--ink)}
.topics .now{background:#e5f8ef;color:#03784f}
.topics span{font-size:13px;font-variant-numeric:tabular-nums}
.topics em{font-size:11px;font-style:normal;background:#fff2d8;color:#91600d;padding:1px 6px;border-radius:6px}
.topics>*>:last-child,.row>:last-child:is(svg){margin-left:auto}
.topics small,.row svg:last-child{color:#088054}
.side{padding:17px}
.row{gap:13px;color:#5b716a;padding:8px;font-size:14px;border-radius:12px}
.row svg:first-child{width:36px;flex:none}
.row b{font-size:15px;color:var(--ink)}
a.row:hover,.topics a:hover,.unit button:hover{background:#f3fcf8}
.note{margin:16px 0 4px;font-size:14px;color:#366459}
@media(max-width:1240px){.hero .cafe{height:auto;width:58%;max-height:100%}.hero{min-height:220px}.copy{padding:25px;width:53%}.columns{gap:18px}.copy h2{font-size:31px}}
@media(min-width:701px) and (max-width:1020px){.columns{grid-template-columns:1fr}.hero .cafe{width:62%;right:-5%}.hero-actions span{display:none}.side{display:grid;grid-template-columns:1fr 1fr;column-gap:16px}.side p{grid-column:1/-1}}
@media(max-width:700px){
  .columns{grid-template-columns:minmax(0,1fr);margin-top:18px}
  aside{grid-row:1}
  .hero{align-items:flex-start;border-radius:18px;min-height:198px}
  .hero .cafe{width:68%;right:-12%}
  .copy{padding:21px 0 22px 17px;width:54%}
  .copy h2{font-size:clamp(21px,5.6vw,28px);margin:10px 0 6px}
  .copy p{font-size:13px}
  .copy h2 span{font-size:0;display:block}
  .hero-actions{margin-top:14px}
  .hero-actions span{display:none}
  .hero-actions .start-btn{font-size:14px;padding:8px 15px;min-height:40px}
  .level{font-size:12px;gap:4px;white-space:nowrap;width:max-content}
  .heading h2{font-size:18px}
  .heading{margin-bottom:10px}
  .phases{margin:12px 12px 0}
  .phases button{padding:7px 4px;font-size:13px}
  .unit button{gap:9px;padding:15px 11px;font-size:15px}
  .unit b{padding:8px}
  .topics{padding:0 6px 8px}
  .topics>*{gap:7px;padding:10px;font-size:14px}
}
</style>
