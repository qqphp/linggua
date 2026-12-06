

import {computed, nextTick, ref, watch, type Ref, type ComputedRef} from 'vue'
import {api, type Word} from '../../api'

type Act = (action: () => Promise<void>, success?: string) => Promise<void>

export function useReview({route,page,busy,act,due,refresh,go,filter}: {route:Ref<string>;page:ComputedRef<string>;busy:Ref<boolean>;act:Act;due:ComputedRef<Word[]>;refresh:() => Promise<void>;go:(path:string)=>void;filter:Ref<string>}) {
const queue=ref<Word[]>([])
const reviewIndex=ref(0)
const answer=ref('')
const wordHint=ref(false)
const outcome=ref<{correct:boolean;term:string;due:string}>()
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
function startReview(){
  queue.value=due.value.filter(word=>!filter.value || word.deck===filter.value)
  reviewResults.value=[];reviewStarted.value=Date.now();reviewDuration.value=0
  reviewIndex.value=0; answer.value='';wordHint.value=false; outcome.value=undefined; go('review')
}
async function submitReview(reveal=false){
  if(!currentWord.value || outcome.value) return
  await act(async()=>{
    outcome.value=await api('word/'+currentWord.value!.id+'/review',{answer:answer.value,reveal})
    reviewResults.value.push(outcome.value!.correct)
    await refresh()
  })
}
function nextWord(){
  if(!outcome.value)return
  reviewDuration.value=Math.round((Date.now()-reviewStarted.value)/1000)
  reviewIndex.value++;answer.value='';wordHint.value=false;outcome.value=undefined
}

return {queue,reviewIndex,answer,wordHint,outcome,reviewResults,reviewStarted,reviewDuration,reviewInput,reviewContinue,reviewCorrect,reviewAccuracy,currentWord,reviewHint,startReview,submitReview,nextWord}
}
