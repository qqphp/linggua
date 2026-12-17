<script setup lang="ts">
import {toRefs, type UnwrapRef} from 'vue'
import type {Library} from '../../api'
import {pageItems} from '../../library'
import type {useLibrary} from './useLibrary'

const props=defineProps<{state:UnwrapRef<ReturnType<typeof useLibrary>> & {
  busy: boolean
  generateSpeech: (text:string)=>Promise<void>
  go: (path:string)=>void
  lib: Library
  navIconPaths: Record<string,string>
  page: string
  pageTitle: string
  poster: string
  section: string
  startReview: (deck:string)=>void
}}>()
const {busy,countGroup,due,editGroup,failedPosters,favoritesOnly,filter,folderDelete,folderDescription,
  folderLabel,folderMove,folderName,folderPrevious,folderSort,generateSpeech,go,groupCards,groupOrder,
  groupSearch,groups,kind,lib,libraryCount,libraryPage,libraryPages,librarySort,libraryStatus,manager,
  navIconPaths,page,pageSize,pageTitle,poster,removeGroup,saveFolder,search,section,stamp,startReview,
  visibleArticles,visibleVideos,visibleWords}=toRefs(props.state)
</script>
<template>

        <div v-if="!manager && section!=='add'" class="page-head library-page-head"><div><p>{{page==='videos'?'按合集整理视频，在精听与跟读中听懂每一句。':page==='articles'?'按主题探索文章，在阅读、聆听与练习中积累英语。':'按词典整理词汇，让每个新单词成为长期记忆。'}}</p></div>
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
                <td v-if="(kind==='video' && group.name==='未归入合集') || (kind==='article' && group.name==='未分类')"><small>系统默认</small></td><td v-else><button class="plain" @click="editGroup(group)">编辑</button><button class="plain" @click="folderDelete=group.name;folderMove=''">删除</button></td></tr></tbody></table>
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
        <template v-if="!manager && section!=='add'">
        <div v-if="page==='videos'" class="tabs"><a class="button-link selected" href="#videos">合集</a><a class="button-link" href="#videos/download">下载</a></div>
        <div class="draft-grid library-layout library-browser">
        <aside class="panel stack collection-sidebar"><button class="plain collection-all" :class="{selected:!filter&&!favoritesOnly}" :aria-pressed="!filter&&!favoritesOnly" @click="filter='';favoritesOnly=false">全部{{folderLabel}} · {{groups.length}}</button>
          <label class="collection-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input v-model="groupSearch" :aria-label="'搜索'+folderLabel+'名称'" :placeholder="'搜索'+folderLabel+'名称'"></label>
          <select v-model="groupOrder" class="collection-order" :aria-label="folderLabel+'排序'"><option value="default">展示顺序 ↓</option><option value="recent">最近学习 ↓</option><option value="name">名称 A–Z</option></select>
          <button v-if="page!=='words'" class="secondary collection-card" :class="{selected:favoritesOnly}" :aria-pressed="favoritesOnly" @click="filter='';favoritesOnly=true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></svg><span><strong>我的收藏</strong><small>{{lib.favorites.filter(x=>x.kind===kind).length}} {{page==='videos'?'个视频':'篇文章'}}</small></span></button>
          <button class="secondary collection-card" v-for="group in groupCards" :key="group.name" :class="{selected:filter===group.name}" :aria-pressed="filter===group.name" @click="filter=group.name;favoritesOnly=false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5h6l2 3h10v12H3z"/></svg><span><strong>{{group.name}}</strong><small>{{group.count}} {{page==='videos'?'个视频':page==='articles'?'篇文章':'个单词'}} · {{kind==='word'?'已安排复习':'已完成'}} {{group.completed}}</small></span></button><p v-if="!groupCards.length" class="muted">没有匹配的{{folderLabel}}。</p></aside>
        <div class="library-content">
          <div class="section-head tight library-heading"><div><h2>{{favoritesOnly?'我的收藏':filter || (page==='videos'?'全部视频':page==='articles'?'全部文章':'全部单词')}}</h2><p class="muted">{{libraryCount}} {{page==='articles'?'篇文章':page==='videos'?'个视频':'个单词'}}</p></div><button v-if="page==='words'" :disabled="!due.some(x=>!filter||x.deck===filter)" @click="startReview(filter)">开始打字复习</button></div>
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
