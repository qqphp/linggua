<script setup lang="ts">
import type {Paragraph} from '../../api'
import type {EngineSettings, Article} from '../../api'

import {type Kind} from '../../api'

import AudioPlayer from '../../components/AudioPlayer.vue'

import {toRefs, type UnwrapRef, type Ref} from 'vue'
const props=defineProps<{state:{paragraphs:Paragraph[];article: Article | undefined;
assign: UnwrapRef<(target: "video" | "article", item: string | number, event: Event) => Promise<void>>;
busy: boolean;
engine: EngineSettings;
folders: UnwrapRef<(target: Kind) => string[]>;
generateSpeech: UnwrapRef<(text: string, play?: boolean) => Promise<void>>;
id: string;
isFavorite: UnwrapRef<(kind: string, id: string | number) => boolean>;
makeQuiz: UnwrapRef<(material: string, label: string, kind?: "quiz" | "grammar_quiz") => Promise<void>>;
openWord: UnwrapRef<(term?: string, sentence?: string, title?: string) => void>;
paragraph: UnwrapRef<Ref<number, number>>;
quizCount: UnwrapRef<Ref<number, number>>;
quizLevel: UnwrapRef<Ref<string, string>>;
quizType: UnwrapRef<Ref<string, string>>;
readAudio: UnwrapRef<Ref<string, string>>;
readCaught: UnwrapRef<(index: number) => void>;
setCompleted: UnwrapRef<(target: "video" | "article", item: string | number, completed: boolean) => Promise<void>>;
showChinese: UnwrapRef<Ref<boolean, boolean>>;
source: UnwrapRef<Ref<string, string>>;
speechGenerating: UnwrapRef<Ref<boolean, boolean>>;
speechPlayer: UnwrapRef<Ref<any, any>>;
toggleFavorite: UnwrapRef<(kind: "video" | "article", item: string | number) => Promise<void>>;
tokens: UnwrapRef<(text: string) => string[]>;
touchReading: UnwrapRef<() => void>;
translateSegment: UnwrapRef<(kind: "video" | "article", index: number, english: string) => Promise<void>>;
url: UnwrapRef<Ref<string, string>>}}>()
const {paragraphs,article,assign,busy,engine,folders,generateSpeech,id,isFavorite,makeQuiz,openWord,paragraph,quizCount,quizLevel,quizType,readAudio,readCaught,setCompleted,showChinese,source,speechGenerating,speechPlayer,toggleFavorite,tokens,touchReading,translateSegment,url}=toRefs(props.state)
</script>
<template><template v-if="article">

        <a class="back" href="#articles">文章库</a><div class="page-head"><div><p>{{article.demo?'内置练习':article.source || '手动添加'}} <span v-if="article.published">· {{article.published}}</span> <a v-if="article.url" :href="article.url" target="_blank" rel="noopener noreferrer">打开原文</a> <a v-if="['英文维基百科','Wikipedia · English'].includes(article.source)" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p></div><label>分类<select :value="article.category" @change="assign('article',article.id,$event)"><option v-for="group in folders('article')" :key="group">{{group}}</option></select></label></div>
        <div class="draft-grid"><div class="panel reading" @click="touchReading" @keydown="touchReading" @wheel.passive="touchReading">
          <div class="actions"><label class="check"><input v-model="showChinese" type="checkbox">中英对照</label><button class="secondary" :disabled="busy" @click="generateSpeech((article.body||[]).map(x=>x[0]).join(' '))">{{speechGenerating?'正在生成配音…':readAudio?'重新生成配音':'生成配音'}}</button><button class="secondary" :aria-pressed="isFavorite('article',article.id)" @click="toggleFavorite('article',article.id)">{{isFavorite('article',article.id)?'取消收藏':'收藏文章'}}</button></div>
          <img v-if="article.cover" class="article-cover" :src="article.cover" alt="文章封面" referrerpolicy="no-referrer"><AudioPlayer v-if="readAudio || speechGenerating" ref="speechPlayer" :src="readAudio" :loading="speechGenerating" :rate="engine.rate" /><section v-for="(block,index) in paragraphs" :key="index" class="reading-block" :class="{active:paragraph===index}">
            <div class="cue-actions"><button class="tag" :aria-pressed="paragraph===index" @click="readCaught(index)">第 {{index+1}} 段</button><button class="plain" :disabled="busy" @click="readCaught(index); generateSpeech(block.english)">朗读本段</button></div>
            <div class="token-line" lang="en"><template v-for="(part,i) in tokens(block.english)" :key="i"><button v-if="i%2" class="token" @click="readCaught(index);openWord(part,block.english,article.title)">{{part}}</button><span v-else>{{part}}</span></template></div>
            <p v-if="showChinese && block.chinese">{{block.chinese}}</p><button v-else-if="showChinese" class="plain" :disabled="busy" @click="translateSegment('article',index,block.english)">生成中文</button>
          </section><div class="learning-footer"><div><strong>{{article.completed?'已标记读完':'读完这一篇，也是一次进步'}}</strong><small>共 {{article.body?.length||0}} 段 · 阅读到第 {{paragraph+1}} 段</small></div><button :class="article.completed?'secondary':undefined" :disabled="busy" @click="setCompleted('article',article.id,!article.completed)">{{article.completed?'改为学习中':'标记已读完'}}</button></div>
        </div><aside class="panel stack"><h2>阅读理解考试</h2>
          <label>题量<select v-model.number="quizCount"><option :value="3">3 道</option><option :value="5">5 道</option><option :value="8">8 道</option><option :value="10">10 道</option></select></label>
          <label>题型<select v-model="quizType"><option>选择与填空</option><option>选择题</option><option>填空题</option></select></label>
          <label>难度<select v-model="quizLevel"><option>适中</option><option>入门</option><option>进阶</option></select></label>
          <button :disabled="busy" @click="makeQuiz((article.body||[]).map(x=>x[0]).join(' '),article.title)">生成阅读理解并开始考试</button>
        </aside></div>

</template></template>
