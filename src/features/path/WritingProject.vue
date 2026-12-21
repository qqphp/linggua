<script setup lang="ts">
import {ref} from 'vue'
import {units} from './units'
const {index}=defineProps<{index:number}>()
const unit=units[index]
const key='linggua.writing.v1.'+index
const draft=ref('')
const status=ref('')
try{draft.value=localStorage.getItem(key)||''}
catch{status.value='无法读取浏览器中的作品。'}
function save(){
  try{
    localStorage.setItem(key,draft.value)
    status.value='已保存，可在学习记录里修改。'
  }catch{status.value='未保存，请允许浏览器使用本地存储。'}
}
</script>
<template>
  <section class="project">
    <h3>自由写作 · {{unit.name}}</h3>
    <p>{{unit.project}}</p>
    <textarea v-model="draft" rows="3" lang="en" :aria-label="unit.name+'自由写作'" placeholder="用自己的话写一写…" @input="status=''"/>
    <p>写完读给自己听，再检查一下。{{unit.check}}</p>
    <button @click="save">保存作品</button>
    <small role="status">{{status || '选做 · 自评，不计分'}}</small>
  </section>
</template>
<style scoped>
.project{text-align:left;width:100%;background:#f5f9f8;padding:16px;border-radius:14px;margin:12px 0}
.project p{margin:9px 0}
.project textarea{background:white;font-size:17px}
.project button{margin-right:10px}
</style>
