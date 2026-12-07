<script setup lang="ts">
import {computed, nextTick, onMounted, ref} from 'vue'
import {api} from '../../api'
import AudioPlayer from '../../components/AudioPlayer.vue'

type Voice={name:string;voice:string;description:string;gender:string;languages:string[];preview_url:string}
type Catalog={model:string;source_url:string;checked_on:string;voices:Voice[]}
const props=defineProps<{modelValue:string}>()
const emit=defineEmits<{(event:'update:modelValue',value:string):void}>()
const catalog=ref<Catalog>()
const loading=ref(false),error=ref(''),query=ref(''),gender=ref(''),preview=ref('')
const player=ref<InstanceType<typeof AudioPlayer>>()
const selected=computed(()=>catalog.value?.voices.find(voice=>voice.voice===props.modelValue))
const previewVoice=computed(()=>catalog.value?.voices.find(voice=>voice.voice===(preview.value||props.modelValue)))
const visible=computed(()=>catalog.value?.voices.filter(voice=>(!gender.value || voice.gender===gender.value) &&
  [voice.name,voice.voice,voice.description,...voice.languages].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))||[])
async function load(){
  loading.value=true;error.value=''
  try{catalog.value=await api<Catalog>('settings/tts-voices')}
  catch(cause){error.value=(cause as Error).message}
  finally{loading.value=false}
}
function select(voice:Voice){preview.value=voice.voice;emit('update:modelValue',voice.voice)}
async function audition(voice:Voice){
  preview.value=voice.voice
  await nextTick()
  await player.value?.play()
}
onMounted(load)
</script>

<template>
  <section class="panel stack voice-picker" aria-labelledby="tts-voice-heading">
    <div class="voice-library-heading"><div><span class="voice-eyebrow">QWEN3-TTS-FLASH</span><h2 id="tts-voice-heading">语音合成</h2><p class="muted">选择用于文章、单词和例句朗读的音色。</p></div><a v-if="catalog" :href="catalog.source_url" target="_blank" rel="noopener noreferrer">官方音色文档 ↗</a></div>
    <p v-if="loading" class="muted" role="status">正在读取音色库…</p>
    <div v-if="error" class="message bad" role="alert">{{error}}<button type="button" class="secondary" @click="load">重试</button></div>
    <template v-if="catalog">
      <div class="voice-current"><span class="local-dot"></span><span>当前选择 <strong>{{selected?.name||modelValue}}</strong><code>{{modelValue}}</code></span><small>点击“保存设置”后生效</small></div>
      <div class="voice-library-layout">
        <div class="voice-browser"><div class="voice-filters"><label class="voice-search">搜索音色<input v-model="query" type="search" placeholder="名称、voice 参数、描述或语种" @keydown.enter.prevent></label><label>声音类型<select v-model="gender"><option value="">全部音色</option><option>女声</option><option>男声</option></select></label></div>
          <p class="voice-result-count">{{visible.length}} / {{catalog.voices.length}} 个音色 <span>试听不会修改当前选择</span></p>
          <div class="voice-options" aria-label="可选音色"><article v-for="voice in visible" :key="voice.voice" class="voice-option" :class="{selected:modelValue===voice.voice}">
            <button type="button" class="voice-select" :aria-label="'选择音色 '+voice.name+' '+voice.voice" :aria-pressed="modelValue===voice.voice" @click="select(voice)"><span class="voice-option-name">{{voice.name}}<span class="voice-gender">{{voice.gender}}</span></span><code>{{voice.voice}}</code><span class="voice-option-description">{{voice.description}}</span><span v-if="modelValue===voice.voice" class="voice-selected-mark">已选择</span></button>
            <button type="button" class="voice-audition" :aria-label="'试听 '+voice.name+' '+voice.voice" @click="audition(voice)"><span aria-hidden="true">▷</span> 试听</button>
          </article><p v-if="!visible.length" class="voice-empty">未找到匹配音色，请调整搜索词或声音类型。</p></div>
        </div>
        <aside v-if="previewVoice" class="voice-detail" aria-label="音色详情与官方试听"><span class="voice-eyebrow">官方音色试听</span><div class="voice-detail-title"><h3>{{previewVoice.name}}</h3><span class="tag">{{previewVoice.gender}}</span></div><code>{{previewVoice.voice}}</code><p class="voice-detail-description">{{previewVoice.description}}</p>
          <AudioPlayer :src="previewVoice.preview_url" :title="previewVoice.name+' · 官方试听'" :rate="1" ref="player" load-error-message="官方试听加载失败，请稍后重试，或打开官方音频链接。" />
          <p class="voice-preview-note">使用文档中的固定试听音频，无需 API Key，不调用语音合成接口。</p><a class="voice-audio-link" :href="previewVoice.preview_url" target="_blank" rel="noopener noreferrer">打开官方音频 ↗</a>
          <div class="voice-languages"><h3>支持语种</h3><div><span v-for="language in previewVoice.languages" :key="language">{{language}}</span></div></div>
          <button v-if="modelValue!==previewVoice.voice" type="button" class="voice-use" @click="select(previewVoice)">选用 {{previewVoice.name}}</button><p v-else class="voice-selected-note">已选为合成音色 · 保存设置后生效</p>
        </aside>
      </div>
    </template>
  </section>
</template>
