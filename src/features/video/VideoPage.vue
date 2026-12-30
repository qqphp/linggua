<script setup lang="ts">
import type {PathState} from '../path/usePath'
import {computed,nextTick,ref,toRefs,watch,type UnwrapRef} from 'vue'
import WordTiles from '../path/WordTiles.vue'
import type {EngineSettings, Kind, Video} from '../../api'
import type {useVideoStudy} from './useVideoStudy'

const props=defineProps<{state:UnwrapRef<ReturnType<typeof useVideoStudy>> & {
  path:PathState
  video: Video | undefined
  busy: boolean
  failure: string
  engine: EngineSettings
  cloudConfirmed: boolean
  poster: string
  assign: (target:'video'|'article',item:string|number,event:Event)=>Promise<void>
  folders: (target:Kind)=>string[]
  isFavorite: (kind:string,id:string|number)=>boolean
  toggleFavorite: (kind:'video'|'article',item:string|number)=>Promise<void>
  openWord: (term?:string,sentence?:string,title?:string,sourcePath?:string)=>void
  savePosition: ()=>void
  setCompleted: (target:'video'|'article',item:string|number,completed:boolean)=>Promise<void>
  stamp: (seconds:number)=>string
  tokens: (text:string)=>string[]
  transcribe: ()=>Promise<void>
  translateSegment: (kind:'video'|'article',index:number,english:string)=>Promise<void>
}}>()
const {video,busy,failure,engine,cloudConfirmed,poster,assign,folders,isFavorite,toggleFavorite,openWord,savePosition,setCompleted,stamp,tokens,transcribe,translateSegment,
  player,transcript,time,loop,speed,showCue,selectedCue,explanations,stepCue,explainCue,caption,videoReady,timeUpdate,seek,changeSpeed,
  mode,subtitleMode,pauseAtEnd,followTranscript,cueSearch,practiceCue,visibleCues,textVisible,dictation,dictationChecked,dictationCorrect,checkDictation,syncSeek,onPlay,
  captionTracks,activeTrack,selectedTrackId,referenceTrackId,isEnglish,reviewing,reviewCaptions,
  cues,recording,audio,recordedPlayer,record}=toRefs(props.state)
const assembling=ref(false)
const issueId=computed(()=>'video/'+video.value?.id+'/'+practiceCue.value?.startMs)
const reason=ref('')
const helpOptions=[
  ['声音没辨出','切到听写，听清弱读和连读，再试一次。'],
  ['有生词','已显示英文。点不懂的词，把原句一起收藏。'],
  ['句子没理解','对照英文，先找主语和动作，再用句子讲解核对。'],
  ['语速太快','先慢听这一句，再恢复原速。'],
  ['听懂但不会回','脱稿回答对方，再做跟读录音。']
]
const problem=computed(()=>props.state.path.log.difficulties?.[issueId.value])
async function startRetell(){
  player.value?.pause()
  mode.value='shadow'
  await nextTick()
  subtitleMode.value='hidden'
}
async function diagnose(i:number){
  const cue=practiceCue.value
  if(!cue || !video.value)return
  player.value?.pause()
  const [label,tip]=helpOptions[i]
  reason.value=tip
  props.state.path.difficulty(issueId.value,video.value.title,'#video/'+video.value.id+'/'+cue.startMs/1000,label,cue.english)
  mode.value=i===0?'dictation':i===4?'shadow':'intensive'
  await nextTick()
  if(i===1 || i===2)subtitleMode.value='english'
  if(i===4)subtitleMode.value='hidden'
  if(i===3){
    speed.value=.8
    changeSpeed.value()
    seek.value(selectedCue.value)
  }
}
watch(practiceCue,()=>{reason.value=''})
watch(dictationChecked,checked=>{
  if(!checked||!practiceCue.value || !video.value)return
  if(!dictationCorrect.value)props.state.path.difficulty(issueId.value,video.value.title,'#video/'+video.value.id+'/'+practiceCue.value.startMs/1000,'听写漏词',practiceCue.value.english)
  else if(!assembling.value && subtitleMode.value==='hidden')props.state.path.resolve(issueId.value)
})
watch([mode,practiceCue],()=>{assembling.value=false})
const modes=[
  {id:'listen',label:'泛听',hint:'先听大意',tip:'先关字幕听一小段，试着用自己的话说说大意。听不懂时可以随时打开英文。'},
  {id:'intensive',label:'精听',hint:'逐句听懂',tip:'选一句反复听，再看英文核对。点击不认识的单词，带着原句加入单词本。'},
  {id:'dictation',label:'听写',hint:'检验听到的词',tip:'先听原声，再写下听到的内容。不确定的地方可以重播，提交后对照原句。'},
  {id:'shadow',label:'跟读',hint:'模仿语音语调',tip:'听完一句，模仿重音、连读和停顿；录下自己的声音，再与原声交替听。建议戴耳机。'}
] as const
function lookup(term:string,sentence:string,startMs=practiceCue.value?.startMs || 0){
  player.value?.pause();loop.value=null
  openWord.value(term,sentence,video.value?.title,'video/'+video.value?.id+'/'+startMs/1000)
}
</script>

