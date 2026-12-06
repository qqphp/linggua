<script setup lang="ts">
import type {EngineSettings} from '../../api'

import AudioPlayer from '../../components/AudioPlayer.vue'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{asrKey: UnwrapRef<Ref<string | undefined, string | undefined>>;
busy: boolean;
engine: EngineSettings;
generateSpeech: UnwrapRef<(text: string, play?: boolean) => Promise<void>>;
modelResult: UnwrapRef<Ref<string, string>>;
modelSample: UnwrapRef<Ref<string, string>>;
readAudio: UnwrapRef<Ref<string, string>>;
resetSettings: UnwrapRef<() => void>;
saveSettings: UnwrapRef<() => Promise<void>>;
settingsDirty: UnwrapRef<ComputedRef<boolean>>;
settingsSection: UnwrapRef<ComputedRef<"voice" | "model">>;
showAsrKey: UnwrapRef<Ref<boolean, boolean>>;
showTextKey: UnwrapRef<Ref<boolean, boolean>>;
speechGenerating: UnwrapRef<Ref<boolean, boolean>>;
speechPlayer: UnwrapRef<Ref<any, any>>;
testModel: UnwrapRef<() => Promise<void>>;
textKey: UnwrapRef<Ref<string | undefined, string | undefined>>;
voiceList: UnwrapRef<(variant: "US" | "GB") => { readonly default: boolean; readonly lang: string; readonly localService: boolean; readonly name: string; readonly voiceURI: string; }[]>;
voiceSample: UnwrapRef<Ref<string, string>>}}>()
const {asrKey,busy,engine,generateSpeech,modelResult,modelSample,readAudio,resetSettings,saveSettings,settingsDirty,settingsSection,showAsrKey,showTextKey,speechGenerating,speechPlayer,testModel,textKey,voiceList,voiceSample}=toRefs(props.state)
</script>
<template>

        <div class="page-head"><div><p>管理中文讲解、字幕转写和英语范读。</p></div></div>
        <div class="draft-grid library-layout"><aside class="panel stack"><h2>服务配置</h2><a class="button-link" :class="{selected:settingsSection==='model'}" href="#settings">模型配置</a><a class="button-link" :class="{selected:settingsSection==='voice'}" href="#settings/voice">语音配置</a></aside>
        <form class="stack" @submit.prevent="saveSettings">
          <fieldset class="settings-fields" :disabled="busy">
          <section v-if="settingsSection==='model'" class="panel stack"><h2>文本大模型</h2><p class="muted">用于中文翻译、语法解析、词卡生成与练习反馈。</p><label>OpenAI 兼容接口地址<input v-model.trim="engine.text_url" type="url" placeholder="https://…/v1" maxlength="500"></label><label>模型名称<input v-model.trim="engine.model" maxlength="120" placeholder="填写服务商提供的模型名称"></label><div class="stack compact"><label for="model-key">文字 API Key</label><div class="secret-field"><input id="model-key" v-model.trim="textKey" :type="showTextKey?'text':'password'" maxlength="512" autocomplete="new-password" :placeholder="engine.text_ready?'已保存，留空保留原密钥':'填写后可使用中文讲解'"><button class="plain" type="button" :aria-pressed="showTextKey" @click="showTextKey=!showTextKey">{{showTextKey?'隐藏':'显示'}}</button></div></div><label>测试文本<input v-model.trim="modelSample" maxlength="600"></label><div class="actions"><button type="button" class="secondary" :disabled="!modelSample || !engine.text_url || !engine.model" @click="testModel">测试连接</button><small>{{modelResult?'当前配置测试成功':settingsDirty?'当前有未保存的更改':'测试当前填写的配置，不会自动保存'}}</small><button type="button" class="plain" v-if="engine.text_ready" @click="textKey=''">清除文字密钥</button></div><div v-if="modelResult" class="inset" role="status"><strong>连接成功</strong><p>{{modelResult}}</p></div><small v-if="textKey===''">文字密钥将在保存设置后清除。</small></section>
          <section v-if="settingsSection==='voice'" class="panel stack"><h2>阿里云百炼配置</h2><p>语音合成和字幕转写共用以下配置。</p><div class="two"><label>地域<select v-model="engine.region"><option value="cn-beijing">华北 2（北京）</option><option value="ap-southeast-1">新加坡</option></select></label><label>Workspace ID<input v-model.trim="engine.workspace" pattern="[a-zA-Z0-9-]*" maxlength="80"></label></div><div class="stack compact"><label for="bailian-key">百炼 API Key</label><div class="secret-field"><input id="bailian-key" v-model.trim="asrKey" :type="showAsrKey?'text':'password'" maxlength="512" autocomplete="new-password" :placeholder="engine.asr_ready?'已保存，留空保留原密钥':'填写与所选地域匹配的密钥'"><button class="plain" type="button" :aria-pressed="showAsrKey" @click="showAsrKey=!showAsrKey">{{showAsrKey?'隐藏':'显示'}}</button></div></div><div><button type="button" class="plain" v-if="engine.asr_ready" @click="asrKey=''">清除百炼密钥</button></div><small v-if="asrKey===''">百炼密钥将在保存设置后清除。</small></section>
          <section v-if="settingsSection==='voice'" class="panel stack"><h2>语音合成</h2><p>千问3-TTS-Flash · 用于文章配音、单词和示例句朗读。</p><label>音色<select v-model="engine.tts_voice"><option value="Cherry">Cherry · 芊悦</option><option value="Serena">Serena · 苏瑶</option></select></label><label>试听文本<input v-model.trim="voiceSample" maxlength="600"></label><div class="actions"><button type="button" class="secondary" :disabled="!voiceSample || !engine.tts_ready || settingsDirty" @click="generateSpeech(voiceSample,false)">生成试听</button><small>{{settingsDirty?'保存语音配置后即可试听。':'试听使用已保存的百炼配置和音色。'}}</small><AudioPlayer v-if="readAudio || speechGenerating" ref="speechPlayer" :src="readAudio" :loading="speechGenerating" :rate="engine.rate" /></div></section>
          <section v-if="settingsSection==='voice'" class="panel stack"><h2>朗读与本机环境</h2><div class="two"><label>美音<select v-model="engine.voice_us"><option value="">系统默认或首个可用美音</option><option v-for="voice in voiceList('US')" :key="voice.voiceURI" :value="voice.voiceURI">{{voice.name}}</option></select></label><label>英音<select v-model="engine.voice_gb"><option value="">系统默认或首个可用英音</option><option v-for="voice in voiceList('GB')" :key="voice.voiceURI" :value="voice.voiceURI">{{voice.name}}</option></select></label></div><label>语速 {{engine.rate}}×<input v-model.number="engine.rate" type="range" min=".5" max="1.25" step=".05"></label><p>FFmpeg {{engine.ffmpeg?'可用':'未找到'}} · Node.js {{engine.node?'可用':'未找到'}}</p></section>
          </fieldset>
          <div class="settings-save"><small role="status">{{settingsDirty?'尚未保存 · 测试成功后仍需点击保存。':'当前配置已保存'}}</small><div class="actions"><button type="button" class="secondary" :disabled="busy || !settingsDirty" @click="resetSettings">取消更改</button><button :disabled="busy || !settingsDirty">保存设置</button></div></div>
        </form></div>

</template>
