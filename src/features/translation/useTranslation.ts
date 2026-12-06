

import {computed, ref, watch} from 'vue'
import {api} from '../../api'


export function useTranslation(deps: {act:(action: () => Promise<void>, success?: string) => Promise<void>;ai:(kind: string, text: string, context?: string, direction?: string) => Promise<string>;activity:(kind: string, label: string, seconds?: number, item?: string, position?: number) => Promise<void>}) {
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
  await deps.act(async()=>{
    const expression=written.value,original=translation.value
    const result=await deps.ai('comparison',expression,direction.value==='英译中'?text.value:translationParts.value[0])
    if(written.value===expression && translation.value===original)comparison.value=result
  })
}
async function translationHistory(){
  historyOpen.value=!historyOpen.value
  if(historyOpen.value)await deps.act(async()=>{history.value=await api('translations')})
}
async function copyTranslation(){
  await deps.act(async()=>{await navigator.clipboard.writeText(translationParts.value[0])},'译文已复制')
}

async function translate(){
  await deps.act(async()=>{
    const input=text.value,language=direction.value
    const result=await deps.ai('translation',input,'',language)
    if(text.value!==input || direction.value!==language)return
    translation.value=result;comparison.value='';written.value='';hiddenOriginal.value=true
    await deps.activity('translate','翻译练习') })
}

return {text,direction,translation,history,historyOpen,translationParts,written,hiddenOriginal,comparison,openTranslation,compareTranslation,translationHistory,copyTranslation,translate}
}
