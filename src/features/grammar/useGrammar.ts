import type {Library} from '../../api'
import {computed, ref, watch, type Ref} from 'vue'
import {api} from '../../api'
import {lessons} from '../../content'

type Act = (action: () => Promise<void>, success?: string) => Promise<void>
type AI = (kind:string,text:string,context?:string,direction?:string) => Promise<string>
type Activity = (kind:string,label:string,seconds?:number,item?:string,position?:number) => Promise<void>

export function useGrammar({lib,act,ai,go,activity,quiz,quizChecked,refresh,failure}: {lib:Ref<Library>;act:Act;ai:AI;go:(path:string)=>void;activity:Activity;quiz:Ref<unknown[]>;quizChecked:Ref<boolean>;refresh:() => Promise<void>;failure:Ref<string>}) {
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
const grammarNotes=ref<Record<string,string>>({})
async function explainGrammar(){
  const item=lessonData.value
  await act(async()=>{grammarNotes.value[item.title]=await ai('grammar',item.title,item.hint+'\n'+item.examples.map(x=>x.join(' / ')).join('\n'))})
}
async function markGrammar(){
  const title=lessonData.value.title
  await act(async()=>{await api('grammar/progress',{lesson:title,completed:!grammarCompleted.value.includes(title)},'PUT');await refresh()},'语法掌握标记已更新')
}
const exercise=computed(()=>lessonData.value.questions[question.value])
watch(lesson,()=>{quiz.value=[];quizChecked.value=false})
function resetExercise(){ question.value=0; grammarAnswer.value=''; checked.value=false }
function checkGrammar(){
  if(checked.value || !grammarAnswer.value.trim())return
  checked.value=true
  void activity('grammar',lessonData.value.title).catch(error=>failure.value=error.message)
}

return {lesson,question,grammarAnswer,checked,lessonData,grammarSearch,grammarFilter,grammarCompleted,visibleLessons,grammarGroups,grammarNotes,exercise,chooseQuestion,explainGrammar,markGrammar,resetExercise,checkGrammar}
}
