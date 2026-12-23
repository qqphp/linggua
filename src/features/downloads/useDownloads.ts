import type {Video, Job} from '../../api'

import {computed, ref, watch, type Ref} from 'vue'
import {api} from '../../api'

export interface Playlist {title:string;entries:{id:string;title:string;duration:number}[];limited:boolean}
export interface Preview { id:string;title:string;duration:number;source:string; channel?:string; uploaded?:string; views?:number; thumbnail?:string; description?:string; default_tracks?:string[]; tracks:{id:string;label:string}[]; profiles:{height:number;codec:string}[]; chapters:{start:number;title:string}[] }
export function useDownloads(deps: {busy:Ref<boolean>;act:(action: () => Promise<void>, success?: string) => Promise<void>;refresh:() => Promise<void>;video:Ref<Video | undefined>}) {
const jobs = ref<Job[]>([])
const url = ref('')
const collection = ref('入门练习')
const preview = ref<Preview>()
const inspecting=ref(false)
const playlist = ref<Playlist>()
const playlistSelection=ref<string[]>([])
const downloadHeight=ref(720)
const downloadCodec=ref('auto')
const downloadTracks=ref<string[]>(['en','zh'])
const captionFormat=ref('srt')
const heights=computed(()=>[...new Set(preview.value?.profiles.map(x=>x.height)||[720])])
const codecs=computed(()=>[...new Set(preview.value?.profiles.filter(x=>x.height===downloadHeight.value).map(x=>x.codec)||[])])
const codecNames:Record<string,string>={avc:'AVC (H.264)',vp9:'VP9',av1:'AV1'}
watch(url,()=>{
  preview.value=undefined
  playlist.value=undefined
  playlistSelection.value=[]
  downloadTracks.value=['en','zh']
},{flush:'sync'})
async function inspect() {
  if(deps.busy.value)return
  inspecting.value=true
  try {
  await deps.act(async()=>{
    preview.value=undefined;playlist.value=undefined
    const result=await api<Preview|Playlist>('preview',{url:url.value})
    downloadCodec.value='auto';downloadTracks.value=['en','zh']
    if('entries' in result){
      downloadHeight.value=720
      playlist.value=result;playlistSelection.value=[];return
    }
    preview.value=result
    downloadTracks.value=result.default_tracks ?? ['en','zh'].flatMap(language=>{
      const track=result.tracks.find(track=>track.id.split(':')[1]?.split('-')[0]===language)
      return track?[track.id]:[]
    })
    downloadHeight.value=heights.value.find(x=>x<=720)||heights.value.at(-1)||720
  })
  } finally {inspecting.value=false}
}
async function retryCaptions(job:Job){
  await deps.act(async()=>{await api('video/'+job.video_id+'/captions/retry',{});await poll();await deps.refresh()},'字幕已补全')
}
async function download() {
  await deps.act(async()=>{ await api('download',{url:url.value,collection:collection.value,
     height:downloadHeight.value,codec:downloadCodec.value,tracks:downloadTracks.value,caption_format:captionFormat.value,entries:playlist.value?playlistSelection.value:[]})
    url.value=''; await poll() },'已加入下载队列')
}
async function clearJobs(){await deps.act(async()=>{await api('jobs/completed',{},'DELETE');await poll()})}
async function pasteLink(){await deps.act(async()=>{url.value=(await navigator.clipboard.readText()).trim()})}
const states:Record<string,string> = {queued:'等待中',running:'处理中',merging:'合并与校验',failed:'失败',succeeded:'已完成'}
let pollVersion=0, appliedVersion=0
async function poll() {
  const version=++pollVersion
  const items=await api<Job[]>('jobs')
  if(version<appliedVersion)return
  appliedVersion=version
  const nextStates=new Map(items.map(job=>[job.id,job.state]))
  const completed=jobs.value.filter(job=>{
    const state=nextStates.get(job.id)
    return job.state!=='succeeded' && (state==='succeeded' ||
      (!state && job.state!=='failed')) // Older completed jobs can leave the history window.
  })
  jobs.value=items
  if(!completed.length)return
  await deps.refresh()
  const current=deps.video.value
  if(current && completed.some(job=>job.video_id===current.id)){
    const updated=await api<Video>('video/'+current.id)
    if(deps.video.value===current){current.subtitle=updated.subtitle;current.caption_tracks=updated.caption_tracks}
  }
}
function retry(job: Job) { void deps.act(async()=>{ await api('jobs/'+job.id+'/retry',{}); await poll() },'已重新排队') }
const cloudConfirmed=ref(false)
async function transcribe() {
  const current=deps.video.value
  if(!current || !cloudConfirmed.value || current.subtitle?.length)return
  const confirmation=current.unconfirmed_job_id?'?confirmed_job_id='+current.unconfirmed_job_id:''
  await deps.act(async()=>{
    await api('transcribe/'+current.id+confirmation,{})
    current.unconfirmed_job_id=null
    cloudConfirmed.value=false
    await poll()
  },'已加入转写队列')
}

const form={url,collection,preview,inspecting,playlist,playlistSelection,downloadHeight,
  downloadCodec,downloadTracks,captionFormat,heights,codecs,codecNames,inspect,retryCaptions,
  download,clearJobs,pasteLink,states,jobs,retry}
return {form,poll,cloudConfirmed,transcribe}
}
