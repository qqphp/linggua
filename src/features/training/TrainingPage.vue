<script setup lang="ts">
import {computed,defineAsyncComponent,nextTick,onMounted,ref} from 'vue'
import Glyph from '../../components/Glyph.vue'
import TaskIcon from '../daily/TaskIcon.vue'
import {skills,topics} from '../path/units'
import type {PathState} from '../path/usePath'
import {bands,bandNames,sections} from './training'
import {lifeCodes,lifeModes,lifeTitles} from './life'
import {stageEnds,testLink} from './journey'

const AssessmentPanel=defineAsyncComponent(()=>import('./AssessmentPanel.vue'))
const DialogueRoom=defineAsyncComponent(()=>import('./DialogueRoom.vue'))
const LifeSpeaking=defineAsyncComponent(()=>import('./speaking/LifeSpeaking.vue'))
const StoryDesk=defineAsyncComponent(()=>import('./reading/StoryDesk.vue'))
const LifeWriting=defineAsyncComponent(()=>import('./writing/LifeWriting.vue'))
const ListeningRoom=defineAsyncComponent(()=>import('./ListeningRoom.vue'))
const ListeningSequence=defineAsyncComponent(()=>import('./ListeningSequence.vue'))
const SpeakingStudio=defineAsyncComponent(()=>import('./speaking/SpeakingStudio.vue'))
const ReadingDesk=defineAsyncComponent(()=>import('./reading/ReadingDesk.vue'))
const WritingWorkshop=defineAsyncComponent(()=>import('./writing/WritingWorkshop.vue'))
const {path,skill,code,id,testing,textReady}=defineProps<{textReady:boolean;path:PathState;skill:number;code?:string;id?:string;testing?:boolean}>()
const emit=defineEmits<{practice:[item?:{skill:number;label:string}];save:[en:string,zh:string,source:string,sentence:string]}>()
const section=sections[skill]
const plan=computed(()=>path.training[skill])
const life=code==='life'
const items=computed(()=>life?plan.value.life:plan.value.tasks)
const byLevel=(value:string)=>(life && lifeCodes.includes(value)?plan.value.life:plan.value.tasks).filter(t=>t.lesson.code===value)
function first(value:string){
  const list=byLevel(value)
  return list.find(t=>t.retry) || list.find(t=>!t.result) || list[0]
}
const cursor='linggua.training.'+skill+(life?'.life':'')
function resume(){
  const retry=items.value.find(t=>t.retry)
  if(retry)return retry
  let saved
  try{saved=localStorage.getItem(cursor)}catch{return}
  return items.value.find(t=>t.id===saved && !t.result)
}
const current=(life?plan.value.life.find(t=>t.lesson.id==='life-'+id):
  code && bands.includes(code)?byLevel(code).find(t=>t.lesson.id===id) || first(code):
  byLevel('A0').find(t=>t.lesson.id===code)) || resume() || items.value.find(t=>!t.result) || items.value[0]
const {lesson,index}=current
const base=computed(()=>plan.value.tasks[index].lesson)
const unit=computed(()=>plan.value.life[index].lesson)
const advanced=!lifeCodes.includes(lesson.code)
const stage=life?stageEnds.findIndex(end=>index<=end):plan.value.checks.findIndex(c=>index>=c.start && index<=c.end)
const sceneSteps=computed(()=>path.training.map(p=>p.life[index]))
const following=computed(()=>{
  const steps=path.journey.route
  const step=steps.findIndex(s=>s.link===current.link)
  return steps.slice(step+1).find(s=>!s.done || s.retry) || path.journey.next
})
const startHere=path.journey.next?.link===current.link
const guidedNext=computed(()=>startHere?path.journey.next:following.value)
const directory=ref<HTMLElement>()
function remember(value:string){
  try{localStorage.setItem(cursor,value)}catch{error.value=true}
}
onMounted(()=>{
  if(!testing)remember(current.id)
  const row=directory.value?.querySelector<HTMLElement>('[aria-current=step]')
  if(row && directory.value)directory.value.scrollTop=row.getBoundingClientRect().top-directory.value.getBoundingClientRect().top-90
})
const level=bands.indexOf(lesson.code)
const tasks=computed(()=>byLevel(lesson.code))
const position=tasks.value.findIndex(t=>t.id===current.id)
const done=ref(false),assisted=ref(current.assisted),error=ref(false)
const check=computed(()=>plan.value.checks[stage])
const recommended=computed(()=>{
  const pending=plan.value.pending
  return pending && (!code || pending.code===lesson.code)?pending:check.value
})
const prompt=computed(()=>recommended.value.due || recommended.value.ready && !recommended.value.result)
const retry=computed(()=>plan.value.tasks.slice(check.value.start,check.value.end+1).find(t=>!t.result?.independent) || plan.value.tasks[check.value.start])
const dialogueKey='dialogue/'+lesson.id
const previousDialogue=path.log.drafts?.[dialogueKey]
const draftKey='writing/'+lesson.code+'/'+lesson.id
const feedbackKey=draftKey+'/feedback'
const lastFeedback=path.log.drafts?.[feedbackKey]
const draft=ref(path.log.drafts?.[draftKey] ?? (lesson.code==='A0'?'':path.log.drafts?.[lesson.id] || ''))
const result=ref<HTMLElement>()
const next=computed(()=>items.value.slice(index+1).find(t=>!t.result || t.retry) ||
  items.value.find(t=>!t.result || t.retry))
