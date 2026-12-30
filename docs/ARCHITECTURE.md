# 灵瓜架构与开发入口

## 运行结构

应用保持 Windows 单机、单进程部署：Vue 页面通过同源 `/api` 调用 FastAPI，SQLite 保存学习记录及任务，媒体保存在数据目录下。启动入口仍是 `linggua.app:app`。不需要新的数据库、队列服务器或前端状态框架。

`create_app(data_dir=None, start_worker=True)` 装配路由、数据库上下文、中间件和一个后台执行器。默认数据目录仍为 `%LOCALAPPDATA%/Linggua`；测试显式传入临时目录并关闭执行器。存储上下文经请求和后台线程传递，不依赖测试导入顺序。请勿为同一个数据目录启动多个应用执行器。

## 模块职责

| 位置 | 职责 |
| --- | --- |
| `src/App.vue` | 应用装配、导航、共享提示、页面之间的协调及视图状态接线 |
| `src/features/*/*Page.vue` | 功能视图、表单、交互绑定；通过显式命名状态接收依赖 |
| `src/features/*/use*.ts` | 对应功能的响应式状态、请求及行为；跨功能依赖通过参数传入 |
| `src/features/video` | 播放、循环、字幕跟随及视频页面布局 |
| `src/features/daily` | 今日学习和每日视频课。course.ts 存放视频片段、中文提示和打卡规则，useClip 控制单句播放，useDaily 保留 linggua.daily.v1，并合并主课打卡和 XP |
| `src/features/path` | 听说读写主课。units.ts 存放单元和题目，progress.ts 计算复习与四项表现，usePath 在 linggua.path.v1 按稳定课号和技能保存结果。自由写作按单元保存在 linggua.writing.v1.*。时长沿用 sound、article 和 grammar 活动，标签区分课名和技能 |
| `src/features/training` | journey.ts 组合自然拼读、生活场景、进阶专项、迁移练习与测评。transfer、extended 和 unseen 使用稳定序号对应 public/assets/transfer 下的音频。新题应追加，避免改变已有题号 |
| `src/features/learning` | 学习活动、计时、播放位置和 progressStore.ts。首次挂载前加载本机学习档案，保留原浏览器键，离线写入带待同步标记 |
| `linggua/features/study_progress.py` | GET /api/study-progress 返回版本和内容。PUT 在事务中校验版本，相同内容可重试，版本冲突返回 409。POST /api/study-progress/validate 只校验导入数据。单用户 SQLite 档案与原有词卡、时长和媒体表分开 |
| `src/features/speech`、`sounds` | 配音请求与播放资源、系统朗读、录音与麦克风生命周期 |
| `src/features/library` | 内容库浏览、筛选、分组和收藏。筛选条件只在发起复习时作为词典名传入 |
| `src/features/downloads` | 下载表单、任务轮询与恢复。任务队列展示最近 30 条以及更早的活动任务和待核实或续查的转写 |
| `src/features/article`、`translation` | 文章录入与精读、翻译工作台。手动翻译和入库后的逐段翻译共用 `useSegmentTranslation` |
| `src/features/settings` | 设置草稿、测试与保存。其他模块只读已保存配置，更换文字接口地址需要重新填写或清除原密钥 |
| `src/api.ts` | 网络调用、接口类型，以及字幕／段落的命名模型转换 |
| `src/components/AudioPlayer.vue` | 可复用的音频播放控件 |
| `src/style.css`、`src/shell.css` | 基础样式、工作区间距、共享布局与导航。课程、语法、视频的页面样式放在对应页面内 |
| `linggua/app.py` | 应用工厂、同源保护、静态文件及路由装配 |
| `linggua/contracts.py` | 请求模型和视频、文章、任务的响应模型 |
| `linggua/features` | 按功能划分的请求处理；复杂词卡／分组事务由各自 business 模块负责 |
| `linggua/tasks.py`、`task_state.py` | 队列唤醒、事务领取、任务状态、恢复和重试策略 |
| `linggua/media.py` | 下载、媒体校验和转写流程；不再承担字幕解析和任务调度 |
| `linggua/captions.py`、`text.py` | 无数据库／网络依赖的字幕及文本处理 |
| `linggua/integrations` | 资讯、文字模型、百炼语音的外部调用；`sources.py` 保留原有工具导入接口 |
| `linggua/db.py`、`migrations.py` | 存储上下文、连接与事务、版本迁移、首次示例数据填充、配置和 DPAPI 密钥存取 |

依赖方向：功能视图 → 功能状态／请求 → 后端功能 → 数据访问／外部集成。字幕解析不依赖任务、HTTP 或数据库。后端复杂事务整体归一个业务函数所有，不能在路由中拆成数次分别提交的调用。

