<script setup lang="ts">
import {computed, toRefs} from 'vue'
import {formatFeedDate, type EngineSettings, type Feed, type HotArticle} from '../../api'
import AudioPlayer from '../../components/AudioPlayer.vue'

const props=defineProps<{state:{
  busy:boolean;engine:EngineSettings;hot:HotArticle|undefined;hotArticle:Feed['data'][number]|undefined;
  hotTerms:[string,number][][];makeQuiz:(material:string,label:string,kind?:'quiz'|'grammar_quiz')=>Promise<void>;
  openWord:(term?:string,sentence?:string,title?:string)=>void;tokens:(text:string)=>string[];
  translateHot:()=>Promise<void>;useFeed:(item:Feed['data'][number],source?:string)=>void;
  generateHotSpeech:()=>Promise<void>;hotSpeechGenerating:boolean;hotTranslating:boolean;
}}>()
const {busy,engine,hot,hotArticle,hotTerms,makeQuiz,openWord,tokens,translateHot,useFeed,generateHotSpeech,hotSpeechGenerating,hotTranslating}=toRefs(props.state)
const wordCount=computed(()=>hotArticle.value?.summary.match(/\b[a-z]+(?:['’-][a-z]+)*\b/gi)?.length||0)
function scrollToSection(id:string){document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'})}
</script>
<template>
  <div v-if="hot && hotArticle" class="hot-detail">
    <div class="hot-breadcrumb"><a href="#discover">← 返回英文热榜</a><span>文章精读</span></div>
    <header class="hot-hero">
      <div class="hot-eyebrow"><span class="hot-source">{{hot.source}}</span><span>英文全文</span></div>
      <h2 class="hot-title" lang="en">{{hotArticle.title}}</h2>
      <p v-if="hot.translation" class="hot-title-chinese" lang="zh-CN">{{hot.translation.title}}</p>
      <div class="hot-meta"><time v-if="hotArticle.date">{{formatFeedDate(hotArticle.date)}}</time><span>{{wordCount.toLocaleString()}} 词</span><span>约 {{Math.max(1,Math.ceil(wordCount/150))}} 分钟阅读</span></div>
      <p v-if="hotArticle.author" class="hot-author">{{hotArticle.author}}</p>
      <p v-if="hot.translation?.author" class="hot-author" lang="zh-CN">{{hot.translation.author}}</p>
      <div class="hot-hero-actions"><button :disabled="busy" @click="useFeed(hotArticle,hot.source)">存入文章库 <span aria-hidden="true">↗</span></button><a :href="hotArticle.url" target="_blank" rel="noopener noreferrer">打开原文 ↗</a><span>保存后可继续精读与复习</span></div>
    </header>

    <div class="hot-layout">
      <div class="hot-reading-column">
        <article id="hot-original" class="panel hot-reading">
          <div class="hot-section-heading"><div><span class="hot-kicker">READ &amp; LEARN</span><h2>{{hot.translation?'中英对照':'英文原文'}}</h2></div><span class="hot-reading-hint">点击单词，收藏到单词本</span></div>
          <p v-if="!hotArticle.summary" class="muted">正文尚未载入，可打开来源网站查看。</p>
          <div class="token-line hot-paragraph" lang="en"><template v-for="(part,i) in tokens(hotArticle.summary)" :key="i"><button v-if="i%2" class="token" @click="openWord(part,hotArticle.summary.slice(0,3000),hotArticle.title)">{{part}}</button><span v-else>{{part}}</span></template></div>
          <section v-if="hot.translation" id="hot-translation" class="hot-inline-translation"><h3>中文全文</h3><p class="hot-paragraph-translation" lang="zh-CN">{{hot.translation.text}}</p></section>
          <footer class="hot-reading-end"><span aria-hidden="true">—</span> 已读至文末 <span aria-hidden="true">—</span></footer>
        </article>
        <section id="hot-vocabulary" v-if="hotArticle.summary" class="panel hot-vocabulary"><div class="hot-section-heading"><div><span class="hot-kicker">VOCABULARY</span><h2>本篇词汇</h2></div><span class="muted">点击查看并收藏</span></div><div class="hot-word-groups"><div v-for="(terms,index) in hotTerms" :key="index"><h3>{{index===0?'高频词汇':'拓展词汇'}}</h3><div class="hot-word-list"><button v-for="[term,n] in terms" :key="term" class="secondary" @click="openWord(term,hotArticle.summary,hotArticle.title)">{{term}} <span>{{n}}</span></button><p v-if="!terms.length" class="muted">暂无词汇</p></div></div></div></section>
      </div>

      <aside class="hot-study-tools" aria-label="文章学习工具">
        <section class="panel hot-tool-card"><span class="hot-kicker">STUDY TOOLS</span><h2>阅读助手</h2><p class="muted">先读原文，再借助译文理解。</p>
          <div class="hot-tool-group"><h3>中文翻译</h3><button class="secondary" :disabled="busy || !hotArticle.summary || !!hot.translation" @click="translateHot">{{hotTranslating?'正在翻译全文…':hot.translation?'译文已保存':'生成全文中文译文'}}</button><p v-if="hotTranslating" class="muted" role="status">正在翻译标题、作者及全文，完成后自动保存。</p><button v-if="hot.translation" class="plain hot-jump" @click="scrollToSection('hot-translation')">查看中文译文 ↓</button></div>
          <div class="hot-tool-group"><h3>英文配音</h3><button class="secondary" :disabled="busy || !hotArticle.summary || !!hot.audio_url" @click="generateHotSpeech">{{hotSpeechGenerating?'正在生成全文配音…':hot.audio_url?'配音已保存':'生成全文配音'}}</button><p class="muted">全文配音生成后自动保存，再次打开可直接播放。</p></div>
          <div class="hot-tool-group"><h3>阅读练习</h3><p class="muted">读完后，用练习巩固理解。</p><p v-if="hotArticle.summary.length>8000" class="hot-tool-note">题目基于正文前 8000 字符生成。</p><button :disabled="busy || !hotArticle.summary" @click="makeQuiz(hotArticle.summary,hotArticle.title)">生成练习题</button></div>
          <AudioPlayer v-if="hot.audio_url || hotSpeechGenerating" :src="hot.audio_url" :loading="hotSpeechGenerating" :rate="engine.rate" />
          <button class="plain hot-jump" @click="scrollToSection('hot-vocabulary')">查看本篇词汇 ↓</button>
        </section>
        <div class="hot-source-note"><span class="local-dot"></span><p>已获取完整英文正文<br /><span>文章内容来自原站，保留来源与作者。</span></p></div>
      </aside>
    </div>
  </div>
</template>
