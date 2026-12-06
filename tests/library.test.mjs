import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answersMatch, matchesLibrary, matchesStatus, pageItems } from '../src/library.ts'

test('library search combines group and trimmed case-insensitive query', () => {
  assert.ok(matchesLibrary('日常', 'Coffee 咖啡', '日常', ' COFFEE '))
  assert.ok(matchesLibrary('日常', 'Coffee 咖啡', '', '咖啡'))
  assert.ok(!matchesLibrary('日常', 'Coffee', '工作', 'coffee'))
  assert.ok(!matchesLibrary('日常', 'Coffee', '', 'tea'))
})

test('learning and review filters handle missing progress and due dates', () => {
  assert.ok(matchesStatus('', undefined, 'new', '2026-12-04'))
  assert.ok(matchesStatus('2026-12-04', undefined, 'started', '2026-12-04'))
  assert.ok(matchesStatus(undefined, '2026-12-04', 'due', '2026-12-04'))
  assert.ok(!matchesStatus(undefined, '2026-12-05', 'due', '2026-12-04'))
  assert.ok(!matchesStatus(undefined, undefined, 'due', '2026-12-04'))
  assert.ok(matchesStatus(undefined, '2026-12-05', 'scheduled', '2026-12-04'))
  assert.ok(matchesStatus('2026-12-04', undefined, 'completed', '2026-12-04', true))
  assert.ok(!matchesStatus('2026-12-04', undefined, 'started', '2026-12-04', true))
  assert.ok(!matchesStatus('', undefined, 'new', '2026-12-04', true))
  assert.ok(!matchesStatus('2026-12-04', undefined, 'completed', '2026-12-04'))
})

test('pagination preserves order, leaves source intact and handles empty results', () => {
  const items = [1, 2, 3, 4, 5, 6, 7]
  assert.deepEqual(pageItems(items, 1, 6), [1, 2, 3, 4, 5, 6])
  assert.deepEqual(pageItems(items, 2, 6), [7])
  assert.deepEqual(pageItems([], 1, 6), [])
  assert.equal(items.length, 7)
})

test('answers accept case, spacing and smart apostrophes without accepting different words', () => {
  assert.ok(answersMatch('  HAS   LIVED ', 'has lived'))
  assert.ok(answersMatch('doesn’t', "doesn't"))
  assert.ok(!answersMatch('live', 'lived'))
  assert.ok(!answersMatch('', 'has lived'))
})
