<script setup lang="ts">
import {computed,ref} from 'vue'
const props=defineProps<{tracks?:{id:string;label:string}[]}>()
const selected=defineModel<string[]>({required:true})
const format=defineModel<string>('format',{required:true})
const search=ref('')
const options=computed(()=>props.tracks ?? [{id:'en',label:'英语'},{id:'zh',label:'中文'}])
const filtered=computed(()=>options.value.filter(track=>(track.label+' '+track.id).toLowerCase().includes(search.value.trim().toLowerCase())))
</script>
<template>
  <section class="stack subtitle-options" aria-label="字幕下载">
    <div class="section-head tight"><h3>字幕下载</h3><span class="muted">已选 {{selected.length}} 项</span></div>
    <p class="muted">默认选择可用的英语和中文，可多选；取消全部则只下载视频。自动翻译字幕已单独标注。</p>
    <input v-if="options.length>8" v-model="search" type="search" aria-label="搜索字幕语言" placeholder="搜索语言名称或代码，例如中文、zh、English">
    <div v-if="options.length" class="subtitle-language-list">
      <label v-for="track in filtered" :key="track.id" class="check"><input v-model="selected" type="checkbox" :value="track.id">{{track.label}}</label>
    </div>
    <p v-else class="muted">该视频没有可下载的字幕。</p>
    <p v-if="options.length && !filtered.length" class="muted">未找到匹配的语言。</p>
    <p v-if="!tracks" class="muted">播放列表将逐个选择英语、中文各一条，优先作者字幕；没有对应语言时会在队列中提示。</p>
    <label>字幕格式<select v-model="format"><option value="srt">SRT</option><option value="vtt">VTT</option></select></label>
  </section>
</template>
<style scoped>
.subtitle-options{border-top:1px solid var(--line);padding-top:18px}
.subtitle-options p{font-size:.8125rem}
.subtitle-language-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px;max-height:240px;overflow:auto;padding:4px}
.subtitle-language-list .check{align-items:flex-start;overflow-wrap:anywhere;font-size:.875rem}
.subtitle-options>label{max-width:220px}
</style>
