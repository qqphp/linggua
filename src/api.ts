export async function api<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch('/api/' + path, body === undefined ? undefined : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: path === 'activity'
  })
  const result = await response.json()
  if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '请检查填写内容后重试。')
  return result as T
}
export type Kind = 'video' | 'article' | 'word'
export type Cue = [number, number, string, string, string]
export interface Video { completed?: number; id: string; title: string; position: number; duration: number; collection: string; updated: string; demo: number; subtitle?: Cue[] }
export interface Article { completed?: number; paragraphs?: number; cover?:string; has_cover?:number; id: number; title: string; category: string; source: string; url: string; published: string; updated: string; position: number; demo: number; body?: [string, string][] }
export interface Word { phonetic?: string; id: number; term: string; meaning: string; deck: string; due: string; examples: { sentence: string; source: string }[] }
export interface Folder { kind: Kind; name: string; description: string; sort: number }
export interface Library { grammar?: string[]; videos: Video[]; articles: Article[]; words: Word[]; folders: Folder[]; favorites: {kind: string; item: string}[]; today: string }
export interface Job { id: number; kind: string; video_id: string; state: string; progress: number | null; detail: string; resumable: number }
export interface Feed { data: {title: string; url: string; summary: string; date: string; rank_date?: string; score?: number; comments?: number; author?: string}[]; saved: string; warning?: string }
export interface Stats { hours?: {hour:number;kind:string;seconds:number}[]; untimed_seconds?: number; day?: string; total?: {seconds:number;days:number}; types?: {kind:string;seconds:number;entries:number}[]; days: {date: string; seconds: number}[]; recent: {kind: string; label: string; seconds: number; entries: number}[]; reviews: number }

