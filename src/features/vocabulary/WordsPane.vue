<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import type {Word} from '../../api'
import {pageItems} from '../../library'
import WordDetail from './WordDetail.vue'

const props=defineProps<{words:Word[];page:number;pageSize:number;today:string;busy:boolean;canGenerate:boolean;generateSpeech:(text:string)=>Promise<void>}>()
const emit=defineEmits<{saved:[];'update:page':[page:number]}>()
const selected=ref<number>()
const wordList=ref<HTMLElement>(),detailScroll=ref<HTMLElement>()
const pageWords=computed(()=>pageItems(props.words,props.page,props.pageSize))
const pages=computed(()=>Math.max(1,Math.ceil(props.words.length/props.pageSize)))
const current=computed(()=>pageWords.value.find(word=>word.id===selected.value)||pageWords.value[0])
const currentIndex=computed(()=>props.words.findIndex(word=>word.id===current.value?.id))

watch([()=>props.page,()=>props.words],()=>{
  if(!pageWords.value.some(word=>word.id===selected.value))selected.value=pageWords.value[0]?.id
})
watch(()=>props.page,()=>wordList.value?.scrollTo({top:0}),{flush:'post'})
watch(()=>current.value?.id,async()=>{
  await nextTick()
  detailScroll.value?.scrollTo({top:0})
  revealCurrent()
})
function revealCurrent(){
  const list=wordList.value,row=list?.querySelector<HTMLElement>('[aria-pressed=true]')
  if(!list || !row)return
  const bounds=list.getBoundingClientRect(),item=row.getBoundingClientRect()
  if(item.top<bounds.top)list.scrollTop+=item.top-bounds.top
  else if(item.bottom>bounds.bottom)list.scrollTop+=item.bottom-bounds.bottom
}
function changePage(page:number){
  selected.value=props.words[(page-1)*props.pageSize]?.id
  emit('update:page',page)
}
function moveWord(direction:number){
  const index=currentIndex.value+direction,word=props.words[index]
  if(!word)return
  selected.value=word.id
  emit('update:page',Math.floor(index/props.pageSize)+1)
}
async function onKeydown(event:KeyboardEvent){
  if(event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowUp','ArrowDown'].includes(event.key))return
  event.preventDefault()
  moveWord(event.key==='ArrowDown'?1:-1)
  await nextTick()
  wordList.value?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({preventScroll:true})
}
</script>
<template>
  <div class="words-workspace">
    <section class="panel word-list compact-word-list" aria-label="单词列表">
      <div ref="wordList" class="word-list-scroll" @keydown="onKeydown">
        <button v-for="word in pageWords" :key="word.id" class="word-select" :aria-pressed="current?.id===word.id" :tabindex="current?.id===word.id?0:-1" aria-describedby="word-keyboard-hint" @click="selected=word.id">
          <span><span class="word-row-heading"><strong lang="en">{{word.term}}</strong><small v-if="word.phonetic" class="word-phonetic">{{word.phonetic}}</small></span><span class="word-short-meaning">{{word.meaning}}</span></span>
          <span class="word-due-dot" :title="!word.due?'未学':word.due<=today?'待复习':'下次复习 '+word.due">{{!word.due?'未学':word.due<=today?'待复习':'已安排'}}</span>
        </button>
      </div>
      <nav class="words-pagination" aria-label="单词分页">
        <div class="word-list-meta"><small>共 {{words.length}} 个 · 每页 {{pageSize}} 个</small><small id="word-keyboard-hint">↑↓ 切词</small></div>
        <div class="word-page-actions"><button class="secondary" :disabled="page===1" @click="changePage(page-1)">上一页</button><span aria-live="polite">{{page}} / {{pages}}</span><button class="secondary" :disabled="page===pages" @click="changePage(page+1)">下一页</button></div>
      </nav>
    </section>
    <section v-if="current" class="word-detail-pane" aria-label="单词浏览">
      <header class="word-navigation">
        <div><strong>单词详情</strong><small aria-live="polite">第 {{currentIndex+1}} / {{words.length}} 个</small></div>
        <div class="actions"><button class="secondary" :disabled="currentIndex===0" @click="moveWord(-1)">上一个</button><button class="secondary" :disabled="currentIndex===words.length-1" @click="moveWord(1)">下一个</button></div>
      </header>
      <div ref="detailScroll" class="word-detail-scroll" tabindex="0" role="region" aria-label="详情滚动区">
        <WordDetail :key="current.id" :word="current" :busy="busy" :can-generate="canGenerate" :generate-speech="generateSpeech" @saved="emit('saved')"/>
      </div>
    </section>
  </div>
</template>
<style>
.words-workspace{display:grid;grid-template-columns:minmax(210px,.75fr) minmax(0,1.25fr);gap:16px;flex:1;min-height:0;min-width:0}
.compact-word-list{display:flex;flex-direction:column;min-height:0;padding:0!important;margin:0;border-radius:14px;overflow:hidden}
.word-list-scroll,.word-detail-scroll{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.word-list-scroll{flex:1;padding:6px}
.word-select{display:flex;width:100%;justify-content:space-between;align-items:start;gap:10px;text-align:left;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--ink);padding:10px;box-shadow:none;font-weight:400}
.word-select:hover{background:#f4faf6}.word-select[aria-pressed=true]{background:var(--lime);border-color:#a2dfc5;box-shadow:inset 3px 0 var(--green)}
.word-select>span:first-child{min-width:0;display:grid;gap:3px}.word-row-heading{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}.word-select strong{font-size:1rem;overflow-wrap:anywhere}.word-select small{color:var(--muted);font-size:.7rem}.word-short-meaning{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8125rem}.word-due-dot{white-space:nowrap;color:var(--green);font-size:.6875rem;padding-top:3px}
.words-pagination{flex:none;padding:10px;border-top:1px solid var(--line);background:var(--paper)}
.word-list-meta{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:8px}.word-list-meta small{font-size:.7rem}
.word-page-actions{display:flex;align-items:center;justify-content:space-between;gap:6px}.word-page-actions button{padding:7px 9px;font-size:.8rem}.word-page-actions>span{font-size:.8rem;white-space:nowrap;font-variant-numeric:tabular-nums}
.word-detail-pane{display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden;background:var(--paper);border:1px solid var(--line);border-radius:14px}
.word-navigation{flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--paper)}
.word-navigation>div:first-child{display:grid;gap:2px}.word-navigation small{font-size:.75rem;font-variant-numeric:tabular-nums}.word-navigation button{padding:7px 10px;font-size:.8125rem}.word-navigation .actions{gap:6px}
.word-detail-scroll{flex:1}.word-detail-scroll>.word-detail{position:static;margin:0;border:0;border-radius:0}
@media(min-width:701px) and (max-width:1200px){.words-workspace{grid-template-columns:minmax(180px,.65fr) minmax(0,1.35fr);gap:12px}.word-detail-scroll>.word-detail{padding:18px}.word-navigation{padding:10px 12px}}
@media(max-width:700px){.words-workspace{grid-template-columns:minmax(0,1fr);grid-template-rows:180px minmax(0,1fr);height:80dvh;min-height:480px;flex:none;gap:12px}.word-list-scroll{padding:4px}.word-select{padding:8px 10px}.word-navigation{padding:10px 12px}.word-detail-scroll>.word-detail{padding:18px}.word-detail .section-head{flex-wrap:wrap}.word-detail .section-head>div{min-width:0}}
</style>
