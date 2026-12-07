

import {computed, ref} from 'vue'
import {api, type Feed, type HotArticle, type HotTranslation} from '../../api'

import type {Ref} from 'vue'

export function useDiscover(deps: {route:Ref<string>;act:(action: () => Promise<void>, success?: string) => Promise<void>;go:(path: string) => void;articleDraft:Ref<{ title: string; text: string; url: string; source: string; published: string; category: string; cover: string; }, { title: string; text: string; url: string; source: string; published: string; category: string; cover: string; } | { title: string; text: string; url: string; source: string; published: string; category: string; cover: string; }>;saveArticle:() => Promise<void>}) {
const source=ref('conversation')
const sourceNames:Record<string,string>={conversation:'The Conversation · 学者解读',nasa:'NASA 官方资讯',freecodecamp:'freeCodeCamp · 科技学习'}
const snapshot=ref('')
const feed=ref<Feed>({data:[],saved:''})
const hot=ref<HotArticle>()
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
  await deps.act(async()=>{ const result=await api<Feed>('discover/'+target+'?refresh='+force+(snapshot.value?'&day='+snapshot.value:'')); if(source.value===target) feed.value=result })
}
async function hotDetail(item:Feed['data'][number]){
  const currentSource=sourceNames[source.value]
  await deps.act(async()=>{
    const result=await api<HotArticle>('discover/articles',{title:item.title,author:item.author||'',summary:item.summary,url:item.url,date:item.date,source:currentSource})
    sessionStorage.setItem('linggua-hot-article-id',result.id)
    deps.go('hot/'+result.id)
  })
}
async function loadHot(articleId?:string){
  hot.value=undefined
  if(!articleId){
    const saved=sessionStorage.getItem('linggua-hot-article-id')
    if(saved)deps.go('hot/'+saved)
    return
  }
  const result=await api<HotArticle>('discover/articles/'+articleId)
  if(deps.route.value==='hot/'+articleId)hot.value=result
}
function useFeed(item:Feed['data'][number], currentSource=sourceNames[source.value]){
  deps.articleDraft.value={title:item.title,text:item.summary,url:item.url,source:currentSource,published:item.date,category:'真实资讯',cover:''}
  if(item.summary) void deps.saveArticle()
  else deps.go('articles/add')
}
const hotSpeechGenerating=ref(false)
const hotTranslating=ref(false)
async function translateHot(){
  const item=hot.value
  if(!item || item.translation)return
  await deps.act(async()=>{
    hotTranslating.value=true
    try{
      const result=await api<HotTranslation>('discover/articles/'+item.id+'/translation',{})
      if(hot.value?.id===item.id)hot.value.translation=result
    }finally{hotTranslating.value=false}
  })
}
async function generateHotSpeech(){
  const item=hot.value
  if(!item || item.audio_url)return
  await deps.act(async()=>{
    hotSpeechGenerating.value=true
    try{
      const result=await api<{audio_url:string}>('discover/articles/'+item.id+'/speech',{})
      if(hot.value?.id===item.id)hot.value.audio_url=result.audio_url
    }finally{hotSpeechGenerating.value=false}
  })
}

return {source,sourceNames,snapshot,feed,hot,hotArticle,hotTerms,loadFeed,hotDetail,loadHot,useFeed,translateHot,generateHotSpeech,hotSpeechGenerating,hotTranslating}
}
