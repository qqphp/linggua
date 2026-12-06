<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api, type Article, type Feed, type Folder, type Job, type Kind, type Library, type Stats, type Video, type Word } from './api'
import { consonants, grammarArticle, lessons, vowels } from './content'
import { answersMatch, matchesLibrary, matchesStatus, pageItems } from './library'
import poster from '../assets/demo-poster.webp'
import AudioPlayer from './components/AudioPlayer.vue'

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
const statsDay = ref('')
const pastStats = ref<Stats>()
const dashboard = computed(() => pastStats.value || stats.value)
const dashboardDate = computed(() => statsDay.value || lib.value.today)
const dashboardSeconds = computed(() => dashboard.value.types?.reduce((sum,item)=>sum+item.seconds,0) || 0)
const dayTimeline=computed(()=>{
  const hours=dashboard.value.hours||[]
  const start=Math.min(7,...hours.map(x=>x.hour)),end=Math.max(21,...hours.map(x=>x.hour))
  return Array.from({length:end-start+1},(_,i)=>{
    const hour=start+i,items=hours.filter(x=>x.hour===hour)
    return {hour,items,seconds:items.reduce((sum,item)=>sum+item.seconds,0)}
  })
})
const timelineMax=computed(()=>Math.max(60,...dayTimeline.value.map(x=>x.seconds)))
const activityNames:Record<string,string> = {video:'视频精听',article:'文章精读',word:'单词复习',grammar:'语法练习',sound:'音标跟读',translate:'翻译学习'}
async function selectStatsDay(day:string) {
  if(!day || day>lib.value.today)return
  await act(async()=>{
    const result=await api<Stats>('stats?day='+day)
    if(result.day!==day)throw new Error('统计服务需要更新，请重新启动灵瓜后再查看历史日期。')
    statsDay.value=day;pastStats.value=result
  })
}
function shiftStatsDay(offset:number) {
  const day=new Date(dashboardDate.value+'T12:00:00');day.setDate(day.getDate()+offset)
  void selectStatsDay(day.toLocaleDateString('sv-SE'))
}
function changeStatsDate(event:Event) { void selectStatsDay((event.target as HTMLInputElement).value) }
const dashboardWeek = computed(()=>{
  if(!dashboardDate.value)return []
  const day=new Date(dashboardDate.value+'T12:00:00')
  return Array.from({length:7},(_,i)=>{
    const date=new Date(day);date.setDate(date.getDate()-6+i)
    const key=date.toLocaleDateString('sv-SE')
    return {date:key,label:date.toLocaleDateString('zh-CN',{weekday:'short'}),seconds:dashboard.value.days.find(x=>x.date===key)?.seconds||0}
  })
})
const libraryProgress = computed(()=>[
  {label:'视频 · 已标记学完',count:lib.value.videos.filter(x=>x.completed).length,total:lib.value.videos.length,kind:'video'},
  {label:'文章 · 已标记读完',count:lib.value.articles.filter(x=>x.completed).length,total:lib.value.articles.length,kind:'article'},
  {label:'单词 · 已安排下次复习',count:lib.value.words.filter(x=>x.due>lib.value.today).length,total:lib.value.words.length,kind:'word'}
])
const video = ref<Video>()
const article = ref<Article>()
const jobs = ref<Job[]>([])
const engine = ref({text_url:'',model:'',workspace:'',region:'cn-beijing',voice_us:'',voice_gb:'',rate:.8,tts_voice:'Cherry',tts_ready:false,text_ready:false,asr_ready:false,ffmpeg:false,node:false})
const savedEngine=ref({...engine.value})
const textKey = ref<string | undefined>()
const asrKey = ref<string | undefined>()
const showTextKey=ref(false)
const showAsrKey=ref(false)
const settingsDirty=computed(()=>JSON.stringify(engine.value)!==JSON.stringify(savedEngine.value) || textKey.value!==undefined || asrKey.value!==undefined)
function resetSettings(){
  engine.value={...savedEngine.value};textKey.value=undefined;asrKey.value=undefined
  modelResult.value='';showTextKey.value=false;showAsrKey.value=false
}
async function loadSettings(){
  savedEngine.value=await api('settings');resetSettings();speed.value=engine.value.rate
}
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
const due = computed(() => lib.value.words.filter(word=>word.due<=lib.value.today))
const todaySeconds = computed(() => stats.value.days.find(day=>day.date===lib.value.today)?.seconds || 0)
const resume = computed(() => [
  ...lib.value.videos.map(x=>({ ...x,path:'video/'+x.id,kind:'继续精听' })),
  ...lib.value.articles.map(x=>({ ...x,path:'article/'+x.id,kind:'继续精读' }))
].filter(x=>x.updated && !x.completed).sort((a,b)=>b.updated.localeCompare(a.updated))[0])
const recentDays = computed(() => {
  const now = new Date((lib.value.today || '2026-01-01')+'T12:00:00')
  return Array.from({length:7},(_,i)=>{
    const local = new Date(now); local.setDate(local.getDate()-6+i)
    const key = local.toLocaleDateString('sv-SE')
    return {date:key,day:key.slice(5),seconds:stats.value.days.find(x=>x.date===key)?.seconds || 0}
  })
})
function stamp(seconds: number) { return Math.floor(seconds/60)+':'+('0'+Math.floor(seconds%60)).slice(-2) }
const kind = computed<Kind>(() => page.value==='videos'?'video':page.value==='articles'?'article':'word')
const folders = (target:Kind) => lib.value.folders.filter(folder=>folder.kind===target).map(folder=>folder.name)
const filter = ref('')
const search = ref('')
const libraryStatus=ref('all')
const librarySort=ref('default')
const libraryPage=ref(1)
const pageSize=computed(()=>page.value==='videos'?6:5)
const visibleVideos=computed(()=>lib.value.videos.filter(x=>matchesLibrary(x.collection,x.title,filter.value,search.value) && matchesStatus(x.updated,undefined,libraryStatus.value,lib.value.today,!!x.completed) && (!favoritesOnly.value||isFavorite('video',x.id))).sort((a,b)=>librarySort.value==='title'?a.title.localeCompare(b.title):librarySort.value==='recent'?b.updated.localeCompare(a.updated):0))
const visibleArticles=computed(()=>lib.value.articles.filter(x=>matchesLibrary(x.category,x.title+' '+x.source,filter.value,search.value) && matchesStatus(x.updated,undefined,libraryStatus.value,lib.value.today,!!x.completed) && (!favoritesOnly.value||isFavorite('article',x.id))).sort((a,b)=>librarySort.value==='title'?a.title.localeCompare(b.title):librarySort.value==='recent'?b.updated.localeCompare(a.updated):0))
const visibleWords=computed(()=>lib.value.words.filter(x=>matchesLibrary(x.deck,x.term+' '+x.meaning,filter.value,search.value) && matchesStatus(undefined,x.due,libraryStatus.value,lib.value.today)).sort((a,b)=>librarySort.value==='title'?a.term.localeCompare(b.term):0))
const libraryCount=computed(()=>page.value==='videos'?visibleVideos.value.length:page.value==='articles'?visibleArticles.value.length:visibleWords.value.length)
const libraryPages=computed(()=>Math.max(1,Math.ceil(libraryCount.value/pageSize.value)))
const manager = computed(()=>section.value==='manage')
const folderDescription=ref('')
const folderSort=ref(0)
const folderDelete=ref('')
const folderMove=ref('')
const favoritesOnly=ref(false)
watch([filter,search,favoritesOnly,libraryStatus,librarySort],()=>libraryPage.value=1)
watch(libraryPages,total=>libraryPage.value=Math.min(libraryPage.value,total))
function isFavorite(kind:string,id:string|number){return lib.value.favorites.some(x=>x.kind===kind&&x.item===String(id))}
async function toggleFavorite(kind:'video'|'article',item:string|number){
  await act(async()=>{await api('favorite/'+kind+'/'+item+'?enabled='+!isFavorite(kind,item),{},'PUT');await refresh()})
}
const failedPosters=ref<string[]>([])
async function setCompleted(target:'video'|'article',item:string|number,completed:boolean){
  await act(async()=>{
    const result=await api<{completed:number}>('completion/'+target+'/'+item,{completed},'PUT')
    if(target==='video' && video.value?.id===item)video.value.completed=result.completed
    if(target==='article' && article.value?.id===item)article.value.completed=result.completed
    await refresh()
  },completed?'已记录完成状态':'已改为学习中，原有位置仍保留')
}
const folderLabel=computed(()=>({video:'合集',article:'分类',word:'词典'})[kind.value])
const groups=computed(()=>lib.value.folders.filter(x=>x.kind===kind.value))
const groupSearch=ref('')
const groupOrder=ref('default')
const groupCards=computed(()=>groups.value.map(group=>{
  const items=kind.value==='video'?lib.value.videos.filter(x=>x.collection===group.name):kind.value==='article'?lib.value.articles.filter(x=>x.category===group.name):lib.value.words.filter(x=>x.deck===group.name)
  const completed=kind.value==='word'?items.filter(x=>'due' in x && x.due>lib.value.today).length:items.filter(x=>'completed' in x && x.completed).length
  const recent=items.map(x=>'updated' in x?x.updated:'').sort().at(-1)||''
  return {...group,count:items.length,completed,recent}
}).filter(x=>x.name.toLowerCase().includes(groupSearch.value.toLowerCase())).sort((a,b)=>groupOrder.value==='recent'?b.recent.localeCompare(a.recent):groupOrder.value==='name'?a.name.localeCompare(b.name):0))
function countGroup(name:string){
  if(kind.value==='video')return lib.value.videos.filter(x=>x.collection===name).length
  if(kind.value==='article')return lib.value.articles.filter(x=>x.category===name).length
  return lib.value.words.filter(x=>x.deck===name).length
}
function editGroup(group?:Folder){
  folderPrevious.value=group?.name||'';folderName.value=group?.name||''
  folderDescription.value=group?.description||'';folderSort.value=group?.sort||0
}
async function removeGroup(){
  await act(async()=>{await api('folders/'+kind.value+'?name='+encodeURIComponent(folderDelete.value),{move_to:folderMove.value},'DELETE')
    folderDelete.value='';await refresh();editGroup()
  },'已迁移原有内容并删除分组')
}
const folderName = ref('')
const folderPrevious = ref('')
async function saveFolder() {
  await act(async()=>{ await api('folders',{kind:kind.value,name:folderName.value,previous:folderPrevious.value,description:folderDescription.value,sort:folderSort.value},'PUT')
    await refresh(); editGroup() },'分类已保存')
}
async function assign(target:'video'|'article', item:string|number, event:Event) {
  await act(async()=>{ await api('folders/'+target+'/'+item,{kind:target,name:(event.target as HTMLSelectElement).value},'PUT'); await refresh()
    if(target==='video' && video.value) video.value=await api('video/'+item)
    if(target==='article' && article.value) article.value=await api('article/'+item) },'分类已更新')
}

