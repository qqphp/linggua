import test from 'node:test'
import assert from 'node:assert/strict'
import {calendar,coffeeId,complete,lessons,plan} from '../src/features/daily/course.ts'

test('a fresh library starts with the built-in clip, local YouTube starts with greetings',()=>{
  assert.equal(lessons[plan({},'2026-12-16',false).lesson].video,'demo')
  assert.equal(lessons[plan({},'2026-12-16',true).lesson].video,coffeeId)
  for(const lesson of lessons){
    assert.equal(lesson.lines.length,3)
    assert.equal(new Set(lesson.lines.map(l=>l.zh)).size,3)
    for(const line of lesson.lines)assert(line.end>line.start && line.en && line.zh && line.tip)
  }
})
test('partial days do not skip a lesson, earn stage XP but never count as a check-in',()=>{
  const history={'2026-12-16':{lesson:0,step:7}}
  assert.equal(plan(history,'2026-12-16',false).step,7)
  assert.equal(plan(history,'2026-12-17',true).lesson,0)
  assert.equal(calendar(history,'2026-12-17').xp,20)
  assert.equal(calendar(history,'2026-12-17').streak,0)
})
test('a review question is needed after the first check-in, streak survives until midnight',()=>{
  const history={'2026-12-31':{lesson:0,step:9}}
  const next=plan(history,'2027-01-01',true)
  assert.deepEqual(next,{lesson:1,step:0,review:0})
  history['2027-01-01']={...next,step:9}
  assert(!complete(history['2027-01-01']))
  assert.equal(calendar(history,'2027-01-01').streak,1)
  history['2027-01-01'].step++
  const {week,streak,xp}=calendar(history,'2027-01-02')
  assert.equal(week.filter(d=>d.done).length,2)
  assert.equal(streak,2)
  assert.equal(xp,70)
  assert.equal(calendar(history,'2027-01-03').streak,0)
  assert.equal(calendar(history,'2027-01-04').week[0].key,'2027-01-04')
})
test('all lessons appear before a repeat',()=>{
  for(const hasCoffee of [true,false]){
    const history={}
    for(let i=1;i<=lessons.length;i++){
      const key='2026-12-'+String(i).padStart(2,'0')
      history[key]={...plan(history,key,hasCoffee),step:i===1?9:10}
    }
    assert.equal(new Set(Object.values(history).map(d=>d.lesson)).size,lessons.length)
    assert.equal(plan(history,'2027-01-01',hasCoffee).lesson,history['2026-12-01'].lesson)
  }
})
