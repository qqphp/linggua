import type {Library, Stats, Video, Article} from '../../api'

import {computed, ref, watch} from 'vue'
import {api, type Folder, type Kind} from '../../api'

import {matchesLibrary, matchesStatus} from '../../library'

import type {Ref, ComputedRef} from 'vue'

export function useLibrary(deps: {lib:Ref<Library>;stats:Ref<Stats>;page:ComputedRef<string>;section:ComputedRef<string>;act:(action: () => Promise<void>, success?: string) => Promise<void>;refresh:() => Promise<void>;video:Ref<Video | undefined>;article:Ref<Article | undefined>}) {
const due = computed(() => deps.lib.value.words.filter(word=>word.due<=deps.lib.value.today))
const todaySeconds = computed(() => deps.stats.value.days.find(day=>day.date===deps.lib.value.today)?.seconds || 0)
const resume = computed(() => [
  ...deps.lib.value.videos.map(x=>({ ...x,path:'video/'+x.id,kind:'继续精听' })),
  ...deps.lib.value.articles.map(x=>({ ...x,path:'article/'+x.id,kind:'继续精读' }))
].filter(x=>x.updated && !x.completed).sort((a,b)=>b.updated.localeCompare(a.updated))[0])
const recentDays = computed(() => {
  const now = new Date((deps.lib.value.today || '2026-01-01')+'T12:00:00')
  return Array.from({length:7},(_,i)=>{
    const local = new Date(now); local.setDate(local.getDate()-6+i)
    const key = local.toLocaleDateString('sv-SE')
    return {date:key,day:key.slice(5),seconds:deps.stats.value.days.find(x=>x.date===key)?.seconds || 0}
  })
})
function stamp(seconds: number) { return Math.floor(seconds/60)+':'+('0'+Math.floor(seconds%60)).slice(-2) }
const kind = computed<Kind>(() => deps.page.value==='videos'?'video':deps.page.value==='articles'?'article':'word')
const folders = (target:Kind) => deps.lib.value.folders.filter(folder=>folder.kind===target).map(folder=>folder.name)
const filter = ref('')
const search = ref('')
const libraryStatus=ref('all')
const librarySort=ref('default')
const libraryPage=ref(1)
const pageSize=computed(()=>deps.page.value==='videos'?6:5)
const visibleVideos=computed(()=>deps.lib.value.videos.filter(x=>matchesLibrary(x.collection,x.title,filter.value,search.value) && matchesStatus(x.updated,undefined,libraryStatus.value,deps.lib.value.today,!!x.completed) && (!favoritesOnly.value||isFavorite('video',x.id))).sort((a,b)=>librarySort.value==='title'?a.title.localeCompare(b.title):librarySort.value==='recent'?b.updated.localeCompare(a.updated):0))
const visibleArticles=computed(()=>deps.lib.value.articles.filter(x=>matchesLibrary(x.category,x.title+' '+x.source,filter.value,search.value) && matchesStatus(x.updated,undefined,libraryStatus.value,deps.lib.value.today,!!x.completed) && (!favoritesOnly.value||isFavorite('article',x.id))).sort((a,b)=>librarySort.value==='title'?a.title.localeCompare(b.title):librarySort.value==='recent'?b.updated.localeCompare(a.updated):0))
const visibleWords=computed(()=>deps.lib.value.words.filter(x=>matchesLibrary(x.deck,x.term+' '+x.meaning,filter.value,search.value) && matchesStatus(undefined,x.due,libraryStatus.value,deps.lib.value.today)).sort((a,b)=>librarySort.value==='title'?a.term.localeCompare(b.term):0))
const libraryCount=computed(()=>deps.page.value==='videos'?visibleVideos.value.length:deps.page.value==='articles'?visibleArticles.value.length:visibleWords.value.length)
const libraryPages=computed(()=>Math.max(1,Math.ceil(libraryCount.value/pageSize.value)))
const manager = computed(()=>deps.section.value==='manage')
const folderDescription=ref('')
const folderSort=ref(0)
const folderDelete=ref('')
const folderMove=ref('')
const favoritesOnly=ref(false)
watch([filter,search,favoritesOnly,libraryStatus,librarySort],()=>libraryPage.value=1)
watch(libraryPages,total=>libraryPage.value=Math.min(libraryPage.value,total))
function isFavorite(kind:string,id:string|number){return deps.lib.value.favorites.some(x=>x.kind===kind&&x.item===String(id))}
async function toggleFavorite(kind:'video'|'article',item:string|number){
  await deps.act(async()=>{await api('favorite/'+kind+'/'+item+'?enabled='+!isFavorite(kind,item),{},'PUT');await deps.refresh()})
}
const failedPosters=ref<string[]>([])
async function setCompleted(target:'video'|'article',item:string|number,completed:boolean){
  await deps.act(async()=>{
    const result=await api<{completed:number}>('completion/'+target+'/'+item,{completed},'PUT')
    if(target==='video' && deps.video.value?.id===item)deps.video.value.completed=result.completed
    if(target==='article' && deps.article.value?.id===item)deps.article.value.completed=result.completed
    await deps.refresh()
  },completed?'已记录完成状态':'已改为学习中，原有位置仍保留')
}
const folderLabel=computed(()=>({video:'合集',article:'分类',word:'词典'})[kind.value])
const groups=computed(()=>deps.lib.value.folders.filter(x=>x.kind===kind.value))
const groupSearch=ref('')
const groupOrder=ref('default')
const groupCards=computed(()=>groups.value.map(group=>{
  const items=kind.value==='video'?deps.lib.value.videos.filter(x=>x.collection===group.name):kind.value==='article'?deps.lib.value.articles.filter(x=>x.category===group.name):deps.lib.value.words.filter(x=>x.deck===group.name)
  const completed=kind.value==='word'?items.filter(x=>'due' in x && x.due>deps.lib.value.today).length:items.filter(x=>'completed' in x && x.completed).length
  const recent=items.map(x=>'updated' in x?x.updated:'').sort().at(-1)||''
  return {...group,count:items.length,completed,recent}
}).filter(x=>x.name.toLowerCase().includes(groupSearch.value.toLowerCase())).sort((a,b)=>groupOrder.value==='recent'?b.recent.localeCompare(a.recent):groupOrder.value==='name'?a.name.localeCompare(b.name):0))
function countGroup(name:string){
  if(kind.value==='video')return deps.lib.value.videos.filter(x=>x.collection===name).length
  if(kind.value==='article')return deps.lib.value.articles.filter(x=>x.category===name).length
  return deps.lib.value.words.filter(x=>x.deck===name).length
}
function editGroup(group?:Folder){
  folderPrevious.value=group?.name||'';folderName.value=group?.name||''
  folderDescription.value=group?.description||'';folderSort.value=group?.sort||0
}
async function removeGroup(){
  await deps.act(async()=>{await api('folders/'+kind.value+'?name='+encodeURIComponent(folderDelete.value),{move_to:folderMove.value},'DELETE')
    folderDelete.value='';await deps.refresh();editGroup()
  },'已迁移原有内容并删除分组')
}
const folderName = ref('')
const folderPrevious = ref('')
async function saveFolder() {
  await deps.act(async()=>{ await api('folders',{kind:kind.value,name:folderName.value,previous:folderPrevious.value,description:folderDescription.value,sort:folderSort.value},'PUT')
    await deps.refresh(); editGroup() },'分类已保存')
}
async function assign(target:'video'|'article', item:string|number, event:Event) {
  await deps.act(async()=>{ await api('folders/'+target+'/'+item,{kind:target,name:(event.target as HTMLSelectElement).value},'PUT'); await deps.refresh()
    if(target==='video' && deps.video.value) deps.video.value=await api('video/'+item)
    if(target==='article' && deps.article.value) deps.article.value=await api('article/'+item) },'分类已更新')
}

function resetBrowser(){libraryStatus.value='all';librarySort.value='default';libraryPage.value=1;groupSearch.value='';groupOrder.value='default';filter.value='';search.value='';favoritesOnly.value=false;editGroup();folderDelete.value=''}
return {resetBrowser,due,todaySeconds,resume,recentDays,stamp,kind,folders,filter,search,libraryStatus,librarySort,libraryPage,pageSize,visibleVideos,visibleArticles,visibleWords,libraryCount,libraryPages,manager,folderDescription,folderSort,folderDelete,folderMove,favoritesOnly,isFavorite,toggleFavorite,failedPosters,setCompleted,folderLabel,groups,groupSearch,groupOrder,groupCards,countGroup,editGroup,removeGroup,folderName,folderPrevious,saveFolder,assign}
}