const form = ref('')
const url = ref('')
const collection = ref('入门练习')
interface Playlist {title:string;entries:{id:string;title:string;duration:number}[];limited:boolean}
interface Preview { id:string;title:string;duration:number;source:string; channel?:string; uploaded?:string; views?:number; thumbnail?:string; description?:string; tracks:{id:string;label:string}[]; profiles:{height:number;codec:string}[]; chapters:{start:number;title:string}[] }
const preview = ref<Preview>()
const inspecting=ref(false)
const playlist = ref<Playlist>()
const playlistSelection=ref<string[]>([])
const permission = ref(false)
const downloadHeight=ref(720)
const downloadCodec=ref('auto')
const downloadTrack=ref<string|null>(null)
const captionFormat=ref('srt')
const heights=computed(()=>[...new Set(preview.value?.profiles.map(x=>x.height)||[720])])
const codecs=computed(()=>[...new Set(preview.value?.profiles.filter(x=>x.height===downloadHeight.value).map(x=>x.codec)||[])])
const codecNames:Record<string,string>={avc:'AVC (H.264)',vp9:'VP9',av1:'AV1'}
async function inspect() {
  if(busy.value)return
  inspecting.value=true
  try {
  await act(async()=>{
    preview.value=undefined;playlist.value=undefined
    const result=await api<Preview|Playlist>('preview',{url:url.value})
    if('entries' in result){
      playlist.value=result;playlistSelection.value=[];permission.value=false;return
    }
    preview.value=result
    downloadHeight.value=heights.value.find(x=>x<=720)||heights.value.at(-1)||720
    downloadCodec.value='auto';downloadTrack.value=null
  })
  } finally {inspecting.value=false}
}
async function retryCaptions(job:Job){
  await act(async()=>{await api('video/'+job.video_id+'/captions/retry',{});await poll();await refresh()},'字幕已补全')
}
async function download() {
  await act(async()=>{ await api('download',{url:url.value,collection:collection.value,permission:permission.value,
     height:downloadHeight.value,codec:downloadCodec.value,track:downloadTrack.value,caption_format:captionFormat.value,entries:playlist.value?playlistSelection.value:[]})
    preview.value=undefined;playlist.value=undefined; permission.value=false; url.value=''; await poll() },'已加入下载队列')
}
async function clearJobs(){await act(async()=>{await api('jobs/completed',{},'DELETE');await poll()})}
async function pasteLink(){await act(async()=>{url.value=(await navigator.clipboard.readText()).trim();preview.value=undefined;playlist.value=undefined})}
const states:Record<string,string> = {queued:'等待中',running:'处理中',merging:'合并与校验',failed:'失败',succeeded:'已完成'}
async function poll() {
  const previous=jobs.value
  jobs.value=await api<Job[]>('jobs')
  const completed=jobs.value.filter(x=>x.state==='succeeded' && previous.some(old=>old.id===x.id && old.state!=='succeeded'))
  if(completed.length){
    await refresh()
    if(video.value && completed.some(x=>x.video_id===video.value?.id)) video.value=await api('video/'+video.value.id)
  }
}
function retry(job: Job) { void act(async()=>{ await api('jobs/'+job.id+'/retry',{}); await poll() },'已重新排队') }
const cloudConfirmed=ref(false)
async function transcribe() {
  await act(async()=>{ await api('transcribe/'+id.value,{}); await poll(); cloudConfirmed.value=false },'已加入转写队列')
}

