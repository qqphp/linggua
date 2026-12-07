import {computed, ref, type Ref} from 'vue'
import {api} from '../../api'

export interface ReadingStory {
  slug:string; title:string; topic:string; excerpt?:string; summary?:string;
  created_at?:string; date_published?:string;
}
export interface ReadingLevel {level:number; title:string; summary:string; content:string; paragraphs?:string[]}
export interface ReadingArticle extends ReadingStory {levels:ReadingLevel[]}

export function useReading({route}:{route:Ref<string>}) {
  const stories=ref<ReadingStory[]>([])
  const article=ref<ReadingArticle>(), version=ref<ReadingLevel>()
  const query=ref(''), topic=ref(''), level=ref(1), currentPage=ref(1)
  const loading=ref(false), error=ref(''), compare=ref(false), syncing=ref(false)
  const syncProgress=ref({total:0,saved:0,complete:false})
  let imported=false
  const searched=ref('')
  let requestId=0
  const isDetail=computed(()=>Boolean(route.value.split('/')[1]))
  const topics=computed(()=>[...new Set(stories.value.map(item=>item.topic))].sort())
  const filtered=computed(()=>stories.value.filter(item=>(!topic.value || item.topic.toLowerCase()===topic.value.toLowerCase()) &&
    (!searched.value || (item.title+' '+(item.excerpt || item.summary || '')).toLowerCase().includes(searched.value))))
  const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/12)))
  const visible=computed(()=>filtered.value.slice((currentPage.value-1)*12,currentPage.value*12))
  const paragraphs=computed(()=>version.value?.paragraphs || version.value?.content.split(/\n\s*\n/).filter(Boolean) || [])
  const readingUrl=computed(()=>article.value?'https://newsbylevels.com/news/'+article.value.slug+'/level-'+level.value+'/':'')
  const worksheetUrl=computed(()=>article.value?'https://newsbylevels.com/worksheet.php?'+new URLSearchParams({slug:article.value.slug,level:String(level.value)}):'')
  async function load() {
    const request=++requestId, path=route.value
    loading.value=true;error.value=''
    const slug=path.split('/')[1]
    article.value=undefined;version.value=undefined;compare.value=false
    try {
      if(!imported) {
        const state=await api<typeof syncProgress.value>('reading/sync')
        if(request!==requestId || route.value!==path)return
        syncProgress.value=state
        while(!syncProgress.value.complete) {
          syncing.value=true
          const progress=await api<typeof syncProgress.value>('reading/sync',{})
          if(request!==requestId || route.value!==path)return
          syncProgress.value=progress
        }
        imported=true;syncing.value=false
      }
      if(slug) {
        const story=await api<{data:ReadingArticle}>('reading/article/'+encodeURIComponent(slug))
        if(request===requestId && route.value===path){
          article.value={...story.data,levels:story.data.levels.map(item=>{
            const content=item.content.split(/^\s*Sources?\s*:/im)[0].trim()
            return {...item,content,paragraphs:content.split(/\n\s*\n/).filter(Boolean)}
          })}
          version.value=article.value.levels.find(item=>item.level===level.value)
        }
      } else if(!stories.value.length) {
        const result=await api<{data:ReadingStory[]}>('reading/articles')
        if(request===requestId && route.value===path)stories.value=result.data
      }
    } catch(e) {if(request===requestId && route.value===path)error.value=(e as Error).message}
    finally {if(request===requestId){loading.value=false;syncing.value=false}}
  }
  function search() {
    searched.value=query.value.trim().toLowerCase();currentPage.value=1
  }
  function changeTopic(){currentPage.value=1}
  function changeLevel(value:number) {
    level.value=value
    if(article.value) {
      version.value=article.value.levels.find(item=>item.level===value)
    }
  }
  return {isDetail,stories,article,version,query,topic,level,currentPage,loading,error,syncing,syncProgress,searched,compare,topics,filtered,pages,visible,paragraphs,readingUrl,worksheetUrl,load,search,changeTopic,changeLevel}
}
