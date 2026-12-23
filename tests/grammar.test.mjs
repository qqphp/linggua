import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdirSync, statSync } from 'node:fs'
import { lessons, grammarArticle } from '../src/content.ts'
import { completedSentence, grammarArticleTitle, grammarAudioPath } from '../src/features/grammar/audio.ts'
import { answersMatch } from '../src/library.ts'
import { renderGrammarMarkdown } from '../src/features/grammar/markdown.ts'

test('AI grammar explanations render Markdown structure and escape model HTML', () => {
  const html = renderGrammarMarkdown('### 核心结构\n\n**I** + `am`\n\n- I am Lily.\n- 我是莉莉。\n\n### 常见用法\n\n| 主语 | be |\n| --- | --- |\n| I | am |')
  for (const tag of ['h3', 'strong', 'code', 'ul', 'li', 'table', 'th', 'td']) assert.ok(html.includes('<'+tag+'>'), tag)
  assert.ok(!html.includes('###'))
  assert.ok(!html.includes('**'))
  assert.match(renderGrammarMarkdown('普通文本\n第二行'), /普通文本<br>\n第二行/)
  const unsafe = renderGrammarMarkdown('<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n[链接](javascript:alert(1))\n![图片](https://example.com/a.png)')
  assert.ok(!/<script|<img|href="javascript:/i.test(unsafe))
  assert.ok(unsafe.includes('&lt;script&gt;'))
})

test('every grammar lesson supports examples, choice and fill-in practice', () => {
  assert.equal(new Set(lessons.map(item => item.title)).size, lessons.length)
  for (const lesson of lessons) {
    assert.ok(lesson.category && lesson.title && lesson.hint, lesson.title)
    assert.equal(lesson.examples.length, 5, lesson.title)
    assert.equal(new Set(lesson.examples.map(([english]) => english)).size, 5, lesson.title)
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
