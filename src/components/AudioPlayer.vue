<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const props=withDefaults(defineProps<{src?:string;loading?:boolean;rate?:number;title?:string;loadErrorMessage?:string}>(),{src:'',loading:false,rate:1,title:'英文配音',loadErrorMessage:'音频加载失败，请重新生成后重试。'})
const audio=ref<HTMLAudioElement>()
const playing=ref(false)
const current=ref(0)
const duration=ref(0)
const speed=ref(props.rate)
const muted=ref(false)
const error=ref('')
const stamp=(value:number)=>Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0')
function metadata(){
  duration.value=Number.isFinite(audio.value?.duration)?audio.value!.duration:0
  if(audio.value)audio.value.playbackRate=speed.value
}
async function play(){
  if(!audio.value || !props.src)return
  error.value=''
  try {await audio.value.play()}
  catch (cause){if(!(cause instanceof DOMException && cause.name==='AbortError'))error.value='播放未能开始，请点击播放重试。'}
}
function pause(){audio.value?.pause()}
function seek(event:Event){
  const value=Number((event.target as HTMLInputElement).value)
  if(audio.value && duration.value){audio.value.currentTime=value;current.value=value}
}
watch(()=>props.src,()=>{playing.value=false;current.value=0;duration.value=0;error.value=''})
watch(()=>props.rate,value=>speed.value=value)
watch(speed,value=>{if(audio.value)audio.value.playbackRate=value})
onBeforeUnmount(pause)
defineExpose({play,pause})
</script>

<template>
  <section class="audio-player" :aria-label="title" :aria-busy="loading">
    <audio ref="audio" :src="src || undefined" :muted="muted" preload="metadata"
      @loadedmetadata="metadata" @durationchange="metadata" @timeupdate="current=audio?.currentTime || 0"
      @play="playing=true" @pause="playing=false" @ended="playing=false"
      @error="error=loadErrorMessage"></audio>
    <div class="audio-player-heading"><span class="audio-player-icon" aria-hidden="true">♫</span><div><strong>{{title}}</strong><small>{{loading?'正在生成配音，请稍候…':playing?'正在播放 · 跟随声音读懂原文':'听见每一句，读懂每一段'}}</small></div><span class="audio-player-label">AUDIO</span></div>
    <div v-if="loading" class="audio-generation" role="status"><progress aria-label="配音生成进行中"></progress><small>正在合成并准备音频，完成后即可播放。</small></div>
    <div v-if="src" class="audio-player-controls">
      <button type="button" class="audio-play" :aria-label="playing?'暂停配音':'播放配音'" @click="playing?pause():play()"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path v-if="playing" d="M7 5h4v14H7zM14 5h4v14h-4z"/><path v-else d="m9 5 11 7-11 7z"/></svg></button>
      <span class="audio-time">{{stamp(current)}}</span>
      <input class="audio-seek" type="range" min="0" :max="duration || 0" step="0.1" :value="current" :disabled="!duration" aria-label="播放进度" :aria-valuetext="stamp(current)+' / '+stamp(duration)" :style="{'--played':(duration?current/duration*100:0)+'%'}" @input="seek">
      <span class="audio-time">{{stamp(duration)}}</span>
      <select v-model.number="speed" class="audio-speed" aria-label="播放速度"><option v-for="value in [...new Set([0.5,0.75,rate,1,1.25,1.5,2])].sort((a,b)=>a-b)" :key="value" :value="value">{{value}}×</option></select>
      <button type="button" class="audio-mute" :aria-label="muted?'取消静音':'静音'" :aria-pressed="muted" @click="muted=!muted"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path v-if="muted" d="m17 9 5 6m0-6-5 6"/><path v-else d="M17 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/></svg></button>
    </div>
    <p v-if="error" class="audio-error" role="alert">{{error}}</p>
  </section>
</template>

<style scoped>
.audio-player{margin:16px 0;padding:18px;border:1px solid #eeded4;border-radius:14px;background:linear-gradient(110deg,#fff9f5,#f8f7f4);color:var(--ink)}
.audio-player audio{display:none}
.audio-player-heading{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.audio-player-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#fbe6db;color:#ba4325;font-size:1.3rem;flex-shrink:0}
.audio-player-heading strong{display:block;font-size:.875rem;font-weight:650}
.audio-player-heading small{display:block;margin-top:2px;font-size:.75rem;color:var(--muted)}
.audio-player-label{margin-left:auto;font-size:.625rem;letter-spacing:.15em;color:#a16c55}
.audio-player-controls{display:flex;align-items:center;gap:12px}
.audio-play{border:0;border-radius:50%;width:40px;height:40px;min-height:40px;padding:10px;flex:0 0 40px;background:var(--green);color:#fff}
.audio-play svg,.audio-mute svg{width:20px;height:20px}
.audio-time{font-size:.75rem;color:#66707a;white-space:nowrap;font-variant-numeric:tabular-nums}
.audio-player input.audio-seek{appearance:none;flex:1;min-width:40px;width:100%;height:6px;min-height:6px;padding:0;border:0;border-radius:5px;background:linear-gradient(to right,var(--green) var(--played),#e2ddd6 var(--played));cursor:pointer;accent-color:var(--green)}
.audio-seek::-webkit-slider-thumb{appearance:none;width:13px;height:13px;border-radius:50%;background:var(--green);box-shadow:0 0 0 3px #e9542b18}
.audio-seek::-moz-range-thumb{width:13px;height:13px;border:0;border-radius:50%;background:var(--green)}
.audio-player select.audio-speed{width:auto;min-height:32px;padding:4px 5px;border-color:#e9e1d8;border-radius:7px;background:#ffffffb3;font-size:.75rem}
.audio-mute{background:transparent;color:#69717c;border:0;padding:6px;min-height:32px}
.audio-generation{display:grid;gap:5px;margin-bottom:8px}.audio-generation progress{height:6px;accent-color:var(--green)}.audio-generation small{font-size:.75rem;color:var(--muted)}
.audio-error{font-size:.8125rem;color:#a53b24;margin-top:10px}
@media(max-width:600px){.audio-player{padding:12px}.audio-player-controls{flex-wrap:wrap;gap:8px}.audio-player-label{display:none}.audio-player-heading{margin-bottom:12px}.audio-seek{flex-basis:calc(100% - 140px)!important}.audio-speed{margin-left:auto}}
</style>
