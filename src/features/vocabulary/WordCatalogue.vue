<script setup lang="ts">
import {computed,nextTick,onMounted,ref,shallowRef,watch} from 'vue'
import type {PathState} from '../path/usePath'
import {lifeUnits} from '../training/life'
import extended from '../training/extended.json'
import Glyph from '../../components/Glyph.vue'
import {api,type Word} from '../../api'
import {asCard,bookIndex,books,enrolled,exams,findEntries,totalWords,type Entry} from './catalogue'

const {words,busy,refresh,generateSpeech,startReview,path}=defineProps<{
  path:PathState;words:Word[];busy:boolean;refresh:()=>Promise<void>;generateSpeech:(text:string)=>Promise<void>
  startReview:(deck:string,newWords:Word[])=>void
}>()
const entries=shallowRef<Entry[]>([])
const parts:Record<string,string>={int:'感叹词',interj:'感叹词',n:'名词',v:'动词',vi:'不及物动词',vt:'及物动词',
  adj:'形容词',adv:'副词',pron:'代词',prep:'介词',aux:'助动词',conj:'连词',num:'数词',art:'冠词',pl:'复数'}
function explain(text:string){
  return text.replace(/(^|；)([a-z]+)\. /g,(match,sep,key)=>parts[key]?sep+parts[key]+' · ':match)
}
const error=ref(''),saving=ref(false)
async function load(){
  error.value=''
  try{
    const response=await fetch('/assets/vocabulary/words.json')
    if(!response.ok)throw new Error()
    entries.value=await response.json()
  }catch{error.value='词库加载失败，请重试。'}
}
onMounted(load)
const book=ref(-1),exam=ref(''),search=ref(''),status=ref('all')
const selected=ref(0),hidden=ref(false),list=ref<HTMLElement>()
const cards=computed(()=>enrolled(words))
const matches=computed(()=>findEntries(entries.value,cards.value,book.value,search.value,exam.value,status.value))
const size=20
const page=computed(()=>Math.floor(selected.value/size)+1)
const pages=computed(()=>Math.ceil(matches.value.length/size))
const visible=computed(()=>matches.value.slice((page.value-1)*size,page.value*size))
const index=computed(()=>matches.value[selected.value])
const current=computed(()=>entries.value[index.value])
const stored=(i:number)=>cards.value.get(entries.value[i][0].toLowerCase())
const progress=computed(()=>{
  const counts=books.map(()=>0)
  entries.value.forEach((_,i)=>{if(stored(i)?.due)counts[bookIndex(i)]++})
  return counts
})
const scenes=lifeUnits.map(unit=>({title:unit.title,text:unit.lines.map(line=>line.en).join(' ')}))
const contextual=computed(()=>{
  if(book.value>=0 || search.value || exam.value || status.value!=='all')return []
  const now=path.journey.next
  const scene=now?.scene
  const target=now?.link.startsWith('#challenge/extended/')?Number(now.link.split('/').at(-1))-1:-1
  const lesson=scene!==undefined?scenes[scene]:extended[target]
  if(!lesson)return []
  const terms=new Set(lesson.text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)||[])
  const group=entries.value.filter(([term])=>terms.has(term.toLowerCase()) && term.length>2 && !cards.value.get(term.toLowerCase())?.due)
  return group.slice(0,5).map(entry=>{
    const card=cards.value.get(entry[0].toLowerCase()) || asCard(entry,bookIndex(entries.value.indexOf(entry)))
    return {...card,examples:[{sentence:lesson.text,source:lesson.title},...card.examples]}
  })
})
const collocations:Record<string,string[]>={
  take:['take a shower · 洗澡','take a break · 休息一下','take the bus · 乘公交','take a picture · 拍照','take your time · 慢慢来'],
  make:['make a plan · 制订计划','make friends · 交朋友','make a mistake · 犯错'],
  get:['get home · 到家','get ready · 准备好','get off · 下车'],
  have:['have breakfast · 吃早饭','have a look · 看一看','have a conversation · 交谈'],
  do:['do homework · 做作业','do the dishes · 洗碗','do your best · 尽力'],
  go:['go for a walk · 散步','go shopping · 购物','go abroad · 出国']
}
const examples=computed(()=>{
  const term=current.value?.[0].toLowerCase()
  if(!term)return []
  return [...scenes,...extended].filter(item=>item.text.toLowerCase().split(/[^a-z']+/).includes(term)).slice(0,2)
})
const batch=computed(()=>{
  if(contextual.value.length)return contextual.value
  const list:Word[]=[]
  for(const i of matches.value){
    const word=stored(i)
    if(!word?.due)list.push(word || asCard(entries.value[i],bookIndex(i)))
    if(list.length===5)break
  }
  return list
})
watch([book,exam,search,status],()=>selected.value=0)
watch(matches,list=>{if(selected.value>=list.length)selected.value=0})
watch(index,async()=>{
  hidden.value=false
  await nextTick()
  const row=list.value?.querySelector<HTMLElement>('[aria-pressed=true]')
  if(!row || !list.value)return
  const box=list.value.getBoundingClientRect(),item=row.getBoundingClientRect()
  if(item.bottom>box.bottom)list.value.scrollTop+=item.bottom-box.bottom
  if(item.top<box.top)list.value.scrollTop+=item.top-box.top
})
function reset(){book.value=-1;exam.value='';search.value='';status.value='all'}
function jump(event:Event){
  const input=event.target as HTMLInputElement
  const n=Math.max(1,Math.min(pages.value,Math.floor(input.valueAsNumber || 1)))
  selected.value=(n-1)*size
  input.value=String(n)
}
async function save(){
  const {term,meaning,phonetic,deck}=asCard(current.value,bookIndex(index.value))
  error.value='';saving.value=true
  try{
    await api('word',{term,meaning,phonetic,deck},'PUT')
    await refresh()
  }catch(e){error.value=(e as Error).message}
  finally{saving.value=false}
}
</script>
<template>
<section class="catalogue">
  <div class="head">
    <div><h2>{{books[book]?.name || '选择词册'}} <small>{{progress.reduce((n,count)=>n+count,0)}} / {{totalWords.toLocaleString('en-US')}} 已进入复习</small></h2>
      <p>{{contextual.length?'优先练今天场景里的新词，带着原句记。':books[book]?.focus || '从「必须掌握」开始，每次练 5 个新词。学过的词会进入单词本复习。'}}</p>
    </div>
    <button v-if="batch.length" :disabled="busy || saving" @click="startReview('',batch)"><Glyph name="play"/>学 {{batch.length}} 个新词</button>
    <a v-else-if="entries.length" href="#words">回单词本复习 →</a>
  </div>
  <nav aria-label="词库分类" class="shelves">
    <button v-for="(b,i) in books" :key="b.name" :aria-pressed="book===i" @click="book=book===i?-1:i">
      <b><span>0{{i+1}}</span>{{b.name}}</b>
      <small>复习 {{progress[i]}} / {{b.size.toLocaleString('en-US')}}</small>
      <progress :value="progress[i]" :max="b.size"/>
    </button>
  </nav>
  <p v-if="error" role="alert">{{error}} <button v-if="!entries.length" class="plain" @click="load">重试</button></p>
  <p v-if="!entries.length && !error" role="status">正在打开本地词库…</p>
  <template v-if="entries.length">
    <div class="filters">
      <input v-model="search" type="search" aria-label="搜索分级词库" placeholder="搜索英文或中文释义">
      <select v-model="exam" aria-label="考试标签"><option value="">全部考试标签</option><option v-for="(label,key) in exams" :key="key" :value="key">{{label}}</option></select>
      <select v-model="status" aria-label="词库学习状态"><option value="all">全部状态</option><option value="fresh">未学</option><option value="learned">已进入复习</option></select>
      <button class="plain" @click="reset">全部词汇</button>
    </div>
    <div v-if="current" class="store">
      <div class="paper directory">
        <div class="meta"><b>{{books[book]?.name || '全部词汇'}}</b><small>共 {{matches.length.toLocaleString('en-US')}} 词</small></div>
        <div ref="list" class="list">
          <button v-for="(i,j) in visible" :key="i" :aria-pressed="index===i" @click="selected=(page-1)*size+j">
            <strong lang="en">{{entries[i][0]}}</strong><span>{{hidden && index===i?'•••':explain(entries[i][2])}}</span><Glyph v-if="stored(i)?.due" name="tick"/>
          </button>
        </div>
        <div class="pages">
          <button class="plain" :disabled="page===1" @click="selected=(page-2)*size">上一页</button>
          <span><input type="number" min="1" :max="pages" aria-label="跳到词库页码" :value="page" @change="jump"> / {{pages}}</span>
          <button class="plain" :disabled="page===pages" @click="selected=page*size">下一页</button>
        </div>
      </div>
      <article class="paper card">
        <div class="meta"><small>{{books[bookIndex(index)].name}}　·　第 {{index+1}} 词</small><span>{{stored(index)?.due?'已进入复习':stored(index)?'已收录 · 未学':'未学'}}</span></div>
        <h2 lang="en">{{current[0]}}</h2>
        <button class="plain say" :aria-label="'播放英音 '+current[0]" :disabled="busy" @click="generateSpeech(current[0])"><Glyph name="sound"/><span>/{{current[1]}}/</span><small>英音 · 本地合成</small></button>
        <div class="definitions">
          <button class="plain" @click="hidden=!hidden">{{hidden?'显示释义':'遮住释义'}}</button>
          <p v-if="hidden" class="muted">先自己想一想这个词是什么意思。</p>
          <template v-else><p v-for="d in current[2].split('；')" :key="d">{{explain(d)}}</p></template>
        </div>
        <div v-if="current[3]" class="tags"><small v-for="tag in current[3].split(' ')" :key="tag">{{exams[tag] || tag}}</small></div>
        <div class="actions">
          <button v-if="!stored(index)" :disabled="busy || saving" @click="save"><Glyph name="save"/> 加入单词本</button>
          <a v-else href="#words">已收录 · 查看单词本 →</a>
          <button class="secondary" v-if="!stored(index)?.due" :disabled="busy || saving" @click="startReview('',[stored(index) || asCard(current,bookIndex(index))])">练习这个词</button>
        </div>
        <div v-if="!hidden && (examples.length || collocations[current[0]])" class="uses">
          <strong>放进句子里用</strong>
          <p v-for="phrase in collocations[current[0]]" :key="phrase">{{phrase}}</p>
          <p v-for="item in examples" :key="item.title" lang="en">{{item.text}}</p>
          <small>先朗读，换掉一个细节，再自己造句。</small>
        </div>
        <div class="pages"><button class="plain" :disabled="!selected" @click="selected--">← 上一个</button><small>{{selected+1}} / {{matches.length}}</small><button class="plain" :disabled="selected+1===matches.length" @click="selected++">下一个 →</button></div>
      </article>
    </div>
    <div v-else class="paper empty">没有符合条件的词条。<button class="plain" @click="reset">清空筛选</button></div>
    <small class="source">按学习顺序分册，考试标签供参考。词典来源 <a href="/assets/vocabulary/SOURCE.txt" target="_blank" rel="noopener">ECDICT</a> · <a href="/assets/vocabulary/LICENSE.txt" target="_blank" rel="noopener">MIT</a></small>
  </template>
</section>
</template>
<style scoped>
.uses{padding:14px;background:#f0f8f5;border-radius:12px;line-height:1.6;overflow-wrap:anywhere}.uses p{margin:6px 0}
.catalogue{max-width:1260px;margin:auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;padding:4px 0 20px}
.head,.meta,.pages,.shelves b,.tags,.filters{display:flex;gap:10px;align-items:center}
.head,.pages,.meta{justify-content:space-between}
.head{flex-wrap:wrap}
.head small{font-size:14px;font-weight:600;color:#137b59}
.head p,.meta,.source{font-size:14px;color:var(--muted)}
.head p{margin-top:4px}
.shelves{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px}
.paper,.shelves button{background:white;border:1px solid #dce7e3;border-radius:17px;min-width:0}
.shelves button{display:grid;gap:8px;justify-content:stretch;padding:14px;color:#254439;text-align:left}
.shelves button:is([aria-pressed=true],:hover){background:#e4f7eb;border-color:#35a879}
.shelves b{font-size:15px;gap:6px}
.shelves b span{color:#188157;font-size:12px}
.shelves small{font-size:12px;font-weight:500}
progress{height:5px;accent-color:#0b8b58;width:100%}
.filters input{flex:1;min-width:150px}
.filters select,.filters button{width:auto;flex:none}
.store{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.26fr);gap:18px;align-items:start}
.directory{padding:10px}
.meta{padding:4px 7px 12px}
.meta b{color:var(--ink)}
.list{display:grid;gap:3px;max-height:clamp(280px,44vh,530px);overflow:auto;scrollbar-width:thin}
.list button{border:0;display:grid;grid-template-columns:minmax(80px,36%) minmax(0,1fr) 18px;align-items:center;text-align:left;color:var(--ink);padding:12px;min-height:48px;background:#fff;gap:8px;font-weight:400;border-radius:12px}
.list button[aria-pressed=true]{background:#dff6eb;color:#006b47}
.list button:hover{background:#f0f8f4}
.list strong{overflow-wrap:anywhere}
.list span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:13px;color:#657771}
.pages{margin-top:14px;border-top:1px solid var(--line);padding-top:10px;font-size:13px;gap:2px}
.pages input{width:67px;padding:5px}
.pages button{font-size:14px;padding:6px}
.card{padding:clamp(16px,2vw,30px);position:sticky;top:66px}
.card h2{margin-top:14px;font-size:clamp(28px,3vw,44px);line-height:1.3;overflow-wrap:anywhere}
.card .meta{padding:0}
.say{display:inline-flex;gap:7px;align-items:center;max-width:100%;padding-left:0;font-size:17px;flex-wrap:wrap;white-space:normal;overflow-wrap:anywhere}.say small{font-size:12px;color:#517268}
.definitions{border-top:1px solid var(--line);margin-top:12px;padding:12px 0;font-size:17px;line-height:1.9;overflow-wrap:anywhere}
.definitions button{padding:0;font-size:13px}
.tags small{background:#eef5f2;padding:4px 9px;border-radius:7px}
.card .actions{margin-top:20px}
.empty{padding:28px}
.source{font-size:12px}
@media(max-width:1140px){.shelves{grid-template-columns:repeat(3,minmax(0,1fr))}.shelves button{padding:10px 12px}.filters{flex-wrap:wrap}}
@media(max-width:850px){.store{grid-template-columns:minmax(0,1fr)}.card{position:static;grid-row:1}.list{max-height:330px}}
@media(max-width:600px){.catalogue{gap:12px}.shelves{gap:6px}.shelves button{padding:9px 5px;gap:4px}.shelves b{font-size:13px;justify-content:center}.shelves b span{display:none}.shelves small{font-size:10px;text-align:center}.filters input{flex:1 1 100%}.filters{gap:5px}.filters select,.filters button{font-size:12px;padding:6px;flex:1;min-width:0}.head h2{font-size:20px}.head p{font-size:13px}.tags{flex-wrap:wrap}.source{line-height:1.6}}
</style>
