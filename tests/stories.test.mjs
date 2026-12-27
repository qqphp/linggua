import test from 'node:test'
import assert from 'node:assert/strict'
import {stories,storyText} from '../src/features/training/reading/stories.ts'

test('36 life units have distinct bilingual stories with increasing reading length',()=>{
  assert.equal(Object.keys(stories).length,36)
  assert.equal(new Set(Object.values(stories).map(s=>s.title)).size,36)
  for(let i=0;i<36;i++){
    const id='life-'+String(i+1).padStart(2,'0')
    const {paragraphs,questions}=stories[id]
    assert(paragraphs.length>=(i<24?2:3),id)
    assert.equal(questions.length,i<24?2:3,id)
    const count=paragraphs.reduce((n,[en])=>n+en.split(/\s+/).length,0)
    assert(i<12?count>=10 && count<40:i<24?count>=40 && count<90:count>=90,id)
    for(const [en,zh] of paragraphs){
      assert.match(en,/[a-z]/i,id)
      assert.match(zh,/\p{Script=Han}/u,id)
    }
  }
})

test('every story lookup keeps the original sentence and has a local meaning',()=>{
  for(const story of Object.values(stories)){
    const linked=new Set()
    storyText(story).forEach(({sentences},i)=>{
      assert.equal(sentences.map(s=>s.text).join(' '),story.paragraphs[i][0])
      for(const {text,parts} of sentences){
        assert.equal(parts.map(p=>p.part).join(''),text)
        for(const {part,meaning} of parts)if(meaning){
          assert.equal(meaning,story.words[part.toLowerCase()])
          linked.add(part.toLowerCase())
        }
      }
    })
    assert(linked.size>=5,story.title)
    assert.deepEqual(linked,new Set(Object.keys(story.words)),story.title)
  }
})

test('each comprehension question has distinct choices, feedback and a unique source sentence',()=>{
  for(const [i,story] of Object.values(stories).entries()){
    const sentences=storyText(story).flatMap(p=>p.sentences)
    for(const [prompt,answer,other,quote,why,third] of story.questions){
      assert(prompt && answer && other && quote && why,story.title)
      assert.equal(new Set([answer,other,third].filter(Boolean)).size,i<24?2:3,story.title)
      assert.equal(sentences.filter(s=>s.text.includes(quote)).length,1,story.title+' · '+quote)
    }
  }
})
