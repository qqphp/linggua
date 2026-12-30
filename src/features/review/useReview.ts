

import {computed, nextTick, ref, watch, type Ref, type ComputedRef} from 'vue'
import type {PathState} from '../path/usePath'
import {api, type Word} from '../../api'

type Act = (action: () => Promise<void>, success?: string) => Promise<void>

export function useReview({route,page,busy,act,due,refresh,go,path}: {path:PathState;route:Ref<string>;page:ComputedRef<string>;busy:Ref<boolean>;act:Act;due:ComputedRef<Word[]>;refresh:() => Promise<void>;go:(path:string)=>void}) {
const queue=ref<Word[]>([])
const returnTo=ref('words')
const reviewIndex=ref(0)
const answer=ref('')
const wordHint=ref(false)
const outcome=ref<{correct:boolean;term:string;due:string;hint?:boolean}>()
const reviewResults=ref<boolean[]>([])
const reviewStarted=ref(0)
const reviewDuration=ref(0)
const reviewInput=ref<HTMLInputElement>()
const reviewContinue=ref<HTMLButtonElement>()
const reviewCorrect=computed(()=>reviewResults.value.filter(Boolean).length)
const reviewAccuracy=computed(()=>reviewResults.value.length?Math.round(reviewCorrect.value/reviewResults.value.length*100):0)
const currentWord=computed(()=>queue.value[reviewIndex.value])
watch([route,currentWord,outcome,busy],async()=>{
  await nextTick()
  if(page.value==='review' && !busy.value)(outcome.value?reviewContinue.value:reviewInput.value)?.focus()
})
const reviewHint=computed(()=>{
  const item=currentWord.value
  if(!item?.examples.length) return ''
  const pattern = item.term.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')
  return item.examples[0].sentence.replace(new RegExp('\\b'+pattern+'\\b','gi'),'______')
})
function startReview(deck = '',newWords?:Word[]){
  returnTo.value=page.value==='vocabulary'?'vocabulary':'words'
  queue.value=newWords ?? due.value.filter(word=>!deck || word.deck===deck)
  reviewResults.value=[];reviewStarted.value=Date.now();reviewDuration.value=0
  reviewIndex.value=0; answer.value='';wordHint.value=false; outcome.value=undefined; go('review')
}
async function submitReview(reveal=false){
  if(!currentWord.value || outcome.value) return
  await act(async()=>{
    const word=currentWord.value!
    if(!word.id){
      const {term,meaning,phonetic,deck}=word
      word.id=(await api<{id:number}>('word',{term,meaning,phonetic,deck,sentence:word.examples[0]?.sentence,source:word.examples[0]?.source},'PUT')).id
    }
    outcome.value=await api('word/'+word.id+'/review',{answer:answer.value,reveal,hint:wordHint.value})
    outcome.value!.hint=wordHint.value
    const recalled=outcome.value!.correct && !wordHint.value
    reviewResults.value.push(recalled)
    if(recalled)path.resolve('word/'+word.id)
    else path.difficulty('word/'+word.id,word.meaning,'#words/recall/'+word.id,wordHint.value?'提示后拼写':'拼写回忆',word.examples[0]?.sentence || word.term)
    await refresh()
  })
}
function nextWord(){
  if(!outcome.value)return
  reviewDuration.value=Math.round((Date.now()-reviewStarted.value)/1000)
  reviewIndex.value++;answer.value='';wordHint.value=false;outcome.value=undefined
}

return {queue,returnTo,reviewIndex,answer,wordHint,outcome,reviewResults,reviewStarted,reviewDuration,reviewInput,reviewContinue,reviewCorrect,reviewAccuracy,currentWord,reviewHint,startReview,submitReview,nextWord}
}
