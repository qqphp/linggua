<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import type {Video} from '../../api'
import Glyph from '../../components/Glyph.vue'
import {useRecording} from '../sounds/useRecording'
import {lessons,tasks} from './course'
import {useClip} from './useClip'
import type {Daily} from './useDaily'
import orange from './orange.svg'

const props=defineProps<{daily:Daily;section:string;videos:Video[]}>()
defineEmits<{save:[en:string,zh:string]}>()
const d=computed(()=>props.daily)
const stage=Math.min(/^[012]$/.test(props.section)?Number(props.section):0,d.value.stage,2)
if(props.section!==String(stage))location.replace('#lesson/'+stage)
const step=ref(stage===d.value.stage?d.value.day.step:stage*3)
const finished=ref(false)
const index=computed(()=>step.value-stage*3)
const review=computed(()=>d.value.day.review)
const count=stage===2 && review.value!==undefined?4:3
const lesson=computed(()=>step.value===9?lessons[review.value!]:d.value.lesson)
const line=computed(()=>lesson.value.lines[step.value===9?(d.value.number-2)%3:index.value])
const video=computed(()=>props.videos.find(v=>v.id===lesson.value.video))
const source=computed(()=>video.value?'/api/video/'+video.value.id+'/media':'')
const {player,playing,heard,play,stop,spoken,mediaError,error}=useClip(source,line)
const slow=ref(false)
const reveal=ref(false)
const answer=ref('')
const correct=computed(()=>answer.value===line.value.zh)
const choices=computed(()=>{
  const options=[line.value.zh,...lesson.value.lines.filter(l=>l!==line.value).map(l=>l.zh)]
  for(let i=options.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[options[i],options[j]]=[options[j],options[i]]
  }
  return options
})
const busy=ref(false)
const failure=ref('')
async function act(action:()=>Promise<void>){
  busy.value=true
  failure.value=''
  try {await action()}catch(e){failure.value=(e as Error).message}
  finally{busy.value=false}
}
const {recording,record,audio,recordedPlayer,resetRecording}=useRecording({
  busy,failure,act,isActive:()=>!finished.value
})
function listen(){
  recordedPlayer.value?.pause()
  if(playing.value)stop()
  else void play(slow.value ? .75 : 1)
}
function next(){
  stop()
  resetRecording()
  if(!d.value.advance(step.value))return
  if(index.value+1===count){
    if(stage===2)finished.value=true
    else location.hash='lesson/'+(stage+1)
    return
  }
  step.value++
  if(player.value?.readyState)player.value.currentTime=line.value.start
  window.scrollTo(0,0)
}
watch(step,()=>{answer.value='';reveal.value=false;failure.value=''})
const prompts=['先听一遍，再对照中文','听完原声，跟着说一遍','听一听，选出它的意思']
</script>
<template>
<div class="lesson-wrap">
  <a class="return" href="#clips"><Glyph name="back"/> 每日视频课</a>
  <section v-if="finished" class="congrats lesson-box">
    <img :src="orange" alt="">
    <h2>今天已打卡！</h2>
    <p>连续打卡 {{d.progress.streak}} 天 · 今日获得 35 XP</p>
    <div class="recap"><div v-for="l in d.lesson.lines" :key="l.en"><b lang="en">{{l.en}}</b> {{l.zh}}</div></div>
    <a class="start-btn" href="#home">回到首页</a>
    <a class="return" href="#words">去单词本复习 <Glyph name="next"/></a>
  </section>
  <template v-else>
    <div class="stage-strip">
      <div v-for="(task,i) in tasks" :key="task.title" :class="{active:i===stage,passed:i<stage}">
        <span><Glyph v-if="i<stage" name="tick"/><template v-else>{{i+1}}</template></span>{{task.title}}
      </div>
    </div>
    <section class="lesson-box">
      <div class="lesson-title">
        <h2>{{step===9?'上次学过，还记得吗？':prompts[stage]}}</h2>
        <span>{{index+1}} / {{count}}</span>
      </div>
      <div class="exercise">
        <div class="media-column">
          <div class="clip">
            <video v-if="!spoken" :key="source" ref="player" playsinline preload="auto" :src="source"
              @loadedmetadata="player!.currentTime=line.start" @error="mediaError"/>
            <img v-else :src="orange" alt="">
            <button class="overlay" :class="{playing}" :disabled="recording" :aria-label="playing?'暂停':'播放本句'" @click="listen">
              <span><b v-if="playing">Ⅱ</b><Glyph v-else name="play"/></span>
            </button>
          </div>
          <div class="clip-controls">
            <button class="secondary" :disabled="recording" @click="listen"><Glyph name="sound"/>{{playing?'暂停':spoken?'系统朗读':heard?'重听本句':'听原声'}}</button>
            <button class="secondary" :aria-pressed="slow" :disabled="recording" @click="stop();slow=!slow">慢速 0.75×</button>
          </div>
          <p v-if="error" role="alert">{{error}}</p>
          <p v-else-if="spoken" class="muted">本机没有这段视频，使用系统英语朗读。</p>
          <a v-if="video" class="source-link" :href="'#video/'+lesson.video" :title="video.title">{{video.demo?'内置练习':'YouTube'}} · 查看完整视频 <Glyph name="next"/></a>
        </div>
        <div class="answer-column">
          <template v-if="stage<2">
            <strong lang="en">{{line.en}}</strong>
            <p class="translation">{{line.zh}}</p>
            <p v-if="stage===0" class="tip">{{line.tip}}</p>
            <template v-else>
              <div class="clip-controls">
                <button :disabled="busy" @click="stop();record()"><Glyph name="mic"/>{{recording?'停止录音':audio?'重新录音':'开始录音'}}</button>
                <small>可选 · 录音仅供本句回听</small>
              </div>
              <audio v-if="audio && !recording" ref="recordedPlayer" controls :src="audio" aria-label="回听我的跟读" @play="stop()"/>
              <p v-if="failure" role="alert">{{failure}}</p>
              <small>也可以直接大声跟读，不需要麦克风。</small>
            </template>
            <button class="bookmark" @click="stop();$emit('save',line.en,line.zh)"><Glyph name="save"/>收藏到单词本</button>
          </template>
          <template v-else>
            <button v-for="(option,i) in choices" :key="option" class="choice" :disabled="!heard || correct"
              :class="{selected:answer===option,wrong:answer===option && !correct}" @click="answer=option">
              <b>{{'ABC'[i]}}</b>{{option}}
            </button>
            <div aria-live="polite">
              <p v-if="answer" :class="correct?'right':'retry'">{{correct?'答对了！'+line.en:'再听一遍，试试另一个选项。'}}</p>
              <button v-if="!correct" class="bookmark" @click="reveal=!reveal">{{reveal?'隐藏英文':'需要提示？看英文'}}</button>
              <p v-if="reveal && !correct" lang="en">{{line.en}}</p>
            </div>
          </template>
        </div>
      </div>
      <div class="lesson-foot">
        <span>{{!heard?'点击播放，听完这一句':stage===2 && !correct?'选出你听到的意思':index+1===count?'本关最后一题':'准备好就继续吧'}}</span>
        <button class="start-btn" :disabled="!heard || recording || busy || (stage===2 && !correct)" @click="next">
          {{index+1===count?(stage===2?'完成练习':stage===1?'已跟读，去小测':'去跟读'):stage===1?'已跟读，下一句':'下一句'}} <Glyph name="next"/>
        </button>
      </div>
    </section>
  </template>