const player=ref<HTMLVideoElement>()
const time=ref(0)
const loop=ref<number|null>(null)
const speed=ref(.8)
const showChinese=ref(true)
const showCue=computed(()=>video.value?.subtitle?.findLastIndex(cue=>time.value*1000>=cue[0] && time.value*1000<cue[1]) ?? -1)
const selectedCue=ref(0)
const explanations=ref<Record<string,string>>({})
function stepCue(offset:number){
  const count=video.value?.subtitle?.length||0
  const next=selectedCue.value+offset
  if(next>=0&&next<count)seek(next,loop.value!==null)
}
async function explainCue(index:number,text:string){
  const key=video.value?.id+'-'+index
  if(explanations.value[key])return
  await act(async()=>{explanations.value[key]=await ai('sentence',text)})
}
const caption=computed(()=>video.value?.subtitle?.[showCue.value])
function videoReady() { if(player.value && video.value){ player.value.currentTime=video.value.position; player.value.playbackRate=speed.value } }
function timeUpdate() {
  if(!player.value) return
  const cue=loop.value===null?undefined:video.value?.subtitle?.[loop.value]
  if(cue && player.value.currentTime*1000>=cue[1]) player.value.currentTime=cue[0]/1000
  time.value=player.value.currentTime
}
function seek(index:number, looping=false) {
  const cue=video.value?.subtitle?.[index]
  if(!player.value || !cue) return
  selectedCue.value=index;loop.value=looping?index:null; player.value.currentTime=cue[0]/1000
  void player.value.play().catch(()=>{})
}
function changeSpeed(){ if(player.value) player.value.playbackRate=speed.value }
const paragraph=ref(0)
let lastReadActivity = 0
const touchReading = () => { lastReadActivity=Date.now() }
let lastPracticeActivity=0,lastPracticeRoute=''
const practiceKind:Record<string,string>={review:'word',grammar:'grammar',sounds:'sound',translation:'translate'}
function touchPractice(){
  if(practiceKind[page.value]){lastPracticeActivity=Date.now();lastPracticeRoute=route.value}
}
async function activity(kind:string,label:string,seconds=0,item='',position=0) {
  await api('activity',{kind,label,seconds,item,position})
}
async function persistProgress() {
  if(document.hidden) return
  if(page.value==='video' && player.value && video.value && !player.value.paused && !player.value.seeking)
    await activity('video',video.value.title,5,video.value.id,player.value.currentTime)
  if(page.value==='article' && article.value && Date.now()-lastReadActivity<45000)
    await activity('article',article.value.title,5,String(article.value.id),paragraph.value)
  if(practiceKind[page.value] && lastPracticeRoute===route.value && (Date.now()-lastPracticeActivity<45000 || recording.value)){
    const label=page.value==='review'?currentWord.value?.term:page.value==='grammar'?lessonData.value.title:page.value==='sounds'?'音标 /'+sound.value[dialect.value==='US'?1:0]+'/':'翻译工作台'
    if(label)await activity(practiceKind[page.value],label,5)
  }
}
function savePosition() {
  const position = player.value?.currentTime
  if(video.value && position !== undefined && position>0)
    void activity('video',video.value.title,0,video.value.id,position).catch(()=>{})
}
async function selectParagraph(index:number){
  paragraph.value=index; touchReading()
  if(article.value) await activity('article',article.value.title,0,String(article.value.id),index)
}
function readCaught(index:number){ void selectParagraph(index).catch(error=>failure.value=error.message) }

