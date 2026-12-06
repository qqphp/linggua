<script setup lang="ts">
import type {Caption} from '../../api'
import type {EngineSettings, Video} from '../../api'

import {type Kind} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{cues:Caption[];assign: UnwrapRef<(target: "video" | "article", item: string | number, event: Event) => Promise<void>>;
busy: boolean;
caption: UnwrapRef<ComputedRef<Caption | undefined>>;
changeSpeed: UnwrapRef<() => void>;
cloudConfirmed: UnwrapRef<Ref<boolean, boolean>>;
collection: UnwrapRef<Ref<string, string>>;
engine: EngineSettings;
explainCue: UnwrapRef<(index: number, text: string) => Promise<void>>;
explanations: UnwrapRef<Ref<Record<string, string>, Record<string, string>>>;
failure: string;
folders: UnwrapRef<(target: Kind) => string[]>;
id: string;
isFavorite: UnwrapRef<(kind: string, id: string | number) => boolean>;
loop: UnwrapRef<Ref<number | null, number | null>>;
openWord: UnwrapRef<(term?: string, sentence?: string, title?: string) => void>;
player: UnwrapRef<Ref<HTMLVideoElement | undefined, HTMLVideoElement | undefined>>;
poster: UnwrapRef<any>;
savePosition: UnwrapRef<() => void>;
seek: UnwrapRef<(index: number, looping?: boolean) => void>;
selectedCue: UnwrapRef<Ref<number, number>>;
setCompleted: UnwrapRef<(target: "video" | "article", item: string | number, completed: boolean) => Promise<void>>;
showChinese: UnwrapRef<Ref<boolean, boolean>>;
showCue: UnwrapRef<ComputedRef<any>>;
speed: number;
stamp: UnwrapRef<(seconds: number) => string>;
stepCue: UnwrapRef<(offset: number) => void>;
time: UnwrapRef<Ref<number, number>>;
timeUpdate: UnwrapRef<() => void>;
toggleFavorite: UnwrapRef<(kind: "video" | "article", item: string | number) => Promise<void>>;
tokens: UnwrapRef<(text: string) => string[]>;
transcribe: UnwrapRef<() => Promise<void>>;
transcript: UnwrapRef<Ref<HTMLElement | undefined, HTMLElement | undefined>>;
translateSegment: UnwrapRef<(kind: "video" | "article", index: number, english: string) => Promise<void>>;
video: Video | undefined;
videoReady: UnwrapRef<() => void>}}>()
const {cues,assign,busy,caption,changeSpeed,cloudConfirmed,collection,engine,explainCue,explanations,failure,folders,id,isFavorite,loop,openWord,player,poster,savePosition,seek,selectedCue,setCompleted,showChinese,showCue,speed,stamp,stepCue,time,timeUpdate,toggleFavorite,tokens,transcribe,transcript,translateSegment,video,videoReady}=toRefs(props.state)
</script>
<template><template v-if="video">

        <a href="#videos" class="back">返回合集</a>
        <div class="page-head"><div><p>{{video.demo?'内置练习':video.collection}} · {{stamp(video.duration)}}</p></div>
          <div class="actions"><button class="secondary" :aria-pressed="isFavorite('video',video.id)" @click="toggleFavorite('video',video.id)">{{isFavorite('video',video.id)?'取消收藏':'收藏视频'}}</button><label>合集<select :value="video.collection" @change="assign('video',video.id,$event)"><option v-for="group in folders('video')" :key="group">{{group}}</option></select></label></div></div>
        <div class="study-grid video-study">
          <div class="video-player"><div class="video-card">
            <video ref="player" controls playsinline preload="metadata" :poster="video.demo?poster:'/api/video/'+video.id+'/poster'" :src="'/api/video/'+video.id+'/media'" @loadedmetadata="videoReady" @timeupdate="timeUpdate" @pause="savePosition" @error="failure='视频无法播放，请检查本机媒体文件。'"></video>
            <div v-if="caption" class="caption"><strong lang="en">{{caption.english}}</strong><p v-if="showChinese && caption.chinese">{{caption.chinese}}</p></div>
          </div>
          <p>视频总长 {{stamp(video.duration)}} · 当前进度 {{stamp(time)}}</p><div class="filterbar"><label class="inline">播放速度 <select v-model.number="speed" @change="changeSpeed"><option v-for="rate in [...new Set([.6,.8,1,1.25,engine.rate])].sort()" :key="rate" :value="rate">{{rate}}×</option></select></label>
          <label class="check"><input v-model="showChinese" type="checkbox">显示中文</label><button v-if="loop!==null" class="secondary" @click="loop=null">停止单句循环</button></div></div>
          <div ref="transcript" class="panel transcript"><div class="stack transcript-header">
            <div class="section-head tight"><h2>逐行学习稿</h2><div class="actions" v-if="video.subtitle?.length"><a :href="'/api/video/'+video.id+'/captions?format=srt'">SRT</a><a :href="'/api/video/'+video.id+'/captions?format=vtt'">VTT</a></div></div>
            <div v-if="video.subtitle?.length" class="section-head tight"><p class="muted">{{video.subtitle[0][4]}} · {{video.subtitle.length}} 句</p><div class="actions"><button class="secondary" :disabled="selectedCue===0" @click="stepCue(-1)">上一句</button><button class="secondary" :disabled="selectedCue===video.subtitle.length-1" @click="stepCue(1)">下一句</button></div></div>
            </div><div v-for="(cue,index) in cues" :key="index" class="cue" :class="{active:showCue===index}">
              <div class="cue-actions"><button class="tag" :aria-label="'播放第 '+(index+1)+' 句'" @click="seek(index)">{{stamp(cue.startMs/1000)}}</button><button class="plain" :aria-pressed="loop===index" @click="loop===index?loop=null:seek(index,true)">循环</button></div>
              <div class="token-line" lang="en"><template v-for="(part,partIndex) in tokens(cue.english)" :key="partIndex"><button v-if="partIndex%2" class="token" @click="openWord(part,cue.english,video.title)">{{part}}</button><span v-else>{{part}}</span></template></div>
              <p v-if="showChinese && cue.chinese">{{cue.chinese}}</p><button v-else-if="showChinese" class="plain" :disabled="busy" @click="translateSegment('video',index,cue.english)">生成中文</button>
              <button class="plain" v-if="!explanations[video.id+'-'+index]" :disabled="busy" @click="explainCue(index,cue.english)">语法讲解</button><p v-else class="translation">{{explanations[video.id+'-'+index]}}</p>
            </div>
            <div v-if="!video.subtitle?.length" class="stack"><p>这个视频没有英文字幕。转写会将音轨上传至阿里云百炼，可能产生费用。</p>
              <label class="check"><input v-model="cloudConfirmed" type="checkbox">同意上传音轨并转写</label>
              <button :disabled="busy || !cloudConfirmed" @click="transcribe">百炼转写</button>
              <a href="#videos/download">查看任务队列</a>
            </div>
          </div>
        </div>
        <div class="learning-footer"><div><strong>{{video.completed?'已标记学完':'逐句精听，听懂之后再标记完成'}}</strong><small>完成状态由你记录，不改变播放位置。</small></div><button :class="video.completed?'secondary':undefined" :disabled="busy" @click="setCompleted('video',video.id,!video.completed)">{{video.completed?'改为学习中':'标记已学完'}}</button></div>

</template></template>

<style>
.video-study>.video-player{position:sticky;top:72px;z-index:3;background:#f7f7f5}
.video-study .transcript{position:sticky;top:72px;max-height:calc(100dvh - 88px);overscroll-behavior:contain}
.transcript-header{position:sticky;top:-18px;z-index:2;background:var(--paper);padding-block:12px;border-bottom:1px solid var(--line);margin-top:-12px;gap:8px}
.page-video .transcript-header .section-head{margin:0}
@media(max-width:1200px){
  .video-study .video-card video{max-height:38dvh}
  .video-study .transcript{position:static;max-height:48dvh}
}
@media(max-width:700px){
  .video-study>.video-player{top:52px}
  .video-study .video-card video{max-height:30dvh}
  .video-study .filterbar{margin:8px 0}
  .video-study .transcript{max-height:42dvh}
  .transcript-header{top:-16px}
}

</style>
