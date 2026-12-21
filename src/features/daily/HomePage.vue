<script setup lang="ts">
import {computed,ref} from 'vue'
import type {Video} from '../../api'
import Glyph from '../../components/Glyph.vue'
import Meadow from './Meadow.vue'
import TaskIcon from './TaskIcon.vue'
import PathOverview from '../path/PathOverview.vue'
import {topics,units,unitSize} from '../path/units'
import {lessons,tasks} from './course'
import type {Daily} from './useDaily'
import {useClip} from './useClip'
const props=defineProps<{daily:Daily;videos:Video[];stamp:(s:number)=>string;clips:boolean}>()
defineEmits<{save:[en:string,zh:string]}>()
const d=computed(()=>props.daily)
const phrase=computed(()=>d.value.lesson.lines[0])
const source=computed(()=>props.videos.some(v=>v.id===d.value.lesson.video)?'/api/video/'+d.value.lesson.video+'/media':'')
const {player,playing,play,stop,spoken,mediaError,error}=useClip(source,phrase)
const videos=computed(()=>[...props.videos].sort((a,b)=>a.demo-b.demo).slice(0,3))
const missing=ref<string[]>([])
const start=computed(()=>d.value.done?0:d.value.stage)
const path=computed(()=>d.value.path)
const reviewing=computed(()=>path.value.start==='#study/review')
const index=computed(()=>path.value.plan.current)
</script>
<template>
<div class="today">
  <section class="hero">
    <Meadow/>
    <div v-if="!clips" class="hero-copy">
      <span class="course-label"><Glyph name="sprout"/> {{reviewing?'间隔复习':path.current?units[Math.floor(index/unitSize)].name:'入门主课'}} <i/> {{reviewing?path.plan.due.length+' 项到期':path.current?'第 '+(index+1)+' 课 / '+topics.length:'全部完成'}}</span>
      <h2>{{reviewing?'先回忆，再学新课':path.current?.title || '试试真实对话'}}</h2>
      <p>{{reviewing?'先练上次需要帮助的题，每轮最多四题。':path.current?.intro || '跟着视频练习听说，继续巩固学过的表达。'}}</p>
      <div class="hero-actions">
        <a class="start-btn" :href="path.start"><Glyph name="play"/>{{reviewing?'开始复习':!path.current?'去视频课':path.plan.stages[index]?'继续学习':index?'开始新课':'开始第一课'}}</a>
        <span v-if="path.current && !reviewing"><Glyph name="clock"/> 约 5 分钟</span>
      </div>
    </div>
    <div v-else class="hero-copy">
      <span class="course-label"><Glyph name="sprout"/> {{d.number>lessons.length?'循环复习':'每日视频课'}} <i/> 第 {{d.number}} 天</span>
      <h2>{{d.lesson.title}}</h2>
      <p>{{d.lesson.intro}}</p>
      <div class="hero-actions">
        <a class="start-btn" :href="'#lesson/'+start"><Glyph :name="d.done?'tick':'play'"/>{{d.done?'再练一次':d.day.step?'继续学习':'开始学习'}}</a>
        <span><Glyph name="clock"/> 约 5 分钟</span>
      </div>
    </div>
  </section>
  <section class="week-card home-panel">
    <div class="daily-head"><h2>本周打卡</h2><a href="#stats" aria-label="查看学习记录"><Glyph name="calendar"/></a></div>
    <div class="streak"><Glyph name="fire"/><span>连续打卡 <b>{{d.progress.streak}}</b> 天</span></div>
    <div class="week-strip">
      <div v-for="item in d.progress.week" :key="item.key" :class="{current:item.key===d.date,checked:item.done}" :aria-label="item.key+(item.done?' 已打卡':' 未打卡')">
        {{item.label}}<span><Glyph v-if="item.done" name="tick"/><i v-else-if="item.key===d.date"/></span>
      </div>
    </div>
    <p>{{d.done || path.log.days[d.date]?'今天已打卡，明天继续！':clips?'完成视频课，自动打卡':'学完一课或完成到期复习即可打卡'}}</p>
  </section>
  <PathOverview v-if="!clips" :path="path"/>
  <template v-else>
  <section class="missions">
    <div class="daily-head"><h2>今日任务</h2><div class="count"><b>{{d.stage}}</b> / 3 <span><i :style="{width:d.stage/3*100+'%'}"/></span></div></div>
    <component :is="i>d.stage?'div':'a'" v-for="(task,i) in tasks" :key="task.title" :href="i>d.stage?undefined:'#lesson/'+i" class="mission home-panel" :class="{locked:i>d.stage,cleared:i<d.stage}">
      <TaskIcon :index="i"/>
      <div><h3>{{task.title}}</h3><p>{{task.hint}}</p></div>
      <span class="reward"><Glyph name="bolt"/>+{{task.xp}} XP</span>
      <Glyph :name="i<d.stage?'tick':i>d.stage?'lock':'next'"/>
    </component>
  </section>
  <section class="daily-phrase home-panel">
    <div class="daily-head"><h2>每日一句</h2><button aria-label="收藏到单词本" title="收藏到单词本" @click="stop();$emit('save',phrase.en,phrase.zh)"><Glyph name="save"/></button></div>
    <div class="quote">
      <span aria-hidden="true">“</span>
      <strong lang="en">{{phrase.en}}</strong>
      <p>{{phrase.zh}}</p>
    </div>
    <audio v-if="!spoken" ref="player" preload="none" :src="source" @error="mediaError"/>
    <button class="hear" @click="playing?stop():play()"><Glyph name="sound"/>{{playing?'停止':spoken?'听朗读':'听原声'}}</button>
    <small v-if="error" role="alert">{{error}}</small>
  </section>
  <section class="home-videos">
    <div class="daily-head"><h2>跟着视频学</h2><a href="#videos">全部视频 <Glyph name="next"/></a></div>
    <div class="video-shelf">
      <a v-for="v in videos" :key="v.id" :href="'#video/'+v.id">
        <div><img v-if="!missing.includes(v.id)" :src="'/api/video/'+v.id+'/poster'" alt="" @error="missing.push(v.id)"><Glyph v-else name="play"/><span>{{stamp(v.duration)}}</span></div>
        <h3>{{v.title}}</h3>
      </a>
      <a v-if="videos.length<3" class="add-video" href="#videos/download"><Glyph name="plus"/>添加 YouTube 视频</a>
    </div>
  </section>
  </template>
