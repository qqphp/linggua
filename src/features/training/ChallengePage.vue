<script setup lang="ts">
import {computed,ref,onBeforeUnmount,onMounted} from 'vue'
import transfer from './transfer.json'
import extended from './extended.json'
import unseen from './unseen.json'
import type {PathState} from '../path/usePath'
import PronunciationCoach from './speaking/PronunciationCoach.vue'
import WritingFeedback from './writing/WritingFeedback.vue'
import {wordCount} from './writing/coaching'

const {path,kind,number,textReady}=defineProps<{path:PathState;kind:string;number:number;textReady:boolean}>()
const emit=defineEmits<{practice:[item?:{skill:number;label:string}];save:[en:string,zh:string,source:string,sentence:string]}>()
const id='challenge/'+kind+'/'+number
const last=path.log.course?.[id]
const test=kind==='unseen'
const index=test?(number-1)*2+(last?.attempts||0)%2:number-1
const set=kind==='transfer'?transfer:test?unseen:extended
const item=set[index]
const mode=test?'陌生材料测评':kind==='transfer'?'换个场景':'连续精听'
const player=ref<HTMLAudioElement>()
const heard=ref(false),wrong=ref(''),passed=ref(false),failed=ref(false)
const helped=ref(!!path.log.assisted[id])
const done=ref(false),show=ref(false),spoken=ref(false),writing=ref(false)
const answer=ref(''),gap=ref(false),gapHint=ref(false)
const turn=(last?.attempts||0)+1
const draftId=id+'/draft/'+turn
const draft=ref(path.log.drafts?.[draftId]||'')
const previous=path.log.drafts?.[id+'/draft/'+(turn-1)]
const options=Math.random()>.5?[item.answer,item.other]:[item.other,item.answer]
const blank=item.text.replace(new RegExp(item.phrase,'i'),'______')
const normalize=(s:string)=>s.trim().toLowerCase().replace(/[’]/g,"'").replace(/[.!?,]/g,'').replace(/\s+/g,' ')
const canFinish=computed(()=>spoken.value && writing.value && wordCount(draft.value)>=2)
const link='#'+id
const coach=ref<InstanceType<typeof PronunciationCoach>>()
function assist(reason:string){
  helped.value=true
  path.saveCourse(id,'hint')
  path.difficulty(id,item.title,link,reason,item.phrase+' · '+item.meaning)
}
function choose(option:string){
  if(option!==item.answer){wrong.value=option;assist('关键信息');return}
  passed.value=true
}
function check(){
  if(normalize(answer.value)===normalize(item.phrase)){gap.value=true;return}
  gapHint.value=true
  assist('搭配与拼写')
}
function finish(){
  if(!canFinish.value || !path.saveCourse(id,helped.value?'helped':'transfer'))return
  if(!helped.value)path.resolve(id)
  done.value=true
  player.value?.pause()
  emit('practice')
}
function hide(){if(document.hidden)player.value?.pause()}
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{document.removeEventListener('visibilitychange',hide);player.value?.pause()})
emit('practice',{skill:0,label:mode+' · '+item.title})
</script>
<template>
<div class="challenge stack">
  <div class="actions"><a href="#home">← 今日学习</a><a href="#stats">我的薄弱点</a><a v-if="test" :href="'#evaluate/'+number">四项报告</a></div>
  <section class="panel stack">
    <small>{{mode}}　/　第 {{number}} {{test?'站':'课'}}　·　第 {{turn}} 次练习</small>
    <h2>{{item.title}}</h2>
    <template v-if="done">
      <h3>{{helped?'借助提示完成':'听辨与搭配独立完成'}} · 表达由你自评</h3>
      <p>{{path.log.course?.[id]?.due?'下次复习 '+path.log.course[id].due:'本轮复习完成'}}。{{test?'下次会切换另一套录音。':'下次试着换掉一个细节。'}}</p>
      <p v-if="previous">上次作品　{{previous}}</p><p>本次作品　{{draft}}</p>
      <a class="button-link" :href="path.journey.next?.link || '#stats'">{{path.journey.next?.title || '查看学习记录'}} →</a>
    </template>
    <template v-else>
      <b>01　不看原文，听清关键信息</b>
      <audio ref="player" :src="'/assets/transfer/'+kind+'-'+(index+1)+'.mp3'" controls preload="metadata" @ended="heard=true" @error="failed=true" @play="coach?.pause()"/>
      <small>本地合成示范 · 英式与美式交替。{{test?'首次与复测使用不同材料。':'听完再回答。'}}</small>
      <p v-if="failed" role="alert">无法加载示范，请刷新重试。</p>
      <h3>{{item.ask}}</h3>
      <div class="actions"><button v-for="opt in options" :key="opt" class="secondary" :disabled="!heard||passed||wrong===opt" @click="choose(opt)">{{opt}}</button></div>
      <p v-if="wrong && !passed" role="alert">再听一次，注意前后信息有什么变化。</p>
      <template v-if="passed">
        <b>02　把听到的搭配补完整</b>
        <p lang="en">{{gap?item.text:blank}}</p>
        <form v-if="!gap" @submit.prevent="check" class="actions">
          <input v-model="answer" aria-label="搭配填空" placeholder="填入听到的英文" autocomplete="off">
          <button :disabled="!answer.trim()">核对搭配</button>
          <button class="plain" type="button" @click="gapHint=true;assist('搭配与拼写')">需要提示</button>
        </form>
        <p v-if="gapHint||gap">{{item.phrase}} · {{item.meaning}} <button class="plain" @click="emit('save',item.phrase,item.meaning,item.title,item.text)">收藏原句</button></p>
        <template v-if="gap">
          <b>03　合上示范，换成自己的说法</b>
          <h3>{{item.task}}</h3>
          <PronunciationCoach ref="coach" @stop="player?.pause()"/>
          <label><input v-model="spoken" type="checkbox"> 我已开口回应并说清关键信息（自评）</label>
          <b>04　写下刚才的意思</b>
          <textarea rows="3" v-model="draft" aria-label="本次表达" :placeholder="test?'独立写下回答':'写一句话，换个细节也可以'" @input="path.saveCourse(draftId,'draft',draft)"/>
          <button v-if="!show" class="secondary" @click="show=true;assist('表达需要提示')">看参考表达</button>
          <p v-if="show" lang="en">{{item.example}}</p>
          <details v-if="path.log.drafts?.[id+'/feedback']">
            <summary>回看最近一次批改</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere">{{path.log.drafts[id+'/feedback']}}</p>
          </details>
          <WritingFeedback @feedback="path.saveCourse(id+'/feedback','draft',$event)" :draft="draft" :text-ready="textReady" :context="item.task" @hint="assist('写作修改')"/>
          <label><input v-model="writing" type="checkbox"> 我已核对内容和表达（自评）</label>
          <button :disabled="!canFinish||coach?.recording" @click="finish">记录听辨结果与表达自评</button>
        </template>
      </template>
    </template>
  </section>
</div>
</template>
<style scoped>
.challenge{max-width:800px;margin:auto;overflow-wrap:anywhere}
.challenge audio{width:100%}
.challenge p[lang=en]{font-size:19px;line-height:1.85}
.challenge label{display:flex;align-items:center;gap:10px}
.challenge input[type=checkbox]{width:20px;height:20px;flex:none}
.challenge .actions input{flex:1;min-width:125px}
</style>
