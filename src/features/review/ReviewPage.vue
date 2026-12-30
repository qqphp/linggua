<script setup lang="ts">
import {ref,watch,toRefs, type UnwrapRef} from 'vue'
import type {useReview} from './useReview'

const props=defineProps<{state:UnwrapRef<ReturnType<typeof useReview>> & {
  busy: boolean
  stamp: (seconds:number)=>string
  generateSpeech: (text:string)=>Promise<void>
}}>()
const {answer,busy,currentWord,generateSpeech,nextWord,outcome,queue,returnTo,reviewAccuracy,reviewContinue,reviewCorrect,reviewDuration,reviewHint,reviewIndex,reviewInput,reviewResults,stamp,submitReview,wordHint}=toRefs(props.state)
const preview=ref(false)
watch(currentWord,word=>preview.value=!!word && !word.due,{immediate:true})
</script>
<template>

        <a class="back" :href="'#'+returnTo">{{returnTo==='vocabulary'?'分级词库':'单词本'}}</a><div class="page-head"><div><p v-if="currentWord">第 {{reviewIndex+1}} 张，共 {{queue.length}} 张</p></div></div>
        <progress v-if="queue.length" class="review-progress" :value="reviewResults.length" :max="queue.length" aria-label="本轮复习进度"></progress>
        <section v-if="currentWord && preview" class="panel practice stack">
          <small>{{currentWord.deck}} · 听发音，跟读一遍，再试着拼出来</small>
          <h2 lang="en">{{currentWord.term}}</h2><b>{{currentWord.meaning}}</b>
          <button type="button" class="secondary" :disabled="busy" @click="generateSpeech(currentWord.term)">听发音</button>
          <p lang="en">{{currentWord.examples[0]?.sentence}}</p>
          <button @click="preview=false; $nextTick(()=>reviewInput?.focus())">遮住答案，试试拼写</button>
        </section>
        <form v-else-if="currentWord" class="panel practice stack" @submit.prevent="outcome?nextWord():submitReview()">
          <small>{{currentWord.deck}} · 根据中文{{reviewHint?'和原句':''}}回忆英文</small><h2>{{currentWord.meaning}}</h2><p v-if="reviewHint" lang="en">{{reviewHint}}</p>
          <button type="button" class="secondary" :disabled="busy" @click="generateSpeech(currentWord.term)">听发音</button>
          <p v-if="wordHint && !outcome">首字母 {{currentWord.term[0]}}</p><label>输入英文<input ref="reviewInput" v-model="answer" autocomplete="off" spellcheck="false" :disabled="!!outcome" placeholder="输入你的答案"></label>
          <div v-if="!outcome" class="actions"><button :disabled="busy || !answer.trim()">检查拼写</button><button type="button" class="secondary" @click="wordHint=true">显示提示</button><button type="button" class="secondary" :disabled="busy" @click="submitReview(true)">显示答案</button></div>
          <div v-else class="inset" role="status"><strong>{{outcome.correct?'拼写正确':'正确拼写'}} · {{outcome.term}}</strong><p v-if="outcome.hint">借助首字母完成，明天再独立试一次。</p><p>下次复习 {{outcome.due}}</p><button ref="reviewContinue" type="button" :disabled="busy" @click="nextWord">{{reviewIndex+1===queue.length?'查看本轮结果':'下一张'}}</button></div>
        </form>
        <section v-else class="panel review-summary"><span class="review-finish-mark" aria-hidden="true">✓</span><h2>{{queue.length?'这轮复习已完成':'当前没有复习中的词卡'}}</h2><template v-if="queue.length"><p class="muted">今天的积累，会成为下一次更轻松的回忆。</p><div class="review-results"><div><strong>{{reviewResults.length}}</strong><small>已复习</small></div><div><strong>{{reviewCorrect}}</strong><small>独立拼对</small></div><div><strong>{{reviewAccuracy}}%</strong><small>正确率</small></div><div><strong>{{stamp(reviewDuration)}}</strong><small>本轮用时</small></div></div><p class="muted">使用提示、答错或查看答案的单词已安排明天再练，正确的单词会按复习进度安排。</p></template><a class="button-link" :href="'#'+returnTo">{{returnTo==='vocabulary'?'返回分级词库':'返回单词本'}} →</a></section>

</template>
