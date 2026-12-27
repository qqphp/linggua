<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {api,type Word,type WordLearning} from '../../api'
import {lessons,lessonLink} from '../training/training'
import {answersMatch} from '../../library'
import {clozeSentence} from './practice'

const props=defineProps<{word:Word;busy:boolean;canGenerate:boolean;generateSpeech:(text:string)=>Promise<void>}>()
const emit=defineEmits<{saved:[]}>()
const collocations=ref([...(props.word.collocations||[])])
const personal=ref(props.word.personal_example||'')
const hint=ref(props.word.memory_hint||'')
watch(()=>props.word,(word,previous)=>{
  if(JSON.stringify(collocations.value)===JSON.stringify(previous.collocations||[]))collocations.value=[...(word.collocations||[])]
  if(personal.value===(previous.personal_example||''))personal.value=word.personal_example||''
  if(hint.value===(previous.memory_hint||''))hint.value=word.memory_hint||''
})
const pending=ref(false),error=ref(''),message=ref('')
const exercise=ref<HTMLDialogElement>(),practice=ref<'cloze'|'spelling'>(),answer=ref(''),checked=ref(false),revealed=ref(false)
const original=computed(()=>props.word.examples.find(example=>example.source!=='AI 例句' && clozeSentence(example.sentence,props.word.term)))
const blank=computed(()=>original.value?clozeSentence(original.value.sentence,props.word.term):'')
const correct=computed(()=>answersMatch(answer.value,props.word.term))
function sourceLink(path='',source='',sentence=''){
  const match=/^course\/([a-z]+)\/3$/.exec(path)
  const text=match?lessons.find(l=>l.code!=='A0' && l.id===match[1]):!path && lessons.find(l=>l.title===source && l.en.includes(sentence))
  if(text)return lessonLink(2,text)
  return /^(video\/[A-Za-z0-9_-]+(?:\/\d+(?:\.\d+)?)?|article\/\d+(?:\/\d+)?|reading|lesson\/[A-Za-z0-9_-]+|translation)$/.test(path)?'#'+path:undefined
}
async function save(){
  await api('word/'+props.word.id+'/learning',{collocations:collocations.value.filter(value=>value.trim()),personal_example:personal.value,memory_hint:hint.value},'PATCH')
  emit('saved')
}
async function update(generate=false){
  pending.value=true;error.value='';message.value=''
  try{
    if(generate){
      const result=await api<WordLearning>('help',{kind:'vocabulary',text:props.word.term,context:props.word.examples.map(example=>example.sentence).join('\n').slice(0,3000)})
      collocations.value=result.collocations||[]
      if(!personal.value)personal.value=result.personal_example||''
      if(!hint.value)hint.value=result.memory_hint||''
      message.value='学习资料已生成，可修改后保存。'
    }else{await save();message.value='学习资料已保存。'}
  }catch(cause){error.value=(cause as Error).message}
  finally{pending.value=false}
}
async function start(kind:'cloze'|'spelling'){
  practice.value=kind;answer.value='';checked.value=false;revealed.value=false
  await nextTick();exercise.value?.showModal()
  if(kind==='spelling')await props.generateSpeech(props.word.term)
}
</script>