const articleDraft=ref({title:'',text:'',url:'',source:'',published:'',category:'真实资讯',cover:''})
const autoChinese=ref(false)
function enterCoverLink(event:Event){articleDraft.value.cover=(event.target as HTMLInputElement).value.trim()}
async function chooseCover(event:Event){
  const file=(event.target as HTMLInputElement).files?.[0]
  if(!file)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>2*1024*1024){
    failure.value='封面需为 2 MB 以内的 PNG、JPEG 或 WebP。';return
  }
  const reader=new FileReader()
  reader.onload=()=>{articleDraft.value.cover=String(reader.result||'')}
  reader.readAsDataURL(file)
}
async function saveArticle() {
  await act(async()=>{const result=await api<{id:number}>('article',articleDraft.value); await refresh()
    articleDraft.value={title:'',text:'',url:'',source:'',published:'',category:'真实资讯',cover:''}
    form.value=''; go('article/'+result.id)
    if(autoChinese.value && engine.value.text_ready){
      autoChinese.value=false
      const saved=await api<Article>('article/'+result.id)
      for(const [index, block] of (saved.body||[]).entries()){
        if(block[1])continue
        const chinese=await ai('paragraph',block[0])
        await api('chinese/article/'+result.id,{index,english:block[0],chinese},'PUT')
        if(article.value?.id===result.id && article.value.body?.[index])article.value.body[index][1]=chinese
      }
    }
  },'文章已入库')
}
const source=ref('hn')
const sourceNames:Record<string,string>={hn:'Hacker News',wiki:'Wikipedia · English',nasa:'NASA 官方新闻'}
const ranking=ref('top')
const rankings=[['top','Top'],['best','Best'],['new','New'],['ask','Ask HN'],['show','Show HN']]
const snapshot=ref('')
const feed=ref<Feed>({data:[],saved:''})
const hot=ref<{item:Feed['data'][number];source:string}>()
const hotArticle=computed(()=>hot.value?.item)
const hotTerms=computed(()=>{
  const counts:Record<string,number>={}
  const excluded=new Set('the to of a an and in is that it for with on as by or was be are this has from at its have they their he she'.split(' '))
  for(const word of hotArticle.value?.summary.toLowerCase().match(/[a-z]{3,}/g)||[])
    if(!excluded.has(word))counts[word]=(counts[word]||0)+1
  const ranked=Object.entries(counts).sort(([,a],[,b])=>b-a)
  return [ranked.filter(([,n])=>n>=3).slice(0,12),ranked.filter(([,n])=>n<3).slice(0,12)]
})
async function loadFeed(force=false){
  const target=source.value
  feed.value={data:[],saved:''}
  await act(async()=>{ const result=await api<Feed>('discover/'+target+'?ranking='+ranking.value+'&refresh='+force+(snapshot.value?'&day='+snapshot.value:'')); if(source.value===target) feed.value=result })
}
function hotDetail(item:Feed['data'][number]){
  hot.value={item,source:sourceNames[source.value]}
  sessionStorage.setItem('linggua-hot-item',JSON.stringify(hot.value))
  hotChinese.value=''
  go('hot')
}
function useFeed(item:Feed['data'][number], currentSource=sourceNames[source.value]){
  articleDraft.value={title:item.title,text:item.summary,url:item.url,source:currentSource,published:item.date,category:'真实资讯',cover:''}
  if(item.summary) void saveArticle()
  else go('articles/add')
}
const hotChinese=ref('')
async function translateHot(){
  if(hotArticle.value?.summary)await act(async()=>{hotChinese.value=await ai('paragraph',hotArticle.value!.summary)})
}

