<script lang="ts">
// One new listening contrast per lesson. Either word can be the target.
export const contrasts=[
  ['hat','帽子','hit','击打','hat 中间是 /æ/，hit 的 /ɪ/ 开口更小。'],
  ['fin','鱼鳍','fan','风扇','听 f 和 n 之间的音。fin 读 /ɪ/，fan 读 /æ/。'],
  ['pet','宠物','pit','坑','pet 中间是 /e/，pit 是更短促的 /ɪ/。'],
  ['top','顶部','tap','水龙头','top 中间的 /ɒ/ 嘴唇略圆，tap 的 /æ/ 嘴张得更开。'],
  ['nut','坚果','not','不','nut 的 /ʌ/ 嘴唇放松，not 的 /ɒ/ 嘴唇略圆。'],
  ['cash','现金','catch','接住','cash 结尾是 /ʃ/，catch 的 /tʃ/ 会先挡住气流再放开。'],
  ['chair','椅子','share','分享','留意辅音开头。chair 是 /tʃ/，share 是 /ʃ/，两个词后半段的读音相同。'],
  ['thank','感谢','tank','水箱','thank 开头的 /θ/ 有气流从牙缝通过，tank 直接以 /t/ 开头。'],
  ['king','国王','kin','亲属','king 的 /ŋ/ 用舌根发音，kin 的 /n/ 用舌尖发音。'],
  ['slip','滑倒','lip','嘴唇','slip 开头多了一个 /s/，它和 /l/ 之间没有元音。'],
  ['rate','比率','rat','老鼠','rate 末尾有不出声的 e，前面的 a 读 /eɪ/。rat 的 a 读 /æ/。'],
  ['kite','风筝','kit','成套工具','kite 的 i 读 /aɪ/，kit 的 i 读短音 /ɪ/。'],
  ['hope','希望','hop','单脚跳','hope 的 o 读 /əʊ/，hop 的 o 读短音 /ɒ/。'],
  ['feet','双脚','fit','合身','feet 的 ee 读长音 /iː/，fit 的 i 读短音 /ɪ/。'],
  ['wait','等待','wet','湿的','wait 的 ai 读 /eɪ/，有滑动感。wet 的 e 读短音 /e/。'],
  ['pool','泳池','pull','拉','pool 的 oo 读长音 /uː/，pull 的 u 读短音 /ʊ/。'],
  ['dark','黑暗的','dock','码头','这里按英音区分。dark 的 ar 读 /ɑː/，dock 的 o 读 /ɒ/。'],
  ['down','向下','dawn','黎明','down 的 ow 从开口滑向圆唇，读 /aʊ/。dawn 的 aw 读 /ɔː/。']
]
</script>
<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import type {PathState} from '../path/usePath'
import {wordAudio} from '../vocabulary/wordAudio'

const {path,number}=defineProps<{path:PathState;number?:string}>()
const lessons=computed(()=>path.journey.spelling)
const list=lessons.value
const lesson=list[Number(number)-1] || list.find(item=>item.retry) || list.find(item=>!item.result) || list[0]
const index=list.indexOf(lesson)
const {words,id}=lesson
const [a,zhA,b,zhB,explanation]=contrasts[index]
const pair=[{term:a,zh:zhA},{term:b,zh:zhB}]
function shuffle<T>(items:T[]){
  const order=[...items]
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[order[i],order[j]]=[order[j],order[i]]
  }
  return order
}
const [listen,spell]=shuffle(words)
const extra=words.flatMap(w=>w.chunks).find(c=>!spell.chunks.includes(c))!
const tiles=shuffle([...spell.chunks,extra])
if(tiles.slice(0,-1).join('')===spell.term)tiles.reverse()
const quiz=[listen,spell,shuffle(pair)[0]]
const choices=[shuffle(words),[],shuffle(pair)]
const step=ref(0)
const studying=computed(()=>step.value<words.length)
const example=computed(()=>words[step.value])
const round=computed(()=>step.value-words.length)
const target=computed(()=>quiz[round.value])
const heard=ref(false),hint=ref(false),correct=ref(false),done=ref(false)
const assisted=ref(!!path.log.assisted[id])
const picked=ref<string[]>([]),wrong=ref('')
const player=ref<HTMLAudioElement>()
const active=ref(''),silent=ref(false),error=ref('')
let request:AbortController|undefined
let url=''
function stop(){
  request?.abort()
  const audio=player.value
  if(audio){
    audio.pause()
    audio.onended=audio.onerror=null
  }
  if(url)URL.revokeObjectURL(url)
  url=''
  active.value=''
}
function play(mode:'blend'|'sound'|'word'|'test'|'compare',part=0,term=''){
  stop()
  error.value=''
  silent.value=false
  const audio=player.value!
  request=new AbortController()
  const {signal}=request
  const word=example.value
  function fail(){
    if(signal.aborted)return
    stop()
    error.value='本地发音未能播放，请重新点一次播放。'
  }
  async function run(i:number){
    if(signal.aborted)return
    const ipa=mode==='sound' || mode==='blend'?word.sounds[i]:undefined
    if(ipa==='_'){
      silent.value=true
      if(mode==='blend')void run(i+1)
      return
    }
    try{
      if(ipa){
        active.value=String(i)
        audio.src='/assets/sounds/GB/phonemes/'+ipa+'.mp3'
      }else{
        const name=term || (mode==='test'?target.value.term:word.term)
        active.value=name
        const blob=await wordAudio(name,signal)
        if(signal.aborted)return
        if(!blob){fail();return}
        url=URL.createObjectURL(blob)
        audio.src=url
      }
      audio.onerror=fail
      audio.onended=()=>{
        if(signal.aborted)return
        if(ipa && mode==='blend'){void run(i+1);return}
        if(mode==='blend' || mode==='test')heard.value=true
        stop()
      }
      await audio.play()
    }catch{fail()}
  }
  void run(part)
}
function hide(){if(document.hidden)stop()}
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{stop();document.removeEventListener('visibilitychange',hide)})

