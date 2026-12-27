import test from 'node:test'
import assert from 'node:assert/strict'
import levels from '../linggua/course.json' with {type:'json'}
import {coursePlan,emptyLog} from '../src/features/path/progress.ts'
import {matchesStatus} from '../src/library.ts'

const units=levels.flatMap(l=>[...l.units,l.checkpoint])
test('every level has complete original activities and contextual word cards',()=>{
  assert.deepEqual(levels.map(l=>l.code),['A1','A2','B1','B2','C1'])
  assert.equal(new Set(units.map(u=>u.id)).size,45)
  for(const level of levels){
    assert.equal(level.units.length,8)
    assert.equal(new Set(level.units.flatMap(u=>u.words.map(w=>w[0].toLowerCase()))).size,64)
    const vocab=level.units.flatMap(u=>u.words.map(w=>w[0]))
    assert(level.checkpoint.words.every(([term])=>vocab.includes(term)))
    for(const u of [...level.units,level.checkpoint]){
      assert(u.video && u.start>=0 && u.end>u.start && u.guide && u.zh)
      assert.equal(u.speak.length,4)
      assert.equal(u.help.length,3)
      assert(u.write[1].split(' ').length>=level.min)
      for(const q of [u.listen,u.read]){
        assert.equal(q.length,4)
        assert(q.every(Boolean))
        assert.notEqual(q[1],q[2])
      }
      assert.equal(u.words.length,8)
      assert.equal(new Set(u.words.map(w=>w[1])).size,8)
      if(u!==level.checkpoint)u.words.forEach(([term])=>assert(u.en.includes(term)))
    }
  }
})

test('existing progress, assisted retries, text alternatives and level transitions',()=>{
  const log=emptyLog()
  const date='2027-01-07'
  const plan=coursePlan(log,units,date)
  assert.equal(plan.total,225)
  assert.equal(plan.next.link,'#course/morning/0')
  log.course={}
  for(const item of plan.items.slice(0,9)){
    for(const task of item.tasks)log.course[task.id]={date,independent:true}
  }
  log.course['morning/0']={date,independent:false,textOnly:true}
  log.course['morning/3']={date,independent:false}
  assert.equal(coursePlan(log,units,date).next.link,'#course/airport/0')
  const tomorrow=coursePlan(log,units,'2027-01-08')
  assert.equal(tomorrow.next.link,'#course/morning/3')
  assert.equal(tomorrow.independent,43)
  assert.equal(matchesStatus(undefined,'','unseen',date),true)
  assert.equal(matchesStatus(undefined,'','due',date),false)
})
