<p align="center">
  <img src="assets/readme/hero.svg" width="100%" alt="灵瓜英语，从第一句开始练听说读写。配音例句 Do you like coffee?">
</p>

**灵瓜英语**是一款在 Windows 本机运行的英语学习工具，适合从零开始的中文学习者。24 节入门课从打招呼开始，逐步练到读懂邀请、写消息改约。每课都能练听、说、读、写，无需 API Key。

[快速开始](#快速开始) · [跟着博主学](#跟着博主学) · [试听配音](public/assets/grammar-audio/do-you-like-coffee.mp3?raw=1) · [保存进度](#保存进度)

![今日学习页。第一课「见面说你好」下方是听力、口语、阅读、写作四步和零基础路线。](assets/readme/today.png)

## 快速开始

在 Windows 上安装 **Python 3.12** 和 **Node.js 22 或 24**。从 GitHub 选择 **Code → Download ZIP**，解压后在包含 `Start-Linggua.ps1` 的文件夹中打开 PowerShell，运行以下命令。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-Linggua.ps1
```

首次启动需要联网安装依赖并构建页面。保持窗口打开，用 Edge 访问 [今日学习](http://localhost:8765/#home)，点击 **开始第一课**。按 `Ctrl+C` 可停止服务，更新代码后重新运行脚本即可。

也可以在另一个 PowerShell 窗口运行停止脚本：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Stop-Linggua.ps1
```

停止脚本会检查 8765 端口及本项目 Python 进程，避免停止其他程序。使用 `-WhatIf` 可预览操作。

## 从第一句开始

从「初次见面」开始，依次练习「在咖啡店」「我的一天」「周末有约」。每单元 5 节新课和 1 节综合练习。第一课可展开字母表，听 26 个字母的读法。

1. **听**　先听示范，再隐藏文字辨认意思。主课自带 Kokoro 合成美音，音标页提供真人发音。
2. **说**　先看场景开口，再听示范。可录音对比，自评能否独立表达。录音随本题结束释放。
3. **读**　从一句问候到一段对话，带着问题找线索，答完看解析。
4. **写**　按指定句式写词、写句，检查拼写和词序。单元末可用自己的话自由写作，按清单自己检查，在「学习记录」里回看和修改。

中途离开，下次从未完成的步骤继续。学完一课获得 40 XP，完成一项到期复习获得 5 XP，两者都能打卡。重练不重复计分。初次完成后隔天复习，独立回忆后依次间隔 3、7、14 天，最后一次成功后结束本轮排期。答错或看提示后完成，次日再练。学习记录分别显示首次和最近一次到期复习的独立完成题数。

入门任务参考 [CEFR Pre-A1 和 A1 能力描述](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search)。练习设计参考 [IES 主动回忆指南](https://ies.ed.gov/ncee/WWC/PracticeGuide/1/Published) 和 [Kim 与 Webb 关于二语间隔练习的元分析](https://doi.org/10.1111/lang.12479)。具体间隔是本站的教学安排，课程完成情况不等同于等级认证。

## 每日视频课 · 在咖啡店点单

**I would like a cup of coffee.** 我想要一杯咖啡。

跟着视频说一遍。如果你更喜欢茶，把 *coffee* 换成 *tea*，再试一次。

![内置视频的第二句，左侧可重听或切换到 0.75 倍速，右侧用中文解释 I would like 和 a cup of 的用法。](assets/readme/coffee-lesson.png)

1. **听懂原声**　听不清就切到 0.75 倍速。对照中文看懂用法，把想记住的表达连同原句收藏到单词本。
2. **开口跟读**　跟着原声模仿重音和停顿。可以直接说，也可以录下来对比。录音只在当前句保留，供自己回听。
3. **听力小测**　听英文选中文。答错可以重听，卡住时再看英文提示。从第二课起，小测还会带回上次学过的一句。

视频课完成三项任务后自动打卡，每天可获得 **35 XP**，每 100 XP 升一级。第一轮共 **14 课、42 句**，学完后循环复习。漏一天不会跳课，没做完的视频课隔天从第一句重新开始。

## 跟着博主学

在「视频库 → 下载视频」粘贴你有权保存的 YouTube 链接。下载视频或使用云端转写前，请把 `ffmpeg` 和 `ffprobe` 加入系统 PATH。

每日课已为下面三段视频标好起止时间。视频入库后，练习对应句子时会直接播放那一小段。仓库不附带这些视频，缺少对应视频时会使用系统英语朗读。

| 原视频 | 可以练什么 |
| --- | --- |
| [Coffee and Chat With Me](https://www.youtube.com/watch?v=wlL-D7nxWt8) | 打招呼、聊天气、说说出行方式 |
| [Real-Life Role Play](https://www.youtube.com/watch?v=F5xVDGW_Jx4) | 回答店员、认识朋友、约时间 |
| [Slow English Podcast #48](https://www.youtube.com/watch?v=KYzvJOgu23U) | 谈礼物、讲回忆、表达感受 |

**也能用自己喜欢的视频自由练习。** 先隐藏字幕泛听一遍，再选一句循环精听。切换到听写可以核对字幕，切换到跟读可以录音回听。自动字幕可能有误，听写结果仅供对照。

<details>
<summary>没有字幕时怎么办？</summary>

灵瓜优先使用人工字幕或原语言自动字幕。遇到 YouTube 限流（HTTP 429）可以先保留视频，稍后单独重试字幕。也可以主动选择百炼转写，这会上传提取的音轨，可能产生费用。

</details>

## 还可以练什么

- **语法与发音**　22 个语法点各有 5 句例句，配有 [160 段本地配音](public/assets/grammar-audio)。例句可直接听，练习提交后可听完整答案，关联短文还能单独听重点短语。音标页的 44 个音标、62 个例词及 44 条跟读例句均使用[本地真人录音](public/assets/sounds/credits.html)。切换英美音可对比同一例词和同一句话的两种读法，支持常速、慢速和录音对比。辅音使用通用 IPA 录音，部分带有示范元音 /a/。
- **阅读与单词**　内置文章提供中英对照。News by Levels 支持三档难度，首次联网导入后可在本机搜索和阅读。点词收藏时会保留原句，单词本会安排复习。
- **学习记录**　查看四项练习表现和单元写作，按日期查看学习时长，接着上次的位置播放或阅读。

## 可选服务

内置课程和语法配音可以直接使用。需要生成新内容时，再打开「设置」配置对应服务。

| 想做什么 | 在哪里配置 |
| --- | --- |
| 翻译、讲解、生成词卡和练习题 | 「模型配置」填写 OpenAI 兼容接口地址、模型名和 API Key |
| 生成英文配音、转写字幕 | 「语音配置」填写阿里云百炼地域、Workspace ID 和 API Key |
| 分别设置两类服务的网络连接 | 「网络设置」选择跟随系统代理、直接连接或指定代理 |

云端请求可能产生费用。英文配音使用 `qwen-audio-3.1-tts-flash`。音色库提供 153 种音色、166 段本地试听，试听无需密钥。播放速度可在「全局设置」调整。

音色试听文件随代码保存在 `public/assets/tts-previews/`，克隆项目后即可使用；内置课程、语法和音标音频也包含在仓库中。

## 保存进度

**请固定使用同一个浏览器和网址。** 主课表现、复习排期、自由写作、每日视频课进度、打卡和 XP 保存在浏览器里。`localhost` 和 `127.0.0.1` 各有一份记录，清除站点数据会删除对应进度和作品。

个人数据库、下载视频及数据库备份默认保存在 `%LOCALAPPDATA%\Linggua`，不随代码上传。API 密钥和导入的 YouTube Cookie 在本机数据库中加密保存。仓库忽略数据库、Cookie 导出文件、`.env` 和私钥文件；请勿将个人配置写进源代码。

单词本、学习时长和媒体文件保存在 `%LOCALAPPDATA%\Linggua`。先停止服务，再复制整个目录备份。**这份备份不含浏览器里的打卡记录。** API Key 和代理地址由 Windows DPAPI 保护，换用其他 Windows 账户后需要重新填写。

<details>
<summary>开发与测试</summary>

Vue 前端通过 FastAPI 访问本机 SQLite 数据库。完成首次启动后，在项目目录运行以下命令。

```powershell
npm run build
npm test
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

模块划分、数据迁移和浏览器测试见[架构与开发指南](docs/ARCHITECTURE.md)。

</details>