function advance(){
  stop()
  step.value++
  heard.value=silent.value=correct.value=hint.value=false
  picked.value=[]
  wrong.value=error.value=''
}
function help(){
  if(!assisted.value)path.saveCourse(id,'hint')
  assisted.value=true
}
function finish(){
  assisted.value ||= !!path.log.assisted[id]
  done.value=path.saveCourse(id,assisted.value?'helped':'pass')
  if(!done.value)error.value='未能保存进度，请检查浏览器存储后重试。'
}
function check(answer:string){
  if(!heard.value || correct.value)return
  stop()
  error.value=''
  if(answer!==target.value.term){
    help()
    if(round.value===1){
      const i=spell.chunks.findIndex((c,k)=>picked.value[k]!==c)
      wrong.value='从第 '+(i+1)+' 块再试一次。'+(spell.sounds[i]==='_'?'词尾的 e 虽然不出声，拼写时要保留。':'这里听到的是 /'+spell.sounds[i]+'/。')
      picked.value.length=i
    }else if(round.value===2)wrong.value=explanation
    else{
      const other=words.find(w=>w.term===answer)!
      const i=listen.sounds.findIndex((s,j)=>s!==other.sounds[j])
      wrong.value='再听一遍。留意第 '+(i+1)+' 个音 /'+listen.sounds[i]+'/。'
    }
    return
  }
  wrong.value=''
  correct.value=true
  if(round.value===2)finish()
}
function selectLesson(event:Event){location.hash=(event.target as HTMLSelectElement).value}
</script>
<template>
<div class="phonics">
  <audio ref="player"/>
  <div class="work">
    <header>
      <span>自然拼读　/　第 {{index+1}} 课</span>
      <h2>{{lesson.title}}</h2>
      <p>{{lesson.note}}</p>
    </header>
    <select aria-label="选择拼读课" :value="lesson.link" @change="selectLesson">
      <option v-for="(item,i) in lessons" :key="item.id" :value="item.link">{{i+1}}　{{item.title}}{{item.result?'　✓':''}}</option>
    </select>
    <section class="sheet">
      <div class="steps">
        <span v-for="(name,i) in ['学拼读','听单词','拼单词','辨新词']" :key="name"
          :class="{reached:done || (studying?0:round+1)>=i}">{{i+1}}　{{name}}</span>
      </div>
      <template v-if="studying">
        <div class="line"><h3>点字母听发音</h3><small>例词 {{step+1}} / {{words.length}}</small></div>
        <div class="model">
          <div class="chunks">
            <button v-for="(chunk,i) in example.chunks" :key="i" :class="{playing:active===String(i),mute:example.sounds[i]==='_'}" @click="play('sound',i)">
              <strong lang="en">{{chunk}}</strong>
              <span>{{example.sounds[i]==='_'?'不发音':'/'+example.sounds[i]+'/'}}</span>
            </button>
          </div>
          <button class="whole" :class="{playing:active===example.term}" @click="play('word')">
            <Glyph name="sound"/><strong lang="en">{{example.term}}</strong>{{example.zh}}
          </button>
        </div>
        <p class="note" aria-live="polite">{{silent?'这个 e 不单独发音，写单词时别漏掉它。':heard?'试着把这些音一口气读出来，再点整词对照。':'按下面的按钮，跟着亮起的字母读。最后听完整单词。'}}</p>
        <div class="line">
          <button class="blend" :class="{secondary:heard}" @click="active?stop():play('blend')"><Glyph name="sound"/>{{active?'停止播放':heard?'再拼读一次':'分音再连读'}}</button>
          <button v-if="heard" class="advance" @click="advance">{{step===words.length-1?'开始自测':'下一个词'}} <Glyph name="next"/></button>
        </div>
      </template>
      <template v-else>
        <h3>{{['听到的是哪个单词？','换一个词，听音拼一拼','用刚学的规律，听辨相近的词'][round]}}</h3>
        <div class="line">
          <button class="listen" @click="active?stop():play('test')"><Glyph name="sound"/>{{active?'停止播放':heard?'再听一次':'播放单词'}}</button>
          <button v-if="!correct && !hint" class="plain" @click="hint=true;help()">看提示</button>
        </div>
        <p v-if="hint && !correct" class="hint">提示　<b lang="en">{{round===1?spell.chunks.join(' · '):target.term}}</b>　{{target.zh}}</p>
        <div v-if="round!==1" class="choices">
          <button v-for="item in choices[round]" :key="item.term" class="secondary" lang="en" :class="{right:correct && item.term===target.term}" :disabled="!heard || correct" @click="check(item.term)">{{item.term}}</button>
        </div>
        <template v-else>
          <p class="note">听完后按顺序选择字母块。有一块用不上。</p>
          <div class="slots" aria-live="polite"><b v-for="(_,i) in spell.chunks" lang="en" :key="i">{{picked[i] || '　'}}</b></div>
          <div class="tiles">
            <button v-for="tile in tiles" :key="tile" class="secondary" lang="en" :disabled="!heard || correct || picked.includes(tile) || picked.length===spell.chunks.length" @click="picked.push(tile);wrong=''">{{tile}}</button>
            <button v-if="!correct" class="plain" :disabled="!picked.length" @click="picked.pop();wrong=''">撤回</button>
          </div>
          <button v-if="!correct" :disabled="picked.length!==spell.chunks.length" @click="check(picked.join(''))">检查拼写</button>
        </template>
        <p v-if="wrong" role="alert">再试一次。{{wrong}}</p>
        <div v-if="correct" class="hint" role="status">
          <strong><Glyph name="tick"/> {{target.term}}　{{target.zh}}</strong>
          <p v-if="round===2">{{explanation}}</p>
          <p v-else>{{(round===0?listen:spell).chunks.join(' · ')}}　/{{(round===0?listen:spell).sounds.filter(s=>s!=='_').join('')}}/</p>
          <div v-if="round===2" class="tiles">
            <button v-for="item in pair" :key="item.term" class="secondary" @click="play('compare',0,item.term)"><Glyph name="sound"/>{{item.term}} {{item.zh}}</button>
          </div>
        </div>
        <button v-if="correct && round<2" class="advance" @click="advance">{{round===0?'开始拼词':'听辨新词'}} <Glyph name="next"/></button>
        <button v-if="correct && round===2 && !done" @click="finish">重新保存进度</button>
      </template>
      <p v-if="error" role="alert">{{error}}</p>
      <div v-if="done" class="recap">
        <h3>{{assisted?'借助提示完成了本课':'独立完成了三道自测'}}</h3>
        <a class="start-btn" :href="path.journey.next?.link || '#evaluate'">{{path.journey.next?'继续学习 · '+path.journey.next.title:'进入综合测评'}} <Glyph name="next"/></a>
        <a v-if="lessons[index+1] && lessons[index+1].link!==path.journey.next?.link" :href="lessons[index+1].link">继续拼读 · {{lessons[index+1].title}} →</a>
      </div>
      <small v-else>{{studying?'英式发音 · 单音为真人录音，整词为本地合成。':assisted?'本次已使用帮助，可以反复听，慢慢练。':'重复听不影响成绩。看提示或答错后会记录为借助帮助完成。'}}</small>
    </section>
  </div>
  <aside>
    <div class="line"><h3>拼读课程</h3><small>{{lessons.filter(t=>t.result).length}} / {{lessons.length}}</small></div>
    <a v-for="(item,i) in lessons" :key="item.id" :href="item.link" :aria-current="id===item.id?'step':undefined">
      <span>{{String(i+1).padStart(2,'0')}}</span>{{item.title}}
      <small v-if="item.result && !item.result.independent">再练</small>
      <Glyph v-else-if="item.result" name="tick"/>
    </a>
  </aside>
