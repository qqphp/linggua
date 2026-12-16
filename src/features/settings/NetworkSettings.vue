<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {api} from '../../api'

type Mode = 'system' | 'direct' | 'custom'
type Service = 'text_model' | 'bailian'
type SavedSettings = Record<Service, {mode: Mode; address: string}>

const groups = [
  {id: 'text_model', title: '文字大模型', description: '用于文字模型连接测试、翻译、讲解和练习生成。'},
  {id: 'bailian', title: '阿里云百炼（千问）', description: '用于英文配音、字幕转写及相关音频和字幕传输。'},
] as const
const saved = ref<SavedSettings>()
const mode = reactive<Record<Service, Mode>>({text_model: 'system', bailian: 'system'})
const url = reactive<Record<Service, string>>({text_model: '', bailian: ''})
const pending = ref(false)
const error = ref('')
const dirty = computed(() => groups.some(({id}) =>
  mode[id] !== saved.value?.[id].mode || (mode[id] === 'custom' && !!url[id])
))

function reset() {
  for (const {id} of groups) {
    mode[id] = saved.value?.[id].mode ?? 'system'
    url[id] = ''
  }
  error.value = ''
}
async function load() {
  pending.value = true
  error.value = ''
  try {
    saved.value = await api<SavedSettings>('settings/network')
    reset()
  } catch (cause) {
    error.value = (cause as Error).message
  } finally {
    pending.value = false
  }
}
async function save() {
  const body = Object.fromEntries(groups.map(({id}) => [id, {
    mode: mode[id], url: mode[id] === 'custom' ? url[id] : undefined,
  }]))
  pending.value = true
  error.value = ''
  try {
    saved.value = await api<SavedSettings>('settings/network', body, 'PUT')
    reset()
  } catch (cause) {
    error.value = (cause as Error).message
  } finally {
    pending.value = false
  }
}
onMounted(load)
</script>

<template>
  <form class="stack" aria-labelledby="network-settings-heading" @submit.prevent="save">
    <header>
      <h2 id="network-settings-heading">网络设置</h2>
      <p class="muted">为两类后台接口分别选择代理模式。默认跟随系统代理。</p>
    </header>
    <p v-if="pending && !saved" role="status">正在读取网络设置…</p>
    <div v-if="error" class="message bad" role="alert">
      {{ error }} <button v-if="!saved" type="button" class="secondary" @click="load">重试</button>
    </div>
    <fieldset v-if="saved" class="settings-fields" :disabled="pending">
      <section v-for="{id, title, description} in groups" :key="id" class="panel stack"
        :aria-labelledby="id+'-proxy-heading'">
        <h3 :id="id+'-proxy-heading'">{{ title }}</h3>
        <p class="muted">{{ description }}</p>
        <label>代理模式
          <select v-model="mode[id]">
            <option value="system">跟随系统代理</option>
            <option value="direct">直接连接</option>
            <option value="custom">指定代理</option>
          </select>
        </label>
        <small v-if="mode[id] === 'system'">使用后台进程的代理环境变量或系统手动代理。</small>
        <template v-if="mode[id] === 'custom'">
          <label>代理地址
            <input v-model.trim="url[id]" type="password" autocomplete="new-password"
              :required="!saved[id].address" placeholder="例如 http://127.0.0.1:7890">
          </label>
          <small v-if="saved[id].address" class="network-proxy-address">已保存 {{ saved[id].address }}，留空沿用。</small>
          <small v-else>支持 HTTP、HTTPS 和 SOCKS5。请填写协议、主机和端口。</small>
        </template>
      </section>
    </fieldset>
    <div v-if="saved" class="settings-save">
      <small role="status">{{ dirty ? '尚未保存' : '当前配置已保存' }}</small>
      <div class="actions">
        <button type="button" class="secondary" :disabled="pending || !dirty" @click="reset">取消更改</button>
        <button :disabled="pending || !dirty">保存设置</button>
      </div>
    </div>
  </form>
</template>

<style scoped>
.network-proxy-address{overflow-wrap:anywhere}
</style>
