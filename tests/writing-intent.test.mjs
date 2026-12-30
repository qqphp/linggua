import test from 'node:test'
import assert from 'node:assert/strict'
import {intentTip} from '../src/features/training/writing/coaching.ts'
import {lifePrompts} from '../src/features/training/writing/lifePrompts.ts'

test('a greeting needs a greeting and all 36 scene models fit the local task checks',()=>{
  for(const text of ['Blue table.','hello hello','coffee please.'])assert.ok(intentTip('life-01',text))
  for(const text of ['Hello, May!','Hi, Kim!','Good morning, Lily.'])assert.equal(intentTip('life-01',text),'')
  lifePrompts.forEach((_,i)=>assert.ok(intentTip('life-'+String(i+1).padStart(2,'0'),'Blue table.')))
  lifePrompts.forEach((row,i)=>assert.equal(intentTip('life-'+String(i+1).padStart(2,'0'),row[2]),'',row[2]))
})
