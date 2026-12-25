# ADR-0005 原生助手写锁、委派草稿与最小桥接补丁

- **状态**：接受（M3，2026-12-25）
- **背景**：M2 的控制面只能在 DSH 工具内强制修订与确认；GeoLibre 的原生 AI 助手在 iframe 内有自己的 store、模型配置与工具循环。M3 要求两个入口不同时写同一张图，委派只在草稿中进行并可作为普通提案接受/拒绝/撤销，且代码执行确认永远由用户在 GeoLibre 中作出。

## 决策

1. **最小 GeoLibre 补丁，只暴露 UI 状态与三个宿主消息**（`docs/patches/geolibre-0002-assistant-embed-bridge.patch`）：在 `useEmbedBridge.handleMessage` 接收 `geolibre:assistant-request {prompt}`（放入 composer 草稿，**不发送**）、`geolibre:assistant-cancel`、`geolibre:assistant-close`；在 `AssistantPanel` 以 `geolibre:assistant-status {open,running,awaitingCodeApproval}` 上报状态，并在 `useEmbedBridge` 转发为 `geolibre:assistant-state`。**不传**模型消息、提示词、凭据、memories。因为 `getEmbedHost()` 是全进程单例且 `useCommandBridge` 也可能先完成握手，report 不依赖 `handshakeComplete` 的边沿：收到任一 host 消息即幂等上报一次当前状态。
2. **写者模式**：实例 `mode ∈ {dsh, native-assistant, delegated}`，默认 dsh。用户打开/关闭原生助手 → native-assistant / dsh（仅由用户动作或任务结束触发）；Host 不提供 DSH 专用 mode 切换工具。切出 dsh 时旧预览失效、待决 apply/save/restore 票据置 conflict、审计 mode.switch。mode 非 dsh 时所有文档变更入口（propose/apply/undo/restoreSnapshot/prepareSave+commitSave/import/open/reload/new）返回 `E_WRITER_LOCKED`；读、query、render、export 保持可用。
3. **草稿语义**：delegated 期间（staged/running）docRevision 固定在 baseRevision，草稿编辑被 syncRevision 静默收进 docSnapshotHash；委托任务保存 baselineProject 快照。完成（原生 run 结束或 `geolibre_ai complete` 手动兜底）→ `diffProjects(baseline, live)` → 生成 `source:'delegation'` 的普通 review 提案（activePreview + proposalId + diffSummary），随后复用既有的 apply（含默认确认票据）/discard/undo 流程。接受才 docRevision+1 并 pushUndo；拒绝/取消/到期走 `loadProjectIntoWorkbench(baseline + live mapView)` 还原，docRevision 不变、零文档变更。`closeAssistant` 后 2.5s 内使用 `suppressAssistantOpenUntil` 防止关闭过程的 open:true 回灌再次上锁；staged 阶段的 open:false 先经 1.2s 去抖才认定用户关闭。
4. **委派默认关闭，双闸同意**：`permissions.allowNativeAiDelegation` 默认 false；即使启用，也必须由用户在本会话 workbench 点击“原生助手委派（本会话）”，该开关文案明确“使用 GeoLibre 自己的模型与额度；代码执行确认只在 GeoLibre 界面由你作出”。`delegate` 只把提示词放进 GeoLibre 原生助手 composer，**用户按发送**才是对花费 GeoLibre 模型额度的最终确认。scope.layerIds / goal 长度 / budget.maxSeconds / baseRevision 在 Host 校验；预算到期定时器自动取消并还原。
5. **代码执行确认不代批**：Host 没有 approve-code 的路由/消息；`confirmCodeExecution` 仍只在 GeoLibre 的 CodeApprovalOverlay 里由用户决定。Host 只记录 `delegation.code-approval-waiting` 审计与 `assistant.awaitingCodeApproval` 状态，供 DSH 提示用户等待。
6. **不实现 GeoLibre 同源 `/ai` 托管代理，也不注入 DSH 凭据**：`deploymentPolicy` 不放 `assistant:use`（app privilege 不在 deployment capability 白名单，放了会被忽略并告警），并保持 `ai:{enabled:false}`；用户须在 GeoLibre 的“设置 AI 助手”卡片自行配置 provider（或 Ollama）。若托管代理 URL 存在而 Host 不实现 `/ai/v1`，发送会得到 405（实测）；因此不广告它。

## 后果与边界

- 需要用户重载 GeoLibre 构建（`runtimeDir` 指向补丁后重建的 dist），旧构建缺少 assistant-state 桥：`assistant.supported:false`，写锁不会触发，但普通 M2 工具仍可用；`geolibre_ai` 仍可按配置工作但无法得知助手开关。
- 原生助手的 provider 设置存放在 GeoLibre origin（loopback 随机端口）的浏览器存储中；Host 每次重载端口会变，配置可能需重填。M3 未做固定端口或 provider 迁移。
- 原生助手的自动 run 需要有效 provider；本机无 provider，实际验证用“手动编辑草稿→complete→review→apply/discard/undo”的等价链路。`running→自动 finalize` 仅代码路径覆盖。
- 委派 review 结果中的改动以 `diffProjects` 的只读摘要呈现（不转换为可逐 op 重放的结构化 ops）；接受时以 live 规范化项目整体为新基线，仍走 apply 的 CAS/确认/undo/审计。
- 旧 Service Worker 可能在构建更新后缓存旧 App chunk（embeddable PWA 行为）：开发测试需清 caches/unregister 后刷新，生产首装无此问题。
