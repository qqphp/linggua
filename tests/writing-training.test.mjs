import test from 'node:test'
import assert from 'node:assert/strict'
import levels from '../linggua/course.json' with {type:'json'}
import {topics} from '../src/features/path/units.ts'
import {coaching,formatTip,spellingTip,wordCount} from '../src/features/training/writing/coaching.ts'

test('all writing tasks have a frame and a revision focus, including both milk lessons',()=>{
  for(const level of [{code:'A0',units:topics,min:1},...levels]){
    for(const lesson of [...level.units,level.checkpoint].filter(Boolean)){
      const key=level.code+'/'+lesson.id
      const [frame,revision]=coaching[key]
      assert(frame && revision,key)
      assert(wordCount(lesson.write[1])>=level.min,key)
    }
  }
  assert.notDeepEqual(coaching['A0/milk'],coaching['A1/milk'])
})

test('count words without splitting contractions, compounds or accented letters',()=>{
  assert.equal(wordCount("I'm at a café.\nI’ll take twenty-five."),7)
  assert.equal(wordCount('这是中文 123！'),0)
})

test('the first word gives letter-level guidance without treating sentences as words',()=>{
  assert.match(spellingTip('Hell','Hello!'),/第 5 个字母，应该是 o/)
  assert.match(spellingTip('Helo','Hello!'),/第 4 个字母，应该是 l/)
  assert.match(spellingTip('Helloo','Hello!'),/多写/)
  assert.equal(spellingTip('hello！','Hello!'),'')
  assert.equal(spellingTip('I','I am Ben.'),'')
})

test('format suggestions only describe visible details of the draft',()=>{
  assert.match(formatTip('Hello。'),/标点/)
  assert.match(formatTip('Hi! how are you?'),/句首/)
  assert.match(formatTip('Can i come?'),/大写/)
  assert.match(formatTip('Hello'),/句末/)
  assert.equal(formatTip('She asked, “Where is it?”'),'')
})
