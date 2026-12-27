import test from 'node:test'
import assert from 'node:assert/strict'
import {lifePrompts} from '../src/features/training/writing/lifePrompts.ts'
import {wordCount,formatTip} from '../src/features/training/writing/coaching.ts'

test('36 independent practical tasks include scaffolds, models and specific revision prompts',()=>{
  assert.equal(lifePrompts.length,36)
  for(const column of [0,1,2,3])assert.equal(new Set(lifePrompts.map(item=>item[column])).size,36)
  for(const [task,frame,model,revision,min] of lifePrompts){
    assert(task && frame && model && revision)
    assert(wordCount(model)>=min,task)
    assert.equal(formatTip(model),'',task)
  }
  assert(lifePrompts[0][4]<=2)
  assert(lifePrompts[35][4]>=15)
})
