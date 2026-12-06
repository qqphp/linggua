<script setup lang="ts">

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{audio: UnwrapRef<Ref<string, string>>;
busy: boolean;
dialect: UnwrapRef<Ref<"US" | "GB", "US" | "GB">>;
phonemeGroups: UnwrapRef<{ label: string; items: string[][]; }[]>;
practicePairs: UnwrapRef<ComputedRef<string[][]>>;
practiceSentence: UnwrapRef<ComputedRef<string>>;
record: UnwrapRef<() => Promise<void>>;
recordedPlayer: UnwrapRef<Ref<HTMLAudioElement | undefined, HTMLAudioElement | undefined>>;
recording: UnwrapRef<Ref<boolean, boolean>>;
section: string;
sound: UnwrapRef<Ref<string[], string[]>>;
speak: UnwrapRef<(text: string, variant?: "US" | "GB", rate?: number) => void>;
vowels: UnwrapRef<string[][]>}}>()
const {audio,busy,dialect,phonemeGroups,practicePairs,practiceSentence,record,recordedPlayer,recording,section,sound,speak,vowels}=toRefs(props.state)
</script>
<template>

        <a v-if="section==='practice'" class="back" href="#sounds">返回音标表</a>
        <div class="page-head"><div><p>听清音的区别，再用自己的录音对照练习。</p></div><div class="tabs tight"><button :class="{selected:dialect==='US'}" @click="dialect='US'">美音 US</button><button :class="{selected:dialect==='GB'}" @click="dialect='GB'">英音 UK</button></div></div>
        <div v-if="section!=='practice'" class="draft-grid"><div class="panel stack"><section v-for="{label,items} in phonemeGroups" :key="label"><h2>{{label}}</h2><div class="phoneme-grid"><button v-for="item in items" :key="item[0]" :aria-pressed="sound[0]===item[0]" :class="{selected:sound[0]===item[0]}" @click="sound=item">{{item[dialect==='US'?1:0]}}<small>{{item[2]}}</small></button></div></section></div>
        <aside class="stack"><section class="panel stack sound-detail"><span class="tag">{{dialect==='US'?'美式':'英式'}}发音 · {{vowels.some(item=>item[0]===sound[0])?'元音':'辅音'}}</span><h2 class="phoneme">/{{sound[dialect==='US'?1:0]}}/</h2><p class="muted">在单词里听清这个音</p><button class="secondary sound-word" @click="speak(sound[2])"><span lang="en">{{sound[2]}}</span><span>听示范 ▷</span></button><small>示范来自本机英语合成语音。</small></section><section class="panel stack"><h2>最小对立对 · 听辨差异</h2><div v-for="[a,b] in practicePairs" :key="a" class="two"><button class="secondary" @click="speak(a)">{{a}} ▷</button><button class="secondary" @click="speak(b)">{{b}} ▷</button></div><p class="muted">交替听两个词，留意声音的长短和变化。</p></section><a class="panel dark-panel practice-banner" href="#sounds/practice"><div><h2>录音对比跟读</h2><p>听示范 · 自己读 · A/B 对比</p></div><span>→</span></a></aside></div>
        <div v-else class="draft-grid"><div class="stack"><div class="panel stack"><h2>示范音 · {{dialect==='US'?'美音':'英音'}}</h2><p lang="en">{{practiceSentence}}</p><div class="actions"><button @click="speak(practiceSentence,dialect,1)">常速</button><button class="secondary" @click="speak(practiceSentence,dialect,.7)">慢速 0.7×</button></div></div>
          <section class="panel stack record-panel" :class="{'is-recording':recording}"><h2>你的录音</h2><p>{{recording?'正在录音，完成后点击停止':'准备好后，点击下方开始跟读'}}</p><button class="record-button" :disabled="busy && !recording" @click="record">{{recording?'停止录音':'开始跟读录音'}}</button><small>最长 30 秒 · 录音留在本页</small></section><section class="panel stack"><h2>A/B 对比回放</h2><div class="actions"><button class="secondary" @click="speak(practiceSentence)">A · 示范</button><audio v-if="audio" ref="recordedPlayer" :src="audio" controls aria-label="B · 我的录音"></audio><small v-else>B · 等待录音</small></div><p class="muted">先听 A 示范，再播放 B 录音，比较节奏与发音。这里不提供自动评分。</p></section></div>
          <aside class="panel stack"><h2>最小对立对 · 逐个听辨</h2><div v-for="[a,b] in practicePairs" :key="a" class="two"><button class="plain" @click="speak(a)">{{a}} ▶</button><button class="plain" @click="speak(b)">{{b}} ▶</button></div></aside></div>

</template>