const wordOpen=ref(false)
const wordPage=computed(()=>page.value==='words' && section.value==='add')
const wordDialog=ref<HTMLDialogElement>()
const wordDraft=ref({term:'',meaning:'',sentence:'',source:'',deck:'我的单词',phonetic:''})
let wordOpener:HTMLElement|null=null
const generatedWord=ref<{term:string;meaning:string;phonetic:string;sentence?:string}>()
watch(()=>wordDraft.value.term,term=>{
  const generated=generatedWord.value,draft=wordDraft.value
  if(!generated || term===generated.term)return
  if(draft.meaning===generated.meaning)draft.meaning=''
  if(draft.phonetic===generated.phonetic)draft.phonetic=''
  if(generated.sentence && draft.sentence===generated.sentence)draft.sentence=''
  generatedWord.value=undefined
})
watch(wordOpen,async(open)=>{
  if(open && !wordPage.value){await nextTick();if(wordOpen.value && !wordPage.value)wordDialog.value?.showModal()}
  if(!open){const opener=wordOpener;wordOpener=null;await nextTick();if(opener?.isConnected)opener.focus()}
})
const tokens = (text:string) => text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g)
function openWord(term='',sentence='',title=''){
  generatedWord.value=undefined
  wordOpener=wordPage.value?null:document.activeElement instanceof HTMLElement?document.activeElement:null
  wordDraft.value={term,meaning:'',sentence,source:title,deck:filter.value || folders('word')[0] || '我的单词',phonetic:''}
  failure.value=''; wordOpen.value=true
}
async function ai(kind:string,text:string,context='',direction='英译中'){
  return (await api<{text:string}>('help',{kind,text,context,direction})).text
}
async function enrichWord(){
  const draft=wordDraft.value
  const result=await api<{meaning:string;phonetic:string;sentence:string}>('help',{kind:'vocabulary',text:draft.term,context:draft.sentence})
  if(wordDraft.value!==draft)return false
  generatedWord.value={term:draft.term,meaning:result.meaning,phonetic:result.phonetic,...(!draft.sentence?{sentence:result.sentence}:{})}
  draft.meaning=result.meaning;draft.phonetic=result.phonetic
  if(!draft.sentence)draft.sentence=result.sentence
  return true
}
function fillMeaning() { void act(async()=>{await enrichWord()}) }
async function saveWord() {
  await act(async()=>{
    if(!wordDraft.value.meaning && !await enrichWord())return
    await api('word',wordDraft.value,'PUT');wordOpen.value=false;await refresh();if(wordPage.value)go('words')
  },'已收藏到单词本')
}
async function translateSegment(kind:'video'|'article',index:number,english:string) {
  const item=kind==='video'?video.value:article.value
  if(!item) return
  await act(async()=>{
    const chinese=await ai('paragraph',english)
    await api('chinese/'+kind+'/'+item.id,{index,english,chinese},'PUT')
    if(kind==='video' && video.value?.id===item.id && video.value.subtitle?.[index]) video.value.subtitle[index][3]=chinese
    if(kind==='article' && article.value?.id===item.id && article.value.body?.[index]) article.value.body[index][1]=chinese
  })
}
const queue=ref<Word[]>([])
const reviewIndex=ref(0)
const answer=ref('')
const wordHint=ref(false)
const outcome=ref<{correct:boolean;term:string;due:string}>()
const reviewResults=ref<boolean[]>([])
const reviewStarted=ref(0)
const reviewDuration=ref(0)
const reviewInput=ref<HTMLInputElement>()
const reviewContinue=ref<HTMLButtonElement>()
const reviewCorrect=computed(()=>reviewResults.value.filter(Boolean).length)
const reviewAccuracy=computed(()=>reviewResults.value.length?Math.round(reviewCorrect.value/reviewResults.value.length*100):0)
const currentWord=computed(()=>queue.value[reviewIndex.value])
watch([route,currentWord,outcome,busy],async()=>{
  await nextTick()
  if(page.value==='review' && !busy.value)(outcome.value?reviewContinue.value:reviewInput.value)?.focus()
})
const reviewHint=computed(()=>{
  const item=currentWord.value
  if(!item?.examples.length) return ''
  const pattern = item.term.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')
  return item.examples[0].sentence.replace(new RegExp('\\b'+pattern+'\\b','gi'),'______')
})
function startReview(){
  queue.value=due.value.filter(word=>!filter.value || word.deck===filter.value)
  reviewResults.value=[];reviewStarted.value=Date.now();reviewDuration.value=0
  reviewIndex.value=0; answer.value='';wordHint.value=false; outcome.value=undefined; go('review')
}
async function submitReview(reveal=false){
  if(!currentWord.value || outcome.value) return
  await act(async()=>{
    outcome.value=await api('word/'+currentWord.value!.id+'/review',{answer:answer.value,reveal})
    reviewResults.value.push(outcome.value!.correct)
    await refresh()
  })
}
function nextWord(){
  if(!outcome.value)return
  reviewDuration.value=Math.round((Date.now()-reviewStarted.value)/1000)
  reviewIndex.value++;answer.value='';wordHint.value=false;outcome.value=undefined
}

