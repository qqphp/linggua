import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {grammarAudioPath} from '../src/features/grammar/audio.ts'
import {assess} from '../src/features/path/progress.ts'
import tasks from '../src/features/training/assessments.json' with {type:'json'}
import recordings from '../src/features/training/listening.json' with {type:'json'}
import vocabulary from '../public/assets/vocabulary/words.json' with {type:'json'}

test('each stage offers two sets of independent checks with distinct listening clips and reading texts',()=>{
  assert.equal(tasks.length,18)
  const used=new Set(recordings.flatMap(item=>item.pair.map(line=>line.en)))
  const distinct=new Set()
  for(const item of tasks){
    for(const row of item.listen){
      assert(!used.has(row[0]),row[0])
      used.add(row[0])
      assert(statSync('public'+grammarAudioPath(row[0])).size>1500)
    }
    assert.equal(item.listen.length,2)
    assert.equal(item.read.length,2)
    for(const row of [...item.listen,...item.read]){
      assert(row.every(Boolean))
      assert.equal(new Set(row.slice(-4,-1)).size,3)
    }
    for(const task of [item.speak,item.write]){
      assert.equal(task.length,4)
      assert(task.every(Boolean))
    }
    for(const prompt of [item.text,item.speak[0],item.write[0]]){
      assert(prompt && !distinct.has(prompt))
      distinct.add(prompt)
    }
  }
})

test('a missed check returns tomorrow and a full score requires later recall',()=>{
  const first=assess(undefined,1,'2027-01-28')
  assert.equal(first.due,'2027-01-29')
  const improved=assess(first,2,first.due)
  assert.equal(improved.due,'2027-02-05')
  const later=assess(improved,2,improved.due)
  assert.equal(later.due,'')
  assert.equal(later.first,1)
  assert.equal(later.attempts,3)
  assert.equal(assess(improved,0,improved.due).due,'2027-02-06')
})

test('all 24,000 words point to non-overlapping, complete MP3 streams in the local audio packs',()=>{
  const base='public/assets/vocabulary/audio/'
  const clips=JSON.parse(readFileSync(base+'index.json','utf8'))
  assert.equal(Object.keys(clips).length,vocabulary.length)
  let current=-1,pack=Buffer.alloc(0),offset=0
  for(const [term] of vocabulary){
    const [id,start,length]=clips[term.toLowerCase()]
    if(current!==id){
      assert.equal(offset,pack.length)
      assert.equal(id,current+1)
      current=id
      pack=readFileSync(base+id+'.bin')
      offset=0
    }
    assert.equal(start,offset)
    assert(length>1500)
    assert.equal(pack[start],255,term)
    assert.equal(pack[start+1]&0xe0,0xe0,term)
    offset+=length
  }
  assert.equal(offset,pack.length)
})
