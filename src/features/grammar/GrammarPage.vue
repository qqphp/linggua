<script setup lang="ts">
import type {EngineSettings} from '../../api'

import {completedSentence, grammarArticleTitle, grammarAudioPath} from './audio'
import {computed, onBeforeUnmount, ref, toRefs, watch, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{answer: UnwrapRef<Ref<string, string>>;
answersMatch: UnwrapRef<(answer: string, expected: string) => boolean>;
busy: boolean;
checkGrammar: UnwrapRef<() => void>;
checked: UnwrapRef<Ref<boolean, boolean>>;
chooseQuestion: UnwrapRef<(i: number) => void>;
engine: EngineSettings;
exercise: UnwrapRef<ComputedRef<{ text: string; options: string[]; answer: string; why: string; }>>;
explainGrammar: UnwrapRef<() => Promise<void>>;
filter: UnwrapRef<Ref<string, string>>;
failure: string;
go: UnwrapRef<(path: string) => void>;
grammarAnswer: UnwrapRef<Ref<string, string>>;
grammarArticle: UnwrapRef<{ en: string; zh: string; mark: string; analysis: string; }[]>;
grammarCompleted: UnwrapRef<ComputedRef<string[]>>;
grammarFilter: UnwrapRef<Ref<string, string>>;
grammarGroups: UnwrapRef<ComputedRef<{ category: string; items: { item: { category: string; title: string; hint: string; examples: string[][]; questions: { text: string; options: string[]; answer: string; why: string; }[]; }; index: number; }[]; }[]>>;
grammarMark: UnwrapRef<Ref<number, number>>;
grammarNotes: UnwrapRef<Ref<Record<string, string>, Record<string, string>>>;
grammarSearch: UnwrapRef<Ref<string, string>>;
lesson: UnwrapRef<Ref<number, number>>;
lessonData: UnwrapRef<ComputedRef<{ category: string; title: string; hint: string; examples: string[][]; questions: { text: string; options: string[]; answer: string; why: string; }[]; }>>;
lessons: UnwrapRef<{ category: string; title: string; hint: string; examples: string[][]; questions: { text: string; options: string[]; answer: string; why: string; }[]; }[]>;
makeQuiz: UnwrapRef<(material: string, label: string, kind?: "quiz" | "grammar_quiz") => Promise<void>>;
markGrammar: UnwrapRef<() => Promise<void>>;
question: UnwrapRef<Ref<number, number>>;
quizCount: UnwrapRef<Ref<number, number>>;
quizLevel: UnwrapRef<Ref<string, string>>;
quizType: UnwrapRef<Ref<string, string>>;
resetExercise: UnwrapRef<() => void>;
section: string;
text: UnwrapRef<Ref<string, string>>;
visibleLessons: UnwrapRef<ComputedRef<{ item: { category: string; title: string; hint: string; examples: string[][]; questions: { text: string; options: string[]; answer: string; why: string; }[]; }; index: number; }[]>>}}>()
const {answer,answersMatch,busy,checkGrammar,checked,chooseQuestion,engine,exercise,explainGrammar,failure,filter,go,grammarAnswer,grammarArticle,grammarCompleted,grammarFilter,grammarGroups,grammarMark,grammarNotes,grammarSearch,lesson,lessonData,lessons,makeQuiz,markGrammar,question,quizCount,quizLevel,quizType,resetExercise,section,text,visibleLessons}=toRefs(props.state)
const solution=computed(()=>completedSentence(exercise.value))
const player=ref<HTMLAudioElement>()
const playing=ref('')
function stopReading(){
  player.value?.pause()
  playing.value=''
}
async function read(text:string){
  const audio=player.value!
  if(playing.value===text){stopReading();return}
  audio.src=grammarAudioPath(text)
  audio.playbackRate=engine.value.rate
  playing.value=text
  try {await audio.play()}
  catch(error){
    if(playing.value!==text || (error as Error).name==='AbortError')return
    stopReading()
    failure.value='无法播放本地语法配音，请检查音频文件。'
  }
}
watch([lesson,section,question,grammarMark],stopReading)
onBeforeUnmount(stopReading)
</script>
<template>
        <audio ref="player" @ended="stopReading"/>

        <template v-if="section==='reading'">
          <a class="back" href="#grammar">返回现在完成时 · 相关文章</a>
          <div class="page-head">
            <p>学习如何改变了我的生活 · 现在完成时</p>
            <button class="secondary" :aria-pressed="playing===grammarArticleTitle" @click="read(grammarArticleTitle)">朗读标题</button>
          </div>
          <div class="draft-grid">
            <div class="panel stack">
              <div v-for="(item,i) in grammarArticle" :key="item.mark" class="reading-block" :class="{active:grammarMark===i}">
                <h3 lang="en">{{item.en}}</h3>
                <div class="actions">
                  <button class="tag" @click="grammarMark=i">{{item.mark}} · 现在完成时</button>
                  <button class="secondary" :aria-label="'朗读第 '+(i+1)+' 句'" :aria-pressed="playing===item.en" @click="read(item.en)">朗读</button>
                </div>
                <p>{{item.zh}}</p>
              </div>
            </div>
            <aside class="panel stack">
              <h2>语法解析</h2>
              <div class="actions">
                <strong lang="en">{{grammarArticle[grammarMark].mark}}</strong>
                <button class="secondary" :aria-pressed="playing===grammarArticle[grammarMark].mark" @click="read(grammarArticle[grammarMark].mark)">朗读短语</button>
              </div>
              <p>{{grammarArticle[grammarMark].analysis}}</p>
              <div class="actions"><button @click="lesson=2;chooseQuestion(0)">选择题</button><button class="secondary" @click="lesson=2;chooseQuestion(1)">填空题</button></div>
            </aside>
          </div>
        </template>
        <template v-else><div class="page-head"><div><p>{{lessons.length}} 个语法点 · 结合例句理解用法，再通过选择与填空练习巩固。</p></div><a v-if="section==='practice'" href="#grammar">返回语法详解</a></div>
        <div class="draft-grid library-layout"><aside class="panel stack"><h2>语法目录</h2><input v-model="grammarSearch" aria-label="搜索语法点" placeholder="搜索语法点"><div class="grammar-filters"><button class="plain" :aria-pressed="grammarFilter==='all'" @click="grammarFilter='all'">全部</button><button class="plain" :aria-pressed="grammarFilter==='new'" @click="grammarFilter='new'">需练习</button><button class="plain" :aria-pressed="grammarFilter==='completed'" @click="grammarFilter='completed'">已掌握</button></div><section v-for="group in grammarGroups" :key="group.category" class="stack grammar-group"><h3>{{group.category}} <small>{{group.items.length}}</small></h3><button v-for="{item,index} in group.items" :key="item.title" :class="{selected:index===lesson}" :aria-current="index===lesson ? 'true' : undefined" class="secondary" @click="lesson=index;resetExercise();go('grammar')"><i class="lesson-dot" :class="{mastered:grammarCompleted.includes(item.title)}" aria-hidden="true"></i>{{item.title}}</button></section><p v-if="!visibleLessons.length" class="muted">没有匹配的语法点。</p><small>已标记掌握 {{lessons.filter(x=>grammarCompleted.includes(x.title)).length}} / {{lessons.length}}</small></aside>
        <div v-if="section!=='practice'" class="stack grammar-detail"><section class="panel stack grammar-overview"><small>语法 / {{lessonData.category}} / {{lessonData.title}}</small><div class="section-head tight"><h2 class="lesson-title">{{lessonData.title}}</h2><div class="grammar-mastery"><button class="secondary" :disabled="busy" :aria-pressed="grammarCompleted.includes(lessonData.title)" @click="markGrammar">{{grammarCompleted.includes(lessonData.title)?'已标记掌握 · 撤回':'标记已掌握'}}</button><small>手动标记，与练习结果分开记录</small></div></div><p class="inset">{{lessonData.hint}}</p><div class="actions"><button class="secondary" :disabled="busy || !engine.text_ready" @click="explainGrammar">让 AI 讲一遍</button><small v-if="!engine.text_ready">在设置中配置文字模型后可使用 AI 讲解</small></div><p v-if="grammarNotes[lessonData.title]" class="translation grammar-note">{{grammarNotes[lessonData.title]}}</p></section><div class="stack grammar-learning"><section class="panel stack"><div class="section-head tight"><h2>在例句中理解</h2><small>{{lessonData.examples.length}} 个例句</small></div><div v-for="([sentence,chinese],i) in lessonData.examples" :key="sentence" class="grammar-example"><span class="example-number">{{String(i+1).padStart(2,'0')}}</span><div><strong lang="en">{{sentence}}</strong><p>{{chinese}}</p></div><button class="secondary" :aria-label="'朗读例句：'+sentence" :aria-pressed="playing===sentence" @click="read(sentence)">朗读</button></div></section>
          <section v-if="lesson===2" class="panel stack"><h2>相关文章 · 现在完成时</h2><a class="related-reading" href="#grammar/reading"><strong lang="en">{{grammarArticleTitle}}</strong><span>4 处语法标记 · 查看解析 →</span></a></section></div><div class="stack grammar-practice"><section class="panel dark-panel practice-banner"><div><h2>巩固练习</h2><p>在选择和填空中，试着自己用对这个语法。</p></div><div class="actions"><button @click="chooseQuestion(0)">选择练习</button><button class="secondary" @click="chooseQuestion(1)">填空练习</button></div></section><section class="panel stack"><div class="section-head tight"><h2>AI 语法练习</h2><small>围绕当前语法点生成新题</small></div><div class="three-fields"><label>题量<select v-model.number="quizCount"><option :value="3">3 道</option><option :value="5">5 道</option><option :value="8">8 道</option><option :value="10">10 道</option></select></label><label>题型<select v-model="quizType"><option>选择与填空</option><option>选择题</option><option>填空题</option></select></label><label>难度<select v-model="quizLevel"><option>适中</option><option>入门</option><option>进阶</option></select></label></div><div><button :disabled="busy || !engine.text_ready" @click="makeQuiz(lessonData.title+'\n'+lessonData.hint+'\n'+lessonData.examples.map(x=>x.join(' / ')).join('\n'),lessonData.title,'grammar_quiz')">生成语法练习</button></div><a v-if="!engine.text_ready" href="#settings">配置文字模型后可生成新题，内置练习可直接使用。</a></section></div></div>
        <form v-else class="panel stack" @submit.prevent="checkGrammar"><div class="tabs tight"><button type="button" :class="{selected:question===0}" @click="chooseQuestion(0)">选择题</button><button type="button" :class="{selected:question===1}" @click="chooseQuestion(1)">填空题</button></div><h2 lang="en">{{exercise.text}}</h2>
          <label v-if="!exercise.options.length">填入单词<input v-model="grammarAnswer" :disabled="checked" autocomplete="off"></label><label v-for="option in exercise.options" :key="option" class="check inset"><input v-model="grammarAnswer" :value="option" type="radio" :disabled="checked">{{option}}</label>
          <div v-if="!checked"><button :disabled="!grammarAnswer.trim()">检查答案</button></div>
          <div v-else class="inset stack" role="status">
            <strong>{{answersMatch(grammarAnswer,exercise.answer)?'答对了':'参考答案 '+exercise.answer}}</strong>
            <div class="actions">
              <span lang="en">{{solution}}</span>
              <button type="button" class="secondary" :aria-pressed="playing===solution" @click="read(solution)">朗读完整句</button>
            </div>
            <p>{{exercise.why}}</p>
            <div><button type="button" @click="chooseQuestion((question+1)%lessonData.questions.length)">下一题</button></div>
          </div>
        </form></div></template>

