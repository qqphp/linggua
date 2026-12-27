import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from '@vue/compiler-sfc'
import lessons from '../src/features/training/phonics.json' with {type:'json'}
import {wordAudio} from '../src/features/vocabulary/wordAudio.ts'

const {descriptor}=parse(readFileSync('src/features/training/PhonicsPage.vue','utf8'))
const {contrasts}=await import('data:text/javascript,'+encodeURIComponent(descriptor.script.content))
const examples=lessons.flatMap(lesson=>lesson.words)
const terms=examples.map(w=>w.term)

test('each example splits into selectable chunks with distinct sounds and a spare spelling tile',()=>{
  assert.equal(lessons.length,18)
  assert.equal(new Set(terms).size,54)
  for(const lesson of lessons){
    assert.equal(lesson.words.length,3)
    assert(lesson.note && lesson.title)
    const chunks=lesson.words.flatMap(w=>w.chunks)
    for(const word of lesson.words){
      assert.equal(word.chunks.join(''),word.term)
      assert.equal(new Set(word.chunks).size,word.chunks.length,word.term)
      assert(chunks.some(chunk=>!word.chunks.includes(chunk)),word.term)
      assert.equal(word.sounds.length,word.chunks.length)
      assert(word.zh && word.sounds.some(ipa=>ipa!=='_'))
      for(const other of lesson.words)if(other!==word){
        assert(word.sounds.some((ipa,i)=>ipa!==other.sounds[i]),word.term)
      }
    }
  }
})

test('English sound files are present and silent final e is never treated as an audio file',()=>{
  const sounds=new Set(examples.flatMap(w=>w.sounds))
  sounds.delete('_')
  for(const ipa of sounds){
    const audio=readFileSync('public/assets/sounds/GB/phonemes/'+ipa+'.mp3')
    assert(audio.length>1000 && (audio.toString('ascii',0,3)==='ID3' || audio[0]===255),ipa)
  }
  const silent=examples.filter(w=>w.sounds.includes('_'))
  assert.equal(silent.length,9)
  for(const word of silent){
    assert.equal(word.sounds.indexOf('_'),word.chunks.length-1)
    assert.equal(word.chunks.at(-1),'e')
  }
})

test('all examples and new listening contrasts load from the existing local English word packs',async t=>{
  assert.equal(contrasts.length,lessons.length)
  const words=new Set(terms)
  for(const [left,zhLeft,right,zhRight,note] of contrasts){
    assert(left!==right && zhLeft && zhRight && note)
    assert(!terms.includes(left) && !terms.includes(right),note)
    words.add(left)
    words.add(right)
  }
  t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync('public'+url)))
  for(const term of words){
    const audio=await wordAudio(term,new AbortController().signal)
    assert(audio && audio.size>1000 && audio.type==='audio/mpeg',term)
    const bytes=new Uint8Array(await audio.arrayBuffer())
    assert(bytes[0]===255 && (bytes[1]&224)===224,term)
  }
})
