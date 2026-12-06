import type {Video, Job} from '../../api'

import {computed, ref} from 'vue'
import {api} from '../../api'

import type {Ref, ComputedRef} from 'vue'

export interface Playlist {title:string;entries:{id:string;title:string;duration:number}[];limited:boolean}
export interface Preview { id:string;title:string;duration:number;source:string; channel?:string; uploaded?:string; views?:number; thumbnail?:string; description?:string; tracks:{id:string;label:string}[]; profiles:{height:number;codec:string}[]; chapters:{start:number;title:string}[] }
export function useDownloads(deps: {busy:Ref<boolean>;act:(action: () => Promise<void>, success?: string) => Promise<void>;refresh:() => Promise<void>;jobs:Ref<Job[]>;video:Ref<Video | undefined>;id:ComputedRef<string>}) {
const form = ref('')
const url = ref('')
const collection = ref('入门练习')
interface Playlist {title:string;entries:{id:string;title:string;duration:number}[];limited:boolean}
interface Preview { id:string;title:string;duration:number;source:string; channel?:string; uploaded?:string; views?:number; thumbnail?:string; description?:string; tracks:{id:string;label:string}[]; profiles:{height:number;codec:string}[]; chapters:{start:number;title:string}[] }
const preview = ref<Preview>()
const inspecting=ref(false)
const playlist = ref<Playlist>()
const playlistSelection=ref<string[]>([])
const permission = ref(false)
const downloadHeight=ref(720)
const downloadCodec=ref('auto')
const downloadTrack=ref<string|null>(null)
const captionFormat=ref('srt')
const heights=computed(()=>[...new Set(preview.value?.profiles.map(x=>x.height)||[720])])
const codecs=computed(()=>[...new Set(preview.value?.profiles.filter(x=>x.height===downloadHeight.value).map(x=>x.codec)||[])])
const codecNames:Record<string,string>={avc:'AVC (H.264)',vp9:'VP9',av1:'AV1'}
async function inspect() {
  if(deps.busy.value)return
  inspecting.value=true
  try {
  await deps.act(async()=>{
    preview.value=undefined;playlist.value=undefined
    const result=await api<Preview|Playlist>('preview',{url:url.value})
    if('entries' in result){
      playlist.value=result;playlistSelection.value=[];permission.value=false;return
    }
    preview.value=result
    downloadHeight.value=heights.value.find(x=>x<=720)||heights.value.at(-1)||720
    downloadCodec.value='auto';downloadTrack.value=null
  })
  } finally {inspecting.value=false}
}
async function retryCaptions(job:Job){
  await deps.act(async()=>{await api('video/'+job.video_id+'/captions/retry',{});await poll();await deps.refresh()},'字幕已补全')
}
async function download() {
  await deps.act(async()=>{ await api('download',{url:url.value,collection:collection.value,permission:permission.value,
     height:downloadHeight.value,codec:downloadCodec.value,track:downloadTrack.value,caption_format:captionFormat.value,entries:playlist.value?playlistSelection.value:[]})
    preview.value=undefined;playlist.value=undefined; permission.value=false; url.value=''; await poll() },'已加入下载队列')
}
async function clearJobs(){await deps.act(async()=>{await api('jobs/completed',{},'DELETE');await poll()})}
async function pasteLink(){await deps.act(async()=>{url.value=(await navigator.clipboard.readText()).trim();preview.value=undefined;playlist.value=undefined})}
const states:Record<string,string> = {queued:'等待中',running:'处理中',merging:'合并与校验',failed:'失败',succeeded:'已完成'}
async function poll() {
  const previous=deps.jobs.value
  deps.jobs.value=await api<Job[]>('jobs')
  const completed=deps.jobs.value.filter(x=>x.state==='succeeded' && previous.some(old=>old.id===x.id && old.state!=='succeeded'))
  if(completed.length){
    await deps.refresh()
    if(deps.video.value && completed.some(x=>x.video_id===deps.video.value?.id)) deps.video.value=await api('video/'+deps.video.value.id)
  }
}
function retry(job: Job) { void deps.act(async()=>{ await api('jobs/'+job.id+'/retry',{}); await poll() },'已重新排队') }
const cloudConfirmed=ref(false)
async function transcribe() {
  await deps.act(async()=>{ await api('transcribe/'+deps.id.value,{}); await poll(); cloudConfirmed.value=false },'已加入转写队列')
}

return {form,url,collection,preview,inspecting,playlist,playlistSelection,permission,downloadHeight,downloadCodec,downloadTrack,captionFormat,heights,codecs,codecNames,inspect,retryCaptions,download,clearJobs,pasteLink,states,poll,retry,cloudConfirmed,transcribe}
}
