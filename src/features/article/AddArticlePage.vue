<script setup lang="ts">
import {toRefs, type UnwrapRef} from 'vue'
import type {useArticle} from './useArticle'

const props=defineProps<{
  state: UnwrapRef<ReturnType<typeof useArticle>['editor']>
  categories: string[]
  textReady: boolean
  busy: boolean
}>()
const {articleDraft,autoChinese,chooseCover,enterCoverLink,saveArticle}=toRefs(props.state)
</script>
<template>
        <a href="#articles" class="back">返回文章库</a>

        <div class="draft-grid"><form class="panel stack" @submit.prevent="saveArticle"><fieldset class="settings-fields stack" :disabled="busy">
          <label>标题<input v-model.trim="articleDraft.title" required maxlength="160"></label>
          <div class="two"><label>来源<input v-model.trim="articleDraft.source" maxlength="120" placeholder="媒体或作者"></label>
            <label>分类<select v-model="articleDraft.category"><option v-for="group in categories" :key="group">{{group}}</option></select></label></div>
          <label>封面链接<input :value="articleDraft.cover.startsWith('data:')?'':articleDraft.cover" type="url" placeholder="https://…" @input="enterCoverLink($event)"></label><label>或上传封面<input type="file" accept="image/png,image/jpeg,image/webp" @change="chooseCover"></label><img v-if="articleDraft.cover" class="article-cover" :src="articleDraft.cover" alt="封面预览" referrerpolicy="no-referrer">
          <label>原文链接<input v-model.trim="articleDraft.url" type="url"></label>
          <label>发布日期<input v-model.trim="articleDraft.published" maxlength="120" placeholder="例如 2026-12-04"></label>
          <label>英文正文<textarea v-model="articleDraft.text" required rows="7" maxlength="80000" placeholder="将英文正文粘贴到这里，按原文段落换行。"></textarea></label>
          <label class="check"><input v-model="autoChinese" :disabled="!textReady" type="checkbox">添加后生成逐段中文翻译</label><div><button :disabled="busy">保存并精读</button></div>
        </fieldset></form><aside class="panel stack"><h2>开始一篇精读</h2><div class="inset"><h3>01 / 保存英文原文</h3><p>保留原文段落，方便逐段阅读和反复聆听。</p></div><div class="inset"><h3>02 / 中英对照</h3><p>可使用文字模型生成中文，也可先读内置练习。</p></div><div class="inset"><h3>03 / 在原句里记单词</h3><p>点击文章中的英文单词，连同原句一起加入单词本。</p></div></aside></div>
</template>
