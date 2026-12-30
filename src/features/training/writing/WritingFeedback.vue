<script setup lang="ts">
import {onBeforeUnmount,ref} from 'vue'
import {api} from '../../../api'

interface Correction {id:number;original:string;corrected:string;reason:string}
const props=defineProps<{draft:string;context:string;textReady:boolean}>()
const emit=defineEmits<{hint:[];feedback:[text:string]}>()
const rows=ref<Correction[]>([])
const busy=ref(false)
const error=ref('')
const submitted=ref('')
let active=true
onBeforeUnmount(()=>{active=false})
async function review(){
  if(busy.value || !props.textReady || !props.draft.trim())return
  const text=props.draft
  busy.value=true
  error.value=''
  try{
    const result=await api<{sentences:Correction[]}>('help',{kind:'writing',text,context:props.context})
    if(!active)return
    if(!result.sentences?.length)throw new Error('未收到逐句反馈，请重试。')
    submitted.value=text
    rows.value=result.sentences
    emit('hint')
    emit('feedback',rows.value.map(row=>row.original+' → '+row.corrected+' · '+row.reason).join('\n'))
  }catch(e){
    error.value=e instanceof TypeError?'暂时无法连接服务，请稍后重试。':(e as Error).message
  }finally{busy.value=false}
}
</script>
<template>
<aside class="critique">
  <small v-if="!textReady">未配置文字模型。可以先用本地检查和本课自查提示，<a href="#settings">配置模型</a>后可选 AI 逐句批改。</small>
  <template v-else>
    <div>
      <small>点击后会将本题、等级和草稿发送给已配置的文字模型，并写入请求日志。请用虚构信息。批改建议仅供参考，不会改写草稿。</small>
      <button class="secondary" :disabled="busy || !draft.trim() || draft.length>3000" @click="review">{{busy?'批改中…':rows.length?'重新批改':'AI 逐句批改'}}</button>
    </div>
    <small v-if="draft.length>3000">每次最多批改 3000 个字符，请先分段。</small>
    <p role="alert" v-if="error">{{error}} 仍可完成本地检查。</p>
    <section v-if="rows.length" aria-live="polite">
      <h3>AI 逐句建议{{submitted===draft?'':' · 草稿已修改，以下针对上一版'}}</h3>
      <article v-for="row in rows" :key="row.id">
        <small>第 {{row.id}} 句 · {{row.original===row.corrected?'可保留':'原文'}}</small>
        <p lang="en">{{row.original}}</p>
        <p v-if="row.original!==row.corrected" class="suggestion" lang="en">{{row.corrected}}</p>
        <p>{{row.reason}}</p>
      </article>
    </section>
  </template>
</aside>
</template>
<style scoped>
.critique{border-top:1px solid var(--line);padding-top:14px}
.critique>div{display:flex;align-items:center;gap:12px}
button{flex:none}
section{margin-top:16px}
article{margin-top:10px;padding:14px;background:#f5f8f6;border-radius:10px}
p{margin-top:5px;white-space:pre-wrap}
[lang=en]{font-size:17px}
.suggestion{color:#096746;border-left:3px solid #7fc6a6;padding-left:10px;font-weight:600}
[role=alert]{color:#974411}
@media(max-width:520px){.critique>div{display:grid}}
</style>