## 数据及接口约定

- 阅读的 `/api/reading/sync` 首次分步导入 News by Levels 目录及所有文章的三个等级，使用 SQLite `cache` 表的 `reading:*:v1` 键永久保存；目录和详情查询只读本地数据，用户主动生成译文或配音时才调用相应模型。旧热榜接口已移除。视频、段落的 JSON 数组格式保持，命名对象仅用于内部显示和处理。
- 分级阅读保留原始 `content`，所有级别的 `paragraphs` 由后端统一移除文末来源并分段，供展示、翻译和配音共同使用。
- 毫秒属于字幕时间；播放器位置和视频时长使用秒；阅读位置使用段落索引。完成状态、位置、学习时长分别记录。
- 字幕仍以 `[开始毫秒,结束毫秒,英文,中文,来源]` 存储。内部 `Caption` 使用 `startMs/endMs/english/chinese/source`；段落内部使用 `english/chinese`。
- 原始 VTT 保存为媒体目录中的 `<视频ID>.source.vtt`，对应 `.captions.json` 保存解析版本和来源。新下载／补取才保留，不自动下载历史字幕。
- `job.error_code` 是稳定的机器原因；`recovery_action` 是响应中的恢复动作：`none/retry/resume/manual_check/fetch_captions`。中文 detail 只作展示。历史提示只在版本迁移时识别一次。
- 百炼提交前先记录 `submitting`。中断且没有云端编号时转为 `submission_unknown`，界面要求用户在控制台核实，再通过 `confirmed_job_id` 明确确认对应的本地任务。已有云端编号优先续查，已明确失败的云端任务不再续查。数据库升级保留旧字段、记录、位置和密钥。
- API Key 继续使用本机用户 DPAPI，不能通过复制数据库让其他 Windows 用户直接使用。
- 语法讲解按语法点标题永久保存在 SQLite `cache` 表的 `grammar:note:*` 键中，随 `/api/library` 的 `grammar_notes` 返回。查看已有讲解不调用模型；`/api/help` 的语法请求只有在 `regenerate=true` 时跳过已保存内容与模型缓存，成功后覆盖，失败保留旧讲解。

## 生命周期与修改方式

功能状态由对应 use 模块定义；根模块组装它们并传给视图。模块之间显式传入所需的 ref 或函数。页面通过 `UnwrapRef<ReturnType<typeof use…>>` 复用功能状态的类型。根模板与脚本同文件，确保构建时检查页面传参。新增功能优先增加对应模块，简单查询直接使用 SQL，不为一次调用建立多层转发。

离开视频页先保存位置并暂停视频。切页取消配音请求、停止播放并释放对象 URL；离开跟读页停止麦克风。录音或配音重新生成失败时保留旧音频。异步内容请求在写回页面前检查目标内容／路由。

改字幕从 captions 与其测试开始；改复习排期从 words_business 开始；改任务恢复从 tasks/task_state 和迁移测试开始。调整工作区边距只改全局 main；页面特有排版放在功能页面。

## 验证

```powershell
npm run build
npm test
npm run test:render
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

课程记录用 evidence 区分独立答题、求助、自评、只读导读和换情境答题。旧记录仍可读取。导读记为待补听，复测通过要求间隔两次满分。升级前用 SQLite backup 复制数据库，在副本上运行 initialize 并检查原有表行数和 PRAGMA integrity_check。

浏览器测试需要可用的 playwright-core 和浏览器；通过 `PLAYWRIGHT_MODULE` 指定模块位置，`BROWSER_EXECUTABLE` 指定 Edge 可执行文件，再运行 `npm run test:browser`。各浏览器脚本分别启动 8767 端口的临时数据实例，关闭后台任务，完成后删除自己的临时目录，不接触正式学习数据；请顺序运行。

渲染检查产物位于忽略目录 `.qa-architecture`。浏览器测试覆盖主要页面及子页面的多种宽度、切页时的延迟响应、文章入库和翻译、视频字幕和退出清理、语法填空、录音失败保留与麦克风释放，以及配音成功／失败／播放操作。外部服务用替身；真实识别质量和真实设备校准仍需人工试听验证。

## 数据升级与回退

更新正式服务前检查任务队列，停止服务后用 SQLite backup API 创建一致性备份。先在数据库副本上运行 initialize，检查 integrity_check，并比较既有表的所有原有列；通过后启动正式服务。任务历史索引在初始化时自动创建，不改变既有任务记录。

需要退回旧代码时，同时使用升级前的数据库备份；不要把新代码的部分模块与旧代码混用。原始媒体文件不需要迁移或重新生成。
