<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue'
import {api} from '../../api'
import AudioPlayer from '../../components/AudioPlayer.vue'

type Sample = {label: string; url: string}
type Voice = {
  name: string; voice: string; local_name?: string; description?: string; gender: string
  category: string; languages: string[]; regions: string[]; previews: Sample[]
}
type Catalog = {model: string; default_voice: string; source_url: string; voices: Voice[]}

const props = defineProps<{modelValue: string; region: string}>()
const emit = defineEmits<{(event: 'update:modelValue', value: string): void}>()
const catalog = ref<Catalog>()
const loading = ref(false)
const error = ref('')
const query = ref('')
const category = ref('english')
const gender = ref('')
const previewId = ref('')
const sampleIndex = ref(0)
const player = ref<InstanceType<typeof AudioPlayer>>()
const detail = ref<HTMLElement>()

const categories = computed(() => [...new Set(catalog.value?.voices.map(voice => voice.category))])
const selected = computed(() => catalog.value?.voices.find(voice => voice.voice === props.modelValue))
const previewVoice = computed(() => catalog.value?.voices.find(voice => voice.voice === previewId.value) ?? selected.value)
const sample = computed(() => previewVoice.value?.previews[sampleIndex.value] ?? previewVoice.value?.previews[0])
const visible = computed(() => {
  const search = query.value.trim().toLowerCase()
  return catalog.value?.voices.filter(voice =>
    (category.value === 'english' ? canUse(voice) : !category.value || voice.category === category.value) &&
    (!gender.value || voice.gender === gender.value) &&
    [voice.name, voice.voice, voice.local_name, voice.description, ...voice.languages]
      .join(' ').toLowerCase().includes(search)
  ) ?? []
})

function canUse(voice: Voice) {
  return voice.languages.includes('英语') && voice.regions.includes(props.region)
}
function availability(voice: Voice) {
  if (!voice.languages.includes('英语')) return '可试听'
  if (!voice.regions.includes(props.region)) return '仅北京可用'
  return '可用于英文配音'
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    catalog.value = await api<Catalog>('settings/tts-voices')
  } catch (cause) {
    error.value = (cause as Error).message
  } finally {
    loading.value = false
  }
}
function select(voice: Voice) {
  if (previewId.value !== voice.voice) sampleIndex.value = 0
  previewId.value = voice.voice
  emit('update:modelValue', voice.voice)
}
async function audition(voice: Voice) {
  previewId.value = voice.voice
  sampleIndex.value = 0
  await nextTick()
  if (window.matchMedia('(max-width: 1050px)').matches) detail.value?.scrollIntoView({block: 'nearest'})
  await player.value?.play()
}
watch([() => props.region, catalog], () => {
  if (catalog.value && selected.value && !canUse(selected.value)) {
    emit('update:modelValue', catalog.value.default_voice)
  }
})
onMounted(load)
</script>

<template>
  <section class="panel stack voice-picker" aria-labelledby="tts-voice-heading">
    <header class="voice-library-heading">
      <div>
        <h2 id="tts-voice-heading">系统音色</h2>
        <code v-if="catalog">{{ catalog.model }}</code>
      </div>
      <a v-if="catalog" :href="catalog.source_url" target="_blank" rel="noopener noreferrer">官方音色文档 ↗</a>
    </header>
    <p v-if="loading" class="muted" role="status">正在读取音色库…</p>
    <div v-if="error" class="message bad" role="alert">
      {{ error }} <button type="button" class="secondary" @click="load">重试</button>
    </div>
    <template v-if="catalog">
      <div class="voice-current">
        <span>当前选择 <strong>{{ selected?.name }}</strong></span>
        <code>{{ selected?.voice }}</code>
        <small>保存设置后生效</small>
      </div>
      <div class="voice-filters">
        <label>搜索音色<input v-model="query" type="search" placeholder="名称、音色 ID、口音或语种" @keydown.enter.prevent></label>
        <label>音色类别
          <select v-model="category">
            <option value="english">可用于英文配音</option>
            <option value="">全部系统音色</option>
            <option v-for="group in categories" :key="group">{{ group }}</option>
          </select>
        </label>
        <label>声音类型
          <select v-model="gender">
            <option value="">全部</option><option>女声</option><option>男声</option><option>童声</option>
          </select>
        </label>
      </div>
      <div class="voice-library-layout">
        <div class="voice-browser">
          <p class="voice-result-count" role="status">{{ visible.length }} / {{ catalog.voices.length }} 个音色</p>
          <div class="voice-options" aria-label="可选音色">
            <article v-for="voice in visible" :key="voice.voice" class="voice-option" :class="{selected: modelValue === voice.voice}">
              <div class="voice-option-name">
                <strong>{{ voice.name }}</strong>
                <small>{{ voice.description || voice.languages[0] || voice.category }} · {{ voice.gender }}</small>
              </div>
              <button type="button" class="secondary voice-audition" :aria-label="'试听 '+voice.name+' '+voice.voice" @click="audition(voice)">试听</button>
              <button type="button" class="secondary voice-select" :disabled="!canUse(voice)"
                :aria-label="'选择音色 '+voice.name+' '+voice.voice" :aria-pressed="modelValue === voice.voice"
                @click="select(voice)">{{ modelValue === voice.voice ? '已选' : canUse(voice) ? '选用' : availability(voice) }}</button>
            </article>
            <p v-if="!visible.length" class="voice-empty">未找到匹配音色，请调整搜索词或筛选条件。</p>
          </div>
        </div>
        <aside v-if="previewVoice" ref="detail" class="voice-detail" aria-label="音色详情与试听">
          <div class="voice-detail-title">
            <h3>{{ previewVoice.name }} <small v-if="previewVoice.local_name">{{ previewVoice.local_name }}</small></h3>
            <span class="tag">{{ previewVoice.gender }}</span>
          </div>
          <code>{{ previewVoice.voice }}</code>
          <p class="voice-detail-description">{{ previewVoice.description || previewVoice.category }}</p>
          <label v-if="previewVoice.previews.length > 1">试听样本
            <select v-model.number="sampleIndex">
              <option v-for="(clip, index) in previewVoice.previews" :key="clip.url" :value="index">{{ clip.label }}</option>
            </select>
          </label>
          <AudioPlayer v-if="sample" :src="sample.url" :title="previewVoice.name + ' · 官方试听'" ref="player"
            load-error-message="本地试听加载失败，请刷新页面后重试。" />
          <div class="voice-languages" v-if="previewVoice.languages.length">
            <h4>支持语种</h4>
            <div><span v-for="language in previewVoice.languages" :key="language">{{ language }}</span></div>
          </div>
          <p class="voice-availability">{{ availability(previewVoice) }} · {{ previewVoice.regions.length > 1 ? '北京、新加坡' : '北京' }}</p>
        </aside>
      </div>
    </template>
  </section>
</template>
