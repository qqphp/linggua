<script setup lang="ts">

import {formatFeedDate, type Feed} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{busy: boolean;
feed: UnwrapRef<Ref<{ data: { title: string; url: string; summary: string; date: string; rank_date?: string | undefined; score?: number | undefined; comments?: number | undefined; author?: string | undefined; }[]; saved: string; warning?: string | undefined; }, Feed | { data: { title: string; url: string; summary: string; date: string; rank_date?: string | undefined; score?: number | undefined; comments?: number | undefined; author?: string | undefined; }[]; saved: string; warning?: string | undefined; }>>;
hotDetail: UnwrapRef<(item: Feed["data"][number]) => Promise<void>>;
loadFeed: UnwrapRef<(force?: boolean) => Promise<void>>;
recentDays: UnwrapRef<ComputedRef<{ date: string; day: string; seconds: number; }[]>>;
snapshot: UnwrapRef<Ref<string, string>>;
source: UnwrapRef<Ref<string, string>>;
sourceNames: UnwrapRef<Record<string, string>>;
url: UnwrapRef<Ref<string, string>>}}>()
const {busy,feed,hotDetail,loadFeed,recentDays,snapshot,source,sourceNames,url}=toRefs(props.state)
</script>
<template>

        <div class="page-head"><div><p>按来源查看英文资讯全文，按来源发布时间排序。</p></div></div>
        <div class="tabs"><button v-for="(name,key) in sourceNames" :key="key" :class="{selected:source===key}" :disabled="busy" @click="source=key;snapshot='';loadFeed()">{{name}}</button></div>
        <div class="draft-grid"><div class="stack">
          <section class="panel stack"><div class="section-head tight"><h2>{{sourceNames[source]}} {{snapshot}}</h2><button :disabled="busy" @click="snapshot='';loadFeed(true)">获取最新资讯</button></div>
            <small v-if="feed.saved">最近成功更新 {{new Date(feed.saved).toLocaleString('zh-CN')}}</small></section>
          <p v-if="feed.warning" class="message bad" role="status">{{feed.warning}}</p>
          <p v-if="busy" class="muted" role="status">正在读取资讯…</p>
          <div class="panel list" v-if="feed.data.length"><article v-for="(item,index) in feed.data" :key="item.url" class="list-row news"><span class="tag">{{index+1}}</span><div><h3 lang="en"><button class="plain news-title" @click="hotDetail(item)">{{item.title}}</button></h3>
            <p>{{formatFeedDate(item.date)}} <span v-if="item.score!=null"> · {{item.score}} 分 · {{item.comments || 0}} 条评论</span></p><a :href="item.url" target="_blank" rel="noopener noreferrer">查看原文</a></div><button class="secondary" @click="hotDetail(item)" :disabled="busy">阅读原文</button></article></div>
        </div><aside class="stack discover-aside"><section class="panel discover-history"><div class="section-head tight"><h2>最近 7 天回顾</h2><span class="tag">快照</span></div><p class="muted">查看当前来源已保存的历史资讯。</p><button class="secondary history-latest" :class="{selected:!snapshot}" :aria-pressed="!snapshot" :disabled="busy" @click="snapshot='';loadFeed()">最新资讯 <span aria-hidden="true">↗</span></button><div class="history-days"><button v-for="day in recentDays" :key="day.date" class="secondary history-day" :class="{selected:day.date===snapshot}" :aria-pressed="day.date===snapshot" :disabled="busy" @click="snapshot=day.date;loadFeed()"><time :datetime="day.date">{{formatFeedDate(day.date)}}</time><span>{{new Date(day.date).toLocaleDateString('zh-CN',{weekday:'short'})}}</span></button></div><small>未保存的日期暂无快照。</small></section><section class="panel"><h2>全文资讯</h2><p>The Conversation 提供学者撰写的新闻解读；NASA 提供航天与科学资讯；freeCodeCamp 提供科技教程。</p></section><section class="panel"><h2>正文接入规则</h2><p>只展示来源提供完整正文的文章，保留作者和原文链接；不使用摘要代替正文。正文以英文文本呈现，不包含原站图片、视频和交互内容。</p></section></aside></div>


</template>
