<script setup lang="ts">
import {computed,ref} from 'vue'
import {api,type Video} from '../../api'
import {useRecording} from '../sounds/useRecording'
import ScenePlayer from './ScenePlayer.vue'
import {courseSteps} from './progress'
import type {PathState} from './usePath'

const {path,videos,id,step}=defineProps<{path:PathState;videos:Video[];id:string;step?:string}>()
const emit=defineEmits<{practice:[item?:{skill:number;label:string}]}>()
const items=path.course.items
const position=items.findIndex(item=>item.unit.id===id)
const item=items[position] || items[0]
const {unit}=item
const {level}=unit
const task=item.tasks[Number(step)] || item.next || item.tasks[0]
const stage=task.index
const done=ref(false)
const supported=ref(!!path.log.assisted[task.id])
const next=items[position+1]
const lastOfLevel=next?.unit.level.code!==level.code
if(position<0)location.replace('#home')
emit('practice',{skill:[0,4,1,2,3][stage],label:level.code+' · '+unit.title+' · '+task.name})
function assist(){
  if(!supported.value)path.saveCourse(task.id,'hint')
  supported.value=true
}
function finish(){
  const textOnly=stage===0 && !heard.value
  if(!path.saveCourse(task.id,textOnly?'text':supported.value?'helped':stage===2 || stage===4?'self':'pass'))return
  emit('practice')
  if(stage<4 && !task.retry)location.hash=item.tasks[stage+1].link
  else{done.value=true;window.scrollTo(0,0)}
}

const slow=ref(false),heard=ref(false),failed=ref(false),guide=ref(false)
const clip={video:unit.video,line:{start:unit.start,end:unit.end,en:unit.guide,zh:'',tip:''},lines:[]}
const playable=computed(()=>!failed.value && videos.some(v=>v.id===unit.video && v.duration>=unit.end))
const retellKey='retell/'+unit.id
const retelling=ref(!!path.log.difficulties?.[retellKey]?.due)
const longHeard=ref(false),longFailed=ref(false)
const shortPlayer=ref<InstanceType<typeof ScenePlayer>>(),longPlayer=ref<InstanceType<typeof ScenePlayer>>()
const summary=ref(path.log.drafts?.[retellKey] || '')
const minutes=level.code==='C1'?3:level.code==='B2'?2:1
const longer=computed(()=>({...clip,line:{...clip.line,end:Math.min(
  (videos.find(v=>v.id===unit.video)?.duration || 0)-.1,unit.start+minutes*60)}}))
function toggleRetell(){
  shortPlayer.value?.stop()
  longPlayer.value?.stop()
  retelling.value=!retelling.value
}
const captions=ref('')
async function showGuide(){
  assist()
  guide.value=true
  try{
    const data=await api<Video>('video/'+unit.video)
    captions.value=(data.subtitle || []).filter(([a,b])=>a<unit.end*1000 && b>unit.start*1000).map(c=>c[2]).join(' ')
  }catch{captions.value=''}
}

const hint=ref(false),prompt=ref(false),passed=ref(false),wrong=ref('')
const cursor=ref(0)
const word=computed(()=>unit.words[cursor.value])
const question=computed(()=>stage===0?unit.listen:stage===3?unit.read:
  [word.value[0],word.value[1],unit.words[(cursor.value+3)%unit.words.length][1]])
