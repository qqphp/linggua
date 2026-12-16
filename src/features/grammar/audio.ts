export const grammarArticleTitle = 'How learning has changed my life'

export function completedSentence(question: {text:string;answer:string}) {
  return question.text.replace(/\s*\([^)]*\)$/, '').replace('___', question.answer)
    .replace(/^[a-z]/, letter => letter.toUpperCase())
}

export function grammarAudioPath(text:string) {
  const name = text.toLowerCase().replaceAll("'", '').replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
  return '/assets/grammar-audio/' + name + '.mp3'
}
