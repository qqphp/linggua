import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import vocabulary from '../public/assets/vocabulary/words.json' with {type:'json'}
import recordings from '../src/features/training/listening.json' with {type:'json'}
import {topics} from '../src/features/path/units.ts'
import {books,bookIndex,enrolled,exams,findEntries,totalWords} from '../src/features/vocabulary/catalogue.ts'
import {grammarAudioPath} from '../src/features/grammar/audio.ts'

test('catalogue contains 24,000 distinct English terms, dictionary metadata and usable filters',()=>{
  assert.equal(totalWords,24000)
  assert.equal(vocabulary.length,totalWords)
  assert.equal(new Set(vocabulary.map(w=>w[0].toLowerCase())).size,totalWords)
  assert.equal(vocabulary.find(w=>w[0]==='this')[1],'ðɪs')
  const counts=books.map(()=>0)
  for(const [i,[word,ipa,meaning,tags]] of vocabulary.entries()){
    assert(/^[a-z]+$/i.test(word),word)
    assert(ipa.trim() && ipa.length<=120,word)
    assert(/[一-龥]/.test(meaning) && meaning.length<=160,word)
    if(tags)assert(tags.split(' ').every(t=>exams[t]),word)
    counts[bookIndex(i)]++
  }
  assert.deepEqual(counts,books.map(b=>b.size))
  for(const exam in exams)assert(findEntries(vocabulary,new Map(),-1,'',exam,'all').length>50)
  const saved=enrolled([{term:'Hello',due:'2027-01-01'},{term:'hello',due:''}])
  assert.deepEqual(findEntries(vocabulary,saved,-1,'','', 'learned'),[0])
  assert(!findEntries(vocabulary,saved,-1,'','', 'fresh').includes(0))
})

test('each listening task has two local recordings, unique answers and a teaching point',()=>{
  assert.equal(recordings.length+topics.length,69)
  const files=new Set()
  for(const topic of topics)topic.models.forEach((_,i)=>files.add('/assets/path/'+topic.id+'-'+i+'.mp3'))
  for(const code of ['A1','A2','B1','B2','C1']){
    const group=recordings.filter(item=>item.code===code)
    assert.equal(group.length,9)
    for(const item of group){
      assert(item.tip && item.title)
      assert.equal(item.pair.length,2)
      for(const q of item.pair){
        assert(q.answer && q.other && q.answer!==q.other && q.en && q.zh && q.question)
        files.add(grammarAudioPath(q.en))
      }
    }
  }
  assert.equal(files.size,138)
  for(const file of files)assert(statSync('public'+file).size>1500,file)
})
