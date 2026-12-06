<script setup lang="ts">

import {type Feed} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{busy: boolean;
feed: UnwrapRef<Ref<{ data: { title: string; url: string; summary: string; date: string; rank_date?: string | undefined; score?: number | undefined; comments?: number | undefined; author?: string | undefined; }[]; saved: string; warning?: string | undefined; }, Feed | { data: { title: string; url: string; summary: string; date: string; rank_date?: string | undefined; score?: number | undefined; comments?: number | undefined; author?: string | undefined; }[]; saved: string; warning?: string | undefined; }>>;
hotDetail: UnwrapRef<(item: Feed["data"][number]) => void>;
loadFeed: UnwrapRef<(force?: boolean) => Promise<void>>;
ranking: UnwrapRef<Ref<string, string>>;
rankings: UnwrapRef<string[][]>;
recentDays: UnwrapRef<ComputedRef<{ date: string; day: string; seconds: number; }[]>>;
snapshot: UnwrapRef<Ref<string, string>>;
source: UnwrapRef<Ref<string, string>>;
sourceNames: UnwrapRef<Record<string, string>>;
url: UnwrapRef<Ref<string, string>>}}>()
const {busy,feed,hotDetail,loadFeed,ranking,rankings,recentDays,snapshot,source,sourceNames,url}=toRefs(props.state)
</script>
<template>

        <div class="page-head"><div><p>按来源查看英文热门内容。</p></div></div>
        <div class="tabs"><button v-for="(name,key) in sourceNames" :key="key" :class="{selected:source===key}" :disabled="busy" @click="source=key;snapshot='';loadFeed()">{{name}}</button></div>
        <div class="draft-grid"><div class="stack">
          <section class="panel stack"><div class="section-head tight"><h2>{{sourceNames[source]}} {{snapshot}}</h2><button :disabled="busy" @click="snapshot='';loadFeed(true)">获取最新榜单</button></div>
            <div v-if="source==='hn'" class="tabs tight"><button v-for="[key,label] in rankings" :key="key" :class="{selected:ranking===key}" :disabled="busy" @click="ranking=key;snapshot='';loadFeed()">{{label}}</button></div>
            <small v-if="feed.saved">最近成功更新 {{new Date(feed.saved).toLocaleString('zh-CN')}}</small></section>
          <p v-if="feed.warning" class="message bad" role="status">{{feed.warning}} <a v-if="source==='wiki'" href="https://en.wikipedia.org/wiki/Wikipedia:Top_25_Report" target="_blank" rel="noopener noreferrer">打开维基百科阅读榜</a></p>
          <p v-if="busy" class="muted" role="status">正在读取资讯…</p>
          <div class="panel list" v-if="feed.data.length"><article v-for="(item,index) in feed.data" :key="item.url" class="list-row news"><span class="tag">{{index+1}}</span><div><h3 lang="en"><button class="plain news-title" @click="hotDetail(item)">{{item.title}}</button></h3>
            <p>{{item.date}} <span v-if="item.score!=null"> · {{item.score}} 分 · {{item.comments || 0}} 条评论</span></p><a :href="item.url" target="_blank" rel="noopener noreferrer">查看原文</a></div><button class="secondary" @click="hotDetail(item)">学习详情</button></article></div>
        </div><aside class="stack"><section class="panel"><h2>Hacker News · 官方 API</h2><p>榜单提供分数与评论数。</p><a href="https://github.com/HackerNews/API" target="_blank" rel="noopener noreferrer">来源文档</a></section><section class="panel"><h2>Wikipedia · English</h2><p>按英文维基百科页面阅读量排列。</p></section></aside></div>
        <section class="panel snapshots"><h2>最近 7 天回顾</h2><div class="tabs tight"><button v-for="day in recentDays" :key="day.date" :class="{selected:day.date===snapshot}" :disabled="busy" @click="snapshot=day.date;loadFeed()">{{day.date}}</button></div></section>

</template>