</template>

<style>
/* Keep grammar explanations and practice within easy reach. */
.page-grammar button.secondary[aria-pressed=true]{background:var(--lime);color:#09704e;border-color:#a2dfc5}
.page-grammar .reading-block .actions{margin-top:8px}
.page-grammar>.page-head{margin-bottom:12px}
.page-grammar .library-layout{gap:14px;grid-template-columns:216px minmax(0,1fr)}
.page-grammar .library-layout>aside{padding:14px;gap:10px}
.page-grammar .grammar-group{gap:2px}
.page-grammar .grammar-group h3{margin:6px 0 3px}
.page-grammar .grammar-group button{padding:7px 8px;min-height:34px;font-size:.8125rem}
.grammar-detail{grid-template-columns:minmax(0,1fr) 300px;gap:14px;min-width:0}
.grammar-detail .panel{padding:18px;margin:0;gap:12px;min-width:0}
.grammar-overview{grid-column:1 / -1}
.grammar-overview .lesson-title{font-size:1.6rem}
.grammar-overview>small{font-size:.75rem}
.grammar-overview .inset{border-left:3px solid #e9542b;line-height:1.8}
.grammar-mastery{display:grid;justify-items:end;gap:4px}
.grammar-mastery small{font-size:.75rem}
.grammar-learning,.grammar-practice{min-width:0;gap:14px}
.grammar-detail .grammar-example{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:start;gap:12px;padding:12px 0}
.grammar-detail .grammar-example strong[lang=en]{font:1.125rem/1.65 Georgia,serif;overflow-wrap:anywhere}
.grammar-detail .grammar-example p{margin:5px 0 0;font-size:.8125rem}
.grammar-example>.secondary{font-size:.75rem;padding:6px 10px;min-height:32px}
.grammar-detail .example-number{padding:6px;text-align:center}
.grammar-practice .practice-banner{display:grid;gap:16px}
.grammar-practice .practice-banner .actions{display:grid;grid-template-columns:1fr 1fr}
.grammar-practice .section-head{display:grid;gap:2px}
.grammar-practice .section-head h2{margin:0}
.grammar-practice .three-fields{grid-template-columns:1fr;gap:10px}
.grammar-practice .three-fields>label{grid-template-columns:40px minmax(0,1fr);align-items:center}
.grammar-practice .panel>div>button{width:100%}
.grammar-practice .panel>a{font-size:.8125rem}
@media(max-width:1200px){
  .grammar-detail{grid-template-columns:minmax(0,1fr)}
  .grammar-practice{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
}
@media(max-width:800px){
  .page-grammar .library-layout{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:700px){
  .grammar-detail .panel{padding:16px}
  .grammar-practice{grid-template-columns:minmax(0,1fr)}
  .grammar-mastery{justify-items:start}
  .grammar-overview .section-head{align-items:start;gap:10px}
  .grammar-detail .grammar-example{grid-template-columns:28px minmax(0,1fr);gap:10px}
  .grammar-example>.secondary{grid-column:2;justify-self:start;min-height:36px}
}

</style>
