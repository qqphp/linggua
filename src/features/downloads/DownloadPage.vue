<script setup lang="ts">
import {toRefs, type UnwrapRef} from 'vue'
import type {Video} from '../../api'
import type {useDownloads} from './useDownloads'

const props=defineProps<{
  state: UnwrapRef<ReturnType<typeof useDownloads>['form']>
  busy: boolean
  videos: Video[]
  collections: string[]
  stamp: (seconds:number)=>string
}>()
const {url,collection,preview,inspecting,playlist,playlistSelection,permission,downloadHeight,
  downloadCodec,downloadTrack,captionFormat,heights,codecs,codecNames,inspect,retryCaptions,
  download,clearJobs,pasteLink,states,jobs,retry}=toRefs(props.state)
</script>
<template>
  <div class="page-head library-page-head">
    <p>粘贴视频链接，查看解析信息并选择下载设置。</p>
    <a class="button-link secondary" href="#videos/manage">管理合集</a>
  </div>
          <div class="tabs"><a class="button-link" href="#videos">合集</a><a class="button-link selected" href="#videos/download">下载</a></div>
          <div class="draft-grid"><div class="stack">
            <form class="panel stack" @submit.prevent="inspect">
              <label>YouTube 视频链接<input v-model.trim="url" :disabled="inspecting" required type="url" placeholder="单个视频或播放列表地址"></label>
              <div class="actions"><button type="button" class="secondary" :disabled="busy" @click="pasteLink">粘贴</button><button :disabled="busy">{{inspecting?'正在解析…':'解析'}}</button></div>
              <div v-if="inspecting" class="parse-status stack compact" role="status"><span>正在连接 YouTube，获取标题、画质和字幕信息…</span><progress aria-label="视频解析进行中"></progress><small>通常需要几秒至一分半，请稍候。</small></div>
            </form>
            <section v-if="playlist" class="panel stack"><h2>{{playlist.title}}</h2><p>{{playlist.entries.length}} 个可选视频<span v-if="playlist.limited"> · 仅显示前 100 个</span></p>
              <label class="check" v-for="entry in playlist.entries" :key="entry.id"><input type="checkbox" v-model="playlistSelection" :value="entry.id">{{entry.title}}</label>
              <div class="download-options"><label>画质上限<select v-model.number="downloadHeight"><option :value="360">360p</option><option :value="720">720p</option><option :value="1080">1080p</option></select></label><label>编码<select v-model="downloadCodec"><option value="auto">自动</option><option value="avc">AVC</option><option value="vp9">VP9</option><option value="av1">AV1</option></select></label><label>字幕格式<select v-model="captionFormat"><option value="srt">SRT</option><option value="vtt">VTT</option></select></label><label>归入合集<select v-model="collection"><option v-for="group in collections" :key="group">{{group}}</option></select></label></div>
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
              </div><label>归入合集<select v-model="collection"><option v-for="group in collections" :key="group">{{group}}</option></select></label>
              <label class="check"><input v-model="permission" type="checkbox">我确认有权依平台条款保存这个视频</label>
              <div><button :disabled="busy || !permission" @click="download">下载并加入合集</button></div></section>
            </template>
          </div><aside class="panel stack">
            <div class="section-head tight"><h2>下载队列</h2><button class="plain" v-if="jobs.some(x=>x.state==='succeeded')" @click="clearJobs">清空已完成</button></div>
            <p v-if="!jobs.length" class="muted">暂无任务。</p>
            <div v-for="job in jobs" :key="job.id" class="stack compact job-item"><strong>{{videos.find(x=>x.id===job.video_id)?.title || job.video_id}}</strong><small>{{states[job.state]}} · {{job.detail}}</small>
              <progress v-if="job.progress!==null" :value="job.progress" max="100"></progress>
              <button v-if="job.recovery_action==='retry' || job.recovery_action==='resume'" class="secondary" :disabled="busy" @click="retry(job)">{{job.recovery_action==='resume'?'继续查询':'重试'}}</button>
              <button v-if="job.recovery_action==='fetch_captions'" class="secondary" :disabled="busy" @click="retryCaptions(job)">{{busy?'处理中…':'重试获取字幕'}}</button>
              <a v-if="job.state==='succeeded' || job.recovery_action==='manual_check' || job.error_code==='cloud_failed'" :href="'#video/'+job.video_id">打开视频</a></div>
          </aside></div>
</template>
