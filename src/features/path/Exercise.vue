<script setup lang="ts">
import {computed,onBeforeUnmount,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import {useRecording} from '../sounds/useRecording'
import {checkWriting} from './progress'
import type {Topic} from './units'
import WordTiles from './WordTiles.vue'

const props=defineProps<{topic:Topic;skill:number;assisted:boolean;last:boolean}>()
const emit=defineEmits<{next:[independent:boolean];hint:[];save:[en:string,zh:string,source:string,sentence?:string]}>()
const {topic,skill}=props
const {read,write}=topic
const tiles=ref(false)
const target=skill===1?topic.speak[1]:Math.floor(Math.random()*2)
const reverse=Math.random()<.5
const options=computed(()=>{
  const items=skill===0?topic.models.map(m=>m[1]):read.slice(2,4)
  if(reverse)items.reverse()
  return items
})
const correct=computed(()=>skill===0?model.value[1]:read[2])
const failure=ref('')
const busy=ref(false)
const playing=ref('')
const heard=ref(false)
const slow=ref(false)
const hint=ref(false)
const passed=ref(false)
const mistake=ref('')
const answer=ref('')
const supported=ref(props.assisted)
const compare=ref(false)
const model=computed(()=>topic.models[target])
const player=new Audio()
player.onended=()=>{
  if(playing.value===topic.id+'-'+target)heard.value=true
  playing.value=''
}
function stop(){
  player.pause()
  playing.value=''
}
function listen(file:string){
  recordedPlayer.value?.pause()
  if(playing.value===file){stop();return}
  failure.value=''
  playing.value=file
  player.src='/assets/path/'+file+'.mp3'
  player.playbackRate=slow.value ? .75 : 1
  void player.play().catch(e=>{
    if(playing.value===file && e.name!=='AbortError'){
      stop()
      failure.value='音频播放失败，请刷新页面后再试。'
    }
  })
}
onBeforeUnmount(stop)
const {recording,record,audio,recordedPlayer}=useRecording({
  busy,failure,isActive:()=>true,
  async act(action){
    busy.value=true;failure.value=''
    try{await action()}catch(e){failure.value=(e as Error).message}
    finally{busy.value=false}
  }
})
function assist(){
  if(passed.value)return
  supported.value=true
  emit('hint')
}
function showHint(){
  assist()
  hint.value=true
}
function check(value:string){
  if(passed.value || !value.trim())return
  answer.value=value
  mistake.value=skill===3?checkWriting(value,write.slice(1)):
    value===correct.value?'':skill===0?'再听一遍，留意句子里最清楚的词。':'再读一遍，找出问题对应的那句话。'
  passed.value=!mistake.value
  if(!passed.value)assist()
}
</script>
<template>
<div class="exercise">
  <template v-if="skill===-1">
    <h2>先认识这两句</h2>
    <p class="muted">点英文听示范，试着跟读。下一步会隐藏文字，让你凭声音判断意思。</p>
    <div v-for="([en,zh],i) in topic.models" :key="en" class="example">
      <button class="model" @click="listen(topic.id+'-'+i)" :aria-pressed="playing===topic.id+'-'+i">
        <Glyph name="sound"/><span><strong lang="en">{{en}}</strong><small>{{zh}}</small></span>
      </button>
      <button class="plain" :aria-label="'收藏 '+en" @click="stop();emit('save',en,zh,topic.title)"><Glyph name="save"/></button>
    </div>
    <p class="tip">{{topic.tip}}</p>
    <details v-if="topic.id==='hello'">
      <summary>不熟悉字母？先听一听 A 到 Z</summary>
      <p>每组是同一个字母的大写和小写。点按听 “Letter A” 这样的字母名。字母在单词中的读音可能不同。</p>
      <div class="letters">
        <button v-for="l in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'" :key="l" class="secondary" :aria-pressed="playing===l" @click="listen(l)">{{l}}{{l.toLowerCase()}}</button>
      </div>
      <p>找出 H、e、l、l、o，连起来就是 Hello。<a href="#sounds">去听真人音标</a></p>
    </details>
  </template>
  <template v-if="skill===0">
    <h2>听到的是哪一句？</h2>
    <button class="listen" @click="listen(topic.id+'-'+target)"><Glyph name="sound"/>{{playing?'停止播放':heard?'再听一遍':'播放英语'}}</button>
    <p lang="en" v-if="hint || passed" class="passage">{{model[0]}}</p>
  </template>
  <template v-if="skill===1">
    <h2>{{topic.speak[0]}}</h2>
    <p class="muted">先不看英文说一遍。可以直接开口，也可以录下来对比。录音仅在本题回放。</p>
    <div class="controls">
      <button class="secondary" :disabled="busy" @click="stop();record()"><Glyph name="mic"/>{{recording?'停止录音':audio?'重新录音':'开始录音'}}</button>
      <button v-if="!compare && !hint" :disabled="recording || busy" @click="compare=true">说好了，对照示范</button>
    </div>
    <audio v-if="audio && !recording" ref="recordedPlayer" controls :src="audio" aria-label="回听我的录音" @play="stop()"/>
    <template v-if="compare || hint">
      <button class="model" :disabled="recording || busy" @click="listen(topic.id+'-'+target)"><Glyph name="sound"/><strong lang="en">{{model[0]}}</strong></button>
      <p class="tip">{{topic.tip}}</p>
      <p>听完后再说一次。对比关键词和语调，给自己做个判断。</p>
      <div class="controls">
        <button :disabled="busy || recording || !heard" @click="emit('next',!supported)">{{supported?'跟读完成':'我能独立说出'}}</button>
        <button v-if="!supported" class="secondary" :disabled="busy || recording || !heard" @click="emit('next',false)">还需要示范</button>
      </div>
    </template>
  </template>
  <template v-if="skill===2">
    <h2>{{read[1]}}</h2>
    <p class="passage" lang="en">{{read[0]}}</p>
    <p v-if="hint && !passed" class="tip">{{read[4]}}</p>
  </template>
  <div v-if="skill===0 || skill===2" class="choices">
    <button v-for="(choice,i) in options" :key="choice" class="secondary" :disabled="passed || (skill===0 && !heard)"
      :class="{chosen:answer===choice,wrong:answer===choice && !passed}" @click="check(choice)">
      <b>{{'ABC'[i]}}</b>{{choice}}
    </button>
  </div>
  <template v-if="skill===3">
    <h2>{{write[0]}}</h2>
    <button v-if="!tiles && !passed" class="secondary" @click="tiles=true;assist()">{{write[1].includes(' ')?'用单词拼句':'用字母拼写'}}</button>
    <WordTiles v-if="tiles && !passed" :sentence="write[1]" @change="answer=$event;mistake=''"/>
    <form @submit.prevent="check(answer)">
      <input v-model="answer" lang="en" type="text" aria-label="英文答案" placeholder="在这里输入英文" autocomplete="off" autocorrect="off" :spellcheck="false" :readonly="passed" @input="mistake='';tiles=false">
      <button v-if="!passed" :disabled="!answer.trim()">检查答案</button>
    </form>
    <small>按指定句式练习。大小写和句末标点不影响通过，完成后对照规范写法。</small>
    <p v-if="hint && !passed" class="tip">参考写法　<span lang="en">{{write[1]}}</span><br>{{topic.tip}}</p>
  </template>
  <p v-if="mistake" class="error" role="alert">{{mistake}}</p>
  <p v-if="failure" class="error" role="alert">{{failure}}</p>
  <div v-if="passed" class="feedback" role="status">
    <strong><Glyph name="tick"/> {{supported?'订正完成':'答对了'}}</strong>
    <p>{{skill===0?model.join('　'):skill===2?read[4]:'参考写法　'+write[1]}}</p>
  </div>
  <div class="foot">
    <div>
      <template v-if="skill<=1">
        <button class="secondary" :aria-pressed="slow" @click="slow=!slow;player.playbackRate=slow ? .75 : 1">慢速 0.75×</button>
        <small>示范句 · 合成美音</small>
      </template>
      <button v-if="skill>=0 && !passed && !hint && !compare" class="plain" :disabled="busy || recording" @click="showHint">{{['看原文','先看示范','看解析','看参考写法'][skill]}}</button>
    </div>
    <button v-if="passed || skill===-1" class="start-btn" @click="emit('next',!supported)">{{skill===-1?'开始听力':last?'查看小结':'继续'}} <Glyph name="next"/></button>
  </div>
</div>
</template>
<style scoped>
.exercise{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;font-size:16px}
h2{font-size:clamp(20px,2vw,26px);text-wrap:pretty}
button{gap:8px;min-height:44px}
.example,.controls,.foot,.foot>div,.choices button,form{display:flex;align-items:center;gap:12px}
.example,.model,.passage{border-radius:15px;background:#f2f8f6}
.example{padding-right:10px}
.model,.choices button{justify-content:flex-start;text-align:left;color:var(--ink);padding:16px;gap:16px}
.model{flex:1;font-weight:500}
.model:hover,.example:hover{background:#e7f7ef;filter:none}
.model svg{font-size:22px;color:#078457}
.model small{display:block;font-size:15px;margin-top:4px}
[lang=en],.passage{font-size:clamp(20px,2.3vw,26px);overflow-wrap:anywhere}
.passage{padding:20px;white-space:pre-line;font-weight:600;line-height:1.8}
.tip,.feedback{border-radius:12px;background:#fff8e8;color:#735420;padding:16px 18px;font-size:15px}
summary{color:#09704e;font-weight:600;cursor:pointer}
details p{margin:12px 0;font-size:14px}
.letters{display:grid;grid-template-columns:repeat(auto-fit,minmax(55px,1fr));gap:6px}
.listen{padding:32px;background:#e2f3ff;color:#1f60ae;gap:12px;font-size:18px;border-radius:16px}
.listen svg{width:32px;height:32px}
.controls,.foot,.foot>div{flex-wrap:wrap}
.choices{display:grid;gap:10px}
.choices button{font-size:16px;border-radius:12px}
.choices b{border-radius:8px;background:#f0f4f3;padding:4px 10px}
.choices .chosen,.feedback{background:#e7f9ee;border-color:#24af77;color:#086645;opacity:1}
.error,.choices .wrong{color:#9e4216;background:#fff4e7;border-color:#f0b789}
.error{padding:10px 15px;border-radius:10px;font-size:14px}
form input[type=text]{font-size:20px;padding:13px;background:#fafcfc}
form button{flex:none}
.foot{justify-content:space-between;border-top:1px solid var(--line);padding-top:18px}
.foot>div:empty{display:none}
.foot .start-btn{margin-left:auto}
@media(max-width:540px){
  .exercise{gap:14px;font-size:15px}
  .foot .start-btn{width:100%}
  form{display:grid;grid-template-columns:minmax(0,1fr)}
  .foot>div{gap:6px}
  .model,.passage,.choices button{padding:13px;gap:9px}
}
</style>
