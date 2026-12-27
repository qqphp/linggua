<script setup lang="ts">
import {computed,watch} from 'vue'
import Glyph from '../../components/Glyph.vue'
import {type Clip,useClip} from '../daily/useClip'

const props=defineProps<{clip:Clip;slow?:boolean;disabled?:boolean;blind?:boolean}>()
const emit=defineEmits<{heard:[];failed:[];play:[]}>()
const {player,playing,play,stop,heard,error}=useClip(computed(()=>'/api/video/'+props.clip.video+'/media'),computed(()=>props.clip.line))
watch(heard,value=>{if(value)emit('heard')})
watch(error,value=>{if(value)emit('failed')})
watch(()=>props.slow,stop)
function toggle(){
  if(playing.value){stop();return}
  emit('play')
  void play(props.slow ? .75 : 1)
}
defineExpose({stop})
</script>
<template>
  <button class="scene" :class="{playing,blind}" :aria-label="playing?'暂停片段':heard?'重播片段':'播放片段'" :disabled="disabled" @click="toggle">
    <video ref="player" :src="'/api/video/'+clip.video+'/media'" playsinline preload="metadata"
      @loadedmetadata="!playing && (player!.currentTime=clip.line.start)" @error="emit('failed')"/>
    <span class="scene-play"><span v-if="playing">Ⅱ</span><Glyph v-else name="play"/></span>
    <span class="duration">{{Math.ceil(clip.line.end-clip.line.start)}} 秒</span>
  </button>
</template>
<style scoped>
.scene{position:relative;padding:0;border:0;overflow:hidden;aspect-ratio:16/9;width:100%;background:#173831;border-radius:15px;isolation:isolate}
.scene video{width:100%;height:100%;position:absolute;inset:0;object-fit:contain}
.scene-play{display:grid;place-items:center;background:#fffffff2;width:50px;height:50px;border-radius:50%;font-size:20px;box-shadow:0 4px 18px #102c2840;color:#087756;z-index:1}
.playing:not(.blind):not(:hover) .scene-play{opacity:0}
.duration{position:absolute;right:10px;bottom:10px;padding:2px 8px;background:#0f292ac9;border-radius:6px;font-size:12px;color:white}
.blind{aspect-ratio:auto;min-height:104px;background:#e2f3ff}
.blind video{visibility:hidden}
</style>
