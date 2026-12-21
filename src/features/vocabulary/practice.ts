export function clozeSentence(sentence:string,term:string){
  const escaped=term.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  if(!escaped)return ''
  const pattern=new RegExp('(?<![A-Za-z])'+escaped+'(?![A-Za-z])','gi')
  return pattern.test(sentence)?sentence.replace(pattern,'______'):''
}
