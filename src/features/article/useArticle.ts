import {computed, ref, type Ref} from 'vue'
import {api, paragraphFromWire, type EngineSettings, type Article} from '../../api'

function emptyDraft(){
  return {title:'',text:'',url:'',source:'',published:'',category:'真实资讯',cover:''}
}

export function useArticle(deps: {
  route:Ref<string>
  failure:Ref<string>
  act:(action:()=>Promise<void>,success?:string)=>Promise<void>
  refresh:()=>Promise<void>
  go:(path:string)=>void
  engine:Ref<EngineSettings>
  translateArticle:(id:number)=>Promise<void>
  article:Ref<Article | undefined>
}) {
const paragraphs=computed(()=>deps.article.value?.body?.map(paragraphFromWire)||[])
const articleDraft=ref(emptyDraft())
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
  await deps.act(async()=>{
    const translate=autoChinese.value && deps.engine.value.text_ready
    const result=await api<{id:number}>('article',articleDraft.value)
    articleDraft.value=emptyDraft()
    autoChinese.value=false
    if(deps.route.value==='articles/add')deps.go('article/'+result.id)
    await deps.refresh()
    if(translate)await deps.translateArticle(result.id)
  },'文章已入库')
}

return {paragraphs,showChinese:ref(true),editor:{articleDraft,autoChinese,enterCoverLink,chooseCover,saveArticle}}
}