const text=ref('')
const direction=ref('英译中')
const translation=ref('')
const history=ref<{id:number;source:string;direction:string;result:string;created:string}[]>([])
const historyOpen=ref(false)
const translationParts=computed(()=>{
  const result=translation.value
  const parts=result.match(/【译文】([\s\S]*?)【理解句子】([\s\S]*?)【可复用表达】([\s\S]*)/)
  const [first,...remaining]=result.split(/\n\s*\n/)
  return parts ? [parts[1].trim(),parts[2].trim(),parts[3].trim()]:[first,remaining.join('\n\n'),'']
})
const written=ref('')
const hiddenOriginal=ref(true)
const comparison=ref('')
watch([text,direction],()=>{translation.value='';comparison.value='';written.value='';hiddenOriginal.value=true},{flush:'sync'})
function openTranslation(item:typeof history.value[number]){
  text.value=item.source;direction.value=item.direction;translation.value=item.result;historyOpen.value=false
  comparison.value='';written.value='';hiddenOriginal.value=true
}
async function compareTranslation(){
  await act(async()=>{
    const expression=written.value,original=translation.value
    const result=await ai('comparison',expression,direction.value==='英译中'?text.value:translationParts.value[0])
    if(written.value===expression && translation.value===original)comparison.value=result
  })
}
async function translationHistory(){
  historyOpen.value=!historyOpen.value
  if(historyOpen.value)await act(async()=>{history.value=await api('translations')})
}
async function copyTranslation(){
  await act(async()=>{await navigator.clipboard.writeText(translationParts.value[0])},'译文已复制')
}
type QuizQuestion={question:string;options:string[];answer:string;explanation:string}
const quizCount=ref(5)
const quizType=ref('选择与填空')
const quizLevel=ref('适中')
const quiz=ref<QuizQuestion[]>([])
const quizInputs=ref<Record<number,string>>({})
const quizChecked=ref(false)
const quizSection=ref<HTMLElement>()
const quizTitle=ref('')
const quizCorrect=computed(()=>quiz.value.filter((item,i)=>answersMatch(quizInputs.value[i]||'',item.answer)).length)
async function makeQuiz(material:string,label:string,kind:'quiz'|'grammar_quiz'='quiz'){
  await act(async()=>{
    const path=route.value
    const result=await api<{questions:QuizQuestion[]}>('help',{kind,text:material.slice(0,8000),
      context:'题量 '+quizCount.value+'，题型 '+quizType.value+'，难度 '+quizLevel.value})
    if(route.value!==path || (kind==='grammar_quiz' && lessonData.value.title!==label) || (page.value==='hot' && hotArticle.value?.summary!==material))return
    quizTitle.value=label
    quiz.value=result.questions;quizInputs.value={};quizChecked.value=false
    await nextTick();quizSection.value?.scrollIntoView({block:'start'})
    await activity(kind==='grammar_quiz'?'grammar':'article',label)
  })
}
const grammarMark=ref(0)

