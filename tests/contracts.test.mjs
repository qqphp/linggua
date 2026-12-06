import assert from 'node:assert/strict'
import {test} from 'node:test'
import {captionFromWire,paragraphFromWire} from '../src/api.ts'
test('named learning models preserve legacy subtitle and paragraph fields',()=>{
 const wire=[300,3500,"My mom's salary",'中文','YouTube 自动字幕'];const before=JSON.stringify(wire)
 assert.deepEqual(captionFromWire(wire),{startMs:300,endMs:3500,english:"My mom's salary",chinese:'中文',source:'YouTube 自动字幕'})
 assert.equal(JSON.stringify(wire),before)
 assert.deepEqual(paragraphFromWire(['English','中文']),{english:'English',chinese:'中文'})
})
