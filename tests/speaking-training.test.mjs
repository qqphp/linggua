import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import levels from '../linggua/course.json' with {type:'json'}
import {topics} from '../src/features/path/units.ts'
import {starters,transfer} from '../src/features/training/speaking/prompts.ts'

test('each starter has two role cues, two local examples and a new speaking task',()=>{
  assert.equal(Object.keys(starters).length,topics.length)
  for(const {id,models} of topics){
    const turns=starters[id]
    assert.equal(turns.length,5,id)
    models.forEach(([en],i)=>{
      assert.match(turns[i*2],/[A-Za-z]/)
      assert.match(turns[i*2+1],/\p{Script=Han}/u)
      assert(statSync('public/assets/path/'+id+'-'+i+'.mp3').size>1500,en)
    })
    assert(turns[4].length>5,id)
  }
})

test('all five higher levels have a separate oral transfer task after two turns',()=>{
  const units=levels.flatMap(l=>[...l.units,l.checkpoint])
  assert.equal(new Set(Object.values(transfer)).size,units.length)
  for(const {id,speak,help} of units){
    assert.equal(speak.length,4,id)
    assert.equal(help.length,3,id)
    assert.match(transfer[id],/\p{Script=Han}/u,id)
  }
  assert.notEqual(starters.milk[4],transfer.milk)
})