<template>
  <section class="panel word-detail stack" aria-label="单词详情">
    <header class="section-head"><div><small class="word-eyebrow">{{word.deck}}</small><h2 lang="en">{{word.term}}</h2><p v-if="word.phonetic" class="word-phonetic">{{word.phonetic}}</p></div><button class="secondary" :disabled="busy" @click="generateSpeech(word.term)">朗读单词</button></header>
    <p class="word-definition">{{word.meaning}}</p>
    <section class="word-context"><h3>收藏原句与例句</h3><div v-for="example in word.examples" :key="example.sentence+example.source" class="word-example"><p lang="en">{{example.sentence}}</p><a v-if="sourceLink(example.source_path,example.source,example.sentence)" :href="sourceLink(example.source_path,example.source,example.sentence)">↗ {{example.source || '返回来源'}}</a><small v-else>{{example.source || '手动例句'}}</small></div><p v-if="!word.examples.length" class="muted">从视频或文章中收藏单词，可保留原句与出处。</p></section>
    <section class="stack word-study-material"><div class="section-head"><h3>学习资料</h3><button class="plain" :disabled="pending || busy || !canGenerate" @click="update(true)">{{pending?'处理中…':'AI 生成学习资料'}}</button></div><small class="muted">AI 内容供参考；生活例句可改成自己的经历。</small>
      <label v-for="(_,index) in collocations" :key="index">常见搭配 {{index+1}}<input v-model.trim="collocations[index]" maxlength="160" :disabled="pending"></label>
      <button v-if="collocations.length<3" class="plain" :disabled="pending" @click="collocations.push('')">＋ 添加搭配</button>
      <label>个人例句<textarea v-model.trim="personal" rows="2" maxlength="1000" :disabled="pending" placeholder="用这个词写一句自己的生活，也可以先让 AI 提供示例。"></textarea></label>
      <label>记忆提示<textarea v-model.trim="hint" rows="2" maxlength="500" :disabled="pending" placeholder="一个场景、一幅画面，或一句帮助自己回忆的话。"></textarea></label>
      <div><button class="secondary" :disabled="pending || busy" @click="update()">保存学习资料</button></div>
      <p v-if="error" role="alert" class="message bad">{{error}}</p><p v-if="message" role="status" class="muted">{{message}}</p>
    </section>
    <section class="word-mini-practice"><h3>试着想起来</h3><p class="muted">随手练习，不改变打字复习的安排。</p><div class="actions"><button :disabled="!blank || busy" @click="start('cloze')">原句挖空</button><button class="secondary" :disabled="busy" @click="start('spelling')">听音拼写</button></div><small v-if="!blank">暂无包含该词完整形式的收藏原句，暂不提供原句挖空。</small></section>
    <dialog ref="exercise" class="word-exercise" aria-labelledby="word-exercise-title" @close="practice=undefined">
      <form class="stack" @submit.prevent="checked=true"><div class="section-head"><h2 id="word-exercise-title">{{practice==='cloze'?'原句挖空':'听音拼写'}}</h2><button type="button" class="plain" aria-label="关闭练习" @click="exercise?.close()">×</button></div>
        <p v-if="practice==='cloze'" class="word-cloze" lang="en">{{blank}}</p><template v-else><p>听发音，写下听到的英文单词或短语。</p><button type="button" class="secondary" :disabled="busy" @click="generateSpeech(word.term)">再听一次</button></template>
        <label>你的答案<input v-model="answer" required autocomplete="off" autocapitalize="off" spellcheck="false" autofocus @input="checked=false;revealed=false"></label>
        <div class="actions"><button :disabled="!answer.trim()">核对答案</button><button type="button" class="plain" @click="revealed=true">显示答案</button></div>
        <p v-if="checked" role="status">{{correct?'答对了！再读一遍，把它放回句子里。':'还不一致，可以再试一次，或查看答案。'}}</p><p v-if="revealed || (checked && correct)" lang="en">{{word.term}}</p>
      </form>
    </dialog>
  </section>
</template>

<style>
.word-detail{position:sticky;top:72px;margin:0;min-width:0;padding:24px;border-radius:16px;gap:22px}
.words-workspace>.word-detail{margin-top:0}
.word-detail .section-head{margin:0}
.word-detail h2{font-size:2rem;overflow-wrap:anywhere}.word-eyebrow{color:var(--green)}.word-definition{font-size:1rem;white-space:pre-wrap}
.word-context,.word-study-material,.word-mini-practice{border-top:1px solid var(--line);padding-top:18px}.word-detail h3{font-size:.875rem}
.word-example{padding:12px 14px;margin-top:10px;border-radius:10px;background:#f4faf6;overflow-wrap:anywhere}.word-example small,.word-example a{display:block;font-size:.75rem;margin-top:5px;color:var(--muted)}
.word-mini-practice .actions{margin:12px 0}.word-study-material{gap:12px}.word-study-material label{font-size:.8125rem}.word-study-material .plain{width:fit-content}
.word-exercise{width:min(540px,calc(100vw - 24px));border:1px solid var(--line);border-radius:16px;padding:28px;color:var(--ink);box-shadow:0 24px 90px #192e2b33}.word-exercise::backdrop{background:#192e2b66;backdrop-filter:blur(12px)}.word-cloze{font-size:1.2rem;line-height:1.8}
@media(max-width:950px){.word-detail{position:static;padding:18px}.word-detail h2{font-size:1.6rem}}
</style>
