# dsh-task-board

任务看板（Task Board）：把"任务"变成一等公民，会话只是可选关联的执行载体。
Kanban task board for DeepSeek Harness: tasks as first-class work items, sessions as optional execution carriers.

## 功能 / Features

- **看板三列**：计划中 / 进行中 / 已完结；拖拽或下拉切换状态；拖入「已完结」先弹整理确认。
- **对话中创建任务**：模型工具 `task_create` 生成草稿，composer 上方卡片确认（确认创建 / 创建并关联本会话 / 取消）；也可 `/task new` 或看板「＋新建任务」。
- **会话可选关联**：强匹配时提示一次（关联 / 不用，简单会话）；`/task link`、`task_link` 手动关联；不关联的会话零打扰。
- **基于任务新建会话**：看板卡片按钮 → 走 GUI 创建流（会话归属工作区、可正常打开），目录经选择器（绑定仓库 / 默认工作区 / 自定义），自动关联、首步注入任务文件摘要（有界、只读、不可信背景）。点卡片本体直接进详情。
- **任务文件沉淀**：统一任务仓库 `tasksDir`（默认 `~/.dsh/task-board/`，可配成独立 git 仓库）下 `<slug>-<id>.md`；自动区（关键决策/当前状态/未决问题/踩坑记录）与手写区（目标/备注）显式分离；`/handoff` 只写自动区，每条结论带锚点；写入是普通文件改动，**永不自动 commit**。
- **代码仓库可选、可多绑、可编辑**：`repos` 数组；详情「代码仓库」面板增删；「基于任务新建会话」弹选择器（绑定仓库 / 默认工作区 / 自定义路径）；看板过滤匹配任一绑定。
- **自动开工跳变**：首个关联会话发出第一条消息，任务自动 计划中→进行中（状态历史留痕，可手动改回）。
- **整理并归档**：终版复盘（LLM 生成或手写）追加「复盘」区；遗留事项可一键派生后续任务；归档只改看板可见性，**不删除任何数据**，归档区可恢复。
- **模型工具**：`task_create` / `task_link` / `task_set_status` / `task_list` / `task_handoff`。
- **自然语言优先**：关联/挂到/沉淀/记进任务/完结/立任务 均可口语触发；标题模糊打分匹配（歧义返候选让用户确认），ID 仅兜底；命令侧保持原样。
- **命令**：`/task new|link|unlink|list|status|archive|restore`、`/handoff [任务]`。

## 安装前提 / Prerequisites

标准 web profile（含 `tools`、`storageDomain`、`sessions`、`sessionProjections`、`connection`、`agents`、`llm`、`commands`、`systemPrompt`、`workingDirectory` 服务）。
辅助 LLM 调用（沉淀/复盘/关联建议）默认复用当前会话的模型路由；冷会话场景请在配置中同时设置 `llmProvider` 与 `llmModel`。

Install via **Plugins → Add plugin** pointing at this directory, or the repo market index.

## 配置 / Config

| 字段 | 默认 | 说明 |
|---|---|---|
| `tasksDir` | `~/.dsh/task-board` | 统一任务仓库根（绝对路径或 `~` 开头）；可指向独立 git 仓库 |
| `materialize` | `true` | `false` 时任务内容退私有存储，不落仓库 |
| `injectionBudgetBytes` | `16384` | 注入快照预算；超限降级头部三区+文件路径 |
| `idleSuggestMinutes` | `30` | 长空闲沉淀建议阈值；`0` 关闭 |
| `linkSuggest` | `once` | `once` 每会话仅一次 / `off` 全关 / `new-session` 仅新建会话时 |
| `autoActiveTransition` | `auto` | `auto` 首关联会话首条消息自动跳 / `manual` 纯手动 |
| `llmProvider` / `llmModel` | `''` | 成对设置辅助调用路由 |
| `maxOutputTokens` / `timeoutMs` | `4096` / `60000` | 辅助调用输出上限与超时（沉淀逐区调用，单区输出小） |

## 已知限制 / Known limitations (M1)

- 沉淀写入是普通文件改动（统一任务仓库内），**用 git diff 审查**；M1 不接入 workspace-changes 回合改动卡片，Host 写文件不经 ctx.fs 沙箱（插件 Host 侧直接写 tasksDir，与 ocr 插件写临时文件同模式）。
- 1.1.0 迁移：首次加载时把旧版 per-repo `.dsh/tasks/` 任务文件搬迁到 `tasksDir` 并更新索引；原目录留空壳；未落盘草稿只改路径约定。
- 代码仓库可选；确认创建后暂不支持改仓库（涉及任务文件搬迁与 cwd 语义），留 M1.1。
- 会话右键菜单「任务」组与看板「关联已有会话」选择器留待 M1.1；当前关联路径为建议卡片、`/task link`、`task_link`、基于任务新建。
- `task_link` / `task_set_status` 在用户明确指示时直接执行（不经确认卡片）；仅 `task_create` 走草稿确认卡。
- 看板/列表切换、类型徽标的设置 UI（`/tag` 路由已存在、详情仅展示）留待 M1.1；任务文件为 markdown-lite 渲染（列表/checkbox/锚点原样）。
- 任务文件分区标题为中文（自动区/手写区标记 likewise）；英文界面下文件内容仍为中文。
- 空闲建议的活动计时为 Host 内存态，重启后需下一条用户消息恢复；配置 M1 固定默认（无 gitignore / 每仓库 materialize 覆盖 / archiveMode / boardScope 开关）。
- 草稿卡依赖 ≤8s 轮询出现；看板/卡片状态为 8s 轮询快照，非推送。
- 跨会话检索授权沿用 cwd 精确相等；多 worktree/符号链接场景留待 M2。

## License

MIT
