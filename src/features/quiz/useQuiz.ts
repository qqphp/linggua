

import {computed, nextTick, ref} from 'vue'
import {api} from '../../api'

import {answersMatch} from '../../library'

import type {Ref, ComputedRef} from 'vue'


export function useQuiz(deps: {act:(action: () => Promise<void>, success?: string) => Promise<void>;route:Ref<string, string>;lessonData:ComputedRef<{ category: string; title: string; hint: string; examples: string[][]; questions: { text: string; options: string[]; answer: string; why: string; }[]; }>;page:ComputedRef<string>;hotArticle:ComputedRef<{ title: string; url: string; summary: string; date: string; rank_date?: string; score?: number; comments?: number; author?: string; } | undefined>;activity:(kind: string, label: string, seconds?: number, item?: string, position?: number) => Promise<void>}) {
type QuizQuestion={question:string;options:string[];answer:string;explanation:string}
const quizCount=ref(5)
const quizType=ref('选择与填空')
const quizLevel=ref('适中')
const quiz=ref<QuizQuestion[]>([])
const quizInputs=ref<Record<number,string>>({})
const quizChecked=ref(false)
const quizSection=ref<HTMLElement>()
const quizTitle=ref('')
const quizCorrect=computed(()=>quiz.value.filter((item,i)=>answersMatch(quizInputs.value[i]||'',item.answer)).length)
async function makeQuiz(material:string,label:string,kind:'quiz'|'grammar_quiz'='quiz'){
  await deps.act(async()=>{
    const path=deps.route.value
    const result=await api<{questions:QuizQuestion[]}>('help',{kind,text:material.slice(0,8000),
      context:'题量 '+quizCount.value+'，题型 '+quizType.value+'，难度 '+quizLevel.value})
    if(deps.route.value!==path || (kind==='grammar_quiz' && deps.lessonData.value.title!==label) || (deps.page.value==='hot' && deps.hotArticle.value?.summary!==material))return
    quizTitle.value=label
    quiz.value=result.questions;quizInputs.value={};quizChecked.value=false
    await nextTick();quizSection.value?.scrollIntoView({block:'start'})
    await deps.activity(kind==='grammar_quiz'?'grammar':'article',label)
  })
}
const grammarMark=ref(0)

function resetQuiz(){quiz.value=[];quizChecked.value=false}
return {resetQuiz,quizCount,quizType,quizLevel,quiz,quizInputs,quizChecked,quizSection,quizTitle,quizCorrect,makeQuiz,grammarMark}
}
