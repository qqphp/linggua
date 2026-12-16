<script setup lang="ts">
import orange from './orange.svg'
</script>
<template>
<div class="meadow" aria-hidden="true">
  <svg viewBox="0 0 760 300" preserveAspectRatio="none">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#a6e8f4"/><stop offset="1" stop-color="#f9ffda"/></linearGradient>
      <linearGradient id="glow"><stop stop-color="#e1faf1"/><stop offset=".4" stop-color="#e1faf1" stop-opacity=".94"/><stop offset=".8" stop-color="#e1faf1" stop-opacity="0"/></linearGradient>
      <linearGradient id="field" x2=".1" y2="1"><stop stop-color="#c2ec73"/><stop offset="1" stop-color="#87d863"/></linearGradient>
      <path id="cloud" d="M0 0q1-18 24-16 12-41 50-27 14 6 18 24Q117-26 125 0Z" fill="#fffdf2"/>
      <g id="fir"><path d="M0 0q-4-15 16-48Q33-23 32 0h-9l14 17H-5L9 0" fill="#4cb898"/><path d="M16-23v53" stroke="#349f7f" stroke-width="3"/></g>
    </defs>
    <path fill="url(#sky)" d="M0 0h760v300H0z"/>
    <circle cx="690" cy="56" r="36" fill="#ffffc2" opacity=".42"/><circle cx="690" cy="56" r="28" fill="#ffe27b"/>
    <use href="#cloud" x="657" y="100"/><use href="#cloud" transform="translate(359 91) scale(.84)"/><use href="#cloud" transform="translate(295 150) scale(.5)"/>
    <path d="M254 209Q308 180 384 122Q409 107 436 141T526 184L646 126Q667 107 682 123L770 190V275H234" fill="#8cddca"/>
    <path d="M230 202Q315 145 380 163T504 190Q566 188 642 172T760 128V265H230" fill="#5fc9ab"/>
    <path d="M155 214Q288 151 422 201T760 166V300H155" fill="#a2e584"/>
    <use href="#fir" transform="translate(354 199) scale(.82)"/><use href="#fir" transform="translate(385 203) scale(.54)"/>
    <use href="#fir" transform="translate(700 175) scale(.87)"/><use href="#fir" transform="translate(733 164) scale(1.25)"/>
    <path d="M324 218Q523 178 604 188T760 183V300H324" fill="#68c780"/>
    <path d="M0 259Q287 245 364 218T566 214Q649 229 760 211V300H0" fill="url(#field)"/>
    <path d="M0 0h760v300H0z" fill="url(#glow)"/>
    <path d="M-10 263Q65 257 156 284T376 273Q544 233 770 260V310H-10" fill="#a3df74" opacity=".58"/>
    <path d="M0 291q129-21 245 9H0" fill="#81d789"/>
  </svg>
  <svg class="friend" viewBox="0 0 420 300" preserveAspectRatio="xMaxYMax meet">
    <defs>
      <g id="flower"><path stroke="#45aa63" d="M0 0v14" stroke-width="2.5"/><path fill="#fff" d="M0-4C-11-14-13-2-6 0c-12 6 0 13 4 5 3 12 13 4 6-2 13 4 11-10 1-6 4-9-7-10-5-1"/><circle r="4" fill="#ffc83b"/></g>
      <path id="blade" d="M0 0q-12-24-15-14t15 14q-1-25 6-20T0 0q15-20 16-12T0 0" fill="#46b664"/>
      <linearGradient id="cover" x2=".1" y2="1"><stop stop-color="#1fbf99"/><stop offset="1" stop-color="#008c78"/></linearGradient>
      <linearGradient id="paw" x2=".2" y2="1"><stop stop-color="#ffda51"/><stop offset="1" stop-color="#ff9915"/></linearGradient>
    </defs>
    <g fill="#29878a">
      <path d="M114 71v26c-13-4-15 11-4 9q8-1 8-10V81l14-4v13c-12-3-14 11-4 10q8-2 8-9V64Z" transform="rotate(-12 120 80)"/>
      <path d="M319 110v19c-13-2-13 12-4 11q9 0 8-11v-10l10 3-2-7Z" transform="translate(23 -3) rotate(16 325 125)"/>
    </g>
    <path d="M87 139q2 12 11 13-10 3-11 12-2-10-11-12 10-3 11-13M335 160q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9" fill="#fff7a0"/>
    <ellipse cx="231" cy="260" rx="143" ry="17" fill="#369859" opacity=".34"/>
    <ellipse cx="219" cy="253" rx="96" ry="12" fill="#29774d" opacity=".3"/>
    <g transform="rotate(6 220 150)">
      <ellipse cx="222" cy="208" rx="68" ry="51" fill="#ec8814"/>
      <image :href="orange" x="116" y="29" width="209" height="192"/>
    </g>
    <g fill="url(#paw)" stroke="#e98818" stroke-width="2">
      <ellipse cx="151" cy="238" rx="24" ry="29" transform="rotate(-36 151 238)"/>
      <ellipse cx="283" cy="238" rx="24" ry="29" transform="rotate(36 283 238)"/>
    </g>
    <path d="M140 185q47-7 77 17 30-24 74-17l-18 57-56 17-59-18Z" fill="#fffef4" stroke="#f3b754" stroke-width="2"/>
    <path d="M143 191q33-4 74 14 39-20 73-14l-16 47-57 21-55-16Z" fill="#ffebc8"/>
    <path d="M134 194q40-3 83 15 42-18 83-15l-18 53q-25-1-65 17-41-18-65-17Z" fill="url(#cover)" stroke="#087f68" stroke-width="3" stroke-linejoin="round"/>
    <path d="M213 209v52h8v-52" fill="#086353" opacity=".52"/>
    <path d="M173 218q14-7 15 4t-9 11q-21-13-11-16 4-1 5 1" fill="#fdf7c9"/>
    <path d="M250 204l-1 15 6-5 5 3 2-16" fill="#ffcc45"/>
    <g fill="url(#paw)" stroke="#ed9017" stroke-width="2">
      <ellipse cx="143" cy="213" rx="18" ry="14" transform="rotate(29 143 213)"/>
      <ellipse cx="290" cy="212" rx="18" ry="14" transform="rotate(-27 290 212)"/>
    </g>
    <g transform="translate(75 209) rotate(-6)">
      <path d="M3 7h39l-4 42q-15 6-30-1Z" fill="#fffcdf"/><path d="M5 17h36l-2 23H7" fill="#ca7e44"/>
      <path d="M1 8h43M6 2h33" stroke="#344556" stroke-width="7" stroke-linecap="round"/>
      <path d="M17-9q-7-6-1-12m13 11q-10-9-1-18" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>
      <ellipse cx="23" cy="29" rx="5" ry="8" fill="#fff3ca" transform="rotate(35 23 29)"/>
    </g>
    <use href="#blade" x="33" y="234"/><use href="#blade" x="355" y="252"/><use href="#blade" transform="translate(184 286) scale(.5)"/>
    <use href="#flower" x="56" y="249"/><use href="#flower" transform="translate(24 279) scale(.7)"/>
    <use href="#flower" x="330" y="246"/><use href="#flower" transform="translate(316 257) scale(.65)"/>
    <path d="M326 300q4-27 32-24-4-27 24-27-6-32 38-45v96" fill="#46bd72"/>
    <path d="M343 300q36-19 63-45m-32 24-7-19m19 9 17 1" stroke="#24995c" stroke-width="4" stroke-linecap="round" fill="none"/>
    <use href="#flower" x="397" y="239"/><use href="#blade" transform="translate(0 271) scale(.55)"/>
  </svg>
</div>
</template>
<style scoped>
.meadow,.meadow svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.meadow .friend{left:auto;width:54%;height:auto;max-height:100%;top:auto;aspect-ratio:1.4}
</style>
