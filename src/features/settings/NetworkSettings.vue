<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {api} from '../../api'

type Mode = 'system' | 'direct' | 'custom'
type Service = 'text_model' | 'bailian' | 'youtube'
type SavedSettings = Record<Service, {mode: Mode; address: string}>

const groups = [
  {id: 'youtube', title: 'YouTube 视频', description: '用于视频及播放列表解析、视频下载和英文字幕获取。代理连通后仍可能遇到 YouTube 登录验证。'},
  {id: 'text_model', title: '文字大模型', description: '用于文字模型连接测试、翻译、讲解和练习生成。'},
  {id: 'bailian', title: '阿里云百炼（千问）', description: '用于英文配音、字幕转写及相关音频和字幕传输。'},
] as const
const saved = ref<SavedSettings>()
const mode = reactive<Record<Service, Mode>>({text_model: 'system', bailian: 'system', youtube: 'system'})
const url = reactive<Record<Service, string>>({text_model: '', bailian: '', youtube: ''})
const pending = ref(false)
const error = ref('')
const cookieConfigured = ref(false)
const cookiePending = ref(false)
const cookieMessage = ref('')
const cookieError = ref('')

async function changeCookies(event?: Event) {
  const input = event?.target as HTMLInputElement | undefined
  const file = input?.files?.[0]
  if (event && !file) return
  cookiePending.value = true
  cookieMessage.value = ''
  cookieError.value = ''
  try {
    if (file && file.size > 1024 * 1024) throw new Error('Cookie 文件不能超过 1 MB。')
    const result = await api<{configured: boolean}>('settings/youtube-cookies',
      file ? {content: await file.text()} : {}, file ? 'PUT' : 'DELETE')
    cookieConfigured.value = result.configured
    cookieMessage.value = file ? 'Cookie 已导入，将用于后续解析、下载和字幕请求。' : 'Cookie 已清除，后续请求不再使用此登录状态。'
  } catch (cause) {
    cookieError.value = (cause as Error).message
  } finally {
    cookiePending.value = false
    if (input) input.value = ''
  }
}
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
    cookieConfigured.value = (await api<{configured: boolean}>('settings/youtube-cookies')).configured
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
      <p class="muted">为各类后台请求分别选择代理模式。默认跟随系统代理。</p>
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
        <div v-if="id === 'youtube'" class="stack">
          <h4>YouTube 登录 Cookie</h4>
          <small>{{ cookieConfigured ? '已导入 Cookie（有效性需通过视频解析确认）' : '尚未导入 Cookie' }}</small>
          <label>导入 Cookie 文件（立即保存）
            <input type="file" accept=".txt,text/plain" :disabled="cookiePending" @change="changeCookies">
          </label>
          <button type="button" class="secondary" :disabled="cookiePending || !cookieConfigured" @click="changeCookies()">清除 Cookie</button>
          <small>仅保留未过期的 youtube.com Cookie，并在本机加密保存。清除不影响浏览器登录；正在进行的请求可能仍使用旧 Cookie。</small>
          <details>
            <summary>如何从浏览器导出 Cookie</summary>
            <ol>
              <li>让浏览器与本页 YouTube 配置使用同一个代理出口。</li>
              <li>Chrome / Edge 可使用 <a href="https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc" target="_blank" rel="noreferrer">Get cookies.txt LOCALLY</a> 扩展，选择 Netscape 格式。在无痕窗口登录 YouTube，确认目标视频可以播放并完成验证。扩展需允许在无痕窗口运行。</li>
              <li>在同一标签页打开 https://www.youtube.com/robots.txt，导出 youtube.com 的 Cookie 为 .txt 文件，然后关闭该无痕窗口。</li>
              <li>在此选择导出的文件，即时导入后前往下载视频页面重新解析。过期时重新导出。</li>
            </ol>
            <small>Cookie 相当于登录凭证，请勿分享或提交到 Git。使用账号下载仍可能触发 YouTube 限制。</small>
            <a href="https://github.com/yt-dlp/yt-dlp/wiki/Extractors#exporting-youtube-cookies" target="_blank" rel="noreferrer">查看 yt-dlp 官方导出说明</a>
          </details>
          <small v-if="cookieMessage" role="status">{{ cookieMessage }}</small>
          <small v-if="cookieError" class="message bad" role="alert">{{ cookieError }}</small>
        </div>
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
