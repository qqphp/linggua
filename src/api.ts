export async function api<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch('/api/' + path, body === undefined ? undefined : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: path === 'activity'
  })
  const result = await response.json()
  if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '请检查填写内容后重试。')
  return result as T
}
export type Kind = 'video' | 'article' | 'word'
export type Cue = [startMs:number, endMs:number, english:string, chinese:string, source:string]
export interface Video { completed?: number; id: string; title: string; position: number; duration: number; collection: string; updated: string; demo: number; subtitle?: Cue[] }
export interface Article { completed?: number; paragraphs?: number; cover?:string; has_cover?:number; id: number; title: string; category: string; source: string; url: string; published: string; updated: string; position: number; demo: number; body?: [string, string][] }
export interface Word { phonetic?: string; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string }[] }
export interface Folder { kind: Kind; name: string; description: string; sort: number }
export interface Library { grammar?: string[]; videos: Video[]; articles: Article[]; words: Word[]; folders: Folder[]; favorites: {kind: string; item: string}[]; today: string }
export interface Job { error_code?: string; recovery_action?: "none"|"retry"|"resume"|"manual_check"|"fetch_captions"; id: number; kind: string; video_id: string; state: string; progress: number | null; detail: string; resumable: number }
export interface Feed { data: {title: string; url: string; summary: string; date: string; rank_date?: string; score?: number; comments?: number; author?: string}[]; saved: string; warning?: string }
export interface Stats { hours?: {hour:number;kind:string;seconds:number}[]; untimed_seconds?: number; day?: string; total?: {seconds:number;days:number}; types?: {kind:string;seconds:number;entries:number}[]; days: {date: string; seconds: number}[]; recent: {kind: string; label: string; seconds: number; entries: number}[]; reviews: number }


export interface EngineSettings { text_url:string; model:string; workspace:string; region:string; voice_us:string; voice_gb:string; rate:number; tts_voice:string; tts_ready:boolean; text_ready:boolean; asr_ready:boolean; ffmpeg:boolean; node:boolean }

export interface Caption { startMs:number; endMs:number; english:string; chinese:string; source:string }
export interface Paragraph { english:string; chinese:string }
export const captionFromWire = ([startMs,endMs,english,chinese,source]:Cue):Caption => ({startMs,endMs,english,chinese,source})
export const paragraphFromWire = ([english,chinese]:[string,string]):Paragraph => ({english,chinese})

export interface HotTranslation {title:string;author:string;text:string}
export interface HotArticle {id:string;item:Feed['data'][number];source:string;translation:HotTranslation|null;audio_url:string}
export function formatFeedDate(value:string){
  if(!value)return '日期未知'
  const date=new Date(value)
  if(Number.isNaN(date.getTime()))return '日期未知'
  return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Shanghai'}).format(date).replaceAll('/','-')
}
