<script setup lang="ts">
import {computed,ref} from 'vue'
const props=defineProps<{sentence:string}>()
const emit=defineEmits<{change:[text:string]}>()
const clean=props.sentence.normalize('NFKC').replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}'\s]/gu,' ').replace(/\s+/g,' ').trim()
const letters=!clean.includes(' ')
const parts=clean.split(letters?'':' ')
const tiles=parts.map((_,i)=>i)
for(let i=tiles.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[tiles[i],tiles[j]]=[tiles[j],tiles[i]]
}
if(tiles.every((id,i)=>parts[id]===parts[i]))tiles.reverse()
const chosen=ref<number[]>([])
const text=computed(()=>chosen.value.map(i=>parts[i]).join(letters?'':' '))
function choose(id?:number){
  if(id===undefined)chosen.value.pop()
  else chosen.value.push(id)
  emit('change',text.value)
}
</script>
<template>
  <section class="tiles">
    <p>按顺序点{{letters?'字母':'单词'}}，拼好后检查。也可以直接在下面输入。</p>
    <button v-for="id in tiles" :key="id" type="button" class="secondary" lang="en" :disabled="chosen.includes(id)" @click="choose(id)">{{parts[id]}}</button>
    <button class="plain" type="button" :disabled="!chosen.length" @click="choose()">撤回</button>
  </section>
</template>
<style scoped>
.tiles{display:flex;gap:8px;flex-wrap:wrap}
.tiles p{flex-basis:100%;font-size:14px;color:var(--muted)}
.tiles button.secondary{overflow-wrap:anywhere;max-width:100%;font-size:17px;border-color:#add3c4;box-shadow:0 2px #d4e6e1}
</style>
