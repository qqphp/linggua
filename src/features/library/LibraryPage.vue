<script setup lang="ts">
import type {Playlist, Preview} from '../downloads/useDownloads'

import {api, type Article, type Folder, type Job, type Kind, type Library, type Video, type Word} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'

const props=defineProps<{state:{articleDraft: UnwrapRef<Ref<{ title: string; text: string; url: string; source: string; published: string; category: string; cover: string; }, { title: string; text: string; url: string; source: string; published: string; category: string; cover: string; } | { title: string; text: string; url: string; source: string; published: string; category: string; cover: string; }>>;
autoChinese: UnwrapRef<Ref<boolean, boolean>>;
busy: UnwrapRef<Ref<boolean, boolean>>;
captionFormat: UnwrapRef<Ref<string, string>>;
chooseCover: UnwrapRef<(event: Event) => Promise<void>>;
clearJobs: UnwrapRef<() => Promise<void>>;
codecNames: UnwrapRef<Record<string, string>>;
codecs: UnwrapRef<ComputedRef<string[]>>;
collection: UnwrapRef<Ref<string, string>>;
countGroup: UnwrapRef<(name: string) => number>;
download: UnwrapRef<() => Promise<void>>;
downloadCodec: UnwrapRef<Ref<string, string>>;
downloadHeight: UnwrapRef<Ref<number, number>>;
downloadTrack: UnwrapRef<Ref<string | null, string | null>>;
due: UnwrapRef<ComputedRef<Word[]>>;
editGroup: UnwrapRef<(group?: Folder) => void>;
engine: UnwrapRef<Ref<{ text_url: string; model: string; workspace: string; region: string; voice_us: string; voice_gb: string; rate: number; tts_voice: string; tts_ready: boolean; text_ready: boolean; asr_ready: boolean; ffmpeg: boolean; node: boolean; }, { text_url: string; model: string; workspace: string; region: string; voice_us: string; voice_gb: string; rate: number; tts_voice: string; tts_ready: boolean; text_ready: boolean; asr_ready: boolean; ffmpeg: boolean; node: boolean; } | { text_url: string; model: string; workspace: string; region: string; voice_us: string; voice_gb: string; rate: number; tts_voice: string; tts_ready: boolean; text_ready: boolean; asr_ready: boolean; ffmpeg: boolean; node: boolean; }>>;
enterCoverLink: UnwrapRef<(event: Event) => void>;
failedPosters: UnwrapRef<Ref<string[], string[]>>;
favoritesOnly: UnwrapRef<Ref<boolean, boolean>>;
filter: UnwrapRef<Ref<string, string>>;
folderDelete: UnwrapRef<Ref<string, string>>;
folderDescription: UnwrapRef<Ref<string, string>>;
folderLabel: UnwrapRef<ComputedRef<string>>;
folderMove: UnwrapRef<Ref<string, string>>;
folderName: UnwrapRef<Ref<string, string>>;
folderPrevious: UnwrapRef<Ref<string, string>>;
folderSort: UnwrapRef<Ref<number, number>>;
folders: UnwrapRef<(target: Kind) => string[]>;
form: UnwrapRef<Ref<string, string>>;
generateSpeech: UnwrapRef<(text: string, play?: boolean) => Promise<void>>;
go: UnwrapRef<(path: string) => void>;
groupCards: UnwrapRef<ComputedRef<{ count: number; completed: number; recent: string; kind: Kind; name: string; description: string; sort: number; }[]>>;
groupOrder: UnwrapRef<Ref<string, string>>;
groupSearch: UnwrapRef<Ref<string, string>>;
groups: UnwrapRef<ComputedRef<Folder[]>>;
heights: UnwrapRef<ComputedRef<number[]>>;
id: UnwrapRef<ComputedRef<string>>;
inspect: UnwrapRef<() => Promise<void>>;
inspecting: UnwrapRef<Ref<boolean, boolean>>;
jobs: UnwrapRef<Ref<{ error_code?: string | undefined; recovery_action?: "none" | "retry" | "resume" | "manual_check" | "fetch_captions" | undefined; id: number; kind: string; video_id: string; state: string; progress: number | null; detail: string; resumable: number; }[], Job[] | { error_code?: string | undefined; recovery_action?: "none" | "retry" | "resume" | "manual_check" | "fetch_captions" | undefined; id: number; kind: string; video_id: string; state: string; progress: number | null; detail: string; resumable: number; }[]>>;
kind: UnwrapRef<ComputedRef<Kind>>;
lib: UnwrapRef<Ref<{ grammar?: string[] | undefined; videos: { completed?: number | undefined; id: string; title: string; position: number; duration: number; collection: string; updated: string; demo: number; subtitle?: [number, number, string, string, string][] | undefined; }[]; articles: { completed?: number | undefined; paragraphs?: number | undefined; cover?: string | undefined; has_cover?: number | undefined; id: number; title: string; category: string; source: string; url: string; published: string; updated: string; position: number; demo: number; body?: [string, string][] | undefined; }[]; words: { phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }[]; folders: { kind: Kind; name: string; description: string; sort: number; }[]; favorites: { kind: string; item: string; }[]; today: string; }, Library | { grammar?: string[] | undefined; videos: { completed?: number | undefined; id: string; title: string; position: number; duration: number; collection: string; updated: string; demo: number; subtitle?: [number, number, string, string, string][] | undefined; }[]; articles: { completed?: number | undefined; paragraphs?: number | undefined; cover?: string | undefined; has_cover?: number | undefined; id: number; title: string; category: string; source: string; url: string; published: string; updated: string; position: number; demo: number; body?: [string, string][] | undefined; }[]; words: { phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }[]; folders: { kind: Kind; name: string; description: string; sort: number; }[]; favorites: { kind: string; item: string; }[]; today: string; }>>;
libraryCount: UnwrapRef<ComputedRef<number>>;
libraryPage: UnwrapRef<Ref<number, number>>;
libraryPages: UnwrapRef<ComputedRef<number>>;
librarySort: UnwrapRef<Ref<string, string>>;
libraryStatus: UnwrapRef<Ref<string, string>>;
manager: UnwrapRef<ComputedRef<boolean>>;
navIconPaths: UnwrapRef<Record<string, string>>;
page: UnwrapRef<ComputedRef<string>>;
pageItems: UnwrapRef<<T>(items: T[], page: number, size: number) => T[]>;
pageSize: UnwrapRef<ComputedRef<5 | 6>>;
pageTitle: UnwrapRef<ComputedRef<string>>;
pasteLink: UnwrapRef<() => Promise<void>>;
permission: UnwrapRef<Ref<boolean, boolean>>;
playlist: UnwrapRef<Ref<Playlist | undefined, Playlist | undefined>>;
playlistSelection: UnwrapRef<Ref<string[], string[]>>;
poster: UnwrapRef<any>;
preview: UnwrapRef<Ref<Preview | undefined, Preview | undefined>>;
removeGroup: UnwrapRef<() => Promise<void>>;
retry: UnwrapRef<(job: Job) => void>;
retryCaptions: UnwrapRef<(job: Job) => Promise<void>>;
saveArticle: UnwrapRef<() => Promise<void>>;
saveFolder: UnwrapRef<() => Promise<void>>;
search: UnwrapRef<Ref<string, string>>;
section: UnwrapRef<ComputedRef<string>>;
source: UnwrapRef<Ref<string, string>>;
stamp: UnwrapRef<(seconds: number) => string>;
startReview: UnwrapRef<() => void>;
states: UnwrapRef<Record<string, string>>;
text: UnwrapRef<Ref<string, string>>;
url: UnwrapRef<Ref<string, string>>;
visibleArticles: UnwrapRef<ComputedRef<Article[]>>;
visibleVideos: UnwrapRef<ComputedRef<Video[]>>;
visibleWords: UnwrapRef<ComputedRef<Word[]>>}}>()
const {articleDraft,autoChinese,busy,captionFormat,chooseCover,clearJobs,codecNames,codecs,collection,countGroup,download,downloadCodec,downloadHeight,downloadTrack,due,editGroup,engine,enterCoverLink,failedPosters,favoritesOnly,filter,folderDelete,folderDescription,folderLabel,folderMove,folderName,folderPrevious,folderSort,folders,form,generateSpeech,go,groupCards,groupOrder,groupSearch,groups,heights,id,inspect,inspecting,jobs,kind,lib,libraryCount,libraryPage,libraryPages,librarySort,libraryStatus,manager,navIconPaths,page,pageItems,pageSize,pageTitle,pasteLink,permission,playlist,playlistSelection,poster,preview,removeGroup,retry,retryCaptions,saveArticle,saveFolder,search,section,source,stamp,startReview,states,text,url,visibleArticles,visibleVideos,visibleWords}=toRefs(props.state)
</script>
<template>

        <div v-if="!manager && section!=='add'" class="page-head library-page-head"><div><p>{{section==='download'?'粘贴视频链接，查看解析信息并选择下载设置。':page==='videos'?'按合集整理视频，在精听与跟读中听懂每一句。':page==='articles'?'按主题探索文章，在阅读、聆听与练习中积累英语。':'按词典整理词汇，让每个新单词成为长期记忆。'}}</p></div>
          <div class="actions"><button class="secondary" @click="go(page+'/manage')">{{page==='videos'?'管理合集':page==='articles'?'管理分类':'管理词典'}}</button>
            <button v-if="page==='videos'" @click="go('videos/download')">下载视频</button>
            <button v-else-if="page==='articles'" @click="go('articles/add')">添加文章</button>
            <button v-else @click="go('words/add')">添加单词</button></div>
        </div>
        <template v-if="manager">
          <a class="back" :href="'#'+page">返回{{pageTitle}}</a>
          <div class="page-head"><div><p>维护{{folderLabel}}名称、说明和展示顺序。</p></div></div>
          <div class="draft-grid">
            <div class="panel list">
              <h2>{{groups.length}} 个{{folderLabel}}</h2>
              <table class="draft-table"><thead><tr><th>{{folderLabel}}名称</th><th>数量</th><th>排序</th><th>操作</th></tr></thead>
              <tbody><tr v-for="group in groups" :key="group.name" :class="{selected:folderPrevious===group.name}"><td>{{group.name}}<small v-if="group.description">{{group.description}}</small></td><td>{{countGroup(group.name)}}</td><td>{{group.sort}}</td>
                <td v-if="['未归入合集','未分类'].includes(group.name)"><small>系统默认</small></td><td v-else><button class="plain" @click="editGroup(group)">编辑</button><button class="plain" @click="folderDelete=group.name;folderMove=''">删除</button></td></tr></tbody></table>
              <form v-if="folderDelete" class="stack inset" @submit.prevent="removeGroup">
                <p>删除「{{folderDelete}}」后，{{kind==='video'?'视频将移到「未归入合集」':kind==='article'?'文章将移到「未分类」':'原有单词会保留'}}。</p>
                <label v-if="kind==='word' && countGroup(folderDelete)">迁移至<select v-model="folderMove" required><option value="">选择词典</option><option v-for="target in groups.filter(x=>x.name!==folderDelete)" :key="target.name">{{target.name}}</option></select></label>
                <div class="actions"><button :disabled="busy">确认删除</button><button type="button" class="secondary" @click="folderDelete=''">取消</button></div>
              </form>
            </div>
            <form class="panel stack" @submit.prevent="saveFolder">
              <div class="section-head tight"><h2>编辑{{folderLabel}}</h2><button class="secondary" type="button" @click="editGroup()">新建{{folderLabel}}</button></div>
              <label>名称<input v-model.trim="folderName" required maxlength="160"></label>
              <label>说明<textarea v-model.trim="folderDescription" rows="3" maxlength="500"></textarea></label>
              <label>展示顺序<input v-model.number="folderSort" type="number" min="0" max="9999" required></label>
              <div><button :disabled="busy">保存{{folderLabel}}</button></div>
            </form>
          </div>
        </template>
        <template v-if="section==='download'">
          <div class="tabs"><a class="button-link" href="#videos">合集</a><a class="button-link selected" href="#videos/download">下载</a></div>
          <div class="draft-grid"><div class="stack">
            <form class="panel stack" @submit.prevent="inspect">
              <label>YouTube 视频链接<input v-model.trim="url" :disabled="inspecting" required type="url" placeholder="单个视频或播放列表地址" @input="preview=undefined;playlist=undefined;permission=false"></label>
              <div class="actions"><button type="button" class="secondary" :disabled="busy" @click="pasteLink">粘贴</button><button :disabled="busy">{{inspecting?'正在解析…':'解析'}}</button></div>
              <div v-if="inspecting" class="parse-status stack compact" role="status"><span>正在连接 YouTube，获取标题、画质和字幕信息…</span><progress aria-label="视频解析进行中"></progress><small>通常需要几秒至一分半，请稍候。</small></div>
            </form>
            <section v-if="playlist" class="panel stack"><h2>{{playlist.title}}</h2><p>{{playlist.entries.length}} 个可选视频<span v-if="playlist.limited"> · 仅显示前 100 个</span></p>
              <label class="check" v-for="entry in playlist.entries" :key="entry.id"><input type="checkbox" v-model="playlistSelection" :value="entry.id">{{entry.title}}</label>
              <div class="download-options"><label>画质上限<select v-model.number="downloadHeight"><option :value="360">360p</option><option :value="720">720p</option><option :value="1080">1080p</option></select></label><label>编码<select v-model="downloadCodec"><option value="auto">自动</option><option value="avc">AVC</option><option value="vp9">VP9</option><option value="av1">AV1</option></select></label><label>字幕格式<select v-model="captionFormat"><option value="srt">SRT</option><option value="vtt">VTT</option></select></label><label>归入合集<select v-model="collection"><option v-for="group in folders('video')" :key="group">{{group}}</option></select></label></div>
              <label class="check"><input type="checkbox" v-model="permission">我确认有权依平台条款保存所选视频</label><div><button :disabled="busy || !permission || !playlistSelection.length" @click="download">下载所选并加入合集</button></div>
            </section>
            <template v-if="preview">
              <section class="panel stack"><div class="section-head tight"><h2>解析结果</h2><button class="secondary" :disabled="busy" @click="inspect">重新解析</button></div>
                <div class="metadata"><img v-if="preview.thumbnail && preview.thumbnail.startsWith('https://i.ytimg.com/')" :src="preview.thumbnail" alt="视频封面" referrerpolicy="no-referrer"><div class="stack compact"><h3>{{preview.title}}</h3><p>视频 ID {{preview.id}} · {{stamp(preview.duration)}}</p><p>频道 {{preview.channel || '未知'}} · 上传日期 {{preview.uploaded || '未知'}}</p><p v-if="preview.views!=null">播放量 {{preview.views.toLocaleString()}}</p></div></div>
                <p v-if="preview.description">{{preview.description.slice(0,450)}}</p><p>可用画质 {{heights.join('p、')}}p</p>
                <details v-if="preview.tracks.length"><summary>可下载字幕（{{preview.tracks.length}}）</summary><p>{{preview.tracks.map(x=>x.label).join(' · ')}}</p></details><p v-else>无原始字幕</p>
                <details v-if="preview.chapters.length" open><summary>章节（{{preview.chapters.length}}）</summary><p v-for="chapter in preview.chapters" :key="chapter.start">{{stamp(chapter.start)}} {{chapter.title}}</p></details>
              </section>
              <section class="panel stack"><h2>下载设置</h2><div class="download-options">
                <label>画质<select v-model.number="downloadHeight" @change="downloadCodec='auto'"><option v-for="height in heights" :value="height" :key="height">{{height}}p</option></select></label>
                <label>编码<select v-model="downloadCodec"><option value="auto">自动</option><option v-for="codec in codecs" :key="codec" :value="codec">{{codecNames[codec]}}</option></select></label>
                <label>字幕语言<select v-model="downloadTrack"><option :value="null">自动选择英文字幕</option><option value="">不下载字幕</option><option v-for="track in preview.tracks" :value="track.id" :key="track.id">{{track.label}}</option></select></label>
                <label>字幕格式<select v-model="captionFormat"><option value="srt">SRT</option><option value="vtt">VTT</option></select></label>
              </div><label>归入合集<select v-model="collection"><option v-for="group in folders('video')" :key="group">{{group}}</option></select></label>
              <label class="check"><input v-model="permission" type="checkbox">我确认有权依平台条款保存这个视频</label>
              <div><button :disabled="busy || !permission" @click="download">下载并加入合集</button></div></section>
            </template>
          </div><aside class="panel stack">
            <div class="section-head tight"><h2>下载队列</h2><button class="plain" v-if="jobs.some(x=>x.state==='succeeded')" @click="clearJobs">清空已完成</button></div>
            <p v-if="!jobs.length" class="muted">暂无任务。</p>
            <div v-for="job in jobs" :key="job.id" class="stack compact job-item"><strong>{{lib.videos.find(x=>x.id===job.video_id)?.title || job.video_id}}</strong><small>{{states[job.state]}} · {{job.detail}}</small>
              <progress v-if="job.progress!==null" :value="job.progress" max="100"></progress>
              <button v-if="job.state==='failed' && !job.detail.includes('结果未知')" class="secondary" :disabled="busy" @click="retry(job)">{{job.resumable?'继续查询':'重试'}}</button>
              <button v-if="job.state==='succeeded' && job.recovery_action==='fetch_captions'" class="secondary" :disabled="busy" @click="retryCaptions(job)">{{busy?'处理中…':'重试获取字幕'}}</button>
              <a v-if="job.state==='succeeded'" :href="'#video/'+job.video_id">打开视频</a></div>
          </aside></div>
        </template>
        <a v-if="form==='article'" href="#articles" class="back">返回文章库</a>

        <div v-if="form==='article'" class="draft-grid"><form class="panel stack" @submit.prevent="saveArticle">
          <label>标题<input v-model.trim="articleDraft.title" required maxlength="160"></label>
          <div class="two"><label>来源<input v-model.trim="articleDraft.source" maxlength="120" placeholder="媒体或作者"></label>
            <label>分类<select v-model="articleDraft.category"><option v-for="group in folders('article')" :key="group">{{group}}</option></select></label></div>
          <label>封面链接<input :value="articleDraft.cover.startsWith('data:')?'':articleDraft.cover" type="url" placeholder="https://…" @input="enterCoverLink($event)"></label><label>或上传封面<input type="file" accept="image/png,image/jpeg,image/webp" @change="chooseCover"></label><img v-if="articleDraft.cover" class="article-cover" :src="articleDraft.cover" alt="封面预览" referrerpolicy="no-referrer">
          <label>原文链接<input v-model.trim="articleDraft.url" type="url"></label>
          <label>发布日期<input v-model.trim="articleDraft.published" maxlength="120" placeholder="例如 2026-12-04"></label>
          <label>英文正文<textarea v-model="articleDraft.text" required rows="7" maxlength="80000" placeholder="将英文正文粘贴到这里，按原文段落换行。"></textarea></label>
          <label class="check"><input v-model="autoChinese" :disabled="!engine.text_ready" type="checkbox">添加后生成逐段中文翻译</label><div><button :disabled="busy">保存并精读</button></div>
        </form><aside class="panel stack"><h2>开始一篇精读</h2><div class="inset"><h3>01 / 保存英文原文</h3><p>保留原文段落，方便逐段阅读和反复聆听。</p></div><div class="inset"><h3>02 / 中英对照</h3><p>可使用文字模型生成中文，也可先读内置练习。</p></div><div class="inset"><h3>03 / 在原句里记单词</h3><p>点击文章中的英文单词，连同原句一起加入单词本。</p></div></aside></div>
        <template v-if="!manager && !['download','add'].includes(section)">
        <div v-if="page==='videos'" class="tabs"><a class="button-link selected" href="#videos">合集</a><a class="button-link" href="#videos/download">下载</a></div>
        <div class="draft-grid library-layout library-browser">
        <aside class="panel stack collection-sidebar"><button class="plain collection-all" :class="{selected:!filter&&!favoritesOnly}" :aria-pressed="!filter&&!favoritesOnly" @click="filter='';favoritesOnly=false">全部{{folderLabel}} · {{groups.length}}</button>
          <label class="collection-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input v-model="groupSearch" :aria-label="'搜索'+folderLabel+'名称'" :placeholder="'搜索'+folderLabel+'名称'"></label>
          <select v-model="groupOrder" class="collection-order" :aria-label="folderLabel+'排序'"><option value="default">展示顺序 ↓</option><option value="recent">最近学习 ↓</option><option value="name">名称 A–Z</option></select>
          <button v-if="page!=='words'" class="secondary collection-card" :class="{selected:favoritesOnly}" :aria-pressed="favoritesOnly" @click="filter='';favoritesOnly=true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></svg><span><strong>我的收藏</strong><small>{{lib.favorites.filter(x=>x.kind===kind).length}} {{page==='videos'?'个视频':'篇文章'}}</small></span></button>
          <button class="secondary collection-card" v-for="group in groupCards" :key="group.name" :class="{selected:filter===group.name}" :aria-pressed="filter===group.name" @click="filter=group.name;favoritesOnly=false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5h6l2 3h10v12H3z"/></svg><span><strong>{{group.name}}</strong><small>{{group.count}} {{page==='videos'?'个视频':page==='articles'?'篇文章':'个单词'}} · {{kind==='word'?'已安排复习':'已完成'}} {{group.completed}}</small></span></button><p v-if="!groupCards.length" class="muted">没有匹配的{{folderLabel}}。</p></aside>
        <div class="library-content">
          <div class="section-head tight library-heading"><div><h2>{{favoritesOnly?'我的收藏':filter || (page==='videos'?'全部视频':page==='articles'?'全部文章':'全部单词')}}</h2><p class="muted">{{libraryCount}} {{page==='articles'?'篇文章':page==='videos'?'个视频':'个单词'}}</p></div><button v-if="page==='words'" :disabled="!due.some(x=>!filter||x.deck===filter)" @click="startReview">开始打字复习</button></div>
          <div class="filterbar library-filters"><input v-model="search" aria-label="搜索当前库" :placeholder="page==='words'?'搜索单词或释义':'搜索标题或来源'">
            <select v-model="librarySort" aria-label="排序方式"><option value="default">默认顺序</option><option value="title">{{page==='words'?'单词 A–Z':'标题 A–Z'}}</option><option v-if="page!=='words'" value="recent">最近学习</option></select>
            <select v-model="libraryStatus" aria-label="学习状态"><option value="all">全部状态</option><template v-if="page==='words'"><option value="due">待复习</option><option value="scheduled">已安排复习</option></template><template v-else><option value="new">未开始</option><option value="started">学习中</option><option value="completed">已完成</option></template></select>
          </div>
          <div v-if="page==='videos'" class="start-grid library-grid">
            <a v-for="item in pageItems(visibleVideos,libraryPage,pageSize)" :key="item.id" class="launch" :href="'#video/'+item.id"><div class="video-thumb"><img v-if="!failedPosters.includes(item.id)" :src="item.demo?poster:'/api/video/'+item.id+'/poster'" alt="" loading="lazy" @error="failedPosters.push(item.id)"><div v-else class="video-placeholder" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><path :d="navIconPaths.videos"/></svg></div><small class="duration">{{stamp(item.duration)}}</small></div><div><span>{{item.collection}}</span><h3>{{item.title}}</h3><p>{{item.completed?'已学完':item.updated?'学习中':'未开始'}}{{item.demo?' · 内置练习':''}}</p></div></a>
          </div>
          <div v-if="page==='articles'" class="article-list">
            <a v-for="item in pageItems(visibleArticles,libraryPage,pageSize)" :key="item.id" :href="'#article/'+item.id" class="article-list-card"><span class="article-symbol"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path :d="navIconPaths.words"/></svg></span><div class="article-list-text"><h3>{{item.title}}</h3><p>{{item.category}} · {{item.demo?'内置练习':item.source || '手动添加'}}</p><small v-if="item.published">{{item.published}}</small></div><div class="article-list-action"><small :class="{'status-complete':item.completed}">{{item.completed?'已读完':item.updated?'学习中':'未读'}}<span v-if="item.updated && !item.completed && item.paragraphs" class="reading-position">第 {{Math.min(item.position+1,item.paragraphs)}} / {{item.paragraphs}} 段</span></small><span class="button-link">{{item.completed?'重读':'阅读'}} →</span></div></a>
          </div>
          <div v-if="page==='words' && libraryCount" class="panel word-list">
            <div v-for="word in pageItems(visibleWords,libraryPage,pageSize)" :key="word.id" class="list-row word-row"><div><h3 lang="en">{{word.term}}</h3><p><span v-if="word.phonetic" class="word-phonetic">{{word.phonetic}}</span>{{word.meaning}} · {{word.deck}}</p><details v-if="word.examples.length"><summary>释义 / 例句</summary><p v-for="example in word.examples" :key="example.sentence+example.source" lang="en">{{example.sentence}}<small>{{example.source}}</small></p></details></div><div class="actions"><span class="tag">{{word.due<=lib.today?'待复习':'下次 '+word.due}}</span><button class="secondary" :disabled="busy" @click="generateSpeech(word.term)">朗读</button></div></div>
          </div>
          <div v-if="!libraryCount" class="panel empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path :d="navIconPaths[page]"/></svg><h3>没有匹配的{{page==='words'?'单词':page==='articles'?'文章':'视频'}}</h3><p>试试其他关键词，或调整分类和学习状态。</p><button class="secondary" @click="search='';filter='';libraryStatus='all';favoritesOnly=false">查看全部</button></div>
          <div v-if="libraryCount" class="pagination"><small>共 {{libraryCount}} {{page==='articles'?'篇':'个'}} · 每页 {{pageSize}} {{page==='articles'?'篇':'个'}}</small><div class="actions"><button class="secondary" :disabled="libraryPage===1" @click="libraryPage--">上一页</button><span aria-live="polite">{{libraryPage}} / {{libraryPages}}</span><button class="secondary" :disabled="libraryPage===libraryPages" @click="libraryPage++">下一页</button></div></div>
        </div></div></template>

</template>
