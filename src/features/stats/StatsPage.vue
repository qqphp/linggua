<script setup lang="ts">
import type {Library, Stats} from '../../api'

import {type Kind} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{activityNames: UnwrapRef<Record<string, string>>;
busy: boolean;
changeStatsDate: UnwrapRef<(event: Event) => void>;
dashboard: UnwrapRef<ComputedRef<Stats>>;
dashboardDate: UnwrapRef<ComputedRef<string>>;
dashboardSeconds: UnwrapRef<ComputedRef<number>>;
dashboardWeek: UnwrapRef<ComputedRef<{ date: string; label: string; seconds: number; }[]>>;
dayTimeline: UnwrapRef<ComputedRef<{ hour: number; items: { hour: number; kind: string; seconds: number; }[]; seconds: number; }[]>>;
due: UnwrapRef<ComputedRef<{ phonetic?: string | undefined; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string; }[]; }[]>>;
filter: UnwrapRef<Ref<string, string>>;
folders: UnwrapRef<(target: Kind) => string[]>;
kind: UnwrapRef<ComputedRef<Kind>>;
lib: Library;
libraryProgress: UnwrapRef<ComputedRef<{ label: string; count: number; total: number; kind: string; }[]>>;
resume: UnwrapRef<ComputedRef<{ path: string; kind: string; completed?: number | undefined; id: string; title: string; position: number; duration: number; collection: string; updated: string; demo: number; subtitle?: [number, number, string, string, string][] | undefined; } | { path: string; kind: string; completed?: number | undefined; paragraphs?: number | undefined; cover?: string | undefined; has_cover?: number | undefined; id: number; title: string; category: string; source: string; url: string; published: string; updated: string; position: number; demo: number; body?: [string, string][] | undefined; }>>;
selectStatsDay: UnwrapRef<(day: string) => Promise<void>>;
shiftStatsDay: UnwrapRef<(offset: number) => void>;
stamp: UnwrapRef<(seconds: number) => string>;
startReview: UnwrapRef<() => void>;
stats: Stats;
timelineMax: UnwrapRef<ComputedRef<number>>;
todaySeconds: UnwrapRef<ComputedRef<number>>}}>()
const {activityNames,busy,changeStatsDate,dashboard,dashboardDate,dashboardSeconds,dashboardWeek,dayTimeline,due,filter,folders,kind,lib,libraryProgress,resume,selectStatsDay,shiftStatsDay,stamp,startReview,stats,timelineMax,todaySeconds}=toRefs(props.state)
</script>
<template>

        <div class="page-head"><div><p>累计学习成果与内容库总览</p></div><div class="date-switch"><button class="plain" aria-label="前一天" :disabled="busy" @click="shiftStatsDay(-1)">‹</button><input type="date" aria-label="查看学习日期" :value="dashboardDate" :max="lib.today" :disabled="busy" @change="changeStatsDate"><button class="plain" aria-label="后一天" :disabled="busy || dashboardDate>=lib.today" @click="shiftStatsDay(1)">›</button><button class="plain" :disabled="busy || dashboardDate===lib.today" @click="selectStatsDay(lib.today)">今天</button></div></div>
        <div class="stats-grid metric-grid">
          <div class="panel metric"><span>累计学习天数</span><strong>{{(stats.total?.days||0).toLocaleString()}} <small>天</small></strong><small>每一次练习，都是积累</small></div>
          <div class="panel metric"><span>累计学习分钟</span><strong>{{Math.floor((stats.total?.seconds||0)/60).toLocaleString()}} <small>分钟</small></strong><small>今日 +{{Math.floor(todaySeconds/60)}} 分钟</small></div>
          <div class="panel metric"><span>视频总数</span><strong>{{lib.videos.length}} <small>个</small></strong><small>{{folders('video').length}} 个合集 · 已学完 {{lib.videos.filter(x=>x.completed).length}} 个</small></div>
          <div class="panel metric"><span>文章总数</span><strong>{{lib.articles.length}} <small>篇</small></strong><small>已读完 {{lib.articles.filter(x=>x.completed).length}} 篇</small></div>
          <div class="panel metric"><span>单词总数</span><strong>{{lib.words.length}} <small>个</small></strong><small>待复习 {{due.length}} 个</small></div>
        </div>
        <div class="dashboard-grid">
          <div class="stack">
            <section class="panel activity-panel"><div class="section-head tight"><h2>{{dashboardDate===lib.today?'今日':'当日'}}学习时段</h2><small>{{Math.floor(dashboardSeconds/60)}} 分 {{dashboardSeconds%60}} 秒 · 复习 {{dashboard.reviews}} 张词卡</small></div>
              <div class="timeline-legend"><span v-for="item in dashboard.types?.filter(x=>x.seconds>0)" :key="item.kind"><i class="activity-dot" :class="'color-'+item.kind"></i>{{activityNames[item.kind]}}</span></div>
              <div class="timeline-wrap"><div class="timeline-scroll"><div class="hour-chart" role="img" :aria-label="dashboardDate+' 按小时划分的学习时长，共 '+dashboardSeconds+' 秒'"><div v-for="hour in dayTimeline" :key="hour.hour" class="hour-column"><div class="hour-track"><span v-for="item in hour.items" :key="item.kind" :class="'color-'+item.kind" :style="{height:item.seconds/timelineMax*100+'%'}" :title="hour.hour+' 时 · '+activityNames[item.kind]+' · '+item.seconds+' 秒'"></span></div><small>{{hour.hour}}</small></div></div></div><p v-if="!dashboard.hours?.length" class="hour-empty">{{dashboard.untimed_seconds?'这一天的记录未保存具体时间，仍计入学习总时长。':'开始一段精听或阅读，在这里留下今天的积累。'}}</p></div>
              <p v-if="dashboard.untimed_seconds && dashboard.hours?.length" class="muted timeline-note">另有 {{stamp(dashboard.untimed_seconds)}} 的早期记录未保存具体时间，已计入总时长。</p>
              <details class="daily-records"><summary>查看当日学习记录 · {{dashboard.recent.length}} 项</summary><div v-for="(event,i) in dashboard.recent" :key="i" class="list-row activity-row"><span class="activity-dot" :class="'color-'+event.kind"></span><div><strong>{{event.label}}</strong><small>{{activityNames[event.kind] || event.kind}}</small></div><span class="muted">{{event.seconds?stamp(event.seconds):event.entries+' 次'}}</span></div><p v-if="!dashboard.recent.length" class="muted">这一天还没有学习记录。</p></details>
            </section>
            <section class="panel"><div class="section-head tight"><h2>继续学习</h2><a href="#words">单词本 →</a></div><div class="continue-grid"><a class="continue-card" :href="resume?'#'+resume.path:'#videos'"><span class="tag">{{resume?resume.kind:'视频精听'}}</span><h3>{{resume?.title || '从咖啡店的一句问候开始'}}</h3><p>接着上一次的进度，一点点听懂、读懂。</p><span>开始学习 →</span></a><div class="continue-card"><span class="tag green-tag">单词复习</span><h3>{{due.length?'有 '+due.length+' 个单词等你复习':'今天的复习已完成'}}</h3><p>在原句里回忆，用拼写加深记忆。</p><button class="plain" :disabled="!due.length" @click="filter='';startReview()">开始复习 →</button></div></div></section>
          </div>
          <aside class="stack">
            <section class="panel dark-panel"><h2>内容库学习进度</h2><div v-for="item in libraryProgress" :key="item.kind" class="progress-item"><div><span>{{item.label}}</span><small>{{item.count}} / {{item.total}}</small></div><progress :class="'color-'+item.kind" :value="item.count" :max="item.total || 1" :aria-label="item.label"></progress></div></section>
            <section class="panel"><h2>时间分布</h2><div v-for="item in dashboard.types" :key="item.kind" class="progress-item"><div><span>{{activityNames[item.kind] || item.kind}}</span><small>{{dashboardSeconds?Math.round(item.seconds/dashboardSeconds*100):0}}%</small></div><progress :class="'color-'+item.kind" :value="item.seconds" :max="dashboardSeconds || 1" :aria-label="activityNames[item.kind]"></progress><small>{{Math.floor(item.seconds/60)}} 分 {{item.seconds%60}} 秒<span v-if="!item.seconds"> · {{item.entries}} 次练习</span></small></div><p v-if="!dashboard.types?.length" class="muted">学习后，这里会显示时间分布。</p></section>
            <section class="panel"><div class="section-head tight"><h2>近 7 天</h2><small>截至 {{dashboardDate.slice(5)}}</small></div><div class="chart"><div v-for="day in dashboardWeek" :key="day.date"><div class="bar-track" :title="day.date+' · '+day.seconds+' 秒'"><span :class="{current:day.date===dashboardDate}" :style="{height:(day.seconds?Math.max(5,day.seconds/Math.max(60,...dashboardWeek.map(x=>x.seconds))*100):0)+'%'}"></span></div><small>{{day.label}}</small><small>{{Math.floor(day.seconds/60)}}分</small></div></div></section>
            <section class="encouragement"><span aria-hidden="true">✧</span><h3>每天进步一点点，母语级正在路上。</h3><p lang="en">A little progress every day adds up to fluency.</p></section>
          </aside>
        </div>

</template>
