<script setup lang="ts">
import {computed,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import TaskIcon from '../daily/TaskIcon.vue'
import {skills,topics,units,unitSize} from './units'
import type {PathState} from './usePath'
const props=defineProps<{path:PathState}>()
const p=computed(()=>props.path.plan)
const open=ref<number>()
const active=computed(()=>open.value??(p.value.current<0?units.length-1:Math.floor(p.value.current/unitSize)))
const hints=['听音辨意','开口回应','读懂短文','动手写句']
</script>
<template>
<section class="skills">
  <div class="heading"><h2>{{path.current?'本课四步':'四项练习'}}</h2><a href="#stats">查看学习表现 <Glyph name="next"/></a></div>
  <div class="steps">
    <component v-for="(skill,i) in skills" :key="skill" :is="i===p.stages[p.current]?'a':'div'"
      :href="i===p.stages[p.current]?path.resume:undefined" class="tile" :class="{now:i===p.stages[p.current]}">
      <TaskIcon :index="[0,1,3,4][i]"/>
      <div><h3>{{skill}}</h3><small>{{hints[i]}}</small></div>
      <Glyph v-if="!path.current || i<p.stages[p.current]" name="tick"/>
      <Glyph v-else-if="i===p.stages[p.current]" name="next"/>
      <small v-else>0{{i+1}}</small>
    </component>
  </div>
</section>
<section class="map">
  <div class="heading"><h2>零基础路线</h2><small>已学 {{p.completed}} / {{topics.length}} 课</small></div>
  <div class="tile">
    <div v-for="(unit,i) in units" :key="unit.name" class="unit">
      <button :aria-expanded="active===i" @click="open=active===i?-1:i">
        <b>0{{i+1}}</b>
        <span>{{unit.name}}<small>{{unit.goal}}</small></span>
        <small>{{p.stages.slice(i*unitSize,(i+1)*unitSize).filter(n=>n===4).length}} / {{unitSize}}</small>
        <Glyph name="next"/>
      </button>
      <div v-if="active===i" class="topics">
        <template v-for="(topic,j) in topics" :key="topic.id">
          <component :is="j>p.current && path.current?'div':'a'" v-if="Math.floor(j/unitSize)===i"
            :href="j>p.current && path.current?undefined:'#study/'+topic.id" :class="{current:j===p.current}">
            <span>{{String(j+1).padStart(2,'0')}}</span>{{topic.title}} <em v-if="(j+1)%unitSize===0">综合</em>
            <small v-if="j===p.current">{{p.stages[j]?'继续':'开始'}} <Glyph name="next"/></small>
            <small v-else-if="p.stages[j]===4">重练 <Glyph name="tick"/></small>
            <Glyph v-else name="lock"/>
          </component>
        </template>
      </div>
    </div>
  </div>
</section>
<aside class="side">
  <div class="heading"><h2>到期复习</h2><small>{{p.due.length}} 项</small></div>
  <div class="tile review">
    <template v-if="p.due.length">
      <h3>{{p.due[0].topic.title}} · {{skills[p.due[0].skill]}}</h3>
      <p>{{p.due[0].result.independent?'到了回忆的时间。':'上次需要帮助，这次试试独立完成。'}}</p>
      <a href="#study/review">复习 {{Math.min(4,p.due.length)}} 项 <Glyph name="next"/></a>
    </template>
    <template v-else>
      <h3>{{p.nextDate?'下次复习 · '+p.nextDate.slice(5).replace('-',' 月 ')+' 日':p.completed?'暂无到期任务':'学完，明天再试一次'}}</h3>
      <p>先凭记忆作答。独立完成后逐步拉长间隔，借助提示的题明天再练。</p>
    </template>
  </div>
  <div class="heading"><h2>课外练习</h2></div>
  <div class="tile extras">
    <a href="#sounds"><Glyph name="sound"/>听真人发音 <Glyph name="next"/></a>
    <a href="#clips"><Glyph name="play"/>每日视频课 <Glyph name="next"/></a>
    <a href="#reading"><Glyph name="save"/>分级阅读 <Glyph name="next"/></a>
    <a href="#translation"><Glyph name="back"/>翻译与回译 <Glyph name="next"/></a>
  </div>
  <small>主课进度保存在当前浏览器中。</small>
</aside>
</template>
<style scoped>
.skills{grid-column:1/-1}
.heading,.steps .tile,.unit button,.topics>*,.extras a,.review a,.heading a{display:flex;align-items:center}
.heading{justify-content:space-between;margin-bottom:13px}
.heading h2{font-size:20px}
a{text-decoration:none;font-weight:600}
.heading a,.review a{gap:4px}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.tile{background:white;border:1px solid var(--line);border-radius:18px;overflow:hidden}
.steps .tile{gap:13px;padding:18px;color:var(--ink)}
.steps .tile.now{border-color:#40bd91;box-shadow:0 3px 0 #caefdf}
.steps a:hover,.extras a:hover,.unit button:hover,.topics a:hover{background:#f3fcf8}
.steps .tile>svg:first-child{width:50px}
.steps .tile>:last-child,.topics>*>:last-child,.extras a svg:last-child{margin-left:auto}
.steps .tile>svg:last-child,.topics small{color:#088054}
.steps h3{font-size:17px;margin-bottom:2px}
.steps .tile>small{color:#97a7a2}
.unit+.unit,.extras a+a{border-top:1px solid var(--line)}
.unit button{width:100%;text-align:left;padding:18px 22px;background:#fff;gap:14px;color:var(--ink);justify-content:flex-start;font-size:16px}
.unit b{background:#eef4f1;color:#49635a;border-radius:12px;padding:10px 12px}
.unit button[aria-expanded=true] b{background:#e1f8eb;color:#078351}
.unit button[aria-expanded=true] svg{transform:rotate(90deg)}
.unit button small{display:block;font-weight:400;margin-top:4px}
.unit button>small{margin-left:auto;white-space:nowrap}
.topics{padding:0 18px 14px}
.topics>*{gap:14px;padding:10px 15px;color:#768681;border-radius:10px}
.topics a{color:var(--ink)}
.topics .current{background:#e8f9f0;color:#06774e}
.topics span{font-size:12px;font-variant-numeric:tabular-nums}
.topics em{font-size:11px;font-style:normal;background:#fff2d8;color:#91600d;padding:1px 6px;border-radius:6px}
.side .tile{margin-bottom:22px}
.review{padding:24px;background:#fffaec;border-color:#f6e9c8}
.review h3{font-size:17px;color:#6d4815}
.review p{color:#755e3e;margin-top:8px}
.review a{margin-top:14px}
.extras a{padding:15px 20px;gap:12px;color:#28463e}
.extras svg{color:#18825d}
@media(max-width:1100px){
  .steps .tile{gap:9px;padding:13px}
  .steps .tile>svg:first-child{width:40px}
}
@media(min-width:701px) and (max-width:1040px){
  .map,.side{grid-column:1/-1}
}
@media(max-width:940px){
  .steps{grid-template-columns:repeat(2,1fr);gap:10px}
}
@media(max-width:700px){
  .skills{order:1}.map{order:2}.side{order:3}
  .heading h2{font-size:18px}
  .steps .tile{padding:12px 9px;gap:7px;border-radius:14px}
  .steps h3{font-size:15px}
  .steps small{font-size:12px}
  .steps .tile>svg:first-child{width:35px}
  .unit button{gap:9px;padding:15px 11px;font-size:15px}
  .unit b{padding:8px}
  .topics{padding:0 6px 8px}
  .topics>*{gap:7px;padding:10px}
}
@media(max-width:370px){.steps .tile>:last-child{display:none}}
</style>