<template>
  <template v-if="video">
    <div class="video-page-head">
      <div class="video-breadcrumb"><a href="#videos" class="back">← 返回合集</a><span>{{video.demo?'内置练习':video.collection}}</span><span>· {{stamp(video.duration)}}</span></div>
      <div class="actions">
        <button class="secondary" :disabled="busy" :aria-pressed="isFavorite('video',video.id)" @click="toggleFavorite('video',video.id)">{{isFavorite('video',video.id)?'已收藏':'收藏视频'}}</button>
        <label class="inline">合集 <select :value="video.collection" :disabled="busy" @change="assign('video',video.id,$event)"><option v-for="group in folders('video')" :key="group">{{group}}</option></select></label>
      </div>
    </div>

    <div class="video-study-modes" role="group" aria-label="学习方式">
      <button v-for="(item,index) in modes" :key="item.id" :aria-pressed="mode===item.id" :disabled="(!cues.length && item.id!=='listen') || (!isEnglish && (item.id==='dictation' || item.id==='shadow'))" @click="mode=item.id">
        <span class="mode-number">0{{index+1}}</span><span><strong>{{item.label}}</strong><small>{{item.hint}}</small></span>
      </button>
    </div>
    <p class="video-mode-tip">{{modes.find(item=>item.id===mode)?.tip}}</p>

    <div class="study-grid video-study">
      <div class="video-player">
        <div class="video-card">
          <video ref="player" controls playsinline preload="metadata" :poster="video.demo?poster:'/api/video/'+video.id+'/poster'" :src="'/api/video/'+video.id+'/media'"
            @loadedmetadata="videoReady" @timeupdate="timeUpdate" @seeking="syncSeek" @play="onPlay" @pause="savePosition" @error="failure='视频无法播放，请检查本机媒体文件。'"></video>
          <div class="caption" :class="{'caption-hidden':!textVisible}">
            <template v-if="textVisible && caption"><strong :lang="activeTrack?.language">{{caption.english}}</strong><p v-if="subtitleMode==='bilingual' && caption.chinese">{{caption.chinese}}</p></template>
            <span v-else>{{textVisible?'播放视频，开始学习':'字幕已隐藏 · 专注听原声'}}</span>
          </div>
        </div>
        <div class="video-controls">
          <label class="inline">速度 <select v-model.number="speed" aria-label="播放速度" @change="changeSpeed"><option v-for="rate in [...new Set([.6,.8,1,1.25,engine.rate])].sort((a,b)=>a-b)" :key="rate" :value="rate">{{rate}}×</option></select></label>
          <label class="inline">字幕 <select v-model="subtitleMode" aria-label="字幕显示"><option value="english">{{isEnglish?'英文':'原文'}}</option><option v-if="isEnglish && activeTrack?.primary" value="bilingual">中英对照</option><option value="hidden">隐藏字幕</option></select></label>
          <label class="check"><input v-model="pauseAtEnd" type="checkbox" :disabled="!cues.length">句末暂停</label>
          <span class="video-position">{{stamp(time)}} / {{stamp(video.duration)}}</span>
        </div>

        <section v-if="practiceCue" class="panel sentence-practice" aria-label="当前句练习">
          <div class="sentence-heading"><div><span class="study-eyebrow">{{mode==='dictation'?'听写练习':mode==='shadow'?'原声跟读':'当前句'}}</span><h2>第 {{selectedCue+1}} <small>/ {{cues.length}} 句</small></h2></div><span class="tag">{{stamp(practiceCue.startMs/1000)}} – {{stamp(practiceCue.endMs/1000)}}</span></div>
          <div v-if="textVisible" class="practice-text token-line" :lang="activeTrack?.language"><template v-for="(part,index) in tokens(practiceCue.english)" :key="index"><button v-if="index%2 && isEnglish" class="token" :title="'查词：'+part" @click="lookup(part,practiceCue.english)">{{part}}</button><span v-else>{{part}}</span></template></div>
          <p v-else class="sentence-concealed">{{mode==='dictation'?'先听，再写下你听到的英文':'先试着听懂，需要时再看字幕'}}</p>
          <template v-if="isEnglish && subtitleMode==='bilingual' && textVisible"><p v-if="practiceCue.chinese" class="sentence-chinese">{{practiceCue.chinese}}</p><button v-else-if="activeTrack?.primary" class="plain" :disabled="busy" @click="translateSegment('video',selectedCue,practiceCue.english)">生成本句中文</button></template>

          <div class="sentence-transport">
            <button class="secondary" :disabled="selectedCue===0 || recording" @click="stepCue(-1)">上一句</button>
            <button :disabled="recording" @click="seek(selectedCue)">↻ 重听本句</button>
            <button class="secondary" :disabled="selectedCue===cues.length-1 || recording" @click="stepCue(1)">下一句</button>
            <button class="secondary" :disabled="recording" :aria-pressed="loop===selectedCue" @click="loop===selectedCue?loop=null:seek(selectedCue,true)">{{loop===selectedCue?'停止循环':'单句循环'}}</button>
          </div>

          <div v-if="problem?.due" class="actions">
            <small>回练 · {{problem.reason}} · {{problem.due<=props.state.path.today?'今日到期':problem.due}}</small>
            <button class="plain" :disabled="recording" @click="props.state.path.resolve(issueId);reason=''">我已独立听懂并复述</button>
          </div>
          <details v-if="isEnglish" class="trouble">
            <summary>这句卡在哪里？</summary>
            <div class="actions"><button v-for="(item,i) in helpOptions" :key="item[0]" class="secondary" :disabled="recording" @click="diagnose(i)">{{item[0]}}</button></div>
            <p v-if="reason">{{reason}} 已加入薄弱点，明天回练。</p>
            <button class="plain" :disabled="recording" @click="startRetell">关字幕，复述给朋友听</button>
          </details>
          <form v-if="mode==='dictation'" class="dictation-practice" @submit.prevent="checkDictation">
            <button v-if="!assembling && !dictation && /[a-z]/i.test(practiceCue.english)" class="secondary" type="button" @click="assembling=true">用词块辅助听写</button>
            <WordTiles v-if="assembling" :sentence="practiceCue.english" @change="dictation=$event;dictationChecked=false"/>
            <label>写下听到的英文<textarea v-model="dictation" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="不确定的地方，可以再听一次…" @input="dictationChecked=false;assembling=false"></textarea></label>
            <div class="actions"><button :disabled="!dictation.trim()">核对原句</button><button type="button" class="plain" @click="subtitleMode=subtitleMode==='hidden'?'english':'hidden'">{{subtitleMode==='hidden'?'看一下原句':'收起原句'}}</button><small>忽略大小写和句末标点，按字幕核对</small></div>
            <div v-if="dictationChecked" class="dictation-result" role="status"><p>{{dictationCorrect?'文字核对一致！再听一次，留意重音和连读。':'还不完全一致，对照下方原句找出漏听或拼写不同的词，再听一次。'}}</p><p class="dictation-reference" lang="en">{{practiceCue.english}}</p></div>
          </form>

          <div v-if="mode==='shadow'" class="shadow-practice">
            <p v-if="!textVisible">先说出大意和一个细节，再用自己的话回应。录音后打开英文字幕，检查有没有听反或漏掉关键信息。</p>
            <div class="actions"><button :class="recording?'recording-button':'secondary'" :disabled="busy && !recording" @click="record">{{recording?'停止录音':audio?'重新录音':'开始跟读录音'}}</button><span v-if="recording" role="status" class="recording-status">● 正在录音，最长 30 秒</span><small v-else>听原声 → 自己说 → 对照回听</small></div>
            <div v-if="audio" class="recording-playback"><span>B · 我的录音</span><audio ref="recordedPlayer" :src="audio" controls aria-label="B · 我的录音" @play="player?.pause();loop=null"></audio></div>
            <small>录音仅保留在本页，切句或离开时清除。回听时比较重音与节奏。</small>
          </div>

          <div v-if="isEnglish && textVisible && mode!=='dictation'" class="sentence-tools">
            <button v-if="activeTrack?.primary && subtitleMode!=='bilingual'" class="plain" @click="subtitleMode='bilingual'">查看中文</button>
            <button class="plain" :disabled="busy" @click="lookup('',practiceCue.english)">添加表达</button>
            <button v-if="!explanations[video.id+'-'+selectedCue]" class="plain" :disabled="busy" @click="explainCue(selectedCue,practiceCue.english)">讲解这句话</button>
            <small>点击英文单词可查词</small>
          </div>
          <p v-if="textVisible && explanations[video.id+'-'+selectedCue]" class="sentence-explanation">{{explanations[video.id+'-'+selectedCue]}}</p>
          <p v-if="busy" class="muted" role="status">正在处理，请稍候…</p>
        </section>
      </div>

      <section ref="transcript" class="panel transcript" aria-label="字幕学习稿">
        <div class="transcript-header">
          <div class="sentence-heading"><h2>字幕学习稿 <small>{{cues.length}} 句</small></h2><label v-if="cues.length" class="check"><input v-model="followTranscript" type="checkbox">跟随播放</label></div>
          <label v-if="captionTracks.length" class="inline transcript-language">字幕语言
            <select :value="activeTrack?.id" :disabled="busy" @change="selectedTrackId=($event.target as HTMLSelectElement).value" aria-label="字幕语言"><option v-for="track in captionTracks" :key="track.id" :value="track.id">{{track.label}}</option></select>
          </label>
          <template v-if="cues.length">
            <div class="transcript-source"><small>{{cues[0]?.source}} · 字幕可能存在断句或识别误差</small><details><summary>导出</summary><div class="actions"><a :href="'/api/video/'+video.id+'/captions?format=srt&track_id='+encodeURIComponent(activeTrack?.id || '')">SRT</a><a :href="'/api/video/'+video.id+'/captions?format=vtt&track_id='+encodeURIComponent(activeTrack?.id || '')">VTT</a></div></details></div>
            <details class="caption-review"><summary>AI 字幕校对</summary><div class="stack compact">
              <p>校对当前语言：{{activeTrack?.label}}。检查拼写、错别字、标点和译意，重新生成文本，保留全部原始起止时间。</p>
              <label>对照字幕<select v-model="referenceTrackId" aria-label="对照字幕" :disabled="busy"><option value="">仅检查当前字幕文本</option><option v-for="track in captionTracks.filter(track=>track.id!==activeTrack?.id)" :key="track.id" :value="track.id">{{track.label}}</option></select></label>
              <small>使用设置中的文字模型，字幕文本会发送给该模型；译意检查依据所选对照字幕，不核验音频。</small>
              <a v-if="!engine.text_ready" href="#settings">先配置文字模型</a>
              <div><button :disabled="busy || !engine.text_ready" @click="reviewCaptions">{{reviewing?'正在分段校对…':'校对并重新生成当前字幕'}}</button></div>
              <p v-if="reviewing" role="status">字幕较多时需要几分钟，全部校验通过后保存。</p>
            </div></details>
            <input v-model="cueSearch" type="search" aria-label="搜索字幕" placeholder="搜索英文或中文，定位想练的句子">
          </template>
        </div>
        <div v-if="cues.length" class="transcript-cues">
          <div v-for="{cue,index} in visibleCues" :key="index" class="cue" :class="{active:showCue===index,chosen:selectedCue===index}" :aria-current="showCue===index?'true':undefined">
            <div class="cue-actions"><button class="tag" :aria-label="'播放第 '+(index+1)+' 句'" @click="seek(index)">{{stamp(cue.startMs/1000)}}</button><small>{{String(index+1).padStart(2,'0')}}</small><span v-if="showCue===index" class="cue-playing">正在听</span></div>
            <template v-if="subtitleMode!=='hidden'"><div class="token-line" :lang="activeTrack?.language"><template v-for="(part,partIndex) in tokens(cue.english)" :key="partIndex"><button v-if="partIndex%2 && isEnglish" class="token" :title="'查词：'+part" @click="lookup(part,cue.english,cue.startMs)">{{part}}</button><span v-else>{{part}}</span></template></div><p v-if="subtitleMode==='bilingual' && cue.chinese">{{cue.chinese}}</p></template>
            <p v-else class="cue-concealed">第 {{index+1}} 句 · 字幕已隐藏</p>
          </div>
          <div v-if="!visibleCues.length" class="transcript-empty"><p>没有找到匹配的字幕</p><button class="plain" @click="cueSearch=''">清除搜索</button></div>
        </div>
        <div v-else class="stack transcript-empty"><h3>先准备英文字幕</h3><p>视频仍可播放。可以到任务队列重试获取字幕，或使用百炼转写；音轨会上传，可能产生费用。</p><a href="#videos/download">查看任务队列</a><label class="check"><input v-model="cloudConfirmed" type="checkbox">{{video.unconfirmed_job_id?'已核实百炼控制台无上次任务，同意重新上传音轨并转写':'同意上传音轨并转写'}}</label><button :disabled="busy || !cloudConfirmed" @click="transcribe">{{busy?'正在提交…':'百炼转写'}}</button></div>
      </section>
    </div>

    <div class="learning-footer video-learning-footer"><div><strong>{{video.completed?'已标记学完':'听懂一句，再试着脱稿说出来'}}</strong><small>收藏的单词和表达可到 <a href="#words">单词本</a> 复习；学完状态由你记录。</small></div><button :class="video.completed?'secondary':undefined" :disabled="busy" @click="setCompleted('video',video.id,!video.completed)">{{video.completed?'改为学习中':'标记已学完'}}</button></div>
    <details class="video-study-guide"><summary>学习建议与方法来源</summary><p>每次选一小段：先听大意，再用英文字幕核对；只在需要时查看中文。挑几句听写或跟读，最后关掉字幕再听一次。字幕条目不一定是完整句子，可以连听相邻几句。</p><p>参考：<a href="https://doi.org/10.1017/S0261444821000501" target="_blank" rel="noreferrer">剑桥：视频与字幕的语言学习研究综述</a> · <a href="https://www.britishcouncil.pt/en/blog/6-tips-improve-your-english-pronunciation" target="_blank" rel="noreferrer">British Council：短句模仿与发音练习</a>。听写结果只核对字幕文字，跟读通过回听自行比较。</p></details>
  </template>
