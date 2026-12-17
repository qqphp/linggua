<script setup lang="ts">
import {toRefs, type UnwrapRef} from 'vue'
import AudioPlayer from '../../components/AudioPlayer.vue'
import type {EngineSettings} from '../../api'
import type {useReading} from './useReading'
const props=defineProps<{state:UnwrapRef<ReturnType<typeof useReading>> & {
  engine:EngineSettings;tokens:(text:string)=>string[];openWord:(term?:string,sentence?:string,title?:string)=>void
}}>()
const {isDetail,article,version,query,topic,level,currentPage,loading,error,syncing,syncProgress,searched,compare,topics,filtered,pages,visible,paragraphs,readingUrl,worksheetUrl,load,search,changeTopic,changeLevel,tokens,openWord,engine,showChinese,studyError,pending,translating,speaking,generate}=toRefs(props.state)
function top(){window.scrollTo(0,0)}
const levelNames=['入门阅读','进阶阅读','拓展阅读']
</script>

<template>
  <div class="reading-page" :aria-busy="loading">
    <div class="tabs" role="tablist" aria-label="阅读分类"><button id="graded-news-tab" role="tab" aria-selected="true" aria-controls="graded-news-panel" class="selected">分级新闻</button></div>
    <div id="graded-news-panel" role="tabpanel" aria-labelledby="graded-news-tab">
    <div class="reading-brand"><span class="tag">NEWS BY LEVELS</span><span>每天一点，读懂世界</span><a href="https://newsbylevels.com/" target="_blank" rel="noopener noreferrer">来源网站 ↗</a></div>
    <section v-if="loading" class="panel reading-loading" role="status"><span class="reading-spinner" aria-hidden="true"></span><div v-if="syncing" class="reading-import"><strong>首次导入分级新闻</strong><p v-if="syncProgress.total">已保存 {{syncProgress.saved}} / {{syncProgress.total}} 篇文章（三个等级）</p><p v-else>正在获取文章目录…</p><progress v-if="syncProgress.total" :value="syncProgress.saved" :max="syncProgress.total" aria-label="文章导入进度"></progress><small>完成后可离线阅读；离开页面会暂停，再次进入可继续。</small></div><span v-else>正在加载阅读内容…</span></section>
    <section v-if="error" class="panel stack" role="alert"><p>{{error}}</p><div class="actions"><button @click="load()">重试</button><a href="#reading">返回阅读目录</a></div></section>
    <template v-if="!isDetail && !loading && !error">
      <header class="reading-intro"><div><small>READ A LITTLE. LEARN A LOT.</small><h2>用适合自己的英语，<br>发现更大的世界。</h2><p>同一则新闻，三种阅读难度。从短篇开始，慢慢读懂。</p></div><div class="reading-level-guide"><strong>从 Level 1 开始也很好</strong><p>先读懂大意，再尝试更丰富的表达。<br>阅读等级是平台的分档，不代表考试等级。</p><a href="https://newsbylevels.com/learn-english-with-news/" target="_blank" rel="noopener noreferrer">查看学习指南 ↗</a></div></header>
      <section class="panel reading-filters" aria-label="筛选阅读文章">
        <form class="reading-search" @submit.prevent="search"><label>搜索新闻<input v-model="query" maxlength="120" placeholder="输入英文标题或关键词，例如 space"></label><button :disabled="loading">搜索</button></form>
        <label>主题<select v-model="topic" @change="changeTopic"><option value="">全部主题</option><option v-for="name in topics" :key="name">{{name}}</option></select></label>
        <fieldset class="reading-levels"><legend>阅读难度</legend><button v-for="n in 3" :key="n" class="secondary" :aria-pressed="level===n" @click="changeLevel(n)">Level {{n}}<small>{{levelNames[n-1]}}</small></button></fieldset>
      </section>
      <div class="section-head reading-results"><h2>{{searched?'搜索结果':'阅读目录'}} <span class="muted">{{filtered.length}} 篇</span></h2><span v-if="searched" class="muted">搜索本地全部文章的标题与摘要</span><a href="https://newsbylevels.com/feed.php" target="_blank" rel="noopener noreferrer">订阅 RSS ↗</a></div>
      <p v-if="!filtered.length" class="panel">暂无匹配文章，试试其他关键词或主题。</p>
      <div class="reading-cards"><a v-for="(item,index) in visible" :key="item.slug" :href="'#reading/'+item.slug" class="panel reading-card"><div class="reading-card-top"><span>{{item.topic}}</span><small>{{(item.created_at || item.date_published || '').slice(0,10)}}</small></div><span class="reading-card-number" aria-hidden="true">{{String((currentPage-1)*12+index+1).padStart(2,'0')}}</span><h3 lang="en">{{item.title}}</h3><p lang="en">{{item.excerpt || item.summary}}</p><div class="reading-card-bottom"><span>Level {{level}} · {{levelNames[level-1]}}</span><strong>开始阅读 →</strong></div></a></div>
      <div v-if="pages>1" class="reading-pagination"><button class="secondary" :disabled="currentPage===1" @click="currentPage--;top()">上一页</button><span>{{currentPage}} / {{pages}}</span><button class="secondary" :disabled="currentPage===pages" @click="currentPage++;top()">下一页</button></div>
    </template>
    <template v-if="article && version && !loading">
      <a class="back" href="#reading">← 返回阅读目录</a>
      <header class="reading-article-head"><span class="tag">{{article.topic}} · Level {{level}}</span><h2 lang="en">{{version.title}}</h2><p v-if="showChinese && version.translation" class="reading-chinese-title" lang="zh-CN">{{version.translation.title}}</p><p lang="en">{{version.summary}}</p><p v-if="showChinese && version.translation" class="reading-chinese" lang="zh-CN">{{version.translation.summary}}</p><small>{{(article.created_at || '').slice(0,10)}} · News by Levels</small></header>
      <div class="reading-layout">
        <article class="panel reading-passage"><div class="section-head"><h2>{{showChinese && version.translation?'中英对照':'英文正文'}}</h2><span class="muted">点击单词，收藏到单词本</span></div>
          <AudioPlayer v-if="version.audio_url || speaking" :key="article.slug+'-'+level" :src="version.audio_url" :loading="speaking" :rate="engine.rate" load-error-message="配音加载失败，请重新打开文章后重试。"/>
          <section v-for="(paragraph,index) in paragraphs" :key="level+'-'+index" class="reading-paragraph-pair"><div class="reading-paragraph" lang="en"><template v-for="(part,i) in tokens(paragraph)" :key="i"><button v-if="i%2" class="token" @click="openWord(part,paragraph.slice(0,3000),version.title)">{{part}}</button><span v-else>{{part}}</span></template></div><p v-if="showChinese && version.translation" class="reading-chinese" lang="zh-CN">{{version.translation.paragraphs[index]}}</p></section>
          <footer>读完了，试试另一个等级，发现不同的表达。</footer>
        </article>
        <aside class="stack reading-tools"><section class="panel stack"><h2>按自己的节奏读</h2><div class="reading-level-switch"><button v-for="n in 3" :key="n" class="secondary" :aria-pressed="level===n" @click="changeLevel(n)">Level {{n}}<small>{{levelNames[n-1]}}</small></button></div><button class="secondary" :aria-expanded="compare" @click="compare=!compare">{{compare?'收起':'查看'}}三档对照</button><div class="reading-study-actions"><h3>中文与配音</h3><button v-if="!version.translation" class="secondary" :disabled="!!pending || !engine.text_ready" @click="generate('translation')">{{translating?'正在翻译…':'翻译成中文'}}</button><button v-else class="secondary" :aria-pressed="showChinese" @click="showChinese=!showChinese">{{showChinese?'隐藏中文':'显示中文'}}</button><small v-if="version.translation">当前等级译文已保存</small><button v-if="!version.audio_url" class="secondary" :disabled="!!pending || !engine.tts_ready" @click="generate('speech')">{{speaking?'正在生成配音…':'生成英文配音'}}</button><small v-else>当前等级配音已保存，可直接播放</small><p v-if="pending" role="status">正在为 Level {{pending.level}} {{pending.kind==='translation'?'翻译并保存中文…':'生成并保存英文配音…'}}</p><progress v-if="translating" aria-label="中文翻译进行中"></progress><p v-if="studyError" class="message bad" role="alert">{{studyError}}</p><a v-if="!engine.text_ready || !engine.tts_ready" href="#settings">在设置中配置文字模型与百炼语音</a><small>按文章和等级分别保存，再次打开无需重复生成。</small></div><a :href="readingUrl" target="_blank" rel="noopener noreferrer">原站阅读 · 词汇与逐段翻译 ↗</a><a :href="readingUrl+'#learning-title'" target="_blank" rel="noopener noreferrer">官方阅读练习 ↗</a><a :href="worksheetUrl" target="_blank" rel="noopener noreferrer">打印学习讲义 ↗</a><a :href="worksheetUrl+'&answers=1'" target="_blank" rel="noopener noreferrer">讲义答案与教师指南 ↗</a><p class="muted">官方词汇、翻译和练习在来源网站打开；可用内容以该篇原文为准。</p></section><p class="reading-attribution">内容由 News by Levels 提供。</p></aside>
      </div>
      <section v-if="compare" class="panel reading-compare"><h2>同一新闻，三种表达</h2><div><article v-for="item in article.levels" :key="item.level"><span class="tag">Level {{item.level}}</span><h3 lang="en">{{item.title}}</h3><p lang="en">{{item.paragraphs.join('\n\n')}}</p></article></div></section>
    </template>
    </div>
  </div>
</template>
