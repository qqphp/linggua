<script setup lang="ts">
import type {EngineSettings} from '../../api'

import {type Feed} from '../../api'

import AudioPlayer from '../../components/AudioPlayer.vue'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{busy: boolean;
engine: EngineSettings;
generateSpeech: UnwrapRef<(text: string, play?: boolean) => Promise<void>>;
hot: UnwrapRef<Ref<{ item: Feed["data"][number]; source: string; } | undefined, { item: Feed["data"][number]; source: string; } | undefined>>;
hotArticle: UnwrapRef<ComputedRef<{ title: string; url: string; summary: string; date: string; rank_date?: string; score?: number; comments?: number; author?: string; } | undefined>>;
hotChinese: UnwrapRef<Ref<string, string>>;
hotTerms: UnwrapRef<ComputedRef<[string, number][][]>>;
makeQuiz: UnwrapRef<(material: string, label: string, kind?: "quiz" | "grammar_quiz") => Promise<void>>;
openWord: UnwrapRef<(term?: string, sentence?: string, title?: string) => void>;
readAudio: UnwrapRef<Ref<string, string>>;
source: UnwrapRef<Ref<string, string>>;
speechGenerating: UnwrapRef<Ref<boolean, boolean>>;
speechPlayer: UnwrapRef<Ref<any, any>>;
tokens: UnwrapRef<(text: string) => string[]>;
translateHot: UnwrapRef<() => Promise<void>>;
url: UnwrapRef<Ref<string, string>>;
useFeed: UnwrapRef<(item: Feed["data"][number], currentSource?: string) => void>}}>()
const {busy,engine,generateSpeech,hot,hotArticle,hotChinese,hotTerms,makeQuiz,openWord,readAudio,source,speechGenerating,speechPlayer,tokens,translateHot,url,useFeed}=toRefs(props.state)
</script>
<template><template v-if="hot && hotArticle">

        <a class="back" href="#discover">返回英文热榜</a><div class="page-head"><div><p>{{hot.source}} · {{hotArticle.author||''}} {{hotArticle.date}}</p></div></div>
        <div class="panel source-strip"><a :href="hotArticle.url" target="_blank" rel="noopener noreferrer">打开原文</a><button class="secondary" :disabled="busy" @click="useFeed(hotArticle,hot.source)">{{hotArticle.summary?'存入文章库':'粘贴正文入库'}}</button></div>
        <div class="draft-grid"><div class="stack"><section class="panel stack"><h2>文章配音</h2><div><button class="secondary" :disabled="busy || !hotArticle.summary" @click="generateSpeech(hotArticle.summary)">播放英文</button></div><AudioPlayer v-if="readAudio || speechGenerating" ref="speechPlayer" :src="readAudio" :loading="speechGenerating" :rate="engine.rate" /></section>
          <section class="panel stack"><h2>原文片段 · 中英对照</h2><p v-if="!hotArticle.summary">等待英文正文。可打开原文，或粘贴正文入库后学习。</p>
          <template v-else><div class="token-line" lang="en"><template v-for="(part,i) in tokens(hotArticle.summary)" :key="i"><button v-if="i%2" class="token" @click="openWord(part,hotArticle.summary,hotArticle.title)">{{part}}</button><span v-else>{{part}}</span></template></div><p v-if="hotChinese">{{hotChinese}}</p><div v-else><button class="secondary" :disabled="busy" @click="translateHot">生成中文译文</button></div></template></section>
          <section v-if="hotArticle.summary" class="panel two"><div v-for="(terms,index) in hotTerms" :key="index"><h2>{{index===0?'高频单词':'低频单词'}}</h2><button v-for="[term,n] in terms" :key="term" class="plain" @click="openWord(term,hotArticle.summary,hotArticle.title)">{{term}} · {{n}}</button><p v-if="!terms.length">暂无。</p></div></section>
        </div><aside class="panel stack"><h2>文章练习题</h2><button :disabled="busy || !hotArticle.summary" @click="makeQuiz(hotArticle.summary,hotArticle.title)">生成练习题</button><h2>处理状态</h2><p>{{hotArticle.summary?'已获取可用原文片段':'等待原文'}}</p><p>{{hotChinese?'中文译文已生成':'中文译文待生成'}}</p></aside></div>

</template></template>
