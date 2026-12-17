import type {Ref} from 'vue'
import {api, type Article, type Video} from '../../api'

export function useSegmentTranslation({article,video,act,ai}: {
  article:Ref<Article | undefined>
  video:Ref<Video | undefined>
  act:(action:()=>Promise<void>)=>Promise<void>
  ai:(kind:string,text:string)=>Promise<string>
}) {
  async function translateAndSave(kind:'article'|'video',id:number|string,index:number,english:string) {
    const chinese=await ai('paragraph',english)
    await api('chinese/'+kind+'/'+id,{index,english,chinese},'PUT')
    const cue=video.value?.subtitle?.[index]
    const paragraph=article.value?.body?.[index]
    if(kind==='video' && video.value?.id===id && cue?.[2]===english)cue[3]=chinese
    if(kind==='article' && article.value?.id===id && paragraph?.[0]===english)paragraph[1]=chinese
  }
  async function translateSegment(kind:'article'|'video',index:number,english:string) {
    const item=kind==='video'?video.value:article.value
    if(item)await act(()=>translateAndSave(kind,item.id,index,english))
  }
  async function translateArticle(id:number) {
    const saved=await api<Article>('article/'+id)
    for(const [index,[english,chinese]] of (saved.body||[]).entries()){
      if(!chinese)await translateAndSave('article',id,index,english)
    }
  }
  return {translateSegment,translateArticle}
}