</div>
</template>
<style scoped>
.lesson-wrap{max-width:1040px;margin:10px auto 30px}
.return,.source-link,.bookmark,.clip-controls,.lesson-title,.lesson-foot,.stage-strip,.stage-strip>div,.choice{display:flex;align-items:center;gap:8px}
.return,.source-link,.bookmark{width:fit-content;background:none;text-decoration:none;color:#497064;font-weight:600;padding:0}
.return:hover,.source-link:hover,.bookmark:hover{color:var(--green)}
.stage-strip{justify-content:center;margin:22px 0;gap:clamp(18px,6vw,90px);color:var(--muted);font-weight:600;font-size:16px}
.stage-strip span,.choice b{border-radius:50%;width:30px;height:30px;display:grid;place-items:center;flex:none;background:#e6eeeb}
.stage-strip .active,.stage-strip .passed,.right{color:#087952}
.stage-strip .active span,.stage-strip .passed span{background:var(--green);color:white}
.lesson-box{padding:clamp(20px,2.5vw,36px);border-radius:24px;border:1px solid var(--line);background:white}
.lesson-title,.lesson-foot{justify-content:space-between}
.lesson-title h2,.congrats h2{font-size:24px}
.lesson-title span{font-size:16px;color:var(--green);font-weight:700}
.exercise{display:grid;grid-template-columns:1.15fr 1fr;gap:clamp(20px,3vw,48px);margin:24px 0 28px}
.clip{position:relative;aspect-ratio:16/9;display:grid;place-items:center;border-radius:16px;overflow:hidden;background:#dff6ea}
.clip video{position:absolute;width:100%;height:100%;background:#13241e}
.clip img{width:35%}
.overlay{position:absolute;inset:0;width:100%;background:#12292124}
.overlay span{width:58px;height:58px;border-radius:100%;display:grid;place-items:center;background:white;color:var(--green);font-size:23px}
.overlay.playing{opacity:0}
.overlay.playing:is(:hover,:focus-visible){opacity:.7}
.clip-controls{flex-wrap:wrap;margin:14px 0}
.clip-controls button{gap:7px;padding:9px 14px}
.clip-controls [aria-pressed=true]{background:var(--lime);color:#09744b}
.source-link{font-weight:500;font-size:13px}
.answer-column strong{display:block;font-size:clamp(25px,2.4vw,36px);line-height:1.2;letter-spacing:-.02em;text-wrap:balance}
.translation{font-size:18px;margin:10px 0 24px;color:var(--muted)}
.tip{font-size:16px;padding:16px;background:#f0faf5;border-radius:12px;line-height:1.8}
.bookmark{margin-top:14px;font-size:14px}
.lesson-foot{border-top:1px solid var(--line);padding-top:22px;color:var(--muted)}
.choice{width:100%;min-height:64px;padding:13px 16px;justify-content:flex-start;text-align:left;background:white;border:1.5px solid var(--line);border-radius:14px;font-size:16px;color:var(--ink);margin-bottom:12px}
.choice:enabled:hover,.choice.selected{border-color:var(--green);background:#eefaf3;opacity:1}
.choice.wrong,.choice.wrong:hover{border-color:#e78e51;background:#fff7ed}
.retry,[role=alert]{color:#ac4813}
audio{width:100%}
.congrats{max-width:630px;margin:auto;text-align:center}
.congrats img{width:126px;margin-bottom:14px}
.congrats p{color:var(--green);margin:12px 0}
.congrats .return{margin:24px auto 0}
.recap{padding:18px;text-align:left;font-size:16px;background:#f1faf4;border-radius:16px;display:grid;gap:12px;margin:24px 0}
.recap b{display:block}
@media(min-width:941px) and (max-height:810px){
  .lesson-wrap{margin-top:0}
  .stage-strip{margin:10px 0 16px}
  .exercise{margin:16px 0}
  .lesson-box{padding-block:20px}
  .lesson-foot{padding-top:16px}
}
@media(max-width:940px){
  .exercise{grid-template-columns:1fr}
  .lesson-wrap{max-width:650px}
}
@media(max-width:700px){
  .lesson-wrap{margin-top:0}
  .stage-strip{justify-content:space-between;gap:3px;font-size:12px;margin:14px 0}
  .stage-strip>div{gap:4px}
  .stage-strip span{width:21px;height:21px}
  .lesson-box{padding:15px;border-radius:16px}
  .lesson-title h2{font-size:17px}
  .lesson-title span,.lesson-foot{font-size:12px}
  .exercise{margin:14px 0;gap:14px}
  .clip-controls{margin:10px 0}
  .clip-controls button{font-size:13px}
  .source-link{font-size:12px}
  .translation{font-size:15px;margin:7px 0 12px}
  .lesson-foot{padding:14px 0 5px;flex-wrap:wrap}
  .start-btn{font-size:14px;min-height:40px;padding:9px 13px;margin-left:auto}
  .choice{min-height:48px;padding:8px 12px;font-size:14px}
  .tip{font-size:14px;padding:12px}
}
</style>