const afterCheck=computed(()=>plan.value.tasks.slice(check.value.start,check.value.end+1).find(t=>!t.result) || next.value)
const collection=computed(()=>[...plan.value.life,...plan.value.tasks].filter(t=>path.log.drafts?.['writing/'+t.lesson.code+'/'+t.lesson.id]?.trim()))
const portfolio=ref(false)
const sequence=ref(false),pickLevel=ref(false)
emit('practice',{skill,label:section.title+' · '+lesson.code+' · '+(testing?'阶段检验':lesson.title)})
function selectLesson(event:Event){location.hash=(event.target as HTMLSelectElement).value}
function saveDraft(value:string){
  draft.value=value
  error.value=!path.saveCourse(draftKey,'draft',value)
}
const self=skill===1 || (skill===3 && (life || lesson.code!=='A0'))
function record(outcome:'hint'|'pass'|'helped'){
  return !life && lesson.code==='A0'?path.submit(topics[index],skill,outcome,'practice'):path.saveCourse(current.id,self && outcome==='pass'?'self':outcome)
}
function hint(){
  if(assisted.value || done.value)return
  assisted.value=true
  record('hint')
}
async function complete(independent:boolean){
  if(!independent)assisted.value=true
  if(!record(assisted.value?'helped':'pass')){error.value=true;return}
  if(assisted.value)path.difficulty(current.id,lesson.title,current.link,['听辨与理解','开口表达','阅读线索','写作修改'][skill],'tip' in lesson?lesson.tip:lesson.help[2])
  else if(path.log.difficulties?.[current.id]?.due)path.resolve(current.id)
  done.value=true
  error.value=false
  remember(next.value?.id || '')
  emit('practice')
  await nextTick()
  result.value?.scrollIntoView({block:'nearest'})
}
</script>
<template>
<div class="training" :style="{'--ink-skill':section.color,'--tint':section.tint}">
  <header>
    <TaskIcon :index="[0,1,3,4][skill]"/>
    <div><small>{{life?lifeModes[skill]:bandNames[level]}} · {{section.goals[level]}}</small><h2>{{testing?'阶段检验':sequence?'听懂多句话的顺序':lesson.title}}</h2></div>
    <button v-if="skill===3 && !testing" class="secondary" @click="portfolio=!portfolio">{{portfolio?'回到写作':'我的作品'}} · {{collection.length}}</button>
    <div v-else class="count"><b>{{items.filter(t=>t.result).length}} / {{items.length}}</b><small>{{life?'已完成场景':'已完成练习'}}</small></div>
  </header>
  <section v-if="portfolio" class="paper portfolio">
    <h3>我的作品与草稿</h3>
    <p v-if="!collection.length">在写作区输入英文，就会自动保存在这里。</p>
    <a v-for="t in collection" :key="t.id" :href="t.link" @click="portfolio=false">
      <small>{{t.lesson.code}} · {{t.lesson.title}} · {{t.result?'已完成':'草稿'}}</small>
      <p lang="en">{{path.log.drafts?.['writing/'+t.lesson.code+'/'+t.lesson.id]}}</p>
    </a>
  </section>
  <div v-show="!portfolio">
    <button class="plain change-level" :aria-expanded="pickLevel" @click="pickLevel=!pickLevel">{{lesson.code}} · {{pickLevel?'收起等级':'换课与测评'}}</button>
    <div class="level-head" :class="{expanded:pickLevel}">
      <b>{{life?'零基础至 A2 跟学 · B1 至 C1 专项练习':'分级练习 · 零基础至 C1'}}</b>
      <a v-if="life || advanced" :href="testLink(stage)">综合测评 →</a>
    </div>
    <nav class="bands" :class="{expanded:pickLevel}" aria-label="专项等级">
      <a v-for="(band,i) in bands" :key="band" :href="first(band).link" :aria-current="band===lesson.code?'page':undefined">
        <b>{{lifeTitles[i] || band+' · '+bandNames[i]}}</b>
        <span>{{byLevel(band).filter(t=>t.result).length}} / {{byLevel(band).length}}</span>
      </a>
    </nav>
    <nav v-if="life" class="steps" aria-label="同一场景的四步练习">
      <a v-for="(t,i) in sceneSteps" :key="t.id" :href="t.link" :aria-current="skill===i?'step':undefined">
        <span>{{t.result?'✓':i+1}}</span>{{skills[i]}}
      </a>
    </nav>
    <div v-else-if="!testing" class="assessment-link" :class="{due:prompt}">
      <div><strong>{{prompt?recommended.due?'到期复测':'可以做阶段检验了':'阶段检验'}}</strong>
        <span>{{recommended.title}} · {{prompt?'换个情境独立试试':recommended.result?.due?recommended.result.due+' 复测':recommended.result?'已通过复测':'建议练完本阶段 '+(recommended.end-recommended.start+1)+' 组再测'}}</span>
      </div>
      <a :href="recommended.link">{{prompt?'开始检验':recommended.result?'查看结果':'试一试'}} →</a>
    </div>
    <div v-else class="assessment-link">
      <strong>独立完成后再看解析 · 等级仅用于安排练习，不代表通过能力认证</strong>
      <a :href="current.link">返回练习</a>
    </div>
    <div class="workspace-grid">
      <div class="desk">
        <div v-if="skill===0 && !testing && !life" class="listening-modes" role="group" aria-label="听力模式">
          <button :aria-pressed="!sequence" @click="sequence=false">逐句精听</button>
          <button :aria-pressed="sequence" @click="sequence=true">连续听辨</button>
        </div>
        <select v-if="!sequence && !testing" aria-label="选择本级练习" :value="current.link" @change="selectLesson">
          <option v-for="(t,i) in tasks" :key="t.id" :value="t.link">{{i+1}}　{{t.lesson.title}}{{t.result?'　✓':''}}</option>
        </select>
        <details v-if="!testing && skill===3 && lastFeedback">
          <summary>回看上次逐句批改</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere">{{lastFeedback}}</p>
        </details>
        <AssessmentPanel v-if="testing" :path="path" :skill="skill" :check="check" :next="afterCheck?.link" :retry="retry.link"/>
        <template v-else-if="life">
          <DialogueRoom v-if="skill===0" :unit="unit" @complete="complete" @hint="hint"/>
          <LifeSpeaking v-else-if="skill===1" :unit="unit" :previous="previousDialogue" @transcript="path.saveCourse(dialogueKey,'draft',$event)" :text-ready="textReady" @complete="complete" @hint="hint"/>
          <StoryDesk v-else-if="skill===2" :unit="unit" @complete="complete" @hint="hint" @save="(en,zh,source,sentence)=>emit('save',en,zh,source,sentence)"/>
          <LifeWriting v-else :unit="unit" :text-ready="textReady" :draft="draft" @feedback="path.saveCourse(feedbackKey,'draft',$event)" @draft="saveDraft" @complete="complete" @hint="hint"/>
        </template>
        <template v-else-if="skill===0">
          <ListeningRoom v-show="!sequence" :active="!sequence" :lesson="base" @complete="complete" @hint="hint"/>
          <ListeningSequence v-if="sequence" :lessons="plan.tasks.filter(t=>t.lesson.code===lesson.code).map(t=>t.lesson)"/>
        </template>
        <SpeakingStudio v-else-if="skill===1" :lesson="base" @complete="complete" @hint="hint"/>
        <ReadingDesk v-else-if="skill===2" :lesson="base" @complete="complete" @hint="hint" @save="(en,zh,source,sentence)=>emit('save',en,zh,source,sentence)"/>
        <WritingWorkshop v-else :text-ready="textReady" :draft="draft" :lesson="base" @feedback="path.saveCourse(feedbackKey,'draft',$event)" @draft="saveDraft" @complete="complete" @hint="hint"/>
        <div v-if="done && !sequence" ref="result" role="status" class="finish">
          <div><strong>{{assisted?'在帮助下完成':self?'已完成自评 · 待换题验证':'本题已独立完成'}}</strong><small>{{assisted?'明天试试不看提示。':'本级已完成 '+tasks.filter(t=>t.result).length+' / '+tasks.length+' 题'}}</small></div>
          <a v-if="(life || startHere) && guidedNext" :href="guidedNext.link">下一步 · {{guidedNext.title}} <Glyph name="next"/></a>
          <a v-else-if="life" href="#evaluate">查看综合测评 →</a>
          <a v-else-if="check.ready && !check.result" :href="check.link">本阶段练完了，独立检验 →</a>
          <a v-else-if="next" :href="next.link">下一题 · {{next.lesson.title}} <Glyph name="next"/></a>
          <a v-else href="#stats">查看学习记录 →</a>
        </div>
        <a v-if="life && !done && path.journey.next && path.journey.next.link!==current.link" class="phone-resume" :href="path.journey.next.link">跟学 · {{path.journey.next.title}} →</a>
        <div v-if="!testing && (life || advanced)" class="actions">
          <a :href="life?'#challenge/transfer/'+(index+1):'#challenge/extended/'+(index-plan.checks[6].start+1)">{{life?'换个场景，试试能否自己说':'连续精听与复述'}} →</a>
          <button class="plain" @click="path.difficulty(current.id,lesson.title,current.link,skills[skill]+'需巩固',life?unit.tip:base.help[2])">加入薄弱点</button>
          <small v-if="path.log.difficulties?.[current.id]?.due">已安排复习</small>
        </div>
        <p v-if="error" role="alert">保存失败，请检查本地存储。</p>
      </div>
      <aside v-if="testing" class="paper milestones">
        <h3>阶段检验记录</h3>
        <a v-for="c in plan.checks" :key="c.id" :href="c.link" :aria-current="check.id===c.id?'step':undefined">
          <b>{{c.title}}</b>
          <small>{{c.result?(c.result.score+' / 2 · '+(c.due?'现在复测':c.result.due?c.result.due+' 复测':'通过复测')):c.ready?'可以检验':'尚未检验'}}</small>
        </a>
      </aside>
      <aside v-else class="paper">
        <div class="title"><h3>{{sequence?'返回逐句精听':'本级练习'}}</h3><small>第 {{position+1}} / {{tasks.length}} 题</small></div>
        <div ref="directory" class="directory">
          <a v-for="(t,i) in tasks" :key="t.id" :href="t.link" @click="sequence=false" :aria-current="t.id===current.id?'step':undefined">
            <span>{{String(i+1).padStart(2,'0')}}</span>{{t.lesson.title}}
            <small v-if="t.result && !t.result.independent">再练</small>
            <Glyph v-else-if="t.result" name="tick"/>
            <Glyph v-else-if="t.id===current.id" name="next"/>
          </a>
        </div>
        <a v-if="life && path.journey.next && path.journey.next.link!==current.link" class="resume" :href="path.journey.next.link">跟学 · {{path.journey.next.title}} →</a>
        <a v-if="!life && plan.next && plan.next.id!==current.id" :href="plan.next.link" class="resume">回到推荐练习 · {{plan.next.lesson.code}}</a>
      </aside>
    </div>
  </div>
