import test from 'node:test'
import assert from 'node:assert/strict'
import levels from '../linggua/course.json' with {type:'json'}
import {scenes} from '../src/features/path/scenes.ts'
import {prepareReading,prompts} from '../src/features/training/reading/prompts.ts'

const lessons=[
  ...Object.entries(scenes).map(([id,scene])=>({
    code:'A0',id,en:scene.read[0],zh:scene.translation,words:scene.words,read:scene.read.slice(1)
  })),
  ...levels.flatMap(level=>[...level.units,level.checkpoint].map(unit=>({...unit,code:level.code})))
]

test('all 69 reading lessons have three distinct questions and unambiguous sentence evidence',()=>{
  assert.equal(lessons.length,69)
  assert.equal(Object.keys(prompts).length,lessons.length)
  for(const lesson of lessons){
    const key=lesson.code+':'+lesson.id
    const {tasks,lines,evidence}=prepareReading(lesson)
    const quote=prompts[key][1]
    assert.equal(lines.filter(line=>line.text.includes(quote)).length,1,key)
    assert.equal(tasks[1].answer,'第 '+(evidence+1)+' 句',key)
    assert.equal(new Set(tasks.map(t=>t.question)).size,3,key)
    assert.equal(tasks[0].answer,lesson.read[1],key)
    for(const t of tasks){
      assert(t.why && t.question && t.answer,key)
      assert(!/视频/.test(t.question+t.why),key)
      assert(t.options.includes(t.answer) && t.options.length>1,key)
      assert.equal(new Set(t.options).size,t.options.length,key)
    }
  }
})

test('sentence splits preserve punctuation, phrase links and reading-specific vocabulary',()=>{
  for(const lesson of lessons){
    const {lines}=prepareReading(lesson)
    assert.equal(lines.map(l=>l.text).join(' '),lesson.en.replaceAll('\n',' '),lesson.id)
    const terms=lines.flatMap(l=>l.parts.filter(p=>p.term))
    assert(terms.length>=3,lesson.id)
    for(const line of lines)assert.equal(line.parts.map(p=>p.part).join(''),line.text)
    for(const {part,term} of terms){
      assert.equal(part.toLowerCase(),term.word.toLowerCase())
      assert(term.meaning)
    }
    if(lesson.code==='A0')assert(lines.every(l=>l.translation),lesson.id)
    if(lesson.id==='travel')assert(terms.some(p=>p.part==='take the bus'))
    if(lesson.id==='evidence')assert.equal(lines.length,6)
  }
})
