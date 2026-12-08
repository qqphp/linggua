<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {api} from '../../api'

type RequestLog={id:number;category:string;created:string;method:string;url:string;parameters:unknown}
const result=ref<{items:RequestLog[];total:number;page:number;pages:number;categories:string[]}>({items:[],total:0,page:1,pages:1,categories:[]})
const category=ref(''),day=ref(''),page=ref(1),busy=ref(false),error=ref(''),message=ref('')
async function load(){
  busy.value=true;error.value=''
  try{
    result.value=await api('settings/request-logs?'+new URLSearchParams({category:category.value,page:String(page.value),...(day.value?{day:day.value}:{})}))
    page.value=result.value.page
  }catch(cause){error.value=(cause as Error).message}
  finally{busy.value=false}
}
function filter(){page.value=1;message.value='';void load()}
async function clear(){
  if(!window.confirm('清除全部请求日志？记录将从数据库实际删除，无法恢复。'))return
  busy.value=true;error.value='';message.value=''
  try{
    await api('settings/request-logs',{},'DELETE')
    page.value=1;category.value='';day.value=''
    await load();message.value='请求日志已清除。'
  }catch(cause){error.value=(cause as Error).message}
  finally{busy.value=false}
}
onMounted(load)
</script>

<template>
  <section class="panel stack request-logs" aria-labelledby="request-logs-title" :aria-busy="busy">
    <div class="section-head"><div><h2 id="request-logs-title">请求日志</h2><p class="muted">仅记录主动发起的文本大模型、语音配音和 YouTube 解析请求，不保存响应内容。密钥、鉴权和签名已脱敏。</p></div><button class="secondary" :disabled="busy || !result.categories.length" @click="clear">清除全部日志</button></div>
    <div class="request-log-filters"><label>请求分类<select v-model="category" :disabled="busy" @change="filter"><option value="">全部分类</option><option v-for="name in result.categories" :key="name">{{name}}</option></select></label><label>请求日期<input v-model="day" type="date" :disabled="busy" @change="filter"></label><button class="secondary" :disabled="busy" @click="load">刷新日志</button></div>
    <p v-if="error" class="message bad" role="alert">{{error}}</p><p v-if="message" role="status">{{message}}</p><p v-if="busy" class="muted" role="status">正在读取请求日志…</p>
    <div class="section-head"><small>共 {{result.total}} 条记录</small><small>仅记录启用此功能后的请求</small></div>
    <p v-if="!busy && !result.items.length" class="request-logs-empty muted">暂无请求日志。</p>
    <article v-for="item in result.items" :key="item.id" class="request-log-item"><div class="request-log-meta"><span class="tag">{{item.category}}</span><code>{{item.method}}</code><time :datetime="item.created">{{new Date(item.created).toLocaleString('zh-CN',{hour12:false})}}</time></div><code class="request-log-url">{{item.url}}</code><details><summary>查看请求参数</summary><pre>{{JSON.stringify(item.parameters,null,2)}}</pre></details></article>
    <div v-if="result.pages>1" class="reading-pagination"><button class="secondary" :disabled="busy || page===1" @click="page--;load()">上一页</button><span>{{page}} / {{result.pages}}</span><button class="secondary" :disabled="busy || page===result.pages" @click="page++;load()">下一页</button></div>
  </section>
</template>
