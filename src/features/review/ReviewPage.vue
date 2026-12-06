<script setup lang="ts">

import {type Word} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{answer: UnwrapRef<Ref<string, string>>;
busy: boolean;
currentWord: UnwrapRef<ComputedRef<{ phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }>>;
due: UnwrapRef<ComputedRef<{ phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }[]>>;
nextWord: UnwrapRef<() => void>;
outcome: UnwrapRef<Ref<{ correct: boolean; term: string; due: string; } | undefined, { correct: boolean; term: string; due: string; } | undefined>>;
queue: UnwrapRef<Ref<{ phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }[], Word[] | { phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }[]>>;
reviewAccuracy: UnwrapRef<ComputedRef<number>>;
reviewContinue: UnwrapRef<Ref<HTMLButtonElement | undefined, HTMLButtonElement | undefined>>;
reviewCorrect: UnwrapRef<ComputedRef<number>>;
reviewDuration: UnwrapRef<Ref<number, number>>;
reviewHint: UnwrapRef<ComputedRef<string>>;
reviewIndex: UnwrapRef<Ref<number, number>>;
reviewInput: UnwrapRef<Ref<HTMLInputElement | undefined, HTMLInputElement | undefined>>;
reviewResults: UnwrapRef<Ref<boolean[], boolean[]>>;
stamp: UnwrapRef<(seconds: number) => string>;
submitReview: UnwrapRef<(reveal?: boolean) => Promise<void>>;
wordHint: UnwrapRef<Ref<boolean, boolean>>}}>()
const {answer,busy,currentWord,due,nextWord,outcome,queue,reviewAccuracy,reviewContinue,reviewCorrect,reviewDuration,reviewHint,reviewIndex,reviewInput,reviewResults,stamp,submitReview,wordHint}=toRefs(props.state)
</script>
<template>

        <a class="back" href="#words">单词本</a><div class="page-head"><div><p v-if="currentWord">第 {{reviewIndex+1}} 张，共 {{queue.length}} 张</p></div></div>
        <progress v-if="queue.length" class="review-progress" :value="reviewResults.length" :max="queue.length" aria-label="本轮复习进度"></progress>
        <form v-if="currentWord" class="panel practice stack" @submit.prevent="outcome?nextWord():submitReview()">
          <small>{{currentWord.deck}} · 根据中文和原句回忆英文</small><h2>{{currentWord.meaning}}</h2><p v-if="reviewHint" lang="en">{{reviewHint}}</p>
          <p v-if="wordHint && !outcome">首字母 {{currentWord.term[0]}}</p><label>输入英文<input ref="reviewInput" v-model="answer" autocomplete="off" spellcheck="false" :disabled="!!outcome" placeholder="输入你的答案"></label>
          <div v-if="!outcome" class="actions"><button :disabled="busy || !answer.trim()">检查拼写</button><button type="button" class="secondary" @click="wordHint=true">显示提示</button><button type="button" class="secondary" :disabled="busy" @click="submitReview(true)">显示答案</button></div>
          <div v-else class="inset" role="status"><strong>{{outcome.correct?'拼写正确':'正确拼写'}} · {{outcome.term}}</strong><p>下次复习 {{outcome.due}}</p><button ref="reviewContinue" type="button" :disabled="busy" @click="nextWord">{{reviewIndex+1===queue.length?'查看本轮结果':'下一张'}}</button></div>
        </form>
        <section v-else class="panel review-summary"><span class="review-finish-mark" aria-hidden="true">✓</span><h2>{{queue.length?'这轮复习已完成':'当前没有复习中的词卡'}}</h2><template v-if="queue.length"><p class="muted">今天的积累，会成为下一次更轻松的回忆。</p><div class="review-results"><div><strong>{{reviewResults.length}}</strong><small>已复习</small></div><div><strong>{{reviewCorrect}}</strong><small>拼写正确</small></div><div><strong>{{reviewAccuracy}}%</strong><small>正确率</small></div><div><strong>{{stamp(reviewDuration)}}</strong><small>本轮用时</small></div></div><p class="muted">答错或查看答案的单词已安排明天再练，正确的单词会按复习进度安排。</p></template><a class="button-link" href="#words">返回单词本 →</a></section>

</template>
