<script setup lang="ts">
import {toRefs, type UnwrapRef} from 'vue'
import type {useDashboard} from '../dashboard/useDashboard'
import type {Kind, Library, Stats, Word} from '../../api'
import type {PathState} from '../path/usePath'
import type {Daily} from '../daily/useDaily'
import {skills,topics,units} from '../path/units'
import ProgressBackup from '../learning/ProgressBackup.vue'
import WritingProject from '../path/WritingProject.vue'
import TaskIcon from '../daily/TaskIcon.vue'

const props=defineProps<{path:PathState;progress:Daily['progress'];state:UnwrapRef<ReturnType<typeof useDashboard>> & {
  busy: boolean
  due: Word[]
  folders: (target:Kind)=>string[]
  lib: Library
  resume: {path:string;kind:string;title:string} | undefined
  stamp: (seconds:number)=>string
  startReview: ()=>void
  stats: Stats
  todaySeconds: number
}}>()
const {activityNames,busy,changeStatsDate,dashboard,dashboardDate,dashboardSeconds,dashboardWeek,dayTimeline,due,folders,lib,libraryProgress,resume,selectStatsDay,shiftStatsDay,stamp,startReview,stats,timelineMax,todaySeconds}=toRefs(props.state)
</script>
<template>
        <section class="panel skills-panel">
          <div class="section-head tight">
            <h2>我的学习进展</h2>
            <a :href="path.journey.next?.link || '#evaluate'">继续学习 →</a>
          </div>
          <p v-if="path.journey.next">下一步 · {{path.journey.next.title}}</p>
          <div class="performance">
            <div v-for="(item,i) in path.training" :key="i">
              <TaskIcon :index="[0,1,3,4][i]"/><h3>{{skills[i]}}</h3>
              <p>生活场景 {{item.life.filter(t=>t.result).length}} / {{item.life.length}}</p>
              <p>{{i%2?'完成自评':'独立完成'}} {{item.life.filter(t=>i%2?t.result?.evidence==='self':t.result?.independent).length}} 项</p>
              <p>进阶专题 {{item.tasks.filter(t=>['B1','B2','C1'].includes(t.lesson.code) && t.result).length}} / 27</p>
              <p>今日复习 {{[...item.tasks,...item.life].filter(t=>t.retry).length}} 项</p>
            </div>
          </div>
          <div class="actions">
            <a href="#evaluate">间隔复测已通过 {{path.journey.stages.filter(s=>s.passed).length}} / 9 站 →</a>
            <span>换情境与连续精听 · 独立听辨 {{path.journey.route.filter(t=>t.link.startsWith('#challenge/') && path.log.course?.[t.link.slice(1)]?.evidence==='transfer').length}} / 72</span>
          </div>
          <details v-if="path.journey.stages.some(s=>s.count)">
            <summary>阶段变化与复测日期</summary>
            <p>满分 8 分，未测的项目不计入。口语与开放写作包含自评。</p>
            <div v-for="s in path.journey.stages.filter(s=>s.count)" :key="s.link" class="issue">
              <a :href="s.link">{{s.title}} · 已测 {{s.count}} / 4 项 →</a>
              <div>首次 {{s.first}} → 最近 {{s.score}}<br>
                <small>{{s.passed?'已通过复测':s.nextDate?'下次复测 '+s.nextDate:'待完成'}}</small></div>
            </div>
          </details>
          <h3 class="extra">我的薄弱点</h3>
          <p v-if="!path.issues.length">练习中用过提示、没听懂的句子和需要巩固的表达会出现在这里。</p>
          <div v-for="item in path.issues" :key="item.id" class="issue">
            <div><a :href="item.link">{{item.label}} · {{item.reason}} →</a>
              <p>{{item.detail}}</p><small>最近 {{item.date}} · 共 {{item.count}} 次 · {{!item.due?'已巩固':item.due<=path.today?'今天回练':item.due+' 回练'}}</small>
            </div>
            <button v-if="item.due" class="plain" @click="path.resolve(item.id)">已巩固</button>
          </div>
        </section>
        <section class="panel skills-panel">
          <div class="section-head tight"><h2>补充入门课 · 累计学完 {{path.plan.completed}} / {{topics.length}} 课</h2><a :href="path.start">进入补充课 →</a></div>
          <div class="week-strip"><strong>连续学习 {{progress.streak}} 天</strong><span v-for="d in progress.week" :key="d.key" :class="{checked:d.done}" :title="d.key">{{d.label}}</span><strong>{{progress.xp}} XP</strong></div>
          <div class="performance">
            <div v-for="(item,i) in path.plan.summary" :key="item.name">
              <TaskIcon :index="[0,1,3,4][i]"/>
              <h3>{{item.name}}{{i===1?'（自评）':''}}</h3>
              <p>首次独立 {{item.total?item.first+' / '+item.total:'—'}}</p>
              <p>复习独立 {{item.reviewed?item.recalled+' / '+item.reviewed:'—'}}</p>
            </div>
          </div>
          <small>这里单独统计 24 节补充课。每题比较首次练习和最近一次到期复习，未看提示、未答错才算独立。口语由你自评。</small>
          <h3 class="extra">基础跟学 · {{path.journey.done}} / {{path.journey.steps.length}} 步</h3>
          <div class="actions">
            <a v-if="path.journey.next" :href="path.journey.next.link">继续 · {{path.journey.next.title}} →</a>
            <a href="#evaluate">查看综合测评与复测日期 →</a>
          </div>
          <h3 class="extra">分级专项练习</h3>
          <div class="actions"><span v-for="(item,i) in path.training" :key="i">{{skills[i]}} {{item.done+item.life.filter(t=>t.result).length}} / {{item.tasks.length+item.life.length}} · 独立 {{item.independent+item.life.filter(t=>t.result?.independent).length}}</span></div>
          <small>含零基础情境应用。口语和开放写作包含自评。</small>
          <p v-if="path.course.completed || path.course.pendingAudio.length">视频专题 · 完成 {{path.course.completed}} / {{path.course.total}} 项 · 待补听 {{path.course.pendingAudio.length}} 项</p>
          <h3 class="extra">情境应用 · 完成 {{path.practice.completed}} / {{topics.length}} 组</h3>
          <div class="actions"><span v-for="(name,i) in skills" :key="name">{{name}} {{path.practice.counts[i]}} / {{topics.length}}</span></div>
          <details>
            <summary>我的单元写作</summary>
            <WritingProject v-for="n in units.length" :key="n" :index="n-1"/>
          </details>
        </section>

        <ProgressBackup/>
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
            <section class="panel"><div class="section-head tight"><h2>继续学习</h2><a href="#words">单词本 →</a></div><div class="continue-grid"><a class="continue-card" :href="resume?'#'+resume.path:'#videos'"><span class="tag">{{resume?resume.kind:'视频精听'}}</span><h3>{{resume?.title || '从咖啡店的一句问候开始'}}</h3><p>接着上一次的进度，一点点听懂、读懂。</p><span>开始学习 →</span></a><div class="continue-card"><span class="tag green-tag">单词复习</span><h3>{{due.length?'有 '+due.length+' 个单词等你复习':'今天的复习已完成'}}</h3><p>在原句里回忆，用拼写加深记忆。</p><button class="plain" :disabled="!due.length" @click="startReview()">开始复习 →</button></div></div></section>
          </div>
          <aside class="stack">
            <section class="panel dark-panel"><h2>内容库学习进度</h2><div v-for="item in libraryProgress" :key="item.kind" class="progress-item"><div><span>{{item.label}}</span><small>{{item.count}} / {{item.total}}</small></div><progress :class="'color-'+item.kind" :value="item.count" :max="item.total || 1" :aria-label="item.label"></progress></div></section>
            <section class="panel"><h2>时间分布</h2><div v-for="item in dashboard.types" :key="item.kind" class="progress-item"><div><span>{{activityNames[item.kind] || item.kind}}</span><small>{{dashboardSeconds?Math.round(item.seconds/dashboardSeconds*100):0}}%</small></div><progress :class="'color-'+item.kind" :value="item.seconds" :max="dashboardSeconds || 1" :aria-label="activityNames[item.kind]"></progress><small>{{Math.floor(item.seconds/60)}} 分 {{item.seconds%60}} 秒<span v-if="!item.seconds"> · {{item.entries}} 次练习</span></small></div><p v-if="!dashboard.types?.length" class="muted">学习后，这里会显示时间分布。</p></section>
            <section class="panel"><div class="section-head tight"><h2>近 7 天</h2><small>截至 {{dashboardDate.slice(5)}}</small></div><div class="chart"><div v-for="day in dashboardWeek" :key="day.date"><div class="bar-track" :title="day.date+' · '+day.seconds+' 秒'"><span :class="{current:day.date===dashboardDate}" :style="{height:(day.seconds?Math.max(5,day.seconds/Math.max(60,...dashboardWeek.map(x=>x.seconds))*100):0)+'%'}"></span></div><small>{{day.label}}</small><small>{{Math.floor(day.seconds/60)}}分</small></div></div></section>
            <section class="encouragement"><span aria-hidden="true">✧</span><h3>明天换个情境，再试一次。</h3><p lang="en">A little progress every day adds up to fluency.</p></section>
          </aside>
        </div>

</template>
<style scoped>
.week-strip{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:12px}
.week-strip span{padding:4px 8px;border-radius:50%;background:#f4f6f5;color:var(--muted)}
.week-strip .checked{background:#097951;color:#fff}
.extra{margin:18px 0 7px}
.skills-panel{margin-bottom:16px}
.skills-panel summary{cursor:pointer;color:#087953;margin-top:14px}
.skills-panel .section-head{flex-wrap:wrap}
.performance{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:15px 0}
.performance>div{padding:14px;border-radius:14px;background:#f5f9f8}
.performance svg{width:38px;float:right}
.performance h3{margin-bottom:8px}
.performance p{font-variant-numeric:tabular-nums}
@media(max-width:1100px){.performance{grid-template-columns:1fr 1fr}}
@media(max-width:550px){.performance{gap:7px}.performance>div{padding:10px 7px;font-size:12px}.performance svg{float:none;width:32px}}
</style>
<style scoped>
.issue{display:flex;align-items:center;gap:14px;justify-content:space-between;border-top:1px solid #dbe9e3;padding:13px 0;overflow-wrap:anywhere}
.issue button{flex:none}
.issue small{color:var(--muted)}
</style>