async function translate(){
  await act(async()=>{
    const input=text.value,language=direction.value
    const result=await ai('translation',input,'',language)
    if(text.value!==input || direction.value!==language)return
    translation.value=result;comparison.value='';written.value='';hiddenOriginal.value=true
    await activity('translate','翻译练习') })
}
const lesson=ref(2)
const question=ref(0)
function chooseQuestion(i:number){question.value=i;grammarAnswer.value='';checked.value=false;go('grammar/practice')}
const grammarAnswer=ref('')
const checked=ref(false)
const lessonData=computed(()=>lessons[lesson.value])
const grammarSearch=ref('')
const grammarFilter=ref('all')
const grammarCompleted=computed(()=>lib.value.grammar||[])
const visibleLessons=computed(()=>lessons.map((item,index)=>({item,index})).filter(({item})=>item.title.includes(grammarSearch.value.trim()) && (grammarFilter.value==='all' || grammarCompleted.value.includes(item.title)===(grammarFilter.value==='completed'))))
const grammarGroups=computed(()=>[...new Set(lessons.map(item=>item.category))].map(category=>({category,items:visibleLessons.value.filter(({item})=>item.category===category)})).filter(group=>group.items.length))
const grammarNotes=ref<Record<string,string>>({})
async function explainGrammar(){
  const item=lessonData.value
  await act(async()=>{grammarNotes.value[item.title]=await ai('grammar',item.title,item.hint+'\n'+item.examples.map(x=>x.join(' / ')).join('\n'))})
}
async function markGrammar(){
  const title=lessonData.value.title
  await act(async()=>{await api('grammar/progress',{lesson:title,completed:!grammarCompleted.value.includes(title)},'PUT');await refresh()},'语法掌握标记已更新')
}
const exercise=computed(()=>lessonData.value.questions[question.value])
watch(lesson,()=>{quiz.value=[];quizChecked.value=false})
function resetExercise(){ question.value=0; grammarAnswer.value=''; checked.value=false }
function checkGrammar(){
  if(checked.value || !grammarAnswer.value.trim())return
  checked.value=true
  void activity('grammar',lessonData.value.title).catch(error=>failure.value=error.message)
}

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
const readAudio=ref('')
const speechGenerating=ref(false)
const speechPlayer=ref<InstanceType<typeof AudioPlayer>>()
const hasSpeechPlayer=computed(()=>['article','hot','settings'].includes(page.value))
let speechRequest:AbortController|undefined
const voiceSample=ref('A little progress every day adds up to fluency.')
let voicePlayback:HTMLAudioElement|undefined
async function generateSpeech(text:string, play=true){
  if(busy.value)return
  if(!engine.value.tts_ready){speak(text);return}
  await act(async()=>{
    const controller=new AbortController();speechRequest=controller;speechGenerating.value=true
    try {
    const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text}),signal:controller.signal})
    if(!response.ok){const error=await response.json();throw new Error(error.detail)}
    const blob=await response.blob()
    if(controller.signal.aborted)return
    voicePlayback?.pause();speechPlayer.value?.pause()
    if(readAudio.value)URL.revokeObjectURL(readAudio.value)
    readAudio.value=URL.createObjectURL(blob)
    if(play){
      if(hasSpeechPlayer.value){await nextTick();await speechPlayer.value?.play()}
      else {voicePlayback=new Audio(readAudio.value);voicePlayback.playbackRate=engine.value.rate;await voicePlayback.play()}
    }
    } catch(error){if(!controller.signal.aborted)throw error}
    finally {speechGenerating.value=false;if(speechRequest===controller)speechRequest=undefined}
  })
}
const recording=ref(false)
const audio=ref('')
const recordedPlayer=ref<HTMLAudioElement>()
let recorder:MediaRecorder|undefined
let stream:MediaStream|undefined
let recordingLimit=0
let recordingCancelled=false
const voiceList = (variant:'US'|'GB') => voices.value.filter(x=>x.localService && x.lang.toLowerCase()==='en-'+variant.toLowerCase())
function speak(text:string, variant=dialect.value, rate=engine.value.rate){
  const options=voiceList(variant)
  const selected=variant==='US'?engine.value.voice_us:engine.value.voice_gb
  const voice=options.find(x=>x.voiceURI===selected) || options[0]
  if(!voice){failure.value='当前浏览器没有此口音的本机英语语音，请在 Windows 的「语言和区域」安装对应英语语音包。';return}
  const utterance=new SpeechSynthesisUtterance(text)
  utterance.voice=voice; utterance.lang=voice.lang; utterance.rate=rate
  utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error)) failure.value='朗读失败，请检查系统语音设置。'}
  speechSynthesis.cancel(); speechSynthesis.speak(utterance)
}
function resetRecording(discardAudio=true){
  recordingCancelled=true
  if(recorder?.state==='recording') recorder.stop()
  stream?.getTracks().forEach(track=>track.stop())
  clearTimeout(recordingLimit); recording.value=false
  if(discardAudio && audio.value){ URL.revokeObjectURL(audio.value); audio.value='' }
}
async function record(){
  if(recording.value){recorder?.stop();return}
  if(busy.value)return
  recordedPlayer.value?.pause();window.speechSynthesis?.cancel()
  resetRecording(false)
  await act(async()=>{
    try {stream=await navigator.mediaDevices.getUserMedia({audio:true})}
    catch {throw new Error('无法访问麦克风，请检查 Edge 的站点权限和 Windows 麦克风设置。')}
    if(route.value!=='sounds/practice'){stream.getTracks().forEach(track=>track.stop());return}
    try {recorder=new MediaRecorder(stream)}
    catch {stream.getTracks().forEach(track=>track.stop());throw new Error('此浏览器无法录音，请在 Microsoft Edge 中打开。')}
    const chunks:Blob[]=[]
    recordingCancelled=false
    recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
    recorder.onerror=()=>{resetRecording(false);failure.value='录音中断，请检查设备后重试。之前的录音仍保留在本页。'}
    recorder.onstop=()=>{
      stream?.getTracks().forEach(track=>track.stop()); clearTimeout(recordingLimit); recording.value=false
      if(!recordingCancelled && chunks.length){
        const nextAudio=URL.createObjectURL(new Blob(chunks,{type:chunks[0].type}))
        if(audio.value)URL.revokeObjectURL(audio.value)
        audio.value=nextAudio
        void activity('sound',sound.value[2]).catch(()=>{})
      }
    }
    try {recorder.start()}
    catch {resetRecording(false);throw new Error('录音未能开始，请检查设备或浏览器后重试。')}
    recording.value=true;recordingLimit=window.setTimeout(()=>recorder?.stop(),30000)
  })
}
async function saveSettings(){
  await act(async()=>{
    engine.value=await api('settings',{...engine.value,text_key:textKey.value,asr_key:asrKey.value},'PUT')
    savedEngine.value={...engine.value}
    textKey.value=undefined; asrKey.value=undefined; speed.value=engine.value.rate
  },'设置已保存')
}

