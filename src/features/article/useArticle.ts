import {paragraphFromWire} from '../../api'
import type {EngineSettings, Article} from '../../api'

import {computed, ref} from 'vue'
import {api} from '../../api'

import type {Ref} from 'vue'

export function useArticle(deps: {failure:Ref<string>;act:(action: () => Promise<void>, success?: string) => Promise<void>;refresh:() => Promise<void>;form:Ref<string, string>;go:(path: string) => void;engine:Ref<EngineSettings>;ai:(kind: string, text: string, context?: string, direction?: string) => Promise<string>;article:Ref<Article | undefined>}) {
const paragraphs=computed(()=>deps.article.value?.body?.map(paragraphFromWire)||[])
const articleDraft=ref({title:'',text:'',url:'',source:'',published:'',category:'真实资讯',cover:''})
const autoChinese=ref(false)
function enterCoverLink(event:Event){articleDraft.value.cover=(event.target as HTMLInputElement).value.trim()}
async function chooseCover(event:Event){
  const file=(event.target as HTMLInputElement).files?.[0]
  if(!file)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>2*1024*1024){
    deps.failure.value='封面需为 2 MB 以内的 PNG、JPEG 或 WebP。';return
  }
  const reader=new FileReader()
  reader.onload=()=>{articleDraft.value.cover=String(reader.result||'')}
  reader.readAsDataURL(file)
}
async function saveArticle() {
  await deps.act(async()=>{const result=await api<{id:number}>('article',articleDraft.value); await deps.refresh()
    articleDraft.value={title:'',text:'',url:'',source:'',published:'',category:'真实资讯',cover:''}
    deps.form.value=''; deps.go('article/'+result.id)
    if(autoChinese.value && deps.engine.value.text_ready){
      autoChinese.value=false
      const saved=await api<Article>('article/'+result.id)
      for(const [index, block] of (saved.body||[]).entries()){
        if(block[1])continue
        const chinese=await deps.ai('paragraph',block[0])
        await api('chinese/article/'+result.id,{index,english:block[0],chinese},'PUT')
        if(deps.article.value?.id===result.id && deps.article.value.body?.[index])deps.article.value.body[index][1]=chinese
      }
    }
  },'文章已入库')
}

return {paragraphs,articleDraft,autoChinese,enterCoverLink,chooseCover,saveArticle}
}