const options=computed(()=>{
  const choices=question.value.slice(1,3)
  return Math.random()<.5?choices:choices.reverse()
})
function answer(choice:string){
  if(choice===question.value[1]){passed.value=true;wrong.value='';return}
  assist()
  wrong.value=choice
}
function moreWords(){
  cursor.value++
  passed.value=false
}
const failure=ref(''),busy=ref(false)
const {recording,record,audio,recordedPlayer,resetRecording}=useRecording({
  busy,failure,isActive:()=>true,
  async act(action){
    busy.value=true;failure.value=''
    try{await action()}catch(e){failure.value=(e as Error).message}
    finally{busy.value=false}
  }
})
function reply(){
  resetRecording()
  if(cursor.value){finish();return}
  cursor.value=1
  hint.value=false
  prompt.value=false
}
const draft=ref(path.log.drafts?.[unit.id] || '')
const count=computed(()=>draft.value.match(/[a-z]+(?:['’-][a-z]+)*/gi)?.length || 0)
const checked=ref(false)
function saveDraft(){
  checked.value=false
  path.saveCourse(unit.id,'draft',draft.value)
}
</script>
<template>
<div v-if="position>=0" class="course">
  <header>
    <a href="#clips">← 视频专题 · {{level.code}} {{level.name}}</a>
    <a :href="'#words/'+level.code">{{level.deck}}词卡 →</a>
  </header>
  <h2>{{unit.checkpoint?'综合练习 · ':''}}{{unit.title}}</h2>
  <nav aria-label="主题进度">
    <a v-for="t in item.tasks" :key="t.id" :href="t.link" :aria-current="t.index===stage?'step':undefined">
      <small>{{path.log.course?.[t.id]?.textOnly?'待补听':path.log.course?.[t.id]?'✓':t.index+1}}</small>{{t.name}}
    </a>
  </nav>
  <section class="panel stack">
    <template v-if="done">
      <h2>{{task.retry?'复习完成':unit.title+' · 写作完成'}}</h2>
      <p>本主题已完成 {{path.course.items[position].count}} / 5 项。使用提示的练习明天再试一次。</p>
      <template v-if="lastOfLevel && !task.retry && !path.course.items[position].next">
        <p>这次综合练习中，独立完成 {{path.course.items[position].tasks.filter(t=>t.result?.independent).length}} / 5 项。口语和写作按自评记录。</p>
        <h3>{{level.code}} 自测 · 试试不用提示</h3>
        <p>{{level.challenge}}</p><a href="#videos">去视频库挑选新素材 →</a>
      </template>
      <a v-if="task.retry" class="start-btn" :href="path.journey.next?.link || '#home'">继续学习</a>
      <a v-else-if="path.course.items[position].next" class="start-btn" :href="path.course.items[position].next!.link">补完本主题</a>
      <a v-else-if="next" class="start-btn" :href="(next.next || next.tasks[0]).link">{{next.unit.level.code}} · {{next.unit.title}} →</a>
      <a v-else href="#home" class="start-btn">回到学习路线</a>
    </template>
    <template v-else-if="stage===2">
      <small>对话 {{cursor+1}} / 2 · 先自己回答，再对照示范</small>
      <h3 lang="en">{{unit.speak[cursor*2]}}</h3>
      <button v-if="!prompt" class="plain" @click="prompt=true;assist()">看问题中文和表达提示</button>
      <div v-else class="support"><b>{{unit.help[cursor]}}</b><p>{{unit.help[2]}}</p></div>
      <div class="actions">
        <button class="secondary" :disabled="busy" @click="record">{{recording?'停止录音':'录音自听'}}</button>
        <audio v-if="audio" ref="recordedPlayer" controls :src="audio"/>
        <button v-if="!hint" class="plain" @click="hint=true;assist()">看示范回答</button>
      </div>
      <p v-if="failure" role="alert">{{failure}}</p>
      <p v-if="hint" class="excerpt" lang="en">{{unit.speak[cursor*2+1]}}</p>
      <small>口语自评 · 检查自己有没有回答对方的问题。录音可选，仅在本轮回听。</small>
      <button :disabled="recording || busy" @click="reply">{{cursor?'我已回答，进入阅读':'我已回答，继续追问'}}</button>
    </template>
    <template v-else-if="stage===4">
      <h3>{{unit.write[0]}}</h3>
      <textarea v-model="draft" rows="6" lang="en" aria-label="英文写作" placeholder="在这里用英文写下你的回答…" @input="saveDraft"/>
      <small>本机草稿 · {{count}} 词，至少 {{level.min}} 词。系统只统计词数，请自行检查内容。</small>
      <button v-if="!hint" class="secondary" @click="hint=true;assist()">查看参考写法</button>
      <p v-else class="excerpt" lang="en">{{unit.write[1]}}</p>
      <label class="confirm"><input v-model="checked" type="checkbox">我已回应题目，并检查了拼写和句子是否完整</label>
      <button :disabled="count<level.min || !checked" @click="finish">保存并完成写作</button>
    </template>
    <template v-else>
      <template v-if="stage===0">
        <h3>{{question[0]}}</h3>
        <template v-if="playable">
          <small v-if="unit.checkpoint">先不看画面，听完新片段再回答。</small>
          <template v-if="['B1','B2','C1'].includes(level.code) && longer.line.end>unit.start+45">
            <button class="plain" @click="toggleRetell">{{retelling?'收起长段复述':'挑战原声盲听与复述 · 约 '+minutes+' 分钟'}}</button>
            <div v-if="retelling" class="stack support">
              <p>先不看字幕，听完用自己的话说出主旨、两个细节{{minutes>1?'和说话人的立场':''}}。</p>
              <ScenePlayer v-if="!longFailed" ref="longPlayer" :clip="longer" blind :disabled="recording" @play="shortPlayer?.stop()" @heard="longHeard=true" @failed="longFailed=true"/>
              <p v-else role="alert">当前视频无法播放，请检查本机素材。</p>
              <div v-if="longHeard" class="stack">
                <div class="actions">
                  <button class="secondary" :disabled="busy && !recording" @click="longPlayer?.stop();record()">{{recording?'停止录音':'录一段 30 秒口述'}}</button>
                  <audio v-if="audio" ref="recordedPlayer" controls :src="audio"/>
                </div>
                <p v-if="failure" role="alert">{{failure}}</p>
                <textarea v-model="summary" lang="en" aria-label="长段复述" rows="3" placeholder="写下你刚才说的内容，明天再试一次…" @input="path.saveCourse(retellKey,'draft',summary)"/>
                <small>只保存文字，录音留在本页。重听核对事实后自评。</small>
                <div class="actions">
                  <button :disabled="recording" @click="path.difficulty(retellKey,unit.title,'#course/'+unit.id+'/0','原声复述',summary)">明天再练</button>
                  <button v-if="path.log.difficulties?.[retellKey]?.due" class="plain" :disabled="recording" @click="path.resolve(retellKey)">已安排 · 我已能独立复述</button>
                </div>
              </div>
            </div>
          </template>
          <ScenePlayer ref="shortPlayer" :disabled="recording" @play="longPlayer?.stop()" :clip="clip" :blind="unit.checkpoint && !guide" :slow="slow" @heard="heard=true" @failed="failed=true"/>
          <div class="actions">
            <button class="secondary" :aria-pressed="slow" @click="slow=!slow;if(slow)assist()">{{slow?'恢复原速':'慢速 0.75×'}}</button>
            <button v-if="!guide" class="plain" @click="showGuide">查看英文提示</button>
            <a :href="'#video/'+unit.video+'/'+unit.start">打开完整视频 →</a>
          </div>
          <small v-if="!heard">先播放完整片段，再选答案。</small>
        </template>
        <small v-else>本机没有可播放的片段。请根据英文导读作答，本次只记录导读。</small>
        <p v-if="guide || !playable" class="excerpt" lang="en">{{captions || unit.guide}}</p>
      </template>
      <template v-else-if="stage===1">
        <small>{{unit.checkpoint?'回忆本级词汇':'选出词义'}} · {{cursor+1}} / {{unit.words.length}}</small>
        <h2 lang="en">{{word[0]}}</h2>
      </template>
      <template v-else>
        <small>读下面的新情境，根据短文作答。</small>
        <p class="excerpt" lang="en">{{unit.en}}</p>
        <button v-if="!hint" class="plain" @click="hint=true;assist()">查看中文</button>
        <p v-else>{{unit.zh}}</p>
        <h3>{{question[0]}}</h3>
      </template>
      <div class="answers">
        <button v-for="choice in options" :key="choice" class="secondary" :class="{correct:passed && choice===question[1],wrong:choice===wrong}"
          :disabled="passed || (stage===0 && playable && !heard)" @click="answer(choice)">{{choice}}</button>
      </div>
      <p v-if="wrong" role="alert">再试一次。{{stage===1?word[0]+' 的意思是「'+word[1]+'」。':question[3]}}</p>
      <template v-if="passed">
        <p role="status">答对了。{{stage===1?word.join(' · '):question[3]}}</p>
        <button v-if="stage===1 && cursor<unit.words.length-1" @click="moreWords">下一个词</button>
        <button v-else @click="finish">{{task.retry?'完成复习':'继续'+courseSteps[stage+1]}}</button>
      </template>
    </template>
  </section>
  <p v-if="!done && supported" class="note">本次已使用帮助，下次可以试着独立完成。</p>
</div>
</template>
<style scoped>
.course{max-width:770px;margin:8px auto 52px;overflow-wrap:anywhere}
header,nav,.confirm{display:flex;align-items:center;gap:10px}
header{justify-content:space-between;font-size:14px;margin-bottom:16px}
a{text-decoration:none;font-weight:600}
nav{margin:18px 0;gap:6px}
nav a{flex:1;background:#eaf3ed;color:#366859;border-radius:12px;text-align:center;padding:10px 0;font-size:14px}
nav small{margin-right:7px;color:inherit}
nav [aria-current]{background:#12664e;color:white}
.panel{padding:clamp(15px,3vw,30px);gap:18px}
.support{padding:14px;border-radius:12px;background:#f1f8f6;line-height:1.7}
.excerpt{background:#f1f8f6;border-radius:15px;padding:16px;font-size:19px;line-height:1.8}
.answers{display:grid;gap:10px;grid-template-columns:1fr 1fr}
.answers button{height:auto;min-height:52px;white-space:normal}
.answers .correct{opacity:1;background:#dbf5e5;color:#056443}
.answers .wrong{background:#fff1d9;color:#784611}
.confirm input{width:18px;flex:none}
textarea{line-height:1.6;font-size:18px}
audio{max-width:100%;min-width:0}
.note{font-size:14px;margin-top:15px}
@media(max-width:570px){nav small{display:block;margin:0}nav a{font-size:12px}nav{gap:3px}.answers{grid-template-columns:1fr}header{font-size:12px}.excerpt{font-size:17px;padding:12px}}
</style>
