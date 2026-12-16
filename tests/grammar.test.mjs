import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdirSync, statSync } from 'node:fs'
import { lessons, grammarArticle } from '../src/content.ts'
import { completedSentence, grammarArticleTitle, grammarAudioPath } from '../src/features/grammar/audio.ts'
import { answersMatch } from '../src/library.ts'

test('every grammar lesson supports examples, choice and fill-in practice', () => {
  assert.equal(new Set(lessons.map(item => item.title)).size, lessons.length)
  for (const lesson of lessons) {
    assert.ok(lesson.category && lesson.title && lesson.hint, lesson.title)
    assert.ok(lesson.examples.length >= 2, lesson.title)
    for (const [english, chinese] of lesson.examples) assert.ok(english && chinese, lesson.title)
    const [choice, fill] = lesson.questions
    assert.ok(choice.options.length >= 2, lesson.title)
    assert.equal(choice.options.filter(option => answersMatch(option, choice.answer)).length, 1, lesson.title)
    assert.deepEqual(fill.options, [], lesson.title)
    for (const question of lesson.questions) assert.ok(question.text && question.answer && question.why, lesson.title)
  }
})

test('existing lesson identities and the related reading target stay intact', () => {
  assert.deepEqual(lessons.slice(0, 4).map(item => item.title), ['人称代词与 be 动词', '一般现在时', '现在完成时', '疑问与否定'])
  for (const category of ['基础用法', '时态', '从句', '非谓语', '语气']) {
    assert.ok(lessons.some(item => item.category === category), category)
  }
})

test('grammar audio covers every built-in sentence, title and highlighted phrase', () => {
  const answers = lessons.flatMap(lesson => lesson.questions.map(completedSentence))
  assert.ok(answers.includes('Does she like tea?'))
  assert.ok(answers.includes('The meeting starts at 8:30.'))
  for (const text of answers) assert.match(text, /^[A-Z][a-zA-Z0-9 ,:!'.?]+[.?]$/)
  const lines = new Set([
    ...lessons.flatMap(lesson => lesson.examples.map(([en]) => en)),
    ...answers, grammarArticleTitle, ...grammarArticle.flatMap(item => [item.en, item.mark])
  ])
  const files = [...lines].map(text => 'public' + grammarAudioPath(text))
  assert.equal(new Set(files).size, lines.size)
  assert.deepEqual(files.sort(), readdirSync('public/assets/grammar-audio').map(name => 'public/assets/grammar-audio/' + name).sort())
  for (const file of files) assert.ok(statSync(file).size > 1000, file)
})