</div>
</template>
<style scoped>
.phonics{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,28%);gap:20px;align-items:start;max-width:1110px;margin:6px auto 42px;font-size:15px;overflow-wrap:anywhere}
.work,.sheet,.recap{display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
.sheet,aside{background:white;border:1px solid var(--line);border-radius:18px;padding:clamp(16px,2.5vw,28px)}
header span{color:#087552;font-size:14px;font-weight:650}
h2{font-size:clamp(22px,2.4vw,30px);margin:4px 0 8px}
header p,.note{color:#50635f}
button,.line,.steps,.chunks,.slots,.tiles,.choices,aside a{display:flex;align-items:center;gap:10px}
button{min-height:44px}
.line{flex-wrap:wrap;justify-content:space-between}
.sheet h3{font-size:clamp(18px,2vw,22px)}
.steps span{flex:1;padding-bottom:10px;font-size:14px;font-weight:600;color:#74827c;border-bottom:3px solid #edf3ef}
.steps .reached{color:#087552;border-color:#32b58a}
.model{padding:clamp(14px,3vw,30px);background:#edf8f3;border-radius:16px}
.chunks,.slots{justify-content:center}
.chunks button{flex:1;max-width:105px;min-width:0;flex-direction:column;gap:2px;background:#fff;border:1px solid #d8eade;border-radius:15px;box-shadow:0 3px #c9e4d7;padding:15px 0;color:#213d34}
.chunks strong{font-size:clamp(30px,4vw,42px);line-height:1.3}
.chunks span{font-size:18px;font-weight:500;color:#10734e}
.chunks .mute{background:transparent;box-shadow:none;border:1px dashed #88b5a1}
.mute span{font-size:12px;color:#536d62}
.whole{margin:20px auto 0;border-radius:30px;background:transparent;color:#126848;padding:6px 22px;font-size:16px}
.whole strong{font-size:24px;color:var(--ink)}
.model button:hover,.model .playing{background:#baf3d6;border-color:#39af81;filter:none}
.tiles{flex-wrap:wrap;gap:8px}
.tiles button[lang]{min-width:48px;padding:8px 12px;font-size:19px;box-shadow:0 2px #d9e7df}
.slots b{flex:1;text-align:center;max-width:84px;background:#f0f7f4;border-radius:9px;padding:8px 0;font-size:24px;border-bottom:3px solid #aacec1}
.choices button{flex:1;font-size:19px;padding:12px 6px}
.choices .right,.hint{background:#eaf9f0;color:#056143;opacity:1}
.hint,[role=alert]{padding:14px 17px;border-radius:12px}
.hint strong{font-size:18px}
.hint .tiles,.hint p{margin-top:8px}
[role=alert]{color:#924111;background:#fff4e3}
.advance{justify-self:end}
.recap{justify-items:start;border-top:1px solid var(--line);padding-top:18px;gap:14px}
.recap a{font-weight:600;text-decoration:none}
.recap .start-btn{white-space:normal;max-width:100%}
aside{padding:14px}
aside .line{border-bottom:1px solid var(--line);padding:4px 9px 13px;margin-bottom:8px}
aside a{padding:9px;color:#26463a;text-decoration:none;border-radius:10px;font-size:14px;font-weight:550}
aside a[aria-current],aside a:hover{background:#e0f6eb;color:#08734f}
aside a span{font-size:12px;color:#648176;font-variant-numeric:tabular-nums}
aside a svg,aside a small{margin-left:auto;color:#08734f;flex:none}
.work select{display:none}
@media(max-width:920px){
  .phonics{grid-template-columns:minmax(0,1fr);max-width:760px}
  aside{display:none}
  .work select{display:block}
}
@media(max-width:540px){
  .work,.sheet{gap:14px}
  .steps,.chunks,.choices,.slots{gap:5px}
  .steps span{font-size:12px;text-align:center}
  .chunks button{padding:10px 0}
  .chunks span{font-size:15px}
  .mute span{font-size:11px}
  .choices button{font-size:16px}
  .blend,.advance,.recap .start-btn{width:100%}
}
</style>