</template>

<style>
.video-page-head,.video-breadcrumb{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.video-page-head{justify-content:space-between;margin-bottom:14px}
.video-breadcrumb{gap:8px;color:var(--muted);font-size:.8125rem}
.video-breadcrumb .back{margin:0 6px 0 0}
.video-page-head select{max-width:180px}
.video-study-modes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.video-study-modes button{justify-content:flex-start;gap:12px;padding:10px 14px;text-align:left;color:var(--muted);background:var(--paper);border-color:var(--line)}
.video-study-modes button[aria-pressed=true]{background:var(--lime);border-color:#a2dfc5;color:#09704e;box-shadow:inset 0 -2px var(--green)}
.mode-number{font-size:.8125rem;font-weight:500;opacity:.7}
.video-study-modes strong{font-size:.9375rem}
.video-study-modes small{display:block;font-size:.75rem;font-weight:400;margin-top:2px}
.video-mode-tip{font-size:.8125rem;color:var(--muted);margin:9px 0 14px}
.video-study{grid-template-columns:minmax(0,1.45fr) minmax(310px,1fr);gap:16px}
.video-study>.video-player{min-width:0;position:sticky;top:72px}
.video-study .video-card{border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 24px #192e2b08}
.video-study .video-card video{width:100%;height:auto;aspect-ratio:auto;max-height:none;object-fit:contain}
.video-study .caption{font-size:1rem;min-height:64px;padding:14px 22px;display:grid;align-content:center;background:linear-gradient(135deg,#f4fbf7,var(--paper));color:var(--ink);border-top:3px solid #a2dfc5;line-height:1.7}
.video-study .caption strong{font-weight:500;overflow-wrap:anywhere}
.video-study .caption p{font-size:.8125rem;color:var(--muted);margin-top:3px}
.video-study .caption-hidden{font-size:.8125rem;color:var(--muted)}
.video-controls{display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap;margin:12px 0}
.video-controls label{font-size:.75rem}
.video-controls select{padding:5px 8px}
.video-position{font-size:.75rem;color:var(--muted);margin-left:auto;font-variant-numeric:tabular-nums}
.video-study .sentence-practice{padding:16px 18px;margin:0}
.sentence-heading{display:flex;gap:12px;align-items:center;justify-content:space-between}
.sentence-heading h2{font-size:1rem;margin:0}
.sentence-heading h2 small{font-weight:400}
.study-eyebrow{display:block;font-size:.6875rem;letter-spacing:.08em;color:#09704e;margin-bottom:2px}
.practice-text{font-size:1.18rem;font-weight:500;margin:14px 0 8px;line-height:1.7}
.sentence-chinese{color:var(--muted);margin-bottom:8px}
.sentence-concealed{padding:18px 0;color:var(--muted)}
.sentence-transport{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}
.sentence-transport button{font-size:.8125rem;padding:7px 12px}
.sentence-tools{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;border-top:1px solid var(--line);padding-top:10px;margin-top:14px}
.sentence-tools .plain{font-size:.8125rem}
.sentence-tools small{margin-left:auto;font-size:.75rem}
.sentence-explanation{white-space:pre-wrap;margin-top:10px;padding:12px;background:#f6f6f3;border-radius:8px;font-size:.875rem;overflow-wrap:anywhere}
.dictation-practice,.shadow-practice{display:grid;gap:10px;border-top:1px solid var(--line);margin-top:14px;padding-top:14px}
.dictation-practice textarea{background:#fafaf8;min-height:82px}
.dictation-result{background:#fff4ed;border-radius:8px;padding:10px 12px;font-size:.8125rem}
.dictation-reference{font-size:1rem;margin-top:6px;overflow-wrap:anywhere}
.recording-button{background:#aa3027}
.recording-status{color:#aa3027;font-size:.8125rem}
.recording-playback{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center;font-size:.75rem;color:var(--muted)}
.recording-playback audio{height:36px;min-width:0}
.video-study .transcript{position:sticky;top:72px;height:clamp(420px,70dvh,900px);max-height:calc(100dvh - 88px);padding:0;display:flex;flex-direction:column;overflow:hidden;border-radius:16px;box-shadow:0 8px 24px #192e2b08}
.video-study .transcript-header{flex-shrink:0;z-index:2;background:var(--paper);padding:18px 18px 14px;border-bottom:1px solid var(--line);display:grid;gap:10px}
.transcript-language{font-size:.8125rem;gap:8px}
.transcript-language select{min-width:0;flex:1;max-width:100%}
.caption-review{font-size:.75rem;color:var(--muted)}
.caption-review summary{cursor:pointer;color:#09704e}
.caption-review>div{padding-top:10px}
.caption-review select{width:100%}
.transcript-cues{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding-inline:14px}
.transcript-cues::before,.transcript-cues::after{content:'';display:block;height:50%;pointer-events:none}
.transcript-header .check{font-size:.75rem;color:var(--muted);white-space:nowrap}
.transcript-source{display:flex;justify-content:space-between;align-items:center;gap:12px}
.transcript-source small{font-size:.6875rem}
.transcript-source details{position:relative;flex-shrink:0;font-size:.75rem;color:#09704e}
.transcript-source summary{cursor:pointer}
.transcript-source details .actions{position:absolute;right:0;z-index:3;padding:12px;background:white;border:1px solid var(--line);border-radius:8px;flex-wrap:nowrap;box-shadow:0 6px 16px #0001}
.video-study .cue{padding:12px;margin-top:5px}
.video-study .cue-actions{gap:10px;margin-bottom:5px}
.video-study .cue-actions small{font-size:.6875rem}
.video-study .cue:not(.active){border-bottom-color:#f0f0ed;border-radius:6px}
.video-study .cue.chosen{border-color:#a2dfc5}
.video-study .cue.active{box-shadow:inset 3px 0 var(--green);border-radius:12px}
.cue-playing{margin-left:auto;font-size:.6875rem;color:#09704e}
.video-study .cue .token-line{font-size:.9375rem;line-height:1.75}
.video-study .cue p{font-size:.8125rem}
.video-study .cue-concealed{color:#858991}
.transcript-empty{padding:28px 8px;text-align:center;color:var(--muted)}
.transcript-empty .check{justify-content:center}
.video-learning-footer{margin-top:18px}
.video-study-guide{font-size:.75rem;color:var(--muted);margin-top:14px;max-width:1000px}
.video-study-guide summary{cursor:pointer;width:fit-content}
.video-study-guide p{margin-top:8px}
@media(max-width:1100px){
  .video-study{grid-template-columns:minmax(0,1.15fr) minmax(280px,1fr)}
  .video-study-modes button{padding:10px;gap:8px}
  .video-position{margin-left:0}
}
@media(max-width:950px){
  .video-study{grid-template-columns:minmax(0,1fr)}
  .video-study>.video-player{position:static}
  .video-study .transcript{position:static;height:60dvh;max-height:none;min-height:360px}
}
@media(max-width:700px){
  .video-study-modes{gap:6px}
  .video-study-modes button{padding:9px 4px;justify-content:center}
  .video-study-modes small,.mode-number{display:none}
  .video-study-modes strong{font-size:.8125rem}
  .video-page-head{gap:10px}
  .video-page-head .actions{gap:8px;justify-content:space-between;width:100%}
  .video-page-head select{max-width:150px}
  .video-mode-tip{min-height:40px;font-size:.75rem}
  .video-study .sentence-practice{padding:14px 12px}
  .practice-text{font-size:1.0625rem}
  .sentence-transport{gap:6px}
  .sentence-transport button{padding:7px 9px}
  .video-controls{gap:10px}
  .video-controls label{gap:5px}
  .video-study .caption{min-height:50px;font-size:.9375rem}
  .video-study .transcript-header{padding-inline:14px}
  .transcript-cues{padding-inline:10px}
  .recording-playback{grid-template-columns:minmax(0,1fr);gap:4px}
}
</style>
