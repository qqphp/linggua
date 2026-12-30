<script setup lang="ts">
import {computed,ref} from 'vue'
import Glyph from '../../../components/Glyph.vue'
import {scenes} from '../../path/scenes'
import {checkWriting} from '../../path/progress'
import type {TrainingLesson} from '../training'
import {intentTip,coaching,formatTip,spellingTip,wordCount} from './coaching'
import WritingFeedback from './WritingFeedback.vue'

type LifeTask=Pick<TrainingLesson,'id'|'title'|'code'|'min'|'write'|'checkpoint'> & {frame:string;revision:string}
const props=defineProps<{lesson:TrainingLesson|LifeTask;draft:string;textReady?:boolean}>()
const emit=defineEmits<{draft:[text:string];complete:[independent:boolean];hint:[];feedback:[text:string]}>()
const {lesson}=props
const course='frame' in lesson?undefined:lesson
const starter=course?.code==='A0'
const [frame,revision]='frame' in lesson?[lesson.frame,lesson.revision]:coaching[lesson.code+'/'+lesson.id]
const labels:Record<string,string>={A0:'句型仿写',A1:'写出短句',A2:'实用留言',B1:'有条理地叙述',B2:'用例子支撑观点',C1:'把握语气与分寸'}
const count=computed(()=>wordCount(props.draft))
const showModel=ref(false)
const assisted=ref(false)
const note=ref('')
const override=ref(false)
const original=ref('')
const done=ref(false)
const extra=starter?scenes[lesson.id].write:undefined
const retry=ref(''),feedback=ref('')
const tip=computed(()=>formatTip(props.draft))
function help(){
  if(!assisted.value)emit('hint')
  assisted.value=true
}
function update(event:Event){
  override.value=false
  note.value=''
  emit('draft',(event.target as HTMLTextAreaElement).value)
}
function check(){
  if(starter){
    note.value=checkWriting(props.draft,lesson.write.slice(1))
    if(note.value){
      note.value=spellingTip(props.draft,lesson.write[1]) || note.value
      help()
      return
    }
  }else{
    if(count.value<lesson.min){
      note.value='还差 '+(lesson.min-count.value)+' 个英文词。可以再补一个具体细节。'
      return
    }
    const missing=intentTip(lesson.id,props.draft)
    if(missing && !override.value){
      note.value=missing
      help()
      return
    }
    if(!original.value){
      original.value=props.draft
      return
    }
  }
  done.value=true
  emit('complete',!assisted.value)
}
</script>
<template>
<section class="workshop">
  <header>
    <span class="kicker">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
        <path d="m4 15-1 6 6-1L21 8a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0ZM13 6l5 5M4 15l5 5"/>
      </svg>
      {{lesson.checkpoint?'独立写作':labels[lesson.code]}}
    </span>
    <h2>{{lesson.write[0]}}</h2>
    <p v-if="!lesson.checkpoint || showModel || done" class="frame">{{frame}}</p>
    <p v-else class="frame">先自己写，想不起来再看提示。</p>
  </header>
  <details v-if="course && !starter && lesson.code!=='A1'" class="source">
    <summary>{{course.guide?'阅读背景材料和短文':'阅读本课短文'}}</summary>
    <template v-if="course.guide">
      <h3>背景材料</h3>
      <p lang="en">{{course.guide}}</p>
    </template>
    <h3>短文</h3>
    <p lang="en">{{course.en}}</p>
    <details><summary @click="!done && help()">查看短文译文（提示）</summary><p>{{course.zh}}</p></details>
  </details>
  <div class="paper">
    <div class="paper-head">
      <label for="writing-draft">{{done?'我的作品':original?'修改稿':'我的草稿'}}</label>
      <small>{{count}} 词<template v-if="!starter"> · 至少 {{lesson.min}} 词</template></small>
    </div>
    <textarea id="writing-draft" lang="en" :rows="starter?2:lesson.min<10?3:6" :value="draft" @input="update"
      :readonly="done" :spellcheck="!starter" autocorrect="off" placeholder="用英文写在这里…" />
  </div>
  <div v-if="note" role="alert" class="note">{{note}}
    <button v-if="note===intentTip(lesson.id,draft)" class="plain" @click="override=true;note='';check()">用了其他表达，转为自查</button>
  </div>
  <div v-if="original || done" class="revision" role="status">
    <h3 v-if="done"><Glyph name="tick"/> {{starter?'已写出指定表达':'写作自查完成'}}</h3>
    <h3 v-else>再读一遍，试着修改</h3>
    <p v-if="tip" class="format">{{tip}}</p>
    <p>{{revision}}</p>
    <p v-if="done" lang="en">{{lesson.write[1]}}</p>
    <small v-if="done">{{starter?'上方是参考写法，大小写和标点可再对照。':'上方是一种写法。留意它和你的表达有何不同。'}}</small>
    <details v-if="original && original!==draft">
      <summary>对照本次初稿</summary>
      <p lang="en">{{original}}</p>
    </details>
  </div>
  <div v-if="!done">
    <div class="controls">
      <button class="plain" :aria-expanded="showModel" @click="showModel=!showModel;help()">{{showModel?'收起提示':starter?'看提示和写法':'看参考范文'}}</button>
      <button class="submit" :disabled="!draft.trim()" @click="check">{{starter?'检查写法':original?'已核对，完成写作':'检查初稿'}} <Glyph name="next"/></button>
    </div>
    <div v-if="showModel" class="model">
      <p v-if="starter && course">{{course.help[2]}}</p>
      <p lang="en">{{lesson.write[1]}}</p>
      <small>收起提示，试着用自己的话再写一次。本次会记为使用过提示。</small>
    </div>
    <small v-else>{{starter?'按指定句型练习，本地检查用词和顺序。':'本地检查词数、格式与生活场景提示词。意思、语法仍需自查，完成后标记为自评。'}}</small>
  </div>
  <button v-else class="plain edit" @click="done=false">继续修改作品</button>
  <WritingFeedback :draft="draft" :context="[lesson.code,lesson.title,lesson.write[0]].join(' · ')" :text-ready="!!textReady" @feedback="emit('feedback',$event)" @hint="!done && help()"/>
  <details v-if="done && extra" class="source">
    <summary>换个情境再写一句</summary>
    <p>{{extra[0]}}</p>
    <form @submit.prevent="feedback=checkWriting(retry,extra.slice(1)) || '写对了！'">
      <input v-model="retry" lang="en" aria-label="加练一句" @input="feedback=''">
      <button class="secondary" :disabled="!retry.trim()">检查加练</button>
      <button class="plain" type="button" @click="feedback=extra[1]">参考写法</button>
    </form>
    <p role="status">{{feedback}}</p>
  </details>
