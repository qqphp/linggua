import type {Library, Stats} from '../../api'
import {computed, ref, type Ref} from 'vue'
import {api} from '../../api'

type Act = (action: () => Promise<void>, success?: string) => Promise<void>

export function useDashboard({lib,stats,act}: {lib:Ref<Library>;stats:Ref<Stats>;act:Act}) {
const statsDay = ref('')
const pastStats = ref<Stats>()
const dashboard = computed(() => pastStats.value || stats.value)
const dashboardDate = computed(() => statsDay.value || lib.value.today)
const dashboardSeconds = computed(() => dashboard.value.types?.reduce((sum,item)=>sum+item.seconds,0) || 0)
const dayTimeline=computed(()=>{
  const hours=dashboard.value.hours||[]
  const start=Math.min(7,...hours.map(x=>x.hour)),end=Math.max(21,...hours.map(x=>x.hour))
  return Array.from({length:end-start+1},(_,i)=>{
    const hour=start+i,items=hours.filter(x=>x.hour===hour)
    return {hour,items,seconds:items.reduce((sum,item)=>sum+item.seconds,0)}
  })
})
const timelineMax=computed(()=>Math.max(60,...dayTimeline.value.map(x=>x.seconds)))
const activityNames:Record<string,string> = {video:'视频精听',article:'阅读理解',word:'单词复习',grammar:'语法与写作',sound:'听说与发音',translate:'翻译学习'}
async function selectStatsDay(day:string) {
  if(!day || day>lib.value.today)return
  await act(async()=>{
    const result=await api<Stats>('stats?day='+day)
    if(result.day!==day)throw new Error('统计服务需要更新，请重新启动灵瓜后再查看历史日期。')
    statsDay.value=day;pastStats.value=result
  })
}
function shiftStatsDay(offset:number) {
  const day=new Date(dashboardDate.value+'T12:00:00');day.setDate(day.getDate()+offset)
  void selectStatsDay(day.toLocaleDateString('sv-SE'))
}
function changeStatsDate(event:Event) { void selectStatsDay((event.target as HTMLInputElement).value) }
const dashboardWeek = computed(()=>{
  if(!dashboardDate.value)return []
  const day=new Date(dashboardDate.value+'T12:00:00')
  return Array.from({length:7},(_,i)=>{
    const date=new Date(day);date.setDate(date.getDate()-6+i)
    const key=date.toLocaleDateString('sv-SE')
    return {date:key,label:date.toLocaleDateString('zh-CN',{weekday:'short'}),seconds:dashboard.value.days.find(x=>x.date===key)?.seconds||0}
  })
})
const libraryProgress = computed(()=>[
  {label:'视频 · 已标记学完',count:lib.value.videos.filter(x=>x.completed).length,total:lib.value.videos.length,kind:'video'},
  {label:'文章 · 已标记读完',count:lib.value.articles.filter(x=>x.completed).length,total:lib.value.articles.length,kind:'article'},
  {label:'单词 · 已安排下次复习',count:lib.value.words.filter(x=>x.due>lib.value.today).length,total:lib.value.words.length,kind:'word'}
])

return {statsDay,pastStats,dashboard,dashboardDate,dashboardSeconds,dayTimeline,timelineMax,activityNames,dashboardWeek,libraryProgress,selectStatsDay,shiftStatsDay,changeStatsDate}
}
