<script setup lang="ts">
import orange from '../daily/orange.svg'
defineProps<{word:string}>()
</script>
<template>
<svg class="cafe" viewBox="0 0 560 266" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="sky"><stop stop-color="#daf5ea" stop-opacity="0"/><stop stop-color="#a9e6f3" offset="1"/></linearGradient>
    <linearGradient id="glass" x2="0" y2="1"><stop stop-color="#357773"/><stop offset="1" stop-color="#6fb797"/></linearGradient>
    <linearGradient id="sunny" x2="0" y2="1"><stop stop-color="#ffdb6f"/><stop offset="1" stop-color="#ffae46"/></linearGradient>
    <path id="stripe" d="M0 0h40v47a20 17 0 0 1-40 0Z"/>
    <g id="leaf"><path d="M0 0q-48-5-38-43Q0-36 0 0" fill="#57b779"/><path d="M-27-30-1 0" stroke="#228363" stroke-width="3" stroke-linecap="round"/></g>
    <g id="flower" fill="#fffdf0"><circle cx="-4" r="4"/><circle cy="-4" r="4"/><circle cx="4" r="4"/><circle cy="4" r="4"/><circle r="3" fill="#ffc258"/></g>
    <g id="cup"><ellipse rx="28" ry="5" fill="#ad5f28" opacity=".22"/><path d="M13-28q27-8 19 7-4 8-18 9" stroke="#fffcde" stroke-width="5"/><path d="M-22-33h44Q21 1 0 1t-22-34" fill="#fffcde"/><ellipse cy="-33" rx="22" ry="5" fill="#fff"/><ellipse cy="-32" rx="19" ry="3" fill="#a06140"/><path d="M-6-44q5-6 0-13t0-13m11 25q6-4 0-12" stroke="white" stroke-width="3" stroke-linecap="round"/></g>
  </defs>
  <path fill="url(#sky)" d="M0 0h560v266H0z"/>
  <circle cx="176" cy="58" r="34" fill="#fff6b7" opacity=".55"/><circle cx="176" cy="58" r="26" fill="#ffdf79"/>
  <path fill="#fffdf0" d="M46 87q0-14 17-15 10-31 39-11 17-6 23 9 22 0 25 17ZM170 126q2-21 29-19 21-42 53-5 20-9 36 24Z"/>
  <path d="M0 266Q57 198 89 197v-42l31-26 29 26v18h10v-35h37v53l46-9v84H0" fill="#a2dec9"/>
  <path d="M87 152h65v9H87zM111 173h11v17h-11zm57-26h8v12h-8zm14 0h8v12h-8z" fill="#ddf7e9"/>
  <path d="M26 266q-2-38 31-36-3-28 31-29c20-62 90-54 98 0 31-11 68 16 71 65" fill="#76c999"/>
  <path d="M263 0h297v266H263z" fill="#fff0bf"/>
  <path d="M279 36h281v199H279z" fill="#219779"/>
  <path d="M289 49h260v167H289z" fill="url(#glass)"/>
  <path d="M312 192q37-26 63-5 33-67 96-15 60-54 77-34v79H311" fill="#9aca8b" opacity=".5"/>
  <path d="M416 43v179m-131-12h275" stroke="#247560" stroke-width="9"/>
  <path d="M291 118l60-60h19l-79 79zm155 25 90-90h8v19l-98 98z" fill="#e6fffc" opacity=".13"/>
  <path d="M477 55v36" stroke="#744438" stroke-width="3"/><circle cx="477" cy="102" r="11" fill="#ffed98"/>
  <path d="M450 100q5-20 27-20t27 20Z" fill="#ffba57"/>
  <path d="M250 45h310v29q-26 12-40-3-20 20-40 0-20 20-40 0-20 20-40 0-20 20-40 0-20 20-40 0-20 20-40 0-22 15-30-4Z" fill="#286957" opacity=".22"/>
  <g transform="translate(240 -5)">
    <rect x="-2" y="5" width="324" height="4" rx="2" fill="#e89741"/>
    <g fill="#fffce4"><use href="#stripe"/><use href="#stripe" x="80"/><use href="#stripe" x="160"/><use href="#stripe" x="240"/></g>
    <g fill="url(#sunny)"><use href="#stripe" x="40"/><use href="#stripe" x="120"/><use href="#stripe" x="200"/><use href="#stripe" x="280"/></g>
    <rect y="42" width="320" height="6" fill="#ed921d" opacity=".27"/>
  </g>
  <g transform="translate(520 214)">
    <use href="#leaf" transform="rotate(-21) scale(.8)"/><use href="#leaf" transform="rotate(16) scale(1.1)"/><use href="#leaf" transform="rotate(66) scale(1.35)"/><use href="#leaf" transform="rotate(105) scale(.8)"/>
    <path d="M-22-6h44l-6 40h-32z" fill="#e0814c"/><rect x="-26" y="-9" width="52" height="10" rx="3" fill="#ffaf61"/>
  </g>
  <path fill="#d98946" d="M166 239h394v27H155z"/><path d="M197 217h363v32H155Z" fill="#ffce84"/><path d="M155 251h405" stroke="#ffe8a6" stroke-width="5"/>
  <g transform="translate(274 68) rotate(-5 90 75)">
    <image :href="orange" width="174" height="160"/>
    <ellipse cx="27" cy="142" rx="20" ry="14" fill="#ffb225" stroke="#f69a13" stroke-width="2"/>
    <ellipse cx="146" cy="141" rx="20" ry="14" fill="#ffb225" stroke="#f69a13" stroke-width="2"/>
  </g>
  <g transform="translate(341 227) rotate(-3)">
    <rect x="-68" y="-5" width="141" height="14" rx="4" fill="#118c74"/>
    <path d="M-65-9Q-36-21 2-4 36-22 69-9v11Q36-3 2 6-32-4-65 2" fill="#ffffe7"/>
    <path d="M-64-6q37-6 66 10 28-14 67-10M2-4v10" stroke="#ecd7a4" stroke-width="2"/>
    <path d="M36-5h11v18l-6-4-5 4" fill="#ff8953"/>
  </g>
  <use href="#cup" x="453" y="234"/>
  <g transform="rotate(-6 225 107)">
    <path d="M168 70h81q30 0 30 30 0 19-12 25l10 21-29-13h-80q-32 0-32-32t32-31Z" fill="white" stroke="#ceefe4" stroke-width="3"/>
    <text x="208" y="112" text-anchor="middle" fill="#166c57" font-family="Segoe UI, sans-serif" font-weight="800" :font-size="word.length>7?21:29">{{word}}</text>
  </g>
  <path d="M2 266q19-21 51-17-7-30 26-26 23-42 54-15 36-17 49 15 42-4 49 43" fill="#41b28a"/>
  <use href="#leaf" transform="translate(165 248) rotate(53)"/><use href="#leaf" transform="translate(119 250) rotate(-15) scale(.7)"/>
  <use href="#flower" x="86" y="231"/><use href="#flower" x="148" y="248"/><use href="#flower" x="201" y="241"/>
  <path d="m247 164 3 10 10 3-10 4-3 11-4-11-11-4 11-3Z" fill="#fffabc"/>
</svg>
</template>
<style scoped>.cafe{position:absolute;right:0;bottom:0;height:100%;pointer-events:none}</style>
