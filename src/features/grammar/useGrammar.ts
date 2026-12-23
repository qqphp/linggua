import type {Library} from '../../api'
import {computed, ref, type Ref} from 'vue'
import {api} from '../../api'
import {lessons} from '../../content'

type Act = (action: () => Promise<void>, success?: string) => Promise<void>
type Activity = (kind:string,label:string,seconds?:number,item?:string,position?:number) => Promise<void>

export function useGrammar({lib,act,go,activity,refresh,failure}: {lib:Ref<Library>;act:Act;go:(path:string)=>void;activity:Activity;refresh:() => Promise<void>;failure:Ref<string>}) {
const lesson=ref(2)
const question=ref(0)
function chooseQuestion(i:number){question.value=i;grammarAnswer.value='';checked.value=false;go('grammar/practice')}
const grammarAnswer=ref('')
const checked=ref(false)
const lessonData=computed(()=>lessons[lesson.value])
const grammarSearch=ref('')
const grammarFilter=ref('all')
const grammarCompleted=computed(()=>lib.value.grammar||[])
const visibleLessons=computed(()=>lessons.map((item,index)=>({item,index})).filter(({item})=>item.title.includes(grammarSearch.value.trim()) && (grammarFilter.value==='all' || grammarCompleted.value.includes(item.title)===(grammarFilter.value==='completed'))))
const grammarGroups=computed(()=>[...new Set(lessons.map(item=>item.category))].map(category=>({category,items:visibleLessons.value.filter(({item})=>item.category===category)})).filter(group=>group.items.length))
const grammarNotes=computed(()=>lib.value.grammar_notes || {})
async function explainGrammar(regenerate=false){
  const item=lessonData.value
  await act(async()=>{
    const result=await api<{text:string}>('help',{kind:'grammar',text:item.title,context:item.hint+'\n'+item.examples.map(x=>x.join(' / ')).join('\n'),regenerate})
    lib.value.grammar_notes={...lib.value.grammar_notes,[item.title]:result.text}
  })
}
async function markGrammar(){
  const title=lessonData.value.title
  await act(async()=>{await api('grammar/progress',{lesson:title,completed:!grammarCompleted.value.includes(title)},'PUT');await refresh()},'语法掌握标记已更新')
}
const exercise=computed(()=>lessonData.value.questions[question.value])
const grammarMark=ref(0)
function resetExercise(){ question.value=0; grammarAnswer.value=''; checked.value=false }
function checkGrammar(){
  if(checked.value || !grammarAnswer.value.trim())return
  checked.value=true
  void activity('grammar',lessonData.value.title).catch(error=>failure.value=error.message)
}

return {grammarMark,lesson,question,grammarAnswer,checked,lessonData,grammarSearch,grammarFilter,grammarCompleted,visibleLessons,grammarGroups,grammarNotes,exercise,chooseQuestion,explainGrammar,markGrammar,resetExercise,checkGrammar}
}