</div>
</template>
<style scoped>
.today{display:grid;grid-template-columns:minmax(0,1fr) clamp(295px,29%,370px);gap:28px 24px}
.home-panel,.hero{border-radius:22px;background:#fff;border:1px solid var(--line);box-shadow:0 3px 6px #183e2904}
.hero{display:flex;position:relative;overflow:hidden;align-items:center;border:none;background:#def9ef}
.hero-copy{position:relative;padding:32px 0 36px clamp(24px,2.5vw,44px);width:58%}
.course-label,.hero-actions,.hero-actions span,.daily-head,.count,.mission,.reward,.streak,.hear,.home-videos .daily-head a{display:flex;align-items:center}
.course-label{width:fit-content;padding:5px 12px 5px 9px;gap:8px;border-radius:30px;background:#ffffffc9;color:#197855;font-size:13px;font-weight:650}
.course-label i{height:3px;width:3px;border-radius:50%;background:#60a98a}
.hero h2{margin:15px 0 6px;font-size:clamp(26px,2.55vw,42px);line-height:1.32;letter-spacing:-.035em;color:#133b32;font-weight:800;text-wrap:balance}
.hero p{font-size:clamp(14px,1.1vw,17px);color:#426457;text-wrap:balance}
.hero-actions{margin-top:26px;gap:20px}
.hero-actions span{gap:6px;color:#4d7063;font-size:14px}
.daily-head{justify-content:space-between;gap:8px}
.daily-head h2{font-size:20px;font-weight:700}
.daily-head>a,.daily-head>button{background:none;padding:0;color:var(--muted);border:none;min-height:auto;font-size:16px;text-decoration:none}
.daily-head>a:hover,.daily-head>button:hover{color:var(--green)}
.week-card,.daily-phrase{padding:22px 24px;display:flex;flex-direction:column;justify-content:space-between;gap:14px}
.week-card h2,.daily-phrase h2{font-size:18px}
.streak{gap:9px;font-weight:600;font-size:16px}
.streak svg{width:38px;height:42px;margin-left:-4px}
.streak b{font-size:32px;color:#f27428;line-height:1;margin:0 2px;vertical-align:-2px}
.week-strip{display:flex;justify-content:space-between;text-align:center;color:var(--muted);font-size:13px}
.week-strip span{width:29px;height:29px;border-radius:50%;display:grid;place-items:center;background:#f3f5f6;margin-top:9px;border:1px solid #ebeeed}
.current{color:var(--green);font-weight:700}
.current span{border:2px dashed #22b57a;background:#e7fbf1}
.current i{height:7px;width:7px;border-radius:50%;background:var(--green)}
.checked span{background:var(--green);color:#fff;border-color:var(--green)}
.week-card p{font-size:13px;color:var(--muted);border-top:1px solid var(--line);padding-top:13px;text-align:center}
.missions{display:grid;gap:12px}
.missions .daily-head{margin-bottom:4px}
.count{color:var(--muted);font-size:14px;font-weight:600;white-space:pre;gap:4px}
.count b{color:var(--green)}
.count span{width:105px;height:8px;display:block;background:#e5ebe9;border-radius:8px;margin-left:7px}
.count i{display:block;height:100%;background:#22bf81;border-radius:8px}
.mission{border-radius:17px;gap:18px;text-decoration:none;color:var(--ink);padding:15px 22px 15px 17px}
a.mission{transition:border-color .18s,transform .18s}
a.mission:hover{border-color:#5ac798;transform:translateY(-2px)}
.mission>svg:first-child{width:53px;flex-shrink:0}
.mission h3{font-size:16px;margin-bottom:3px}
.mission p{color:var(--muted);font-size:13px}
.reward{margin-left:auto;white-space:nowrap;font-size:13px;font-weight:700;color:#ab6903;gap:3px;background:#fff7de;border-radius:30px;padding:3px 9px 3px 6px}
.mission>svg:last-child{color:#5a7169;width:19px;height:20px}
.locked>svg:last-child{color:#acb8b3}
.cleared>svg:last-child{color:var(--green)}
.daily-phrase{position:relative;align-items:flex-start;background:#fffaec url('./cup.svg') right 6px bottom 4px / 45% auto no-repeat;border-color:#f7ebcb;padding-bottom:28px}
.daily-phrase .daily-head{width:100%}
.quote span{font:bold 66px/.8 Georgia;color:#f6c054;display:block;height:32px}
.quote strong{display:block;font-size:clamp(23px,1.94vw,30px);line-height:1.25;font-weight:750;letter-spacing:-.025em;text-wrap:balance}
.quote p{margin-top:9px;font-size:15px;color:#75684b}
.hear{gap:6px;border:1px solid #f7dfac;border-radius:30px;color:#985f0c;background:#fff7df;padding:8px 14px;font-size:13px}
.home-videos{grid-column:1/-1}
.home-videos .daily-head a{font-size:14px;gap:2px}
.video-shelf{display:grid;gap:20px;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:16px}
.video-shelf a{color:var(--ink);text-decoration:none}
.video-shelf a:hover{color:var(--green)}
.video-shelf a div,.add-video{position:relative;display:grid;place-items:center;aspect-ratio:16/9;border-radius:17px;overflow:hidden;background:#e4f4ed}
.video-shelf img{position:absolute;width:100%;height:100%;object-fit:cover;transition:transform .25s}
.video-shelf a:hover img{transform:scale(1.035)}
.video-shelf span{position:absolute;right:10px;bottom:10px;padding:2px 8px;background:#12241ed9;color:white;font-size:12px;border-radius:6px}
.video-shelf h3{margin-top:9px}
.add-video{display:flex;justify-content:center;gap:6px;border:1px dashed #79c7a8}
@media(max-width:1190px){
  .today{gap:22px 16px;grid-template-columns:minmax(0,1fr) 272px}
  .week-card,.daily-phrase{padding:18px}
  .mission{gap:12px;padding:13px}
  .hero-actions{gap:10px;flex-wrap:wrap}
  .hero-copy{padding-left:21px}
}
@media(max-width:1040px){
  .today{grid-template-columns:1fr 1fr}
  .hero,.missions{grid-column:1/-1}
  .missions{grid-row:2}
  .hero-copy{padding:32px}
  .video-shelf{gap:12px}
}
@media(max-width:700px){
  .today{display:flex;flex-direction:column;gap:20px}
  .missions{order:1;gap:9px}
  .week-card{order:2}
  .daily-phrase{order:3;background-size:125px}
  .home-videos{order:4}
  .hero-copy{padding:19px 0 24px 16px;width:57%}
  .course-label{font-size:11px;gap:5px;padding:4px 8px}
  .hero h2{font-size:clamp(20px,5.6vw,28px);margin:13px 0 6px}
  .hero p{font-size:13px;width:88%}
  .hero-actions{margin-top:17px}
  .hero-actions span{display:none}
  .hero-actions .start-btn{min-height:40px;font-size:14px;padding:8px 18px}
  .hero :deep(.friend){width:60%;right:-6%}
  .mission{padding:12px 10px;gap:10px;border-radius:14px}
  .mission>svg:first-child{width:42px}
  .mission h3{font-size:15px}
  .mission p{font-size:12px;line-height:1.4}
  .reward{font-size:11px;padding:3px 6px}
  .mission>svg:last-child{width:16px}
  .daily-head h2{font-size:18px}
  .video-shelf{grid-template-columns:1fr}
  .week-card{gap:10px}
  .week-strip{justify-content:space-around}
  .daily-phrase{gap:18px}
}
@media(max-width:360px){
  .hero-copy{width:65%}
  .mission{gap:8px}
  .mission p{font-size:11px}
  .mission>svg:last-child{display:none}
}
</style>
