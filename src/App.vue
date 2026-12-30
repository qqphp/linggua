<script setup lang="ts">
import {conflict,status as syncStatus} from './features/learning/progressStore'
import Glyph from './components/Glyph.vue'
import HomePage from './features/daily/HomePage.vue'
import {levels,courseUnits} from './features/path/usePath'
import PathOverview from './features/path/PathOverview.vue'
import {topics,skills} from './features/path/units'
import {drills} from './features/path/progress'
import {useDaily} from './features/daily/useDaily'
import orange from './features/daily/orange.svg'
import LibraryPage from './features/library/LibraryPage.vue'
import {useQuiz} from './features/quiz/useQuiz'
import {useVocabulary} from './features/vocabulary/useVocabulary'
import {activity, useLearning} from './features/learning/useLearning'
import {useSounds} from './features/sounds/useSounds'
import {useSpeech} from './features/speech/useSpeech'
import {useArticle} from './features/article/useArticle'
import {useTranslation} from './features/translation/useTranslation'
import {useSegmentTranslation} from './features/translation/useSegmentTranslation'
import {useLibrary} from './features/library/useLibrary'
import {useReading} from './features/reading/useReading'
import {useDownloads} from './features/downloads/useDownloads'
import {useSettings} from './features/settings/useSettings'
import {defineAsyncComponent,reactive, computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {api, type Article, type Library, type Stats, type Video} from './api'
import {answersMatch} from './library'
import poster from '../assets/demo-poster.webp'
import {useDashboard} from './features/dashboard/useDashboard'
import {useReview} from './features/review/useReview'
import {useGrammar} from './features/grammar/useGrammar'
import {grammarArticleTitle} from './features/grammar/audio'
import {useVideoStudy} from './features/video/useVideoStudy'

const DownloadPage=defineAsyncComponent(()=>import('./features/downloads/DownloadPage.vue'))
const AddArticlePage=defineAsyncComponent(()=>import('./features/article/AddArticlePage.vue'))
const SettingsPage=defineAsyncComponent(()=>import('./features/settings/SettingsPage.vue'))
const StatsPage=defineAsyncComponent(()=>import('./features/stats/StatsPage.vue'))
const SoundsPage=defineAsyncComponent(()=>import('./features/sounds/SoundsPage.vue'))
const GrammarPage=defineAsyncComponent(()=>import('./features/grammar/GrammarPage.vue'))
const TranslationPage=defineAsyncComponent(()=>import('./features/translation/TranslationPage.vue'))
const ReadingPage=defineAsyncComponent(()=>import('./features/reading/ReadingPage.vue'))
const ReviewPage=defineAsyncComponent(()=>import('./features/review/ReviewPage.vue'))
const ArticlePage=defineAsyncComponent(()=>import('./features/article/ArticlePage.vue'))
const VideoPage=defineAsyncComponent(()=>import('./features/video/VideoPage.vue'))
const LessonPage=defineAsyncComponent(()=>import('./features/daily/LessonPage.vue'))
const StudyPage=defineAsyncComponent(()=>import('./features/path/StudyPage.vue'))
const ChallengePage=defineAsyncComponent(()=>import('./features/training/ChallengePage.vue'))
const WordCatalogue=defineAsyncComponent(()=>import('./features/vocabulary/WordCatalogue.vue'))
const LevelLesson=defineAsyncComponent(()=>import('./features/path/LevelLesson.vue'))
const EvaluationPage=defineAsyncComponent(()=>import('./features/training/EvaluationPage.vue'))
const PhonicsPage=defineAsyncComponent(()=>import('./features/training/PhonicsPage.vue'))
const TrainingPage=defineAsyncComponent(()=>import('./features/training/TrainingPage.vue'))

const nav = [
  ['home','学习路线'],['videos','视频库'],
  ['listen','听力'],['speak','口语'],['read','阅读'],['write','写作'],['words','单词'],
  ['evaluate','综合测评'],['sounds','拼读与音标'],['grammar','语法'],['translation','翻译'],['settings','设置']
]
const skillTabs:Record<string,string[][]>={
  listen:[['practice/listen/life','情景听力'],['practice/listen','精听与听写']],
  speak:[['practice/speak/life','情景对话'],['practice/speak','跟读与纠音']],
  read:[['practice/read/life','分级故事'],['practice/read','分级精读'],['reading','分级新闻'],['articles','文章库']],
  write:[['practice/write/life','实用写作'],['practice/write','句型与段落']],
  sounds:[['sounds/phonics','自然拼读'],['sounds','音标与跟读']]
}
const wordTabs=[['vocabulary','分级词库'],['words','我的单词本']]
const menuOpen=ref(false)
const focusMode=ref(false)
const inPractice=computed(()=>['practice','challenge','course','lesson','study','evaluate','review','video'].includes(page.value)||section.value==='phonics')
const challengeNumber=computed(()=>{
  const n=Number(route.value.split('/')[2])
  const total=section.value==='transfer'?36:section.value==='extended'?27:section.value==='unseen'?9:0
  return Number.isInteger(n) && n>=1 && n<=total?n:0
})
const navIconPaths: Record<string,string> = {
  home: 'M3 10 12 3l9 7v9q0 2-2 2h-4v-7H9v7H5q-2 0-2-2Z',
  evaluate:'M5 3h14v18H5zM8 8l1 1 2-2M13 8h3M8 14l1 1 2-2M13 14h3',
  listen:'M3 15v-3a9 9 0 1 1 18 0v3M3 14q0-2 2-2h2v8H5q-2 0-2-2ZM21 14q0-2-2-2h-2v8h2q2 0 2-2Z',
  speak:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3m-3 0h6',
  write:'m4 16-1 5 5-1L21 7l-4-4ZM14 6l4 4M12 21h9',
  videos: 'M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3zM10 9l5 3-5 3z',
  articles: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
  words: 'M5 19a2 2 0 0 1 2-2h12M5 19a2 2 0 0 0 2 2h12V3H7a2 2 0 0 0-2 2zM9 7h6m-6 4h4',
  grammar: 'M3 19L9 5l6 14M5 14h8m2 0h4a2 2 0 0 1 2 2v3h-4a2 2 0 0 1 0-4h4',
  sounds: 'M3 11v2m4-5v8m5-12v16m5-12v8m4-5v2',
  read: 'M12 5C8 2 4 3 2 4v16c3-2 7-2 10 0 3-2 7-2 10 0V4c-3-1-7-2-10 1zm0 0v15',
  translation: 'M2 5h11M7.5 3v2M4 8c1 3 4 6 8 8m-1-11C10 11 7 15 3 17m10 4 4-10 5 10m-7-4h5',
  settings: 'M10.5 3h3l.7 2.5 1.6.9 2.5-.7 1.5 2.6-1.8 1.9v1.8l1.8 1.9-1.5 2.6-2.5-.7-1.6.9-.7 2.5h-3l-.7-2.5-1.6-.9-2.5.7-1.5-2.6L6 12v-1.8L4.2 8.3l1.5-2.6 2.5.7 1.6-.9zM12 8.8a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z',
}
function currentRoute(){
  if(/^#practice\/words(?:\/|$)/.test(location.hash))history.replaceState(null,'','#vocabulary')
  return location.hash.slice(1) || 'home'
}
const route = ref(currentRoute())
const page = computed(() => route.value.split('/')[0])
const section = computed(() => route.value.split('/')[1] || '')
const skill=computed(()=>drills.indexOf(section.value))
const activeNav=computed(()=>page.value==='practice'?section.value:(
  {course:'videos',vocabulary:'words',study:'home',stats:'home',lesson:'home',clips:'home',video:'videos',review:'words',reading:'read',article:'read',articles:'read'} as Record<string,string>
)[page.value] || page.value)
const tabs=computed(()=>activeNav.value==='words'?wordTabs:skillTabs[activeNav.value] || [])
const currentTab=computed(()=>tabs.value.find(([key])=>route.value===key || route.value.startsWith(key+'/'))?.[0])
const pageTitle=computed(()=>page.value==='practice'?skills[skill.value]+'专项':(
  {challenge:'听懂与表达',evaluate:'综合测评',vocabulary:'分级词库',video:'视频精听',article:'文章精读',review:'拼写复习',stats:'学习记录',clips:'每日视频课',reading:'阅读',articles:'文章库',words:'单词本'} as Record<string,string>
)[page.value] || nav.find(item=>item[0]===page.value)?.[1] || '学习路线')
const headerTitle = computed(() => {
  if(page.value==='course')return courseUnits.find(item=>item.id===section.value)?.title || '分级课程'
  if(page.value==='study')return topics.find(t=>t.id===section.value)?.title || '间隔复习'
  if(page.value==='video')return video.value?.title || pageTitle.value
  if(page.value==='article')return article.value?.title || pageTitle.value
  if(page.value==='grammar' && section.value==='reading')return grammarArticleTitle
  if(page.value==='grammar' && section.value==='practice')return lessonData.value.title+' · 练习'
  if(page.value==='sounds' && section.value==='phonics')return '自然拼读'
  if(page.value==='sounds' && section.value==='practice')return '跟读练习 · /'+sound.value[dialect.value==='US'?1:0]+'/'
  if(['videos','articles','words'].includes(page.value)){
    if(manager.value)return folderLabel.value+'管理'
    if(section.value==='download')return '下载与解析'
    if(section.value==='add')return page.value==='words'?'添加单词':'添加文章'
  }
  return pageTitle.value
})
function go(path: string) { location.hash = path }
const lib = ref<Library>({ videos:[], articles:[], words:[], folders:[], favorites:[], today:'' })
const stats = ref<Stats>({ days:[], recent:[], reviews:0 })
const dashboard = useDashboard({lib,stats,act})
const video = ref<Video>()
const article = ref<Article>()
const notifications = ref('')
const failure = ref('')
const daily=reactive(useDaily(lib,failure))
function savePhrase(en:string,zh:string,source=daily.lesson.title,sentence=en){
  openWord(en,sentence,source)
  wordDraft.value.meaning=zh
}
let messageTimer=0
watch([failure,notifications],()=>{
  clearTimeout(messageTimer)
  if(failure.value || notifications.value)messageTimer=window.setTimeout(()=>{failure.value='';notifications.value=''},failure.value?8000:4000)
})
const busy = ref(false)
async function act(action: () => Promise<void>, success = '') {
  if (busy.value) return
  busy.value = true; failure.value = ''; notifications.value = ''
  try { await action(); notifications.value = success }
  catch (error) { failure.value = (error as Error).message }
  finally { busy.value = false }
}
let refreshVersion=0
async function refresh() {
  const version=++refreshVersion
  const [libraryData,statsData]=await Promise.all([api<Library>('library'),api<Stats>('stats')])
  if(version===refreshVersion){
    lib.value=libraryData
    stats.value=statsData
  }
}
async function ai(kind:string,text:string,context='',direction='英译中'){
  return (await api<{text:string}>('help',{kind,text,context,direction})).text
}

const library=useLibrary({lib,stats,page,section,act,refresh,video,article})
const {resetBrowser,due,todaySeconds,resume,stamp,folders,manager,folderLabel,
  assign,isFavorite,toggleFavorite,setCompleted}=library
const {form:downloadForm,poll,cloudConfirmed,transcribe}=useDownloads({busy,act,refresh,video})
const videoStudy=useVideoStudy({video,act,ai,busy,failure})
const {resetVideo,stopVideo,player,speed}=videoStudy
const {savedEngine:engine,loadSettings,form:settingsForm}=useSettings({speed,section,act})
const {translateSegment,translateArticle}=useSegmentTranslation({article,video,act,ai})
const {paragraphs,showChinese,editor}=useArticle({route,failure,act,refresh,go,engine,translateArticle,article})
const reading=useReading({route})
const {wordOpen,wordPage,wordDialog,wordDraft,tokens,openWord,fillMeaning,saveWord}=
  useVocabulary({page,section,folders,failure,act,refresh,go,canGenerate:()=>engine.value.text_ready})
const review=useReview({route,page,busy,act,due,refresh,go,path:daily.path})
const {startReview,currentWord}=review
watch([route,()=>lib.value.today],([path,today])=>{
  if(!today || !/^words\/recall\/\d+$/.test(path))return
  const id=Number(path.split('/')[2])
  const word=due.value.find(w=>w.id===id)
  if(word)startReview('',[word])
  else if(!lib.value.words.some(w=>w.id===id))daily.path.resolve('word/'+id)
})
const translation=useTranslation({act,ai,activity})
const grammar=useGrammar({lib,act,go,activity,refresh,failure})
const {lessonData}=grammar
const lessonTitle=computed(()=>lessonData.value.title)
const {quizCount,quizType,quizLevel,quiz,quizInputs,quizChecked,quizSection,quizTitle,quizCorrect,makeQuiz}=
  useQuiz({act,route,lessonTitle,activity})
const sounds=useSounds({engine,failure,busy,act,route,activity})
const {dialect,sound,speak,resetRecording}=sounds
const {stopSpeech,readAudio,speechGenerating,speechPlayer,generateSpeech}=useSpeech({page,busy,engine,speak,act})
const recording=computed(()=>sounds.recording.value || videoStudy.recording.value)
const practiceLabel=computed(()=>{
  if(page.value==='vocabulary')return '分级词库'
  if(page.value==='review')return currentWord.value?.term
  if(page.value==='grammar')return lessonTitle.value
  if(page.value==='sounds' && section.value==='phonics')return '自然拼读'
  if(page.value==='sounds')return '音标 /'+sound.value[dialect.value==='US'?1:0]+'/'
  if(page.value==='translation')return '翻译工作台'
})
const {paragraph,touchReading,touchPractice,persistProgress,savePosition,readParagraph,studyActivity}=
  useLearning({page,route,player,video,article,recording,practiceLabel,failure})

function onHash(){
  if(page.value==='video'){savePosition();stopVideo()}
  menuOpen.value=false
  route.value=currentRoute()
}
watch(route,async(path, previous,onCleanup)=>{
  let active=true
  onCleanup(()=>{active=false})
  if(['videos','articles','words'].includes(page.value))resetBrowser()
  if(page.value==='words')library.filter.value=levels.find(level=>level.code===section.value)?.deck || ''
  if(path==='stats'){dashboard.statsDay.value='';dashboard.pastStats.value=undefined}
  studyActivity.value=undefined
  video.value=undefined
  article.value=undefined
  wordOpen.value=false
  if(path==='words/add')openWord()
  stopSpeech()
  if(previous==='sounds/practice' && path!=='sounds/practice') resetRecording()
  failure.value=''; if(page.value==='video')resetVideo(); cloudConfirmed.value=false
  window.scrollTo(0,0)
  try {
    if(page.value==='video'){
      const item=await api<Video>('video/'+section.value)
      if(active){const target=Number(path.split('/')[2]);if(path.split('/')[2] && Number.isFinite(target))item.position=Math.max(0,Math.min(target,item.duration));video.value=item}
    }
    else if(page.value==='article'){
      const item=await api<Article>('article/'+section.value)
      if(active){const target=Number(path.split('/')[2]);article.value=item; paragraph.value=path.split('/')[2] && Number.isInteger(target)?Math.max(0,Math.min(target,(item.body?.length||1)-1)):item.position;touchReading();if(path.split('/')[2]){await nextTick();if(active)document.querySelector('.reading-block.active')?.scrollIntoView({block:'center'})}}
    }
    else if(page.value==='reading') await reading.load()
    else if(previous && ['home','stats','words','vocabulary','videos','articles'].includes(page.value)) await refresh()
  } catch(error){if(active)failure.value=(error as Error).message}
},{immediate:true})
let pollTimer=0, activityTimer=0
onMounted(()=>{
  window.addEventListener('hashchange',onHash)
  window.addEventListener('pagehide',savePosition)
  void Promise.all([loadSettings(),poll(),refresh()]).catch(error=>failure.value=error.message)
  pollTimer=window.setInterval(()=>void poll().catch(()=>{}),3500)
  activityTimer=window.setInterval(()=>void persistProgress().catch(()=>{}),5000)
})
onBeforeUnmount(()=>{clearTimeout(messageTimer);clearInterval(pollTimer);clearInterval(activityTimer);resetRecording();stopVideo()
  stopSpeech()
  window.removeEventListener('hashchange',onHash);window.removeEventListener('pagehide',savePosition)
})
const videoView = reactive({...videoStudy,path:daily.path,assign,busy,cloudConfirmed,engine,failure,folders,isFavorite,openWord,poster,savePosition,setCompleted,stamp,toggleFavorite,tokens,transcribe,translateSegment,video})
const articleView = reactive({paragraphs,article,assign,busy,engine,folders,generateSpeech,isFavorite,makeQuiz,
  openWord,paragraph,quizCount,quizLevel,quizType,readAudio,readParagraph,setCompleted,showChinese,
  speechGenerating,speechPlayer,toggleFavorite,tokens,touchReading,translateSegment})
const reviewView = reactive({...review,busy,stamp,generateSpeech})
const readingView = reactive({...reading,openWord,tokens,engine})
const translationView = reactive({...translation,busy,engine,generateSpeech,openWord,tokens})
const grammarView = reactive({...grammar,answersMatch,busy,engine,failure,go,
  makeQuiz,quizCount,quizLevel,quizType,section})
const soundsView = reactive({...sounds,busy,section})
const statsView = reactive({...dashboard,busy,due,folders,lib,resume,stamp,startReview,stats,todaySeconds})
const settingsView = reactive({...settingsForm,busy})
const libraryView = reactive({...library,busy,generateSpeech,go,lib,navIconPaths,page,pageTitle,poster,section,startReview,refresh,canGenerate:computed(()=>engine.value.text_ready)})
const downloadView = reactive(downloadForm)
const editorView = reactive(editor)
</script>
<template>
<div class="shell" :class="{focused:inPractice && focusMode}" @keydown.esc="menuOpen=false">
  <aside class="sidebar">
    <a class="brand" href="#home" aria-label="灵瓜英语首页" @click="menuOpen=false"><img :src="orange" alt=""><strong>灵瓜英语</strong></a>
    <button class="menu-btn" aria-label="主菜单" aria-controls="navigation" :aria-expanded="menuOpen" @click="menuOpen=!menuOpen"><Glyph name="menu"/></button>
    <nav id="navigation" aria-label="主导航" :class="{expanded:menuOpen}" @click="menuOpen=false">
      <template v-for="[key,label] in nav" :key="key">
        <div v-if="key==='listen'" class="nav-divider">专项练习</div>
        <div v-if="key==='sounds'" class="nav-divider">学习工具</div>
        <a :href="key==='words'?'#vocabulary':key==='sounds'?'#sounds/phonics':drills.includes(key)?'#practice/'+key+'/life':'#'+key" :class="{settings:key==='settings'}" :aria-current="activeNav===key?'page':undefined">
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="navIconPaths[key]"/></svg>{{label}}
          <span v-if="key==='words' && due.length" class="due-count" :title="due.length+' 个单词待复习'">{{due.length}}</span>
        </a>
      </template>
    </nav>
  </aside>
  <div class="workspace">
    <header class="topbar" :class="{welcome:page==='home'}">
      <h1>{{page==='lesson'?daily.lesson.title:headerTitle}}</h1>
      <nav v-if="['home','clips','stats'].includes(page)" class="course-links" aria-label="课程与记录">
        <a v-if="page!=='home'" href="#home"><Glyph name="back"/> 学习路线</a>
        <a v-if="page!=='clips'" href="#clips"><Glyph name="play"/> 每日视频课</a>
        <a v-if="page!=='stats'" href="#stats"><Glyph name="calendar"/> 学习记录</a>
      </nav>
      <button v-else-if="inPractice" class="plain focus-toggle" :aria-pressed="focusMode" @click="focusMode=!focusMode">{{focusMode?'退出专注':'专注模式'}}</button>
      <span v-else class="top-status"><span class="local-dot"></span>今日 {{Math.floor(todaySeconds/60)}} 分钟</span>
    </header>
    <main :class="'page-'+page" @pointerdown="touchPractice" @keydown="touchPractice" @wheel.passive="touchPractice">
      <div v-if="(failure || notifications) && (!wordOpen || wordPage)" class="message toast" :class="{bad:failure}" :role="failure?'alert':'status'">
        {{failure || notifications}} <button class="plain" aria-label="关闭提示" @click="failure='';notifications=''">×</button>
      </div>

      <nav v-if="tabs.length && (page==='sounds' || page==='practice' || page==='vocabulary' || page==='reading' || ((page==='articles' || page==='words') && !['add','manage'].includes(section)))" class="subject-tabs" aria-label="学习内容">
        <a v-for="[target,label] in tabs" :key="target" :href="'#'+target" :aria-current="currentTab===target?'page':undefined">{{label}}<span v-if="target==='vocabulary'" class="word-count"> · 24,000</span><span v-if="target==='words' && due.length"> · {{due.length}} 待复习</span></a>
      </nav>
      <p class="panel" v-if="conflict || /未连接|未完成/.test(syncStatus)" role="alert">{{conflict?'检测到两份学习档案，已暂停同步。':syncStatus}} <a href="#stats">查看备份与恢复</a></p>
      <PathOverview v-if="page==='home'" :path="daily.path" :videos="lib.videos" :due="due.length" @review="startReview()"/>
      <template v-else-if="page==='challenge'">
        <ChallengePage v-if="challengeNumber && lib.today" :key="route" :path="daily.path" :number="challengeNumber" :kind="section" :text-ready="engine.text_ready" @save="savePhrase" @practice="studyActivity=$event"/>
        <a v-else href="#home">返回今日学习</a>
      </template>
      <template v-else-if="page==='vocabulary'">
        <WordCatalogue v-if="lib.today" :words="lib.words" :path="daily.path" :busy="busy" :refresh="refresh" :generate-speech="generateSpeech" :start-review="startReview"/>
        <p v-else role="status">正在加载词库…</p>
      </template>
      <template v-else-if="page==='course'">
        <LevelLesson v-if="lib.today" :key="route" :id="section" :step="route.split('/')[2]" :path="daily.path" :videos="lib.videos" @practice="studyActivity=$event"/>
        <p v-else role="status">正在加载分级课程…</p>
      </template>
      <template v-else-if="page==='practice' && skill>=0">
        <TrainingPage v-if="lib.today" :text-ready="engine.text_ready" :key="route" :path="daily.path" :skill="skill" :testing="route.endsWith('/check')" :code="route.split('/')[2]" :id="route.split('/')[3]" @save="savePhrase" @practice="studyActivity=$event"/>
        <p v-else role="status">正在加载练习…</p>
      </template>
      <HomePage v-else-if="page==='clips'" :daily="daily" :videos="lib.videos" :stamp="stamp" @save="savePhrase"/>

      <template v-else-if="page==='study'">
        <StudyPage v-if="lib.today" :key="section" :path="daily.path" :section="section" @save="savePhrase" @practice="studyActivity=$event"/>
        <p v-else role="status">正在加载课程…</p>
      </template>

      <template v-else-if="page==='lesson'">
        <LessonPage v-if="lib.today" :key="daily.date+section" :daily="daily" :videos="lib.videos" :section="section" @save="savePhrase"/>
        <p v-else role="status">正在加载课程…</p>
      </template>

      <DownloadPage v-else-if="route==='videos/download'" :state="downloadView" :busy="busy"
        :videos="lib.videos" :collections="folders('video')" :stamp="stamp"/>
      <AddArticlePage v-else-if="route==='articles/add'" :state="editorView" :busy="busy"
        :categories="folders('article')" :text-ready="engine.text_ready"/>

      <LibraryPage v-else-if="['videos','articles','words'].includes(page)" :state="libraryView"/>

      <VideoPage v-else-if="page==='video' && video" :state="videoView"/>

      <ArticlePage v-else-if="page==='article' && article" :state="articleView"/>

      <ReviewPage v-else-if="page==='review'" :state="reviewView"/>

      <ReadingPage v-else-if="page==='reading'" :state="readingView"/>


      <TranslationPage v-else-if="page==='translation'" :state="translationView"/>

      <GrammarPage v-else-if="page==='grammar'" :state="grammarView"/>

      <EvaluationPage v-else-if="page==='evaluate'" :key="route" :path="daily.path" :stage="section" :part="route.split('/')[2]" @practice="studyActivity=$event"/>
      <PhonicsPage v-else-if="page==='sounds' && section==='phonics'" :key="route" :path="daily.path" :number="route.split('/')[2]"/>
      <SoundsPage v-else-if="page==='sounds'" :state="soundsView"/>

      <StatsPage v-else-if="page==='stats'" :progress="daily.progress" :state="statsView" :path="daily.path"/>

      <SettingsPage v-else-if="page==='settings'" :state="settingsView"/>

      <section v-else-if="!['video','article'].includes(page)" class="panel"><a href="#home">返回首页</a></section>
      <p v-else-if="!failure" class="muted" role="status">正在载入学习内容…</p>
      <section v-if="quiz.length && ['article','grammar'].includes(page)" ref="quizSection" class="panel stack quiz-section"><div class="section-head tight"><h2>{{page==='grammar'?'语法练习':'阅读理解练习'}} · {{quizTitle}}</h2><span v-if="quizChecked" class="tag green-tag" role="status">答对 {{quizCorrect}} / {{quiz.length}} 题</span></div><form class="stack" @submit.prevent="quizChecked=true">
          <fieldset v-for="(item,i) in quiz" :key="i" class="stack"><legend>{{i+1}}. {{item.question}}</legend><label v-for="option in item.options" :key="option" class="check"><input v-model="quizInputs[i]" :value="option" required type="radio" :name="'quiz-'+i" :disabled="quizChecked">{{option}}</label>
          <label v-if="!item.options.length">填写答案<input v-model="quizInputs[i]" required :disabled="quizChecked"></label><div v-if="quizChecked" class="inset"><strong>{{answersMatch(quizInputs[i]||'',item.answer)?'回答正确':'参考答案 · '+item.answer}}</strong><p>{{item.explanation}}</p></div></fieldset>
          <div><button v-if="!quizChecked">交卷并查看解析</button></div></form></section>
  <component v-if="wordOpen" :is="wordPage?'section':'dialog'" ref="wordDialog" :class="wordPage?'word-form-page':'word-dialog'" aria-labelledby="word-title" @cancel="wordOpen=false" @click.self="wordPage?undefined:wordOpen=false">
    <template v-if="wordPage"><a class="back" href="#words">← 返回单词本</a></template>
    <form class="panel dialog stack" @submit.prevent="saveWord">
      <div class="section-head"><h2 id="word-title">{{wordPage?'生成你的下一张词卡':'收藏到单词本'}}</h2><button v-if="!wordPage" class="plain" type="button" @click="wordOpen=false" aria-label="关闭词卡">×</button></div>
      <fieldset class="settings-fields" :disabled="busy">
      <label>归入词典<select v-model="wordDraft.deck"><option v-for="group in folders('word')" :key="group">{{group}}</option></select></label>
      <label>英文单词或短语<input v-model.trim="wordDraft.term" required maxlength="160" autocomplete="off" autofocus></label>
      <p class="muted word-form-hint">{{engine.text_ready?'保存时调用 AI 生成释义、音标、例句、常见搭配和记忆提示；已填写的内容会保留。':'填写中文释义即可保存。配置文字模型后，可以自动生成词卡。'}}</p>
      <details class="word-fields" :open="!engine.text_ready || !!wordDraft.meaning"><summary>释义、音标与原句 · 可手动填写</summary><div class="stack"><label>中文释义<input v-model.trim="wordDraft.meaning" :required="!engine.text_ready" maxlength="160"></label><label>音标<input v-model.trim="wordDraft.phonetic" maxlength="120" placeholder="例如 /kɒfi/"></label><label>原句或例句<textarea v-model="wordDraft.sentence" rows="2" maxlength="3000"></textarea></label></div></details>
      <details class="word-fields"><summary>学习资料 · 可预览并修改</summary><div class="stack"><label v-for="(_,index) in wordDraft.collocations" :key="index">常见搭配 {{index+1}}<input v-model.trim="wordDraft.collocations[index]" maxlength="160"></label><label>个人例句（AI 示例可改成自己的经历）<textarea v-model.trim="wordDraft.personal_example" maxlength="1000" rows="2"></textarea></label><label>记忆提示<textarea v-model.trim="wordDraft.memory_hint" maxlength="500" rows="2"></textarea></label></div></details>
      <p v-if="wordDraft.source" class="muted">出处 {{wordDraft.source}}</p><div v-if="(failure || notifications) && !wordPage" class="message toast" :class="{bad:failure}" :role="failure?'alert':'status'">{{failure || notifications}}<button class="plain" type="button" aria-label="关闭提示" @click="failure='';notifications=''">×</button></div>
      <div class="actions"><button :disabled="busy">{{busy?'处理中…':'保存词卡'}}</button><button type="button" class="secondary" :disabled="!engine.text_ready || !wordDraft.term" @click="fillMeaning">先生成预览</button></div>
      <small>同一词典中的重复单词会合并，已有原句和复习进度会保留。</small>
      </fieldset>
    </form>
  </component>
    </main>
  </div>

</div>
</template>