function onHash(){
  if(page.value==='video') savePosition()
  route.value=location.hash.slice(1)||'stats'
}
watch(route,async(path, previous)=>{
  libraryStatus.value='all';librarySort.value='default';libraryPage.value=1
  groupSearch.value='';groupOrder.value='default'
  if(path==='stats'){statsDay.value='';pastStats.value=undefined}
  form.value=path==='articles/add'?'article':'';filter.value='';search.value='';favoritesOnly.value=false
  editGroup();folderDelete.value='';quiz.value=[];quizChecked.value=false
  wordOpen.value=false
  if(path==='words/add')openWord()
  voicePlayback?.pause()
  speechRequest?.abort()
  if(readAudio.value){URL.revokeObjectURL(readAudio.value);readAudio.value=''}
  if(path==='hot'&&!hot.value){
    try{hot.value=JSON.parse(sessionStorage.getItem('linggua-hot-item')||'null')||undefined}catch{hot.value=undefined}
  }
  if(previous==='sounds/practice' && path!=='sounds/practice') resetRecording()
  failure.value=''; loop.value=null; time.value=0;selectedCue.value=0; cloudConfirmed.value=false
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
onBeforeUnmount(()=>{clearTimeout(messageTimer);clearInterval(pollTimer);clearInterval(activityTimer);resetRecording()
  speechRequest?.abort();voicePlayback?.pause();if(readAudio.value)URL.revokeObjectURL(readAudio.value)
  window.removeEventListener('hashchange',onHash);window.removeEventListener('pagehide',savePosition)
  window.speechSynthesis?.removeEventListener('voiceschanged',loadVoices)})
</script>
<template src="./app.html"></template>

