<script setup lang="ts">
import {storeProgress} from '../learning/progressStore'
import {computed,ref} from 'vue'
import {units} from './units'
const {index}=defineProps<{index:number}>()
const unit=units[index]
const key='linggua.writing.v1.'+index
const draft=ref('')
const status=ref('')
const feedback=computed(()=>{
  const text=draft.value.trim()
  if(!text)return ''
  if(!/[a-z]/i.test(text))return '先试着写一个英文单词，可以参考下面的例子。'
  if(/(^|[.!?]\s+)[a-z]/.test(text))return '看看每句话的第一个字母，试着把它改成大写。'
  if(/\bi\b/.test(text))return '表示「我」的 I 在句子中间也要大写。'
  if(/[，。！？]/.test(text))return '试着把中文标点换成英文标点。'
  if(!/[.!?]$/.test(text))return '给最后一句加上句号、问号或感叹号。'
  return '再对照任务和示例，看看意思是否说完整了。'
})
try{draft.value=localStorage.getItem(key)||''}
catch{status.value='无法读取浏览器中的作品。'}
function save(){
  try{
    storeProgress(key,draft.value,true)
    status.value='已保存，可在学习记录里修改。'
  }catch{status.value='未保存，请允许浏览器使用本地存储。'}
}
</script>
<template>
  <section class="project">
    <h3>自由写作 · {{unit.name}}</h3>
    <p>{{unit.project}}</p>
    <textarea v-model="draft" rows="3" lang="en" :aria-label="unit.name+'自由写作'" placeholder="用自己的话写一写…" @input="status=''"/>
    <p v-if="feedback" class="feedback">{{feedback}}</p>
    <details>
      <summary>看示例，检查自己的表达</summary>
      <p lang="en">{{unit.example}}</p>
      <p>{{unit.check}}</p>
    </details>
    <button @click="save">保存作品</button>
    <small role="status">{{status || '选做 · 自评，不计分'}}</small>
  </section>
</template>
<style scoped>
details{margin:12px 0}
summary{color:#09704e;cursor:pointer}
[lang=en]{font-size:18px}
.feedback{font-size:14px;color:#47645b}
.project{text-align:left;width:100%;background:#fff;border:1px solid var(--line);padding:20px;border-radius:14px;margin:12px 0}
.project p{margin:9px 0}
.project textarea{background:white;font-size:17px}
.project button{margin-right:10px}
</style>
