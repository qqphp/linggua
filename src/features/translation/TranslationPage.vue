<script setup lang="ts">
import type {EngineSettings} from '../../api'

import {toRefs, type UnwrapRef, type Ref, type ComputedRef} from 'vue'
const props=defineProps<{state:{busy: boolean;
compareTranslation: UnwrapRef<() => Promise<void>>;
comparison: UnwrapRef<Ref<string, string>>;
copyTranslation: UnwrapRef<() => Promise<void>>;
direction: UnwrapRef<Ref<string, string>>;
engine: EngineSettings;
generateSpeech: UnwrapRef<(text: string, play?: boolean) => Promise<void>>;
hiddenOriginal: UnwrapRef<Ref<boolean, boolean>>;
history: UnwrapRef<Ref<{ id: number; source: string; direction: string; result: string; created: string; }[], { id: number; source: string; direction: string; result: string; created: string; }[] | { id: number; source: string; direction: string; result: string; created: string; }[]>>;
historyOpen: UnwrapRef<Ref<boolean, boolean>>;
id: string;
openTranslation: UnwrapRef<(item: (typeof history.value)[number]) => void>;
openWord: UnwrapRef<(term?: string, sentence?: string, title?: string) => void>;
source: UnwrapRef<Ref<string, string>>;
text: UnwrapRef<Ref<string, string>>;
tokens: UnwrapRef<(text: string) => string[]>;
translate: UnwrapRef<() => Promise<void>>;
translation: UnwrapRef<Ref<string, string>>;
translationHistory: UnwrapRef<() => Promise<void>>;
translationParts: UnwrapRef<ComputedRef<string[]>>;
written: UnwrapRef<Ref<string, string>>}}>()
const {busy,compareTranslation,comparison,copyTranslation,direction,engine,generateSpeech,hiddenOriginal,history,historyOpen,id,openTranslation,openWord,source,text,tokens,translate,translation,translationHistory,translationParts,written}=toRefs(props.state)
</script>
<template>

        <div class="page-head"><div><p>理解句子的含义、结构与用法，再试着自己说出来。</p></div><button class="secondary" @click="translationHistory">学习记录</button></div>
        <div v-if="historyOpen" class="panel list"><h2>学习记录</h2><p v-if="!history.length">暂无翻译记录。</p><div v-for="item in history" :key="item.id" class="list-row"><div><strong>{{item.source.slice(0,100)}}</strong><p>{{item.direction}} · {{item.created.slice(0,16).replace('T',' ')}}</p></div><button class="secondary" @click="openTranslation(item)">打开</button></div></div>
        <div class="two translate-grid"><form class="panel stack" @submit.prevent="translate"><div class="section-head tight"><h2>{{direction==='英译中'?'英语 → 中文':'中文 → 英语'}}</h2><button type="button" class="secondary" :disabled="busy" @click="direction=direction==='英译中'?'中译英':'英译中'">切换方向</button></div><label class="translation-input"><span class="sr-only">原文</span><textarea v-model.trim="text" maxlength="5000" required rows="5" placeholder="输入你想理解或表达的内容…"></textarea></label><div class="actions translation-actions"><small>{{text.length.toLocaleString()}} / 5,000 字符</small><button type="button" class="secondary" :disabled="!text || direction==='中译英'" @click="generateSpeech(text)">朗读</button><button :disabled="busy">翻译并学习</button></div><a v-if="!engine.text_ready" href="#settings">配置文字模型</a></form>
          <div class="panel stack"><div class="section-head tight"><h2>{{direction==='英译中'?'自然中文译文':'英文译文'}}</h2><button class="secondary" :disabled="!translation" @click="copyTranslation">复制</button></div><p class="translation">{{translationParts[0] || '翻译结果将显示在这里。'}}</p></div></div>
        <div v-if="translation" class="draft-grid translation-study"><div class="stack"><section class="panel stack"><h2>理解句子</h2><div class="inset token-line" lang="en"><template v-for="(part,i) in tokens(direction==='英译中'?text:translationParts[0])" :key="i"><button v-if="i%2" class="token" @click="openWord(part,direction==='英译中'?text:translationParts[0],'翻译工作台')">{{part}}</button><span v-else>{{part}}</span></template></div><p class="translation">{{translationParts[1]}}</p></section><form class="panel stack" @submit.prevent="compareTranslation"><div class="section-head tight"><h2>遮住原文，试着表达</h2><button class="secondary" type="button" @click="hiddenOriginal=!hiddenOriginal">{{hiddenOriginal?'显示英文':'遮住英文'}}</button></div><p>{{direction==='英译中'?translationParts[0]:text}}</p><p v-if="!hiddenOriginal" lang="en">{{direction==='英译中'?text:translationParts[0]}}</p><label>你的英文表达<textarea v-model.trim="written" rows="3" required maxlength="3000"></textarea></label><div><button :disabled="busy">对比与反馈</button></div><p v-if="comparison" class="translation">{{comparison}}</p></form></div>
        <aside class="panel stack"><h2>积累可复用的表达</h2><p class="translation">{{translationParts[2] || '暂无表达。'}}</p><button class="secondary" @click="openWord('',translationParts[2].slice(0,3000),'翻译工作台')">加入单词本</button></aside></div>

</template>
