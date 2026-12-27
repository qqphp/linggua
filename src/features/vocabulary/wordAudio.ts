type Clip=[pack:number,offset:number,length:number]
const base='/assets/vocabulary/audio/'
let index:Record<string,Clip>|undefined
let last:{pack:number;data:Blob}|undefined

export async function wordAudio(term:string,signal:AbortSignal){
  const key=term.trim().toLowerCase()
  if(!/^[a-z]+$/.test(key))return
  if(!index){
    const response=await fetch(base+'index.json',{signal})
    if(!response.ok)throw new Error('单词发音目录加载失败，请刷新再试。')
    index=await response.json() as Record<string,Clip>
  }
  if(!Object.hasOwn(index,key))return
  const [pack,start,length]=index[key]
  if(last?.pack!==pack){
    const response=await fetch(base+pack+'.bin',{signal})
    if(!response.ok)throw new Error('本地发音加载失败，请刷新再试。')
    last={pack,data:await response.blob()}
  }
  if(start+length>last.data.size)throw new Error('本地发音文件不完整，请刷新再试。')
  return last.data.slice(start,start+length,'audio/mpeg')
}