</section>
</template>
<style scoped>
.workshop{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;padding:clamp(16px,3vw,32px);background:white;border:1px solid var(--line);border-radius:18px;overflow-wrap:anywhere;font-size:15px}
.kicker,.controls,.submit,.revision h3,.paper-head{display:flex;align-items:center;gap:8px}
.kicker{font-size:14px;color:#a44e12;font-weight:650}
h2{margin:10px 0 8px;font-size:clamp(18px,2vw,23px)}
.frame{color:#556963}
summary{color:#08744e;font-weight:600;cursor:pointer;font-size:14px}
details p,.revision p,.model p+p{margin-top:8px}
.source h3,.source details{margin-top:12px}
.source p[lang=en]{font-size:17px;line-height:1.75}
.paper{border-radius:13px;border:1px solid #e3ded3;background:#fffdf8;padding:14px 18px 10px}
.paper:focus-within{border-color:#d9813c;box-shadow:0 0 0 3px #fff1de}
.paper-head,.controls{justify-content:space-between;flex-wrap:wrap}
.paper-head label{color:#94501f;font-size:14px}
.paper textarea{display:block;border:0;border-radius:0;outline:0;line-height:34px;font-size:19px;padding:0;margin:8px 0;background:repeating-linear-gradient(transparent 0 33px,#ede4d4 33px 34px)}
.paper textarea::placeholder{color:#847767;font-size:16px}
.note,.revision,.model{border-radius:12px;padding:14px 16px}
.model,.revision{background:#f0f8f4;color:#274b41}
.model,.revision details,.controls+small{display:block;margin-top:12px}
.model [lang=en],.revision [lang=en]{color:var(--ink);white-space:pre-wrap;font-size:17px}
.note{background:#fff5e7}
.note,.format{color:#974411}
.submit{min-height:43px;background:#098257;border-radius:12px;padding:11px 18px}
.edit{justify-self:start}
@media(max-width:520px){
  .workshop{gap:14px}
  .paper{padding:12px}
  .paper textarea{font-size:17px}
  .controls button{width:100%}
}
</style>
