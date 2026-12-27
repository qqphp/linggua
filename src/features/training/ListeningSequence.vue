<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import {lessonForAudio,type TrainingLesson} from './training'

const {lessons}=defineProps<{lessons:TrainingLesson[]}>()
const count=['A0','A1'].includes(lessons[0].code)?3:['A2','B1'].includes(lessons[0].code)?4:5
function shuffle<T>(source:T[]){
  const result=[...source]
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}
function pick(){
  return shuffle(lessons).slice(0,count).map(lesson=>lessonForAudio(lesson).pair[Math.floor(Math.random()*2)])
}
const lines=ref(pick())
const options=ref(shuffle(lines.value))
const selected=ref<string[]>([])
const index=ref(0),playing=ref(false),heard=ref(false),marked=ref(false),failure=ref(false)
const score=computed(()=>lines.value.filter((line,i)=>selected.value[i]===line.src).length)
const player=ref<HTMLAudioElement>()
function stop(){
  playing.value=false
  player.value?.pause()
}
async function play(i=0){
  const element=player.value!
  playing.value=true
  index.value=i
  failure.value=false
  element.src=lines.value[i].src
  try{await element.play()}catch(e){
    if((e as Error).name==='AbortError')return
    playing.value=false;failure.value=true
  }
}
function advance(){
  if(!playing.value)return
  if(index.value+1<count)void play(index.value+1)
  else{playing.value=false;heard.value=true}
}
function restart(){
  stop()
  lines.value=pick()
  options.value=shuffle(lines.value)
  selected.value=[]
  marked.value=heard.value=failure.value=false
}
function hide(){if(document.hidden)stop()}
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{stop();document.removeEventListener('visibilitychange',hide)})
</script>
<template>
<section class="sequence">
  <h2>连续听辨</h2>
  <p>连续听 {{count}} 句英语，按听到的顺序选择中文意思。每次从本级随机抽取，不改变单课成绩。</p>
  <audio ref="player" @ended="advance"/>
  <button class="play" @click="playing?stop():play()"><Glyph name="sound"/>{{playing?'停止播放 · '+(index+1)+' / '+count:heard?'重新连听':'开始连听'}}</button>
  <p v-if="failure" role="alert">暂时无法播放，请重试。</p>
  <template v-if="!marked">
    <button v-for="line in options" :key="line.src" class="secondary option" :class="{picked:selected.includes(line.src)}"
      :disabled="!heard || selected.includes(line.src)" @click="selected.push(line.src)">
      <b>{{selected.indexOf(line.src)+1 || '·'}}</b>{{line.zh}}
    </button>
    <div class="actions">
      <button :disabled="selected.length!==count" @click="stop();marked=true">核对顺序</button>
      <button class="plain" :disabled="!selected.length" @click="selected.pop()">撤销上一步</button>
    </div>
  </template>
  <template v-else>
    <strong role="status">位置正确 {{score}} / {{count}}</strong>
    <div v-for="(line,i) in lines" :key="line.src" class="line">
      <small>{{selected[i]===line.src?'✓ 第 '+(i+1)+' 句':'第 '+(i+1)+' 句 · 你选在第 '+(selected.indexOf(line.src)+1)+' 位'}}</small>
      <p lang="en">{{line.en}}</p>{{line.zh}}
    </div>
    <button @click="restart">再抽一组</button>
  </template>
</section>
</template>
<style scoped>
.sequence{display:grid;gap:13px;background:white;border-radius:18px;border:1px solid var(--line);padding:clamp(15px,2vw,28px);line-height:1.6}
.play{background:#186ca3;min-height:54px}
.option{text-align:left;justify-content:flex-start;white-space:normal;min-height:52px;gap:15px}
.option b{background:#e5f3ff;color:#156393;border-radius:8px;padding:2px 9px}
.option.picked{opacity:1;color:#185981;background:#edf8ff}
.line{border-top:1px solid #deebe7;padding-top:8px}
.line p{font-size:18px}
</style>
