

import {computed, ref} from 'vue'
import {api, type Feed} from '../../api'

import type {Ref} from 'vue'

export function useDiscover(deps: {act:(action: () => Promise<void>, success?: string) => Promise<void>;go:(path: string) => void;articleDraft:Ref<{ title: string; text: string; url: string; source: string; published: string; category: string; cover: string; }, { title: string; text: string; url: string; source: string; published: string; category: string; cover: string; } | { title: string; text: string; url: string; source: string; published: string; category: string; cover: string; }>;saveArticle:() => Promise<void>;ai:(kind: string, text: string, context?: string, direction?: string) => Promise<string>}) {
const source=ref('conversation')
const sourceNames:Record<string,string>={conversation:'The Conversation · 学者解读',nasa:'NASA 官方资讯',freecodecamp:'freeCodeCamp · 科技学习'}
const snapshot=ref('')
const feed=ref<Feed>({data:[],saved:''})
const hot=ref<{item:Feed['data'][number];source:string}>()
const hotArticle=computed(()=>hot.value?.item)
const hotParagraphs=computed(()=>hotArticle.value?.summary.match(/[\s\S]{1,4000}(?:\s|$)|[\s\S]{1,4000}/g)||[])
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
function hotDetail(item:Feed['data'][number]){
  hot.value={item,source:sourceNames[source.value]}
  sessionStorage.setItem('linggua-hot-full-item',JSON.stringify(hot.value))
  hotChinese.value=''
  deps.go('hot')
}
function useFeed(item:Feed['data'][number], currentSource=sourceNames[source.value]){
  deps.articleDraft.value={title:item.title,text:item.summary,url:item.url,source:currentSource,published:item.date,category:'真实资讯',cover:''}
  if(item.summary) void deps.saveArticle()
  else deps.go('articles/add')
}
const hotChinese=ref('')
async function translateHot(){
  const item=hotArticle.value
  const paragraphs=hotParagraphs.value
  if(item?.summary)await deps.act(async()=>{
    hotChinese.value=''
    for(const text of paragraphs){
      const chinese=await deps.ai('paragraph',text)
      if(hotArticle.value!==item)return
      hotChinese.value+=(hotChinese.value?'\n\n':'')+chinese
    }
  })
}

return {source,sourceNames,snapshot,feed,hot,hotArticle,hotParagraphs,hotTerms,loadFeed,hotDetail,useFeed,hotChinese,translateHot}
}
