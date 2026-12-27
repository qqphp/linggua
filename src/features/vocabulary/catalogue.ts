import type {Word} from '../../api'

export const books=[
  {name:'必须掌握',size:1000,focus:'问候、数字、代词和最常用的动作'},
  {name:'日常使用',size:2000,focus:'日常交流和生活场景的常见词'},
  {name:'高频进阶',size:3000,focus:'从生活交流拓展到更丰富的话题'},
  {name:'阅读拓展',size:4000,focus:'扩充读文章和新闻时的词汇量'},
  {name:'深入表达',size:6000,focus:'积累描述细节和表达观点的词汇'},
  {name:'进阶词汇',size:8000,focus:'低频词和专业用语，遇到时再学'}
]
export const exams:Record<string,string>={zk:'中考',gk:'高考',cet4:'四级',cet6:'六级',ky:'考研',ielts:'雅思',toefl:'托福',gre:'GRE'}
export type Entry=[term:string,phonetic:string,meaning:string,tags:string]
export const totalWords=books.reduce((n,b)=>n+b.size,0)

export function bookIndex(index:number){
  let end=0
  return books.findIndex(book=>(end+=book.size)>index)
}

export function asCard([term,phonetic,meaning]:Entry,book:number):Word{
  return {id:0,term,phonetic,meaning,deck:'词库 · '+books[book].name,due:'',examples:[]}
}

export function enrolled(words:Word[]){
  const result=new Map<string,Word>()
  for(const card of words){
    const key=card.term.toLowerCase()
    if(!result.has(key) || (!result.get(key)?.due && card.due))result.set(key,card)
  }
  return result
}

export function findEntries(entries:Entry[],cards:Map<string,Word>,book:number,search:string,exam:string,status:string){
  const query=search.trim().toLowerCase()
  const matches:number[]=[]
  for(const [i,[term,,meaning,tags]] of entries.entries()){
    if(book>=0 && bookIndex(i)!==book)continue
    if(exam && !tags.split(' ').includes(exam))continue
    const lower=term.toLowerCase()
    if(query && !lower.includes(query) && !meaning.includes(query))continue
    const word=cards.get(lower)
    if(status==='fresh' && word?.due || status==='learned' && !word?.due)continue
    if(lower===query)matches.unshift(i)
    else matches.push(i)
  }
  return matches
}
