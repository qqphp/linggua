import test from 'node:test'
import assert from 'node:assert/strict'
import {courseResult,coursePlan,emptyLog} from '../src/features/path/progress.ts'

test('a later assisted attempt keeps the first success but returns tomorrow',()=>{
  const first=courseResult(undefined,'pass','2026-12-25')
  const recent=courseResult(first,'helped','2026-12-26')
  const log={...emptyLog(),course:{'a/0':recent}}
  assert.equal(recent.first,true)
  assert.equal(recent.independent,false)
  assert.equal(coursePlan(log,[{id:'a'}],'2026-12-27').next.id,'a/0')
  assert.equal(courseResult(recent,'pass','2026-12-27').due,'2026-12-30')
})

test('reading a guide cannot count as hearing the video',()=>{
  const log={...emptyLog(),course:{'a/0':courseResult(undefined,'text','2026-12-25')}}
  const plan=coursePlan(log,[{id:'a'}],'2026-12-26')
  assert.equal(plan.completed,0)
  assert.equal(plan.pendingAudio.length,1)
  assert.equal(plan.next.id,'a/1')
})

test('verified practice and self reports remain separate',()=>{
  const result=courseResult(undefined,'self','2026-12-25')
  assert.equal(result.independent,false)
  assert.equal(result.evidence,'self')
  assert.equal(result.due,'2026-12-26')
})
