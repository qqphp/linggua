import {computed, nextTick, ref, watch, type Ref} from 'vue'
import {api, type Kind} from '../../api'

export function useVocabulary(deps: {
  page:Ref<string>
  section:Ref<string>
  folders:(target:Kind)=>string[]
  failure:Ref<string>
  act:(action:()=>Promise<void>,success?:string)=>Promise<void>
  refresh:()=>Promise<void>
  go:(path:string)=>void
}) {
const wordOpen=ref(false)
const wordPage=computed(()=>deps.page.value==='words' && deps.section.value==='add')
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
  wordDraft.value={term,meaning:'',sentence,source:title,deck:deps.folders('word')[0] || '我的单词',phonetic:''}
  deps.failure.value=''; wordOpen.value=true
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
function fillMeaning() { void deps.act(async()=>{await enrichWord()}) }
async function saveWord() {
  await deps.act(async()=>{
    if(!wordDraft.value.meaning && !await enrichWord())return
    await api('word',wordDraft.value,'PUT');wordOpen.value=false;await deps.refresh();if(wordPage.value)deps.go('words')
  },'已收藏到单词本')
}

return {wordOpen,wordPage,wordDialog,wordDraft,tokens,openWord,fillMeaning,saveWord}
}