</div>
</template>
<style scoped>
.training{max-width:1130px;margin:4px auto 40px;--edge:1px solid #dce8e4}
header,.bands a,.directory a,.title,.finish,.finish a{display:flex;align-items:center;gap:12px}
header{gap:15px;margin-bottom:20px}
header svg{width:58px;flex:none}
header h2{font-size:clamp(22px,2vw,29px);line-height:1.35;letter-spacing:-.025em}
header small{color:var(--ink-skill);font-weight:600}
header>:last-child{margin-left:auto;flex:none}
.count{text-align:right}.count b{font-size:20px}.count small,.finish small{display:block}
a{text-decoration:none}
.bands{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:18px}
.bands a{justify-content:space-between;gap:4px;border:var(--edge);border-radius:13px;font-size:14px;color:#3a534b;background:#fff;padding:13px 10px}
.bands span{font-size:12px;white-space:nowrap}
.bands a:hover,.bands [aria-current]{color:var(--ink-skill);background:var(--tint);border-color:var(--ink-skill)}
.level-head,.steps,.steps a{display:flex;align-items:center}
.level-head{font-size:13px;justify-content:space-between;color:#4f6964;margin-bottom:9px;gap:8px}
.level-head a{color:var(--ink-skill);padding:3px 0;min-height:22px;white-space:nowrap}
.steps{gap:6px;margin:0 0 17px;border-radius:13px;background:white;border:var(--edge);padding:5px}
.steps a{flex:1;justify-content:center;gap:7px;border-radius:9px;padding:10px 0;color:#5e716c;font-size:14px;font-weight:600}
.steps a[aria-current]{background:var(--tint);color:var(--ink-skill)}
.steps span{font-size:12px;border-radius:100%;background:#edf3f0;text-align:center;width:19px;line-height:19px}
.steps [aria-current] span{background:var(--ink-skill);color:white}
.phone-resume{display:none}
@media(max-width:920px){.phone-resume{display:block;font-size:13px}.steps a{font-size:13px;gap:4px}.steps{gap:2px}}
.assessment-link{display:flex;align-items:center;justify-content:space-between;border:var(--edge);background:white;border-radius:13px;margin-bottom:16px;padding:11px 16px;gap:10px;font-size:14px}
.assessment-link a,.assessment-link strong,.milestones [aria-current]{color:var(--ink-skill)}
.assessment-link.due,.milestones [aria-current]{background:var(--tint)}
.assessment-link a{white-space:nowrap;font-weight:650}
.assessment-link span{margin-left:12px;color:#50645e}
.milestones{display:grid;gap:6px}
.milestones h3{font-size:16px;padding:5px}
.milestones a{display:grid;gap:5px;padding:10px;border-radius:10px;font-size:14px}
.milestones small{color:#51685f}
@media(max-width:680px){.assessment-link{font-size:12px;padding:8px 12px}.assessment-link span{display:block;margin:3px 0 0}}
.workspace-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(255px,28%);align-items:start;gap:20px}
.desk{display:grid;gap:16px;min-width:0;grid-template-columns:minmax(0,1fr)}
.desk select{display:none}
.listening-modes{display:flex;gap:4px;padding:4px;justify-self:start;background:#e4edf3;border-radius:13px}
.listening-modes button{background:transparent;color:#456079;padding:7px 18px;font-size:14px}
.listening-modes [aria-pressed=true]{background:#fff;color:var(--ink-skill);box-shadow:0 1px 4px #20395719}
.paper{background:white;border:var(--edge);border-radius:18px;padding:14px}
.title{justify-content:space-between;padding:6px 7px 13px;border-bottom:var(--edge)}
.title h3{font-size:16px}
.directory{margin-top:8px;overflow:auto;max-height:490px;scrollbar-width:thin}
.directory a{color:#25443b;padding:12px 9px;border-radius:11px;font-size:14px;font-weight:600;line-height:1.45}
.directory a:hover,.directory a[aria-current]{color:var(--ink-skill);background:var(--tint)}
.directory span{font-size:12px;font-variant-numeric:tabular-nums;opacity:.68}
.directory svg,.directory small{margin-left:auto;flex:none;color:var(--green)}
.resume{display:block;border-top:var(--edge);padding:14px 8px 4px;font-size:13px}
.finish{justify-content:space-between;flex-wrap:wrap;background:#dff6eb;border-radius:15px;padding:18px;color:#165f48}
.finish a{font-weight:700}
.portfolio{padding:22px}
.portfolio a{display:block;border-top:var(--edge);padding:16px 0;margin-top:12px}
.portfolio p{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ink);line-height:1.7;margin-top:6px}
@media(max-width:1260px){.bands a{flex-direction:column;padding:9px 2px}}
@media(max-width:940px){.bands{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:920px){.workspace-grid{grid-template-columns:minmax(0,1fr)}.desk select{display:block}aside{display:none}}
@media(max-width:680px){.bands{gap:6px}.bands a{padding:6px 2px;font-size:13px}header svg{width:41px}header{gap:9px;flex-wrap:wrap}header h2{font-size:20px}.count{display:none}header button{font-size:12px;padding:6px 9px}}
.change-level{display:none}
@media(max-width:680px){.change-level{display:block;padding:5px 0 10px;font-size:13px}.bands:not(.expanded),.level-head:not(.expanded){display:none}header{margin-bottom:6px}.steps{margin-bottom:9px}.desk{gap:9px}}
</style>
