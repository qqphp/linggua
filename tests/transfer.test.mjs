import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import transfer from '../src/features/training/transfer.json' with {type:'json'}
import extended from '../src/features/training/extended.json' with {type:'json'}
import unseen from '../src/features/training/unseen.json' with {type:'json'}
import scenes from '../src/features/training/dialogues.json' with {type:'json'}

test('each life scene has an application, each upper level a connected passage, and each check two unseen forms',()=>{
  const texts=new Set(scenes.flatMap(s=>s.lines.map(line=>line[0])))
  for(const [kind,list,size] of [['transfer',transfer,36],['extended',extended,27],['unseen',unseen,18]]){
    assert.equal(list.length,size)
    for(const [i,item] of list.entries()){
      assert(item.title && item.text && item.ask && item.answer && item.other && item.phrase && item.meaning && item.task && item.example)
      assert(item.text.toLowerCase().includes(item.phrase.toLowerCase()))
      assert.notEqual(item.answer,item.other)
      assert(!texts.has(item.text))
      texts.add(item.text)
      assert(statSync('public/assets/transfer/'+kind+'-'+(i+1)+'.mp3').size>10000)
      if(kind==='extended')assert(item.text.split(' ').length>=40)
    }
  }
})
