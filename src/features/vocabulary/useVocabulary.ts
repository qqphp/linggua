import {computed, nextTick, ref, watch, type Ref} from 'vue'
import {api, type Kind, type WordLearning} from '../../api'

export function useVocabulary(deps: {
  page:Ref<string>
  section:Ref<string>
  folders:(target:Kind)=>string[]
  failure:Ref<string>
  act:(action:()=>Promise<void>,success?:string)=>Promise<void>
  refresh:()=>Promise<void>
  go:(path:string)=>void
  canGenerate:()=>boolean
}) {
const wordOpen=ref(false)
const wordPage=computed(()=>deps.page.value==='words' && deps.section.value==='add')
const wordDialog=ref<HTMLDialogElement>()
const emptyDraft=()=>({term:'',meaning:'',sentence:'',source:'',source_path:'',deck:'我的单词',phonetic:'',collocations:[] as string[],personal_example:'',memory_hint:''})
const wordDraft=ref(emptyDraft())
let wordOpener:HTMLElement|null=null
const generatedWord=ref<ReturnType<typeof emptyDraft>>()
const generatedContext=ref('')
watch(()=>wordDraft.value.term,term=>{
  const generated=generatedWord.value,draft=wordDraft.value
  if(!generated || term===generated.term)return
  if(draft.meaning===generated.meaning)draft.meaning=''
  if(draft.phonetic===generated.phonetic)draft.phonetic=''
  if(generated.sentence && draft.sentence===generated.sentence)draft.sentence=''
  if(JSON.stringify(draft.collocations)===JSON.stringify(generated.collocations))draft.collocations=[]
  if(draft.personal_example===generated.personal_example)draft.personal_example=''
  if(draft.memory_hint===generated.memory_hint)draft.memory_hint=''
  generatedWord.value=undefined
  generatedContext.value=''
})
watch(wordOpen,async(open)=>{
  if(open && !wordPage.value){await nextTick();if(wordOpen.value && !wordPage.value)wordDialog.value?.showModal()}
  if(!open){const opener=wordOpener;wordOpener=null;await nextTick();if(opener?.isConnected)opener.focus()}
})
const tokens = (text:string) => text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g)
function openWord(term='',sentence='',title='',sourcePath=''){
  generatedWord.value=undefined
  generatedContext.value=''
  wordOpener=wordPage.value?null:document.activeElement instanceof HTMLElement?document.activeElement:null
  wordDraft.value={...emptyDraft(),term,sentence,source:title,source_path:sourcePath || (['reading','translation'].includes(deps.page.value)?deps.page.value:deps.page.value==='lesson'?'lesson/'+deps.section.value:''),deck:deps.folders('word')[0] || '我的单词'}
  deps.failure.value=''; wordOpen.value=true
}
async function enrichWord(){
  const draft=wordDraft.value
  const term=draft.term, sentence=draft.sentence
  const before={...draft,collocations:[...draft.collocations]}
  const result=await api<WordLearning & {meaning:string;phonetic:string;sentence:string}>('help',{kind:'vocabulary',text:term,context:sentence})
  if(wordDraft.value!==draft || draft.term!==term || draft.sentence!==sentence)throw new Error('单词或原句已变化，请重新生成。')
  if(!draft.meaning)draft.meaning=result.meaning
  if(!draft.phonetic)draft.phonetic=result.phonetic
  if(!draft.sentence){draft.sentence=result.sentence;draft.source='AI 例句';draft.source_path=''}
  if(!draft.collocations.length)draft.collocations=result.collocations || []
  if(!draft.personal_example)draft.personal_example=result.personal_example || ''
  if(!draft.memory_hint)draft.memory_hint=result.memory_hint || ''
  generatedWord.value={...emptyDraft(),term,meaning:before.meaning?'':draft.meaning,phonetic:before.phonetic?'':draft.phonetic,
    collocations:before.collocations.length?[]:[...draft.collocations],personal_example:before.personal_example?'':draft.personal_example,
    memory_hint:before.memory_hint?'':draft.memory_hint,sentence:sentence?'':draft.sentence}
  generatedContext.value=JSON.stringify([draft.term,draft.sentence])
  return true
}
function fillMeaning() { void deps.act(async()=>{await enrichWord()}) }
async function saveWord() {
  await deps.act(async()=>{
    if((deps.canGenerate() && generatedContext.value!==JSON.stringify([wordDraft.value.term,wordDraft.value.sentence])) || !wordDraft.value.meaning){if(!await enrichWord())return}
    await api('word',wordDraft.value,'PUT');wordOpen.value=false;await deps.refresh();if(wordPage.value)deps.go('words')
  },'已收藏到单词本')
}

return {wordOpen,wordPage,wordDialog,wordDraft,tokens,openWord,fillMeaning,saveWord}
}
