<p align="center">
  <img src="assets/readme/hero.svg" width="100%" alt="灵瓜英语，每天跟着视频练三句。配音例句 Do you like coffee?">
</p>

**灵瓜英语**是一款在 Windows 本机运行的英语学习工具，适合从零开始的中文学习者。每天约 5 分钟，听懂三句英语，跟着说一遍，再做听力小测。第一课自带视频和中文讲解，无需 API Key。

[快速开始](#快速开始) · [跟着博主学](#跟着博主学) · [试听配音](public/assets/grammar-audio/do-you-like-coffee.mp3?raw=1) · [保存进度](#保存进度)

![首次打开灵瓜的今日学习页。内置课程「在咖啡店点单」包含听懂原声、开口跟读和听力小测三个任务，右侧显示本周打卡和每日一句。](assets/readme/today.png)

## 快速开始

在 Windows 上安装 **Python 3.12** 和 **Node.js 22 或 24**。从 GitHub 选择 **Code → Download ZIP**，解压后在包含 `Start-Linggua.ps1` 的文件夹中打开 PowerShell，运行以下命令。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-Linggua.ps1
```

首次启动需要联网安装依赖并构建页面。保持窗口打开，用 Edge 访问 [今日学习](http://localhost:8765/#home)，点击 **开始学习**。按 `Ctrl+C` 可停止服务，更新代码后重新运行脚本即可。

## 第一课 · 在咖啡店点单

**I would like a cup of coffee.** 我想要一杯咖啡。

跟着视频说一遍。如果你更喜欢茶，把 *coffee* 换成 *tea*，再试一次。

![内置视频的第二句，左侧可重听或切换到 0.75 倍速，右侧用中文解释 I would like 和 a cup of 的用法。](assets/readme/coffee-lesson.png)

1. **听懂原声**　听不清就切到 0.75 倍速。对照中文看懂用法，把想记住的表达连同原句收藏到单词本。
2. **开口跟读**　跟着原声模仿重音和停顿。可以直接说，也可以录下来对比。录音只在当前句保留，供自己回听。
3. **听力小测**　听英文选中文。答错可以重听，卡住时再看英文提示。从第二课起，小测还会带回上次学过的一句。

完成三项任务后自动打卡，每天最多获得 **35 XP**，每 100 XP 升一级。第一轮共 **14 课、42 句**，学完后循环复习。漏一天不会跳课，没做完的课隔天从第一句重新开始。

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

- **语法与发音**　22 个语法点配有 [97 段本地配音](public/assets/grammar-audio)。例句可直接听，练习提交后可听完整答案，关联短文还能单独听重点短语。音标页可切换英音和美音，点击 44 个音标和 62 个例词即可试听[本地音频](public/assets/sounds)。英美两栏共用 8 段[真人音标示范](public/assets/sounds/credits.html)，另有 9 段美音和 7 段英音真人例词，其余由 [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 合成。跟读练习支持 Windows 本机语音示范和录音对比。
- **阅读与单词**　内置文章提供中英对照。News by Levels 支持三档难度，首次联网导入后可在本机搜索和阅读。点词收藏时会保留原句，单词本会安排复习。
- **学习记录**　按日期查看学习时长，接着上次的位置播放或阅读。自由练习也计入学习记录，每日打卡只统计完成整课的日期。

## 可选服务

内置课程和语法配音可以直接使用。需要生成新内容时，再打开「设置」配置对应服务。

| 想做什么 | 在哪里配置 |
| --- | --- |
| 翻译、讲解、生成词卡和练习题 | 「模型配置」填写 OpenAI 兼容接口地址、模型名和 API Key |
| 生成英文配音、转写字幕 | 「语音配置」填写阿里云百炼地域、Workspace ID 和 API Key |
| 分别设置两类服务的网络连接 | 「网络设置」选择跟随系统代理、直接连接或指定代理 |

云端请求可能产生费用。英文配音使用 `qwen-audio-3.1-tts-flash`。音色库提供 153 种音色、166 段本地试听，试听无需密钥。播放速度可在「全局设置」调整。

## 保存进度

**请固定使用同一个浏览器和网址。** 每日课进度、打卡和 XP 保存在浏览器里。`localhost` 和 `127.0.0.1` 各有一份记录，清除站点数据会删除对应进度。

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
