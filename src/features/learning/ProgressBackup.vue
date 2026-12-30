<script setup lang="ts">
import {ref} from 'vue'
import {conflict,download,inspect,preview,restore,snapshot,status,summary,retryProgress,type Snapshot} from './progressStore'
const error=ref(''),working=ref(false)
async function run(action:()=>Promise<void>){
  error.value=''
  working.value=true
  try{await action()}catch(e){error.value='操作未完成，请检查备份文件与本机服务。'+(e as Error).message}
  finally{working.value=false}
}
function load(event:Event){
  const input=event.target as HTMLInputElement
  const file=input.files?.[0]
  if(file)void run(()=>inspect(file))
  input.value=''
}
function choose(data:Snapshot){
  if(confirm('将使用所选的整份记录，替换前会在此浏览器保留上一份副本。继续吗？'))void run(()=>restore(data))
}
</script>
<template>
<details class="panel backup" :open="!!conflict">
  <summary>学习进度备份与恢复 · {{status}}</summary>
  <p>包含跟学、复习排期、测评、课程 XP、视频课打卡和作品。单词本、媒体、学习时长需另行备份本机数据目录。备份含私人作品，请妥善保存。</p>
  <div class="actions">
    <button class="secondary" @click="download()">导出学习进度</button>
    <label>预览备份 <input type="file" accept=".json" @change="load"></label>
    <button class="plain" @click="run(()=>inspect())">查看上次替换前的副本</button>
    <button class="plain" @click="retryProgress">重新同步</button>
  </div>
  <p v-if="error" role="alert">{{error}}</p>
  <div v-if="conflict || preview">
    <p>本浏览器 · {{summary(snapshot())}}</p>
    <template v-if="conflict">
      <p>本机数据库 · {{summary(conflict)}}</p>
      <button :disabled="working" @click="download(conflict)">导出数据库中的进度</button>
      <button :disabled="working" @click="choose(conflict)">采用数据库记录</button>
      <button :disabled="working" @click="choose(snapshot())">采用浏览器记录</button>
    </template>
    <template v-else-if="preview">
      <p>所选备份 · {{summary(preview)}}</p>
      <button :disabled="working" @click="choose(preview)">确认恢复整份进度</button>
      <button class="plain" @click="preview=undefined">取消</button>
    </template>
  </div>
</details>
</template>
<style scoped>
summary{cursor:pointer;font-weight:650}
.backup{overflow-wrap:anywhere}
input{max-width:100%}
button{margin:4px}
</style>
