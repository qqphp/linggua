import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {units,topics,skills,unitSize} from '../src/features/path/units.ts'
import {emptyLog,grade,taskId,schedule,checkWriting,practicePlan,drills,drillLink} from '../src/features/path/progress.ts'
import {scenes} from '../src/features/path/scenes.ts'
import {clozeSentence} from '../src/features/vocabulary/practice.ts'
import {calendar,plan} from '../src/features/daily/course.ts'

test('all four stages have material, distinct choices and local audio for every lesson',()=>{
  assert.equal(topics.length,units.length*unitSize)
  assert.equal(new Set(topics.map(t=>t.id)).size,24)
  const audio=name=>assert(statSync('public/assets/path/'+name+'.mp3').size>1500,name)
  for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')audio(letter)
  for(const t of topics){
    assert(t.models[t.speak[1]] && t.tip && t.intro && t.speak[0])
    t.models.forEach(([en,zh],i)=>{assert(en && zh);audio(t.id+'-'+i)})
    assert.notEqual(t.models[0][1],t.models[1][1])
    assert.notEqual(t.read[2],t.read[3])
    assert(t.read.every(Boolean))
    for(const answer of t.write.slice(1))assert.equal(checkWriting(answer,t.write.slice(1)),'')
    assert(checkWriting(t.write[1]+' extra',t.write.slice(1)))
  }
})
test('writing accepts common typography and returns the first mismatched position',()=>{
  const expected=["I'm Ben.",'I am Ben.']
  assert.equal(checkWriting('  I’m   ben！',expected),'')
  assert.equal(checkWriting('i AM Ben',expected),'')
  assert.match(checkWriting('I am Bea',expected),/第 3 个词/)
  assert.match(checkWriting('I am',expected),/第 3 个词/)
  assert(checkWriting('I am Ben你好',expected))
})
test('intervals start next day, expand on recall, and restart on help',()=>{
  let result=grade(undefined,false,'2026-12-31')
  assert.equal(result.due,'2027-01-01')
  result=grade(result,true,result.due)
  assert.equal(result.due,'2027-01-04')
  assert(!result.first)
  result=grade(result,false,result.due)
  assert.equal(result.due,'2027-01-05')
  for(const date of ['2027-01-08','2027-01-15','2027-01-29','']){
    result=grade(result,true,result.due)
    assert.equal(result.due,date)
  }
  assert.equal(grade(undefined,true,'2028-02-28').due,'2028-02-29')
})
test('resume unfinished lessons, prioritize weak skills and distinguish first and later recall',()=>{
  const log=emptyLog(),today='2027-01-01'
  const get=()=>schedule(log,today,topics,skills)
  const id=i=>taskId(topics[0],i)
  log.results[id(0)]=grade(undefined,true,'2026-12-29')
  log.results[id(1)]=grade(undefined,false,'2026-12-31')
  assert.equal(get().current,0)
  assert.equal(get().stages[0],2)
  assert.deepEqual(get().due.map(t=>t.skill),[1,0])
  log.results[id(1)]=grade(log.results[id(1)],true,today)
  assert.deepEqual(get().summary[1],{name:'口语',first:0,total:1,reviewed:1,recalled:1})
  for(const topic of topics)skills.forEach((_,i)=>log.results[taskId(topic,i)]=grade(undefined,true,today))
  assert.equal(get().current,-1)
  assert.equal(get().completed,24)
  assert.equal(get().due.length,0)
})
test('old video check-ins and study days combine without advancing the video plan twice',()=>{
  const history={'2026-12-31':{lesson:0,step:9}}
  const days={'2026-12-31':40,'2027-01-01':5}
  const progress=calendar(history,'2027-01-01',days)
  assert.equal(progress.xp,80)
  assert.equal(progress.streak,2)
  assert.equal(plan(history,'2027-01-01',true).lesson,1)
})

test('every starter has an independent text, readable glossary, explanation and writing targets',()=>{
  const terms=new Set()
  for(const topic of topics){
    const scene=scenes[topic.id]
    assert.equal(scene.read[0].split('\n').length,scene.translation.split('\n').length)
    assert.notEqual(scene.read[2],scene.read[3])
    assert(scene.read.every(Boolean))
    for(const [term,meaning] of scene.words){
      assert(meaning && scene.read[0].split(/\n|(?<=[.!?]) /).some(s=>clozeSentence(s,term)),term)
      terms.add(term.toLowerCase())
    }
    for(const answer of scene.write.slice(1))assert.equal(checkWriting(answer,scene.write.slice(1)),'')
    assert(checkWriting('wrong',scene.write.slice(1)))
  }
  assert.equal(terms.size,72)
})

test('practice preserves legacy course results, schedules assisted retries and resumes incomplete skills',()=>{
  const log=emptyLog(),date='2027-01-05'
  log.results['hello-1']=grade(undefined,true,date)
  const practice=()=>practicePlan(log,topics,date)
  assert.equal(practice().remaining.length,topics.length*drills.length)
  log.practice={'hello-1':{independent:false,date:'2027-01-04'},'hello-0':{independent:false,date}}
  log.practice['hello-4']={independent:false,date:'2027-01-04'}
  assert.equal(drills.length,4)
  const next=practice().retry
  assert.equal(next.length,1)
  assert.equal(drillLink(next[0].topic,next[0].skill),'#practice/speak/hello')
  assert.equal(practice().remaining[0].skill,2)
  assert.equal(practice().completed,0)
  for(const topic of topics)drills.forEach((_,i)=>log.practice[taskId(topic,i)]={independent:true,date})
  assert.equal(practice().completed,topics.length)
  assert.equal(practice().remaining.length,0)
  assert.equal(practice().retry.length,0)
  assert.equal(schedule(log,date,topics,skills).completed,0)
})
