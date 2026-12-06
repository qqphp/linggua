<script setup lang="ts">
import LibraryPage from './features/library/LibraryPage.vue'

import {useQuiz} from './features/quiz/useQuiz'

import {useVocabulary} from './features/vocabulary/useVocabulary'

import {useLearning} from './features/learning/useLearning'

import {useSounds} from './features/sounds/useSounds'
import {useSpeech} from './features/speech/useSpeech'
import {useArticle} from './features/article/useArticle'
import {useTranslation} from './features/translation/useTranslation'
import {useLibrary} from './features/library/useLibrary'
import SettingsPage from './features/settings/SettingsPage.vue'
import StatsPage from './features/stats/StatsPage.vue'
import SoundsPage from './features/sounds/SoundsPage.vue'
import GrammarPage from './features/grammar/GrammarPage.vue'
import TranslationPage from './features/translation/TranslationPage.vue'
import HotPage from './features/hot/HotPage.vue'
import DiscoverPage from './features/discover/DiscoverPage.vue'
import ReviewPage from './features/review/ReviewPage.vue'
import ArticlePage from './features/article/ArticlePage.vue'
import VideoPage from './features/video/VideoPage.vue'
import {useDiscover} from './features/discover/useDiscover'
import {useDownloads} from './features/downloads/useDownloads'
import {useSettings} from './features/settings/useSettings'
import {reactive, computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {api, type Article, type Job, type Library, type Stats, type Video} from './api'
import {consonants, grammarArticle, lessons, vowels} from './content'
import {answersMatch, pageItems} from './library'
import poster from '../assets/demo-poster.webp'

import {useDashboard} from './features/dashboard/useDashboard'
import {useReview} from './features/review/useReview'
import {useGrammar} from './features/grammar/useGrammar'
import {useVideoStudy} from './features/video/useVideoStudy'

const nav = [
  ['stats','数据看板'],['videos','视频库'],['articles','文章库'],['words','单词本'],
  ['grammar','语法'],['sounds','音标'],['discover','热榜'],['translation','翻译'],['settings','设置']
]
const navIconPaths: Record<string,string> = {
  stats: 'M3 3v18h18M8 16v-4m5 4V7m5 9v-6',
  videos: 'M3 5h18v14H3zM10 9l5 3-5 3z',
  articles: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
  words: 'M5 19a2 2 0 0 1 2-2h12M5 19a2 2 0 0 0 2 2h12V3H7a2 2 0 0 0-2 2zM9 7h6m-6 4h4',
  grammar: 'M3 19L9 5l6 14M5 14h8m2 0h4a2 2 0 0 1 2 2v3h-4a2 2 0 0 1 0-4h4',
  sounds: 'M3 11v2m4-5v8m5-12v16m5-12v8m4-5v2',
  discover: 'M12 22c4 0 7-3 7-7 0-4-3-6-5-9 0 3-2 4-2 4-2-2-2-5-1-8-4 3-7 7-7 12 0 4 3 8 8 8zM9 18c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 0 1-6 0z',
  translation: 'M2 5h11M7.5 3v2M4 8c1 3 4 6 8 8m-1-11C10 11 7 15 3 17m10 4 4-10 5 10m-7-4h5',
  settings: 'M10.5 3h3l.7 2.5 1.6.9 2.5-.7 1.5 2.6-1.8 1.9v1.8l1.8 1.9-1.5 2.6-2.5-.7-1.6.9-.7 2.5h-3l-.7-2.5-1.6-.9-2.5.7-1.5-2.6L6 12v-1.8L4.2 8.3l1.5-2.6 2.5.7 1.6-.9zM12 8.8a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z',
}
const route = ref(location.hash.slice(1) || 'stats')
const page = computed(() => route.value.split('/')[0])
const section = computed(() => route.value.split('/')[1] || '')
const id = computed(() => route.value.split('/')[1])
const pageTitle = computed(() => nav.find(item => item[0] === page.value)?.[1] || ({video:'视频精听',article:'文章精读',review:'拼写复习',hot:'热榜文章'} as Record<string,string>)[page.value] || '今天学什么')
const headerTitle = computed(() => {
  if(page.value==='video')return video.value?.title || pageTitle.value
  if(page.value==='article')return article.value?.title || pageTitle.value
  if(page.value==='hot')return hotArticle.value?.title || pageTitle.value
  if(page.value==='grammar' && section.value==='reading')return 'How learning has changed my life'
  if(page.value==='grammar' && section.value==='practice')return lessonData.value.title+' · 练习'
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
const {statsDay,pastStats,dashboard,dashboardDate,dashboardSeconds,dayTimeline,timelineMax,activityNames,dashboardWeek,libraryProgress,selectStatsDay,shiftStatsDay,changeStatsDate} = useDashboard({lib,stats,act})
const video = ref<Video>()
const article = ref<Article>()
const jobs = ref<Job[]>([])
const {engine,savedEngine,textKey,asrKey,showTextKey,showAsrKey,settingsDirty,resetSettings,loadSettings} = useSettings({get speed(){return speed},get modelResult(){return modelResult}})
const notifications = ref('')
const failure = ref('')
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
async function refresh() {
  ;[lib.value, stats.value] = await Promise.all([api<Library>('library'),api<Stats>('stats')])
}
const {resetBrowser,due,todaySeconds,resume,recentDays,stamp,kind,folders,filter,search,libraryStatus,librarySort,libraryPage,pageSize,visibleVideos,visibleArticles,visibleWords,libraryCount,libraryPages,manager,folderDescription,folderSort,folderDelete,folderMove,favoritesOnly,isFavorite,toggleFavorite,failedPosters,setCompleted,folderLabel,groups,groupSearch,groupOrder,groupCards,countGroup,editGroup,removeGroup,folderName,folderPrevious,saveFolder,assign} = useLibrary({get lib(){return lib},get stats(){return stats},get page(){return page},get section(){return section},get act(){return act},get refresh(){return refresh},get video(){return video},get article(){return article}})
const {form,url,collection,preview,inspecting,playlist,playlistSelection,permission,downloadHeight,downloadCodec,downloadTrack,captionFormat,heights,codecs,codecNames,inspect,retryCaptions,download,clearJobs,pasteLink,states,poll,retry,cloudConfirmed,transcribe} = useDownloads({get busy(){return busy},get act(){return act},get refresh(){return refresh},get jobs(){return jobs},get video(){return video},get id(){return id}})
const {resetVideo,cues, stopVideo, player, transcript, time, loop, speed, showChinese, showCue, selectedCue, explanations, stepCue, explainCue, caption, videoReady, timeUpdate, seek, changeSpeed} = useVideoStudy({video,act,ai})
const {paragraph,touchReading,touchPractice,activity,persistProgress,savePosition,readCaught} = useLearning({get page(){return page},get route(){return route},get player(){return player},get video(){return video},get article(){return article},get recording(){return recording},get currentWord(){return currentWord},get lessonData(){return lessonData},get sound(){return sound},get dialect(){return dialect},get failure(){return failure}})
const {paragraphs,articleDraft,autoChinese,enterCoverLink,chooseCover,saveArticle} = useArticle({get failure(){return failure},get act(){return act},get refresh(){return refresh},get form(){return form},get go(){return go},get engine(){return engine},get ai(){return ai},get article(){return article}})
const {source,sourceNames,ranking,rankings,snapshot,feed,hot,hotArticle,hotTerms,loadFeed,hotDetail,useFeed,hotChinese,translateHot} = useDiscover({get act(){return act},get go(){return go},get articleDraft(){return articleDraft},get saveArticle(){return saveArticle},get ai(){return ai}})
async function ai(kind:string,text:string,context='',direction='英译中'){
  return (await api<{text:string}>('help',{kind,text,context,direction})).text
}
const {wordOpen,wordPage,wordDialog,wordDraft,generatedWord,tokens,openWord,fillMeaning,saveWord,translateSegment} = useVocabulary({get page(){return page},get section(){return section},get filter(){return filter},get folders(){return folders},get failure(){return failure},get act(){return act},get refresh(){return refresh},get go(){return go},get video(){return video},get article(){return article},get ai(){return ai}})
const {queue,reviewIndex,answer,wordHint,outcome,reviewResults,reviewStarted,reviewDuration,reviewInput,reviewContinue,reviewCorrect,reviewAccuracy,currentWord,reviewHint,startReview,submitReview,nextWord} = useReview({route,page,busy,act,due,refresh,go,filter})
const {text,direction,translation,history,historyOpen,translationParts,written,hiddenOriginal,comparison,openTranslation,compareTranslation,translationHistory,copyTranslation,translate} = useTranslation({get act(){return act},get ai(){return ai},get activity(){return activity}})
const {resetQuiz,quizCount,quizType,quizLevel,quiz,quizInputs,quizChecked,quizSection,quizTitle,quizCorrect,makeQuiz,grammarMark} = useQuiz({get act(){return act},get route(){return route},get lessonData(){return lessonData},get page(){return page},get hotArticle(){return hotArticle},get activity(){return activity}})
const {lesson,question,grammarAnswer,checked,lessonData,grammarSearch,grammarFilter,grammarCompleted,visibleLessons,grammarGroups,grammarNotes,exercise,chooseQuestion,explainGrammar,markGrammar,resetExercise,checkGrammar} = useGrammar({lib,act,ai,go,activity,quiz,quizChecked,refresh,failure})
const voices=ref<SpeechSynthesisVoice[]>([])
const dialect=ref<'US'|'GB'>('US')
const sound=ref(vowels[1])
const practiceSentence=computed(()=>sound.value[0]===vowels[1][0]?'Sit down and take a seat — this is the cheapest chip.':
  "Listen to " + sound.value[2] + ", then listen to " + sound.value[3] + ".")
const practicePairs=computed(()=>sound.value[0]===vowels[1][0]?
  [['sit','seat'],['ship','sheep'],['chip','cheap'],['fill','feel']]:[[sound.value[2],sound.value[3]]])
const settingsSection=computed(()=>section.value==='voice'?'voice':'model')
const modelSample=ref('A little progress every day adds up to fluency.')
const modelResult=ref('')
watch([()=>engine.value.text_url,()=>engine.value.model,textKey,modelSample],()=>modelResult.value='')
async function testModel(){await act(async()=>{
  const result=await api<{text:string}>('settings/test-model',{text_url:engine.value.text_url,model:engine.value.model,text_key:textKey.value,text:modelSample.value})
  modelResult.value=result.text
})}

const phonemeGroups = [{ label: '元音', items: vowels }, { label: '辅音', items: consonants }]
const {stopSpeech,readAudio,speechGenerating,speechPlayer,voiceSample,generateSpeech} = useSpeech({get page(){return page},get busy(){return busy},get engine(){return engine},get speak(){return speak},get act(){return act}})
const {recording,audio,recordedPlayer,voiceList,speak,resetRecording,record} = useSounds({get voices(){return voices},get dialect(){return dialect},get engine(){return engine},get failure(){return failure},get busy(){return busy},get act(){return act},get route(){return route},get activity(){return activity},get sound(){return sound}})
async function saveSettings(){
  await act(async()=>{
    engine.value=await api('settings',{...engine.value,text_key:textKey.value,asr_key:asrKey.value},'PUT')
    savedEngine.value={...engine.value}
    textKey.value=undefined; asrKey.value=undefined; speed.value=engine.value.rate
  },'设置已保存')
}

function onHash(){
  if(page.value==='video'){savePosition();stopVideo()}
  route.value=location.hash.slice(1)||'stats'
}
watch(route,async(path, previous)=>{
  if(['videos','articles','words'].includes(page.value))resetBrowser()
  if(path==='stats'){statsDay.value='';pastStats.value=undefined}
  form.value=path==='articles/add'?'article':''
  if(['article','grammar','hot'].includes(page.value))resetQuiz()
  wordOpen.value=false
  if(path==='words/add')openWord()
  stopSpeech()
  if(path==='hot'&&!hot.value){
    try{hot.value=JSON.parse(sessionStorage.getItem('linggua-hot-item')||'null')||undefined}catch{hot.value=undefined}
  }
  if(previous==='sounds/practice' && path!=='sounds/practice') resetRecording()
  failure.value=''; if(page.value==='video')resetVideo(); cloudConfirmed.value=false
  window.scrollTo(0,0)
  try {
    if(page.value==='video'){ video.value=undefined; const item=await api<Video>('video/'+id.value); if(route.value===path)video.value=item }
    if(page.value==='article'){
      article.value=undefined
      const item=await api<Article>('article/'+id.value)
      if(route.value===path){article.value=item; paragraph.value=item.position;touchReading()}
    }
    if(page.value==='discover') await loadFeed()
    if(['home','stats','words','videos','articles'].includes(page.value)) await refresh()
  } catch(error){failure.value=(error as Error).message}
},{immediate:true})
let pollTimer=0, activityTimer=0
function loadVoices(){ voices.value=window.speechSynthesis?.getVoices() || [] }
onMounted(()=>{
  window.addEventListener('hashchange',onHash)
  window.addEventListener('pagehide',savePosition)
  window.speechSynthesis?.addEventListener('voiceschanged',loadVoices);loadVoices()
  void Promise.all([loadSettings(),poll(),refresh()]).catch(error=>failure.value=error.message)
  pollTimer=window.setInterval(()=>void poll().catch(()=>{}),3500)
  activityTimer=window.setInterval(()=>void persistProgress().catch(()=>{}),5000)
})
onBeforeUnmount(()=>{clearTimeout(messageTimer);clearInterval(pollTimer);clearInterval(activityTimer);resetRecording();stopVideo()
  stopSpeech()
  window.removeEventListener('hashchange',onHash);window.removeEventListener('pagehide',savePosition)
  window.speechSynthesis?.removeEventListener('voiceschanged',loadVoices)})
const videoView = reactive({cues,assign,busy,caption,changeSpeed,cloudConfirmed,collection,engine,explainCue,explanations,failure,folders,id,isFavorite,loop,openWord,player,poster,savePosition,seek,selectedCue,setCompleted,showChinese,showCue,speed,stamp,stepCue,time,timeUpdate,toggleFavorite,tokens,transcribe,transcript,translateSegment,video,videoReady})
const articleView = reactive({paragraphs,article,assign,busy,engine,folders,generateSpeech,id,isFavorite,makeQuiz,openWord,paragraph,quizCount,quizLevel,quizType,readAudio,readCaught,setCompleted,showChinese,source,speechGenerating,speechPlayer,toggleFavorite,tokens,touchReading,translateSegment,url})
const reviewView = reactive({answer,busy,currentWord,due,nextWord,outcome,queue,reviewAccuracy,reviewContinue,reviewCorrect,reviewDuration,reviewHint,reviewIndex,reviewInput,reviewResults,stamp,submitReview,wordHint})
const discoverView = reactive({busy,feed,hotDetail,loadFeed,ranking,rankings,recentDays,snapshot,source,sourceNames,url})
const hotView = reactive({busy,engine,generateSpeech,hot,hotArticle,hotChinese,hotTerms,makeQuiz,openWord,readAudio,source,speechGenerating,speechPlayer,tokens,translateHot,url,useFeed})
const translationView = reactive({busy,compareTranslation,comparison,copyTranslation,direction,engine,generateSpeech,hiddenOriginal,history,historyOpen,id,openTranslation,openWord,source,text,tokens,translate,translation,translationHistory,translationParts,written})
const grammarView = reactive({answer,answersMatch,busy,checkGrammar,checked,chooseQuestion,engine,exercise,explainGrammar,filter,generateSpeech,go,grammarAnswer,grammarArticle,grammarCompleted,grammarFilter,grammarGroups,grammarMark,grammarNotes,grammarSearch,lesson,lessonData,lessons,makeQuiz,markGrammar,question,quizCount,quizLevel,quizType,resetExercise,section,text,visibleLessons})
const soundsView = reactive({audio,busy,dialect,phonemeGroups,practicePairs,practiceSentence,record,recordedPlayer,recording,section,sound,speak,vowels})
const statsView = reactive({activityNames,busy,changeStatsDate,dashboard,dashboardDate,dashboardSeconds,dashboardWeek,dayTimeline,due,filter,folders,kind,lib,libraryProgress,resume,selectStatsDay,shiftStatsDay,stamp,startReview,stats,timelineMax,todaySeconds})
const settingsView = reactive({asrKey,busy,engine,generateSpeech,modelResult,modelSample,readAudio,resetSettings,saveSettings,settingsDirty,settingsSection,showAsrKey,showTextKey,speechGenerating,speechPlayer,testModel,textKey,voiceList,voiceSample})
const libraryView = reactive({articleDraft,autoChinese,busy,captionFormat,chooseCover,clearJobs,codecNames,codecs,collection,countGroup,download,downloadCodec,downloadHeight,downloadTrack,due,editGroup,engine,enterCoverLink,failedPosters,favoritesOnly,filter,folderDelete,folderDescription,folderLabel,folderMove,folderName,folderPrevious,folderSort,folders,form,generateSpeech,go,groupCards,groupOrder,groupSearch,groups,heights,id,inspect,inspecting,jobs,kind,lib,libraryCount,libraryPage,libraryPages,librarySort,libraryStatus,manager,navIconPaths,page,pageItems,pageSize,pageTitle,pasteLink,permission,playlist,playlistSelection,poster,preview,removeGroup,retry,retryCaptions,saveArticle,saveFolder,search,section,source,stamp,startReview,states,text,url,visibleArticles,visibleVideos,visibleWords})
</script>
<template src="./app.html"></template>

