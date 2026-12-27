<script setup lang="ts">
import {computed,nextTick,ref} from 'vue'
import Glyph from '../../../components/Glyph.vue'
import type {LifeUnit} from '../life'
import {stories,storyText} from './stories'

const {unit}=defineProps<{unit:LifeUnit}>()
const emit=defineEmits<{complete:[independent:boolean];hint:[];save:[en:string,zh:string,source:string,sentence:string]}>()
const story=stories[unit.id]
const paragraphs=storyText(story)
const count=story.paragraphs.reduce((n,[en])=>n+en.split(/\s+/).length,0)
const questions=story.questions.map(([prompt,answer,other,quote,why,third])=>{
  const options=third?[other,third]:[other]
  options.splice(Math.floor(Math.random()*(options.length+1)),0,answer)
  const paragraph=paragraphs.findIndex(p=>p.sentences.some(s=>s.text.includes(quote)))
  return {prompt,answer,quote,why,options,paragraph}
})
const translated=ref(paragraphs.map(()=>false))
const selected=ref<{word:string;meaning:string;sentence:string;paragraph:number}>()
const assisted=ref(false)
const index=ref(0)
const heading=ref<HTMLElement>()
const question=computed(()=>questions[index.value])
const choice=ref('')
const passed=computed(()=>choice.value===question.value.answer)
const done=computed(()=>passed.value && index.value===questions.length-1)
function help(){
  if(assisted.value || done.value)return
  assisted.value=true
  emit('hint')
}
function lookup(word:string,meaning:string,sentence:string,paragraph:number){
  selected.value={word,meaning,sentence,paragraph}
  help()
}
function answer(value:string){
  if(passed.value)return
  choice.value=value
  if(!passed.value)help()
  if(done.value)emit('complete',!assisted.value)
}
async function advance(){
  choice.value=''
  index.value++
  await nextTick()
  heading.value?.focus()
}
</script>
<template>
<article class="story-desk">
  <header>
    <div class="meta">
      <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>
      </svg>
      {{unit.code}} · {{count}} 词 · {{questions.length}} 道理解题
    </div>
    <h2 lang="en">{{story.title}}</h2>
    <small>{{done?'读完了。可以回看译文，收藏想记住的词。':assisted?'本篇已使用帮助。读不懂的地方可以继续查词。':'先读故事，再回答问题。点下划线查词或看译文会记为使用帮助。'}}</small>
  </header>
  <section v-for="(paragraph,i) in paragraphs" :key="i" class="paragraph">
    <div class="row">
      <span>第 {{i+1}} 段</span>
      <button class="plain" :aria-expanded="translated[i]" :aria-label="(translated[i]?'收起':'查看')+'第 '+(i+1)+' 段译文'" @click="translated[i]=!translated[i];help()">{{translated[i]?'收起译文':'看译文'}}</button>
    </div>
    <p lang="en" class="text">
      <template v-for="({text,parts},j) in paragraph.sentences" :key="j">
        <span :class="{evidence:choice && text.includes(question.quote)}"><template v-for="({part,meaning},k) in parts" :key="k"><button v-if="meaning" :aria-pressed="selected?.word===part && selected.sentence===text" @click="lookup(part,meaning,text,i)">{{part}}</button><template v-else>{{part}}</template></template></span>{{j+1<paragraph.sentences.length?' ':''}}
      </template>
    </p>
    <div v-if="selected?.paragraph===i" class="definition" role="status">
      <strong lang="en">{{selected.word}}</strong> {{selected.meaning}}
      <button class="plain" @click="emit('save',selected.word,selected.meaning,story.title,selected.sentence)"><Glyph name="save"/> 收藏到单词本</button>
    </div>
    <p v-if="translated[i]" class="translation">{{paragraph.zh}}</p>
  </section>
  <section class="quiz">
    <div class="meta">读后练习 · {{index+1}} / {{questions.length}}</div>
    <h3 ref="heading" tabindex="-1">{{question.prompt}}</h3>
    <div class="options">
      <button v-for="(option,i) in question.options" :key="option" class="secondary" :disabled="passed"
        :class="{right:passed && option===choice,wrong:!passed && option===choice}" @click="answer(option)">
        <b>{{'ABC'[i]}}</b>{{option}}
      </button>
    </div>
    <div v-if="choice" :role="passed?'status':'alert'" class="feedback" :class="{retry:!passed}">
      <b>{{passed?'答对了':'再试一次'}} · 第 {{question.paragraph+1}} 段</b>
      <p lang="en">“{{question.quote}}”</p>
      <p>{{question.why}}</p>
    </div>
    <button v-if="passed && !done" class="next" @click="advance">下一题 <Glyph name="next"/></button>
  </section>
</article>
</template>
<style scoped>
.story-desk{padding:clamp(16px,3vw,30px);border:1px solid var(--line);border-radius:18px;background:#fff;overflow-wrap:anywhere;font-size:15px}
.meta,.row,.definition,button{display:flex;align-items:center;gap:8px}
.meta,.row{font-size:13px;font-weight:600;color:#0a7552}
h2{font:600 clamp(24px,3vw,32px)/1.3 Georgia,serif;margin:9px 0 5px;color:#163e32}
.paragraph{border-top:1px solid #e0efe7;margin-top:16px;padding-top:10px}
.row{justify-content:space-between;margin-bottom:4px}
.row span{color:#59796b;font-weight:500}
.text{font-size:clamp(18px,2vw,21px);line-height:1.85;color:#1d352e}
.text button{display:inline;font:inherit;min-height:0;padding:0;border:0;border-radius:4px;color:#076247;background:none;text-decoration:underline dotted #459d76;text-underline-offset:5px}
.text button:hover,.text button[aria-pressed=true]{background:#c1efd8}
.evidence{background:#e0f5ed}
.translation{margin-top:10px;padding-left:14px;border-left:3px solid #a2d9c6;color:#415e55}
.definition{background:#eaf8f1;flex-wrap:wrap;padding:10px 12px;margin-top:12px;border-radius:12px}
.definition strong{color:#086d4d;font-size:17px}
.definition button,.next{margin-left:auto}
.quiz{margin-top:22px;background:#f1faf6;padding:clamp(12px,2vw,20px);border-radius:15px}
h3{margin:8px 0 16px;font-size:clamp(17px,2vw,20px);scroll-margin-top:100px;outline:none}
.options{display:grid;gap:9px}
.options button{text-align:left;justify-content:flex-start;font-size:15px;min-height:46px;font-weight:550;gap:11px}
.options b{background:#ecf3f0;font-size:13px;color:#44625a;flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center}
.options .right{border-color:#5cc69b;opacity:1;color:#0b6a4b}
.options .wrong,.feedback.retry{background:#fff4e4;color:#884112}
.feedback{background:#def5ea;color:#106748;padding:12px 15px;margin-top:12px;border-radius:11px}
.feedback p[lang]{font-size:17px;margin:4px 0}
.next{margin-top:14px;background:#07835a;min-height:43px}
@media(max-width:520px){
  .options button{padding:10px;gap:7px}
  .next{width:100%}
}
</style>
