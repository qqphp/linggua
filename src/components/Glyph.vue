<script setup lang="ts">
defineProps<{name:string}>()
const paths:Record<string,string>={
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  next:'m9 5 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',
  tick:'m4 12 5 5L20 6',plus:'M5 12h14M12 5v14',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M12 14v3',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 5q6 7 0 14',
  save:'M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4z',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2M8 17h2',
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3m-3 0h6',
  menu:'M3 5h18M3 12h18M3 19h18'
}
</script>
<template>
<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path v-if="name==='play'" fill="currentColor" d="M6 4q0-2 2-1l13 8q2 1 0 2L8 21q-2 1-2-1z" stroke="none"/>
  <g v-else-if="name==='fire'" stroke="none">
    <path fill="#ff7931" d="M12 1C13 7 3 9 3 15a9 8.5 0 0 0 18 0c0-3-1-6-4-8l-1 4Q17 4 12 1"/>
    <path fill="#ffbc26" d="M11 10q0 3-2 5c-5 9 11 10 8 1l-2-3-1 3Z"/><path fill="#ffe872" d="M13 16c-8 9 6 7 0 0"/>
  </g>
  <path v-else-if="name==='bolt'" fill="#ffca28" stroke="#ffac16" stroke-width="1.3" d="M12 2h7l-5 8h6L8 23l2-9H4Z"/>
  <g v-else-if="name==='sprout'"><path stroke="#23845b" d="M12 21V10"/><path fill="#59c869" stroke="#359e58" d="M12 16Q3 17 2 8q10-1 10 8Zm0-4Q12 2 22 3q0 9-10 9Z"/></g>
  <path v-else :d="paths[name]"/>
</svg>
</template>
<style scoped>.glyph{width:1.25em;height:1.25em;flex:none;vertical-align:middle}</style>
