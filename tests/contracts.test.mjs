import assert from 'node:assert/strict'
import {test} from 'node:test'
import {captionFromWire,paragraphFromWire,formatFeedDate} from '../src/api.ts'
test('named learning models preserve legacy subtitle and paragraph fields',()=>{
 const wire=[300,3500,"My mom's salary",'中文','YouTube 自动字幕'];const before=JSON.stringify(wire)
 assert.deepEqual(captionFromWire(wire),{startMs:300,endMs:3500,english:"My mom's salary",chinese:'中文',source:'YouTube 自动字幕'})
 assert.equal(JSON.stringify(wire),before)
 assert.deepEqual(paragraphFromWire(['English','中文']),{english:'English',chinese:'中文'})
})

test('feed dates share one format across RSS and Atom sources',()=>{
  for(const date of ['2026-12-07T01:00:00Z','Mon, 07 Dec 2026 01:00:00 +0000','2026-12-07']){
    assert.equal(formatFeedDate(date),'2026-12-07')
  }
  assert.equal(formatFeedDate('2026-12-06T23:00:00Z'),'2026-12-07')
  assert.equal(formatFeedDate(''),'日期未知')
  assert.equal(formatFeedDate('not a date'),'日期未知')
})
