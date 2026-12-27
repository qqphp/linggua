import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import lessons from '../src/features/training/dialogues.json' with {type:'json'}
import checks from '../src/features/training/lifeChecks.json' with {type:'json'}
import {grammarAudioPath} from '../src/features/grammar/audio.ts'
import {topics} from '../src/features/path/units.ts'

test('36 everyday scenes have complete bilingual turns and two distinct listening tasks each',()=>{
  assert.equal(lessons.length,36)
  assert.equal(new Set(lessons.map(l=>l.title)).size,36)
  let recordings=0
  for(const [i,lesson] of lessons.entries()){
    assert(lesson.title && lesson.goal && lesson.tip)
    assert.equal(lesson.lines.length%2,0)
    assert(lesson.lines.length>=(i<12?4:6))
    for(const [j,[en,zh]] of lesson.lines.entries()){
      assert(en.trim() && zh.trim())
      const file='public/assets/life/life-'+String(i+1).padStart(2,'0')+'-'+j+'.mp3'
      assert(statSync(file).size>1000,file)
      recordings++
    }
    assert.equal(lesson.questions.length,2)
    assert.notEqual(lesson.questions[0][0],lesson.questions[1][0])
    for(const question of lesson.questions){
      assert.equal(question.length,4)
      assert(question.every(Boolean))
      assert.notEqual(question[1],question[2])
    }
  }
  assert.equal(recordings,202)
})

test('six integrated assessments have alternate forms, matching audio, and two criteria per skill',()=>{
  const seen=new Set()
  assert.equal(checks.length,12)
  for(const [index,form] of checks.entries()){
    for(const item of [form.text,form.write[0],form.speak[0]]){
      assert(item && !seen.has(item))
      seen.add(item)
    }
    for(const kind of ['listen','read']){
      assert.equal(form[kind].length,2)
      for(const row of form[kind]){
        assert.equal(row.length,kind==='listen'?7:5)
        assert(row.every(Boolean))
        const start=kind==='listen'?2:1
        assert.equal(new Set(row.slice(start,start+3)).size,3)
      }
    }
    for(const [en,,,,,,src] of form.listen){
      assert(statSync('public'+src).size>1000,src)
      if(src===grammarAudioPath(en))continue
      const [,folder,id,clip]=src.match(/^\/assets\/(path|life)\/(.+)-(\d+)\.mp3$/)
      const lines=folder==='path'?topics.find(t=>t.id===id).models:lessons[Number(id.slice(-2))-1].lines
      assert.equal(lines[clip][0],en)
    }
    for(const task of [form.speak,form.write]){
      assert(task.every(Boolean))
      assert.equal(task.length,4)
      assert.notEqual(task[1],task[2])
    }
    assert(form.write[3].split(/\s+/).length>=[2,3,4,5,8,12][Math.floor(index/2)])
  }
})
