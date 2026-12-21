<script setup lang="ts">defineProps<{index:number}>()</script>
<template>
<svg viewBox="0 0 64 64" aria-hidden="true">
  <g v-if="index===0">
    <rect width="64" height="64" rx="19" fill="#e0f3ff"/>
    <path fill="none" stroke="#2471da" stroke-width="6" d="M14 40v-8a18 18 0 0 1 36 0v8"/>
    <path fill="none" stroke="#67bdff" stroke-linecap="round" stroke-width="4" d="M14 29a18 18 0 0 1 36 0"/>
    <rect x="10" y="32" width="15" height="20" rx="6" fill="#328df9"/><rect x="39" y="32" width="15" height="20" rx="6" fill="#328df9"/>
    <rect x="19" y="31" width="7" height="22" rx="3.5" fill="#235dcc"/><rect x="38" y="31" width="7" height="22" rx="3.5" fill="#235dcc"/>
    <path stroke="#87d6ff" stroke-width="3" stroke-linecap="round" d="M14 37v6m36-6v6"/>
  </g>
  <g v-else-if="index===1">
    <rect width="64" height="64" rx="19" fill="#f0eaff"/>
    <g transform="rotate(21 32 32)">
      <rect x="22" y="9" width="20" height="30" rx="10" fill="#8851df"/>
      <rect x="22" y="9" width="17" height="27" rx="8.5" fill="#ad7bff"/>
      <path stroke="#e3caff" stroke-width="3" stroke-linecap="round" d="M23 20h5m-5 6h5m8-6h5m-5 6h5"/>
      <path fill="none" stroke="#7143cf" stroke-width="4.5" stroke-linecap="round" d="M16 29a16 16 0 0 0 32 0M32 46v7m-8 0h16"/>
    </g>
  </g>
  <g v-else-if="index===3">
    <rect width="64" height="64" rx="19" fill="#dff8ee"/>
    <path d="M9 17q11-5 23 1 12-6 23-1v34q-11-4-23 1-12-5-23-1Z" fill="#129567"/>
    <path d="M12 13q10-3 20 2 10-5 20-2v33q-10-3-20 2-10-5-20-2Z" fill="#fff" stroke="#34bf90" stroke-width="2"/>
    <path d="M32 16v30M17 23l9 1m-9 6 9 1m12-7 9-1m-9 8 9-1" fill="none" stroke="#5ac7a2" stroke-linecap="round" stroke-width="3"/>
  </g>
  <g v-else-if="index===4">
    <rect width="64" height="64" rx="19" fill="#fff0d7"/>
    <path d="M15 39 40 14l11 11-25 25-15 4Z" fill="#ffb833"/>
    <path d="m15 39 11 11-15 4Z" fill="#f3cc94"/><path d="m13 46 6 6-8 2Z" fill="#875233"/>
    <path d="m22 37 19-19" stroke="#ffe181" stroke-width="4"/>
    <path d="m36 18 7-7q3-3 6 0l6 6q3 3 0 6l-7 7Z" fill="#f6854f"/>
    <path d="m36 18 12 12" stroke="white" stroke-width="4"/>
  </g>
  <g v-else>
    <rect width="64" height="64" rx="19" fill="#fff1d8"/>
    <g transform="rotate(-9 32 32)">
      <rect x="15" y="11" width="35" height="44" rx="7" fill="#f79422"/>
      <rect x="14" y="10" width="34" height="43" rx="6" fill="#ffbe38"/>
      <rect x="19" y="16" width="25" height="32" rx="3" fill="white"/>
      <rect x="24" y="8" width="15" height="9" rx="3" fill="#e98524"/>
      <path fill="none" stroke="#ef941d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" d="m25 32 5 5 9-11"/>
    </g>
  </g>
</svg>
</template>
