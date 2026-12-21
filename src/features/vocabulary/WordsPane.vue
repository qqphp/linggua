<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import type {Word} from '../../api'
import WordDetail from './WordDetail.vue'
const props=defineProps<{words:Word[];today:string;busy:boolean;canGenerate:boolean;generateSpeech:(text:string)=>Promise<void>}>()
defineEmits<{saved:[]}>()
const selected=ref<number>()
const current=computed(()=>props.words.find(word=>word.id===selected.value)||props.words[0])
watch(()=>props.words,()=>{if(!props.words.some(word=>word.id===selected.value))selected.value=props.words[0]?.id})
</script>
<template>
  <div class="words-workspace">
    <section class="panel word-list compact-word-list" aria-label="单词列表"><button v-for="word in words" :key="word.id" class="word-select" :aria-pressed="current?.id===word.id" @click="selected=word.id"><span><strong lang="en">{{word.term}}</strong><small v-if="word.phonetic" class="word-phonetic">{{word.phonetic}}</small><span class="word-short-meaning">{{word.meaning}}</span><small>{{word.deck}}</small></span><span class="word-due-dot" :title="word.due<=today?'待复习':'下次复习 '+word.due">{{word.due<=today?'待复习':'已安排'}}</span></button></section>
    <WordDetail v-if="current" :key="current.id" :word="current" :busy="busy" :can-generate="canGenerate" :generate-speech="generateSpeech" @saved="$emit('saved')"/>
  </div>
</template>
<style>
.words-workspace{display:grid;grid-template-columns:minmax(220px,.8fr) minmax(0,1.2fr);gap:18px;align-items:start}.compact-word-list{padding:6px!important;margin:0;border-radius:16px;overflow:hidden}
.word-select{display:flex;width:100%;justify-content:space-between;align-items:start;gap:12px;text-align:left;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--ink);padding:16px;box-shadow:none;font-weight:400}.word-select:hover{background:#f4faf6}.word-select[aria-pressed=true]{background:var(--lime);border-color:#a2dfc5;box-shadow:inset 3px 0 var(--green)}
.word-select>span:first-child{min-width:0;display:grid;gap:4px}.word-select strong{font-size:1.15rem;overflow-wrap:anywhere}.word-select small{color:var(--muted);font-size:.75rem}.word-short-meaning{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:.8125rem}.word-due-dot{white-space:nowrap;color:var(--green);font-size:.6875rem;padding-top:5px}
@media(max-width:1100px){.words-workspace{grid-template-columns:minmax(180px,.7fr) minmax(0,1.3fr)}}
@media(max-width:950px){.words-workspace{grid-template-columns:minmax(0,1fr)}.compact-word-list{display:flex;overflow:auto;gap:4px}.word-select{flex:0 0 180px}.word-select .word-short-meaning{-webkit-line-clamp:1}}
</style>
