# GeoLibre Workbench Protocol (GWB) v1.1 — implemented subset

> 状态：**v1.1，M3 实测实现**（2026-12-25）。M0 只验证官方 embed v2 回环；M1 在 DSH 插件侧实现了控制面；M2 在 DSH 插件侧落实了声明式变更、预览/应用、修订与冲突、撤销、快照、显式保存、导出、确认票据、权限与持久审计。M3 新增写者模式/写锁、ContextPack v2（可编辑字段白名单/行上限/截图）、`geolibre_ai` 委派草稿、`geolibre-workbench` 技能，并为 GeoLibre 增加最小 assistant 状态桥补丁（见 §10）。**GeoLibre 源码没有新增完整 GWB 桥接插件**，因此本规范描述的是 DSH Host/Client 实际执行的语义，以及 §10 的 3 个宿主→助手消息 + 1 个状态事件；与 0.1 草案的差异见 §9。
>
> 相关：`docs/geolibre-dsh-plugin-development-plan.md`（2.5/2.6/2.8）、`docs/adr/0003-host-control-plane.md`、`docs/adr/0004-workbench-protocol.md`、`docs/spikes/m2-progress.md`。

## 1. 分层与通路

| 段 | 实际实现 | 说明 |
|---|---|---|
| DSH 工具 → Host | `geolibre_*` 工具在 `index.js` 的 `apply(ctx, config)` 内实现 | 只用公开的 `tools`、`webServer`、`attachments`、`agents` 服务与 Node 内置模块；无 DSH 内部 import。 |
| Host ⇄ 工作台 tab | 鉴权路由 SSE `GET /geolibre-m1/events`（下行 request + `m2state` 事件）与 `POST /geolibre-m1/ack`（上行应答） | 连接按 `clientId`，工具按 `exec.agent.id`（会话）查找；`keepMounted` 的 tab 可跨会话切换继续存活。 |
| 工作台 tab ⇄ GeoLibre iframe | 官方 embed v2（`{v:2,type,payload,requestId}`）加 GeoLibre 自带的 `geolibre:state` / `geolibre:request-state` 项目快照桥 | iframe 来自插件自有 loopback origin；Client 校验 `event.source` 与 `event.origin`。项目 JSON 是唯一文档模型。 |
| 文档预览/加载 | `loadProject({url})` 指向 Host 内存 grant `/r/<grantId>/preview.geolibre` | 授权 grant 15 分钟；预览 grant 只存在于内存，不写临时文件、不写项目文件。 |
| 文档提交 | Host 以当前 `geolibre:state` 回传的规范化项目为准提交，不依赖 GeoLibre 私有 store | `project.styles` 顶层缓存与 `layers[].style` 必须同时更新，重载时 GeoLibre 以顶层样式为权威。 |

## 2. 实例与修订模型

- 每个已连接 tab 对应一个连接实例（Host 内存）：`sessionId, projectPath, docRevision, savedRevision, savedFileHash, viewHash, savedViewHash, baselineProject, activePreview, proposals, undoStack, confirmations`。连接关闭后实例即失效（`E_NOT_CONNECTED`）。
- `documentFingerprint(project)`：对去掉 `mapView`、`selectedLayerId`、`selectedLayerIds`、`selectedFeatureId`、`selectedFeatureIds`、`selectedFeatures` 的规范化项目 JSON 取 sha256 前 16 位。文档内容（图层、样式、过滤、可见性、图例、增删层、导入）变化才递增 `docRevision`。
- `viewHash`：只哈希 `mapView` 的 `center / zoom / bearing / pitch`（数值四舍五入 5 位）；`bbox` 与选择/高亮不参与。
- `dirty = docRevision != savedRevision || viewHash != savedViewHash`。
- 外部文档变化（用户在 GeoLibre 原生 UI 改样式/显隐/过滤、原生助手在 M3 接入后的事件）由 Host 在下一次 `syncRevision`（状态查询、UI 轮询、变更工具等）时检测：`docRevision += 1`，把 live 项目收为新基线，推入 undo 栈（actor=`user`），写审计 `document.external-change`。移动视图只更新 `viewHash` 与 dirty，不递增 `docRevision`。
- 预览期间（`activePreview.status === "preview"`）live 文档指纹等于 `previewHash` 时不计为外部变更也不递增修订；若 live 指纹偏离预览（用户在 GeoLibre 改了文档），预览立即标为 `stale`、当前文档收为新基线、`docRevision += 1`，旧提案之后 `apply` 必返回 `E_CONFLICT`。
- **启动结算窗口**：没有 `projectPath` 的内置样例在连接建立后的 10 秒内、`docRevision === savedRevision === 1`、undo 栈为空且无活动预览时，GeoLibre 自动演示/首帧归一化引起的文档与视图变化会并入初始干净基线（审计 `document.initial-normalize`），避免新 tab 一打开就显示未保存。带 `projectPath` 的项目不做此结算。
- 磁盘外部修改：保存时要求 `expectedSavedHash` 等于目标当前 sha256；同时 `savedFileHash` 记录打开/上次保存时哈希。任一不匹配返回 `E_CONFLICT`（`details.reason = "disk_changed"`），不写盘。磁盘文件被删除亦拒绝 `save`。

## 3. 声明式变更模型

入口：`geolibre_change` 工具（`action: propose | apply | discard | undo`）与 Host 内部同一组服务方法；UI 的“应用 / 放弃 / 撤销 / 保存确认 / 快照恢复确认”经鉴权路由 `POST /geolibre-m1/m2/action` 调用同一服务，`actor="user"`。

单个提案最多 64 个 op，整批**全有或全无**：先在 `baselineProject` 的深拷贝上依序验证并应用，任何一步失败都抛 `E_VALIDATION` / `E_UNSUPPORTED` / `E_TOO_LARGE`，带 `details.opIndex, op, reason`；原文档、live 预览和磁盘均不变。验证通过后生成 `diffSummary = { summary, rows, opCount, warnings }`（summary ≤2400 字符；rows 为逐 op 的字段级 before/after 摘要）。

| op | 参数 | 语义与校验 |
|---|---|---|
| `layer.setStyle` | `{layerId, style}` | `style` 为非空对象，按 GeoLibre `setLayerStyle` 语义与现有样式**顶层合并**（不是整层替换）；同步写 `layer.style` 与 `project.styles[layerId]`。已知 LayerStyle 字段白名单；十六进制颜色；枚举、数值边界、`labels` 字段；`vectorStyleStops`（≤80；graduated 值为有限数字，categorized 为非空字符串，颜色 #rrggbb，可选 label ≤120）；`vectorRules`（≤100；id/label/filter/color/isElse；非 else 规则 filter 必须是合法布尔 MapLibre 表达式）；graduated/categorized 要求 `vectorStyleProperty` 与至少一个 stops；rule-based 要求至少一条规则；`minZoom <= maxZoom`。 |
| `layer.setVisibility` | `{layerId, visible:boolean}` | 改 `layer.visible`。 |
| `layer.setFilter` | `{layerId, expression}` | `expression` 为 MapLibre 布尔过滤器数组或 `null` 清除 `layer.filterExpression`。校验是**结构性**的：允许的布尔/逻辑/比较/值操作符集合、数组形状与嵌套深度（≤32），不是完整 MapLibre 类型检查器；最终编译以 GeoLibre 为准。 |
| `layer.add` | `{layer}` 或 `{geojson, name?, style?, visible?, id?}`（Host 也可先将 `resourceRef` 解析成内联 GeoJSON） | 仅 `type:"geojson"` 内联图层；接受 FeatureCollection 或 Feature；≤50,000 要素；Feature 必须有对象 geometry 或 null；id 可由 name 生成并去重（已有 id 冲突报错）；style 走样式校验；同步写 `project.styles[id]`。其他数据类型/格式返回 `E_UNSUPPORTED`（用 `geolibre_project action=import`）。`resourceRef` 只接受工作区根内的 `.geojson/.json`。 |
| `layer.remove` | `{layerId}` | 删除图层，同时清理 selection 字段、`legend.order/overrides/customEntries`、`layerGroups[].layerIds/children` 对它的引用，删除 `project.styles[layerId]`。 |
| `legend.set` | `{legend}` 或 `{layerId, legend}` | 无 `layerId`：对 GeoLibre 原生 `LegendConfig` 做顶层合并（`title, groupByLayer, order, overrides, customEntries, panelVisible, panelCollapsed, panelPosition, panelWidth, panelHeight`），严格校验类型/枚举/上限；`legend:null` 清除整个 legend。带 `layerId`：设置该层的自定义图例 `legend.customEntries[layerId] = { title?, items:[{label,color,shape?,size?}] }`（替换自动派生类目，颜色为 hex 或 rgb(a)）；`legend:null` 删除该层自定义条目。 |

### 3.1 预览生命周期

- `propose(baseRevision, label, ops)`：要求编辑策略开启、`baseRevision === 当前 docRevision`（否则 `E_CONFLICT, reason:"stale_base"`）。**先校验新 ops**；校验失败时旧预览与 live 文档原样保留。校验成功后新提案才替换未提交的旧预览（旧预览标 `discarded, reason:"replaced_by_new_proposal"`，不写盘）。计算后的项目经内存 grant 载入 GeoLibre，等待 `getProjectState` 返回规范化结果作为 `previewProject/previewHash`，`docRevision` 不变、不写项目文件；失败时尽力载回基线并返回 `E_INTERNAL, details.rolledBack`。结果包含 `proposalId, baseRevision, label, diffSummary, warnings, previewHash` 等。
- 预览中可调用 `geolibre_render`（含 `includeLegend:true`，叠加层依据 GeoLibre LayerStyle 的 graduated/categorized/rule-based stops 或自定义图例绘制），截图返回的 `docRevision` 仍为 base；`geolibre_view` 平移/缩放/高亮只改 `viewHash` 与 dirty，不使提案失效。
- `apply(proposalId, baseRevision)`：先同步 live 状态；要求提案是当前活动预览、状态为 preview 且 `baseRevision === docRevision`；任何不一致或 stale 返回 `E_CONFLICT`，带 `details.currentRevision, requestedBaseRevision, reason:"stale_preview" / "proposal_not_active"`，**绝不覆盖**。成功时以 live 规范化项目为新基线、`docRevision += 1`、推入 undo、写审计，预览横幅消失。
- `discard(proposalId)`：将基线项目叠加当前 live 的 `mapView` 后载回 GeoLibre（保留预览期间的视图/高亮态），`docRevision` 不变、不落盘；若预览已 stale，则只丢弃失效提案并保留用户编辑；幂等。
- 关闭标签页/连接：活动预览标 `discarded (discardReason:"connection_closed")` 并写审计 `preview.discard`，不写盘。

### 3.2 撤销（会话内）

- `undo(expectedRevision)`：要求编辑策略开启、无活动预览、`expectedRevision === docRevision`、undo 栈非空；否则 `E_CONFLICT`（`reason:"preview_active" / "stale_base"`）或 `E_VALIDATION`。恢复栈顶 `beforeProject`（叠加当前 live `mapView`），`docRevision += 1`（**新修订**，不回退计数器），作为新历史状态，写审计 `history.undo`。
- undo 栈（默认上限 50，`history.maxUndo`）记录：DSH/用户 `change.apply`、`project.import`、外部用户文档编辑（包括使预览 stale 的那次）、`snapshot.restore`。它不依赖 GeoLibre 原生撤销栈，Host 重载或重新打开项目会清空；跨重载回退依赖快照。

### 3.3 撤销栈之外：快照（持久）

- 位置：`<dataDir>/snapshots/<projectKey>/`，已关联项目的 `projectKey = sha256(规范化项目绝对路径).slice(0,16)`；未关联项目为 `unbound-<sha256("session:"+sessionId).slice(0,16)>`，因此不同 DSH 会话的未保存项目快照互不可见、不可恢复。同一 `projectKey` 的索引更新在进程内串行；新索引持久化后才删除轮转出的旧文件；索引损坏时保留 `.corrupt-<ms>` 备份并返回 `E_INTERNAL`，不会静默清空。`dataDir` 默认 `$DSH_HOME/geolibre-workbench`，可由插件配置 `dataDir` 覆盖。快照内容为可移植项目 JSON（grant URL 重写为 `dshgl://workspace/<rel>`）。
- 原因：`pre-save`（每次确认保存前自动）、`pre-restore`（每次恢复前自动）、`manual`（UI“立即快照”或工具 `geolibre_project action=snapshot`）。每项目按 `history.maxSnapshots`（默认 20）裁剪最旧文件。
- `geolibre_project action=snapshots` 或 `GET /geolibre-m1/snapshots?sessionId=...` 列出；工具 `restoreSnapshot(snapshotId, expectedDocRevision)` **只创建** `restore` 确认票据并返回 `E_CONFIRMATION_REQUIRED`；用户在界面的“确认恢复”才执行。UI 快照面板由用户点“恢复”后还须在内联确认条再点“确认恢复”。
- 恢复：要求编辑策略开启、无活动预览、`expectedDocRevision === docRevision`；读快照、重写占位符后载入 GeoLibre，先创建 pre-restore 快照、`docRevision += 1`、推入 undo、写审计 `snapshot.restore`；**不直接写项目文件**，仍须显式保存。

## 4. 权限与确认

插件 `config` 示例（位于 profile 的 `cordis.patch.yml` 中 `geolibre-workbench` 项的 `config:` 下）：

GeoLibre 运行时已随插件打包（`runtime/geolibre`，由上游稳定版 v3.15.0 + `docs/patches/` 构建），默认无需任何 GeoLibre 配置；`runtimeDir` 可选，仅用于开发时覆盖为外部构建。

```yaml
- id: geolibre-workbench
  config:
    workspaceRoots: ['D:/self/code/dsh-gis-geolibre']
    dataDir: 'C:/Users/<user>/.dsh/geolibre-workbench'
    history:
      maxSnapshots: 20
      maxUndo: 50
    permissions:
      read: true                 # false 时所有受控工具返回 E_PERMISSION
      edit:
        enabled: true            # false（只读策略）时 propose/apply/undo/import/save(As)/restore 返回 E_PERMISSION
        requireConfirmation: true # apply 默认需要界面确认
      save:
        requireConfirmation: true # 保存与快照恢复始终需要显式确认；该项不可关闭
  disabled: false
```

- **只读策略**：`permissions.edit.enabled=false` 时 Host 在服务层拒绝所有文档写入（`E_PERMISSION, details.missing="permissions.edit.enabled"`）：`propose / apply / undo / import / save / saveAs / restoreSnapshot`，以及会替换或新建工作区文档的 `open / reload / new`；UI 顶栏显示“只读策略”徽标并隐藏自动应用开关。读取、查询、渲染、导出仍可用。工具侧各写操作均返回 `E_PERMISSION`（由 `tests/regressions.test.mjs` 回归覆盖）。
- **可撤销修改的确认**：默认 `requireConfirmation:true`。DSH 调 `geolibre_change action=apply` 时不直接提交，而是创建 `kind="apply"` 的确认票据（10 分钟有效，同 payload 去重），返回 `E_CONFIRMATION_REQUIRED` 与公开票据摘要；工作台在预览横幅下方显示“Apply proposed change: <label>”及 **[批准应用] / [拒绝]**。只有用户经鉴权 UI 路由 `POST /geolibre-m1/m2/action {action:"approve"|"deny", ticketId}` 才能裁决；工具无法调用该路由。批准后以 `actor="user"` 调用同一 Host `applyChange` 服务，成功后票据 `approved`，失败置 `conflict/failed` 并写审计 `confirmation.failed`。
- **会话级自动应用**：用户可在工作台点击“本会话自动应用：关（默认确认）”切换为开（`POST /geolibre-m1/m2/action {action:"setAutoApply"}`），仅对 `geolibre_change apply` 的“可撤销修改”生效；**不适用于保存、快照恢复或任何危险操作**。会话结束/页面重载即失效。
- **持久化写入**：`geolibre_project action=save|saveAs` 工具只做前置校验并创建 `kind="save"` 票据，返回 `E_CONFIRMATION_REQUIRED`（`preview` 含目标路径、修订、预期哈希、脏状态及“保存前会保留快照”说明）；界面显示 **[确认保存] / [拒绝]**。保存路由 `POST /geolibre-m1/save`：不带 `ticketId` 时只做 `prepareSave` 并返回票据/预览；带 `ticketId` 才 `commitSave`。票据一次性，状态 pending/approved/denied/expired/conflict/failed。
- **快照恢复**：工具同样只生成 `kind="restore"` 票据；界面“确认恢复”。`POST /m2/action {action:"restoreSnapshot", confirm:true}` 只接受 UI 的显式二次确认（缺少 `confirm:true` 返回 `E_CONFIRMATION_REQUIRED`）。
- **危险/外部副作用**（代码执行、分享、安装外部插件、访问外部服务、原生助手委派）不在本插件工具面，不能被 DSH 代批；M3 另行实现。

## 5. 显式保存与原子写

- 保存前置（Host `prepareSave`）：
  1. `expectedDocRevision` 必填正整数且等于当前 `docRevision`；否则 `E_VALIDATION` / `E_CONFLICT(reason:"doc_revision")`。
  2. 目标路径：`save` 用当前 `projectPath`；`saveAs` 必须给 `path`（在 `workspaceRoots` 内）。
  3. 若目标已存在：`expectedSavedHash` 必填，且必须等于当前磁盘 sha256；对 `save` 还必须等于打开/上次保存记录的 `savedFileHash`。不一致返回 `E_CONFLICT(reason:"disk_changed", currentSavedHash, expectedSavedHash)`，不写盘。
  4. 若 `save` 的目标已不存在但记录了 `savedFileHash`：`E_CONFLICT(reason:"disk_changed")`，提示改用 `saveAs`。
  5. 创建 `save` 票据，票据 payload 固定目标、预期修订与预期磁盘哈希。
- `commitSave`（仅由 UI 确认路由调用）：票据仍为 pending；重查修订与磁盘哈希（期间任何变化 → `E_CONFLICT`，票据置 conflict）；取 live 规范化项目与当前视图指纹；创建 `pre-save` 快照；序列化时`toPortableString`把本次连接的 `/r/<grantId>` URL 重写为 `dshgl://workspace/<encoded-rel>`；同目录临时文件 `<target>.tmp-<hex>` → `open(w)` 写入 → `fsync` → `rename` 原子替换（POSIX 额外尝试目录 fsync；失败清理临时文件）；重读计算新 `savedFileHash`；若为 `saveAs` 则更新绑定路径到新目标；更新 `savedRevision = 票据预期修订`、`savedViewHash = 保存时视图`；写审计 `save/saveAs`；**保存期间若文档又变化**，保存后再次同步 live 状态会检测为新的外部编辑并保持 dirty，不伪称已保存最新内容。
- 返回：`{ok, saved:true, path, bytes, docRevision, savedRevision, viewHash, savedViewHash, dirty, savedFileHash, snapshot?, snapshotWarning?}`。`geolibre_status` 与 UI 保存流程使用 `savedFileHash` 作为下一次 `expectedSavedHash`。

## 6. 导出（ArtifactRef）

- `geolibre_project action=export`（只读性质，写新文件不需要确认票据，但**不覆盖**）：`artifact: map | data | project`，`path` 必填且在授权根内、必须是尚不存在的文件；已存在返回 `E_EXISTS`。
  - `map`：先 `ping` 等就绪（最多 10×300ms），默认 `exportImage`；有 `width/height/includeLegend` 时走 Client `exportImageSized`（64–8000 px、图例叠加），以 `open(target,"wx")` 写入 PNG。
  - `data`：取 `layerId`（默认第一层）的 GeoJSON features（内联或 `getLayerFeatures`），写 FeatureCollection（application/geo+json）。
  - `project`：取当前 live 项目，按可移植 JSON 序列化后写新 `.geolibre` 文件（不改变当前绑定路径，不等同于保存）。
- 返回 `artifactRef {id, kind, mime, bytes, name, path, sha256, createdAt, layerId?}`；写成功响应后写审计 `export`（含 artifacts）。`width/height` 越界为 `E_VALIDATION`；渲染器未就绪为 `E_NOT_READY`。

## 7. 审计（持久）

- 记录：`{id, at, sessionId, projectPath, actor, action, beforeRevision, afterRevision, ok, code?, summary, diffSummary?, snapshotId?, artifacts?, ms?, args?}`。
- 持久：`<dataDir>/audit/<projectKey>.jsonl`（未关联项目为 `unbound-<sessionHash>.jsonl`，命名同快照），每条一行追加写；内存保留最近 1000 条用于快速回退/未绑定项目查询。读取前等待写链。
- 同源记录：
  - 每次受控工具调用由 `withAudit` 记 `tool:<name>`（actor=`dsh`，含摘要、结果码、ms、前后修订）。
  - 领域操作另记 `change.propose, change.apply, change.discard, history.undo, preview.stale, document.external-change, document.initial-normalize, project.open, project.reload, project.new, project.import, save.prepare?, save.conflict, save/saveAs, snapshot.create, snapshot.restore, export, handoff, confirmation.deny, confirmation.failed, policy.auto-apply`。
  - actor：`dsh`（工具）、`user`（UI 操作、GeoLibre 内用户编辑及确认）、`system`（启动归一化）、`native-ai`（原生助手编辑、委派生命周期中的 assistant 事件）。M3 审计还包括 `mode.switch`、`preview.invalidate`、`native-ai.edit`、`delegation.start/running/complete-requested/review/accept/reject/cancel/expired/budget-exceeded/abandoned/code-approval-waiting`、`policy.native-ai-delegation`。
- 工作台“操作记录 / Activity”读取 `GET /geolibre-m1/audit?sessionId=...`；已关联项目时默认返回**本项目**最近 200 条（跨会话、跨重连持久），未关联时按当前会话过滤内存记录。面板显示时间、actor、动作、前后修订、错误码/摘要。
- 审计与快照都在插件数据目录，不在 DSH session 日志中新增事件类型。

## 8. 错误码与返回约定

- 工具成功：`{ok:true, connected:true, sessionId, summary, ...}`；工具失败：`{ok:false, connected:true, sessionId, code, message?, summary, details?, currentRevision?, docRevision?}`；未连接：`{ok:false, connected:false, code:"E_NOT_CONNECTED"}`。
- 错误码：`E_NOT_CONNECTED, E_UNSUPPORTED, E_VALIDATION, E_PERMISSION, E_CONFLICT, E_WRITER_LOCKED, E_TIMEOUT, E_CANCELLED, E_TOO_LARGE, E_INTERNAL`，另有流程状态 `E_CONFIRMATION_REQUIRED, E_UNSAVED_CHANGES, E_EXISTS, E_NOT_READY, E_REVISION_CONFLICT(M1旧码保留)`。`E_WRITER_LOCKED`（HTTP 423）在 `mode` 非 `dsh` 时由所有文档变更入口返回，`details:{mode,currentRevision,taskId?,delegationStatus?}`。
- `E_CONFLICT` 详情常用 `reason: stale_base | stale_preview | stale_history | proposal_not_active | preview_active | doc_revision | disk_changed | confirmation_not_pending`，并带 `currentRevision`；`E_VALIDATION` 在变更校验时带 `opIndex, op, reason`。
- `E_PERMISSION` 带 `details.missing`（如 `permissions.edit.enabled`、`permissions.read`）。

## 9. 与 0.1 草案的差异与已知边界

1. **落点**：未修改 GeoLibre 新增 GWB `handshake`/`postMessage` 原生桥；GWB v1.0 是在 DSH 插件控制面按会话和修订强制执行的语义层，iframe 通信仍是官方 embed v2 + GeoLibre 自带 state bridge。
2. **预览机制**：用 `loadProject` 重新载入内存项目快照，没有原生内存事务。副作用：预览/放弃/撤销/恢复会刷新 GeoLibre 内部选择与原生撤销栈，并可能短暂加载；不计入文档修订的 `mapView` 与选择态按协议保留/恢复。
3. **layer.setStyle**：是部分样式合并（符合 GeoLibre store 的 `setLayerStyle`），不是草案所说“整层替换”；样式校验覆盖常用字段/枚举/边界/规则/色标，但不是完整 LayerStyle JSON Schema 生成器。
4. **layer.setFilter**：结构性 MapLibre 布尔表达式校验，不进行完整类型求值；极少数合法但不在操作符白名单内的新操作符会被拒；若最终加载被 GeoLibre 归一化丢弃，可通过状态复核观察到 `filterExpression` 空。
5. **legend.set**：除全局 `LegendConfig` 外，`{layerId, legend}` 表示自定义条目 `customEntries[layerId]`；`null` 清除。
6. **layer.add**：仅内联 GeoJSON / 工作区 `.geojson|.json` 的 `resourceRef`；GeoParquet/FlatGeobuf/COG/PMTiles 等走 `geolibre_project import`（仍需 M1 导入能力）。
7. **启动结算窗口**：未绑定项目样例的 10 秒窗口内，用户早期平移视图也会被并入初始基线而不标 dirty；绑定工作区文件的打开不适用该窗口。
8. **撤销/快照**：undo 只在同一 tab 连接内存活；快照持久按项目路径哈希，`saveAs` 到新路径后原路径快照不再属于新绑定（旧路径快照仍保留在旧项目键下）；快照恢复不直接写项目文件。
9. **审计**：仅在打开/关联项目后工具调用才带 projectPath；未关联的早期调用落在该会话的 `unbound-<sessionHash>.jsonl`，不会自动迁移到之后打开的项目。原生助手与委派事件已进入审计（`mode.switch`、`preview.invalidate`、`native-ai.edit`、`delegation.*` 等，见 §10）。
10. **M3 已实现**：写者模式/写锁 `E_WRITER_LOCKED`、`geolibre_ai`（status/delegate/cancel/complete）、委派草稿、ContextPack v2（可编辑字段白名单/行上限/截图）与 `geolibre-workbench` 技能见 §10。
11. **M3 桥接落点**：没有把 `changes.*` / `query.run` / `context.build` 等 GWB 方法做进 GeoLibre 原生 postMessage 方言；M3 只为原生助手状态新增了 1 个事件与 3 个宿主→iframe 消息（§10.1），其余仍是 DSH Host 控制面语义。


## 10. M3（GWB v1.1）：写者模式、上下文交接、委派与技能

### 10.1 原生助手桥接（最小 GeoLibre 补丁）

`docs/patches/geolibre-0002-assistant-embed-bridge.patch`（基于上游 v3.15.0，2 文件 +96/−1）为 GeoLibre 的 `useEmbedBridge` / `AssistantPanel` 增加：

- iframe → host：`{type:'geolibre:assistant-state', open:boolean, running:boolean, awaitingCodeApproval:boolean}`（仅 UI 状态；不含提示词、回复、模型配置、凭据）。Client 校验 origin/source 后 `POST /geolibre-m1/m3/assistant-state {sessionId, clientId, state}`；Host 在连接锁内 `applyAssistantState` 并写审计/模式。
- host → iframe：`{type:'geolibre:assistant-request', prompt}` → `requestAssistantPrompt(prompt)` + `setAssistantOpen(true)`（放入 composer 草稿，**不发送**）；`{type:'geolibre:assistant-cancel'}` → AssistantPanel 的 cancelRun（同 Stop，拒绝待决代码确认）；`{type:'geolibre:assistant-close'}` → `setAssistantOpen(false)`。
- iframe 内 `AssistantPanel` 的 `running` / codeQueue 变化派发 `geolibre:assistant-status`（含 open:true）供 bridge 转发；store 的 `ui.assistantOpen` 变化也会上报（关闭为 open:false, running:false, awaitingCodeApproval:false）。**因为 embed host channel 全进程共享，bridge 收到任一 host 消息（通过 origin/source 校验后）就幂等上报一次当前状态**，不依赖握手边沿。
- 插件内置的 GeoLibre 运行时（v3.15.0，已含该补丁）安装后 `assistant.supported` 即为 true。只有用 `runtimeDir` 覆盖成不带该补丁的旧/外部构建时，Host 才是 `assistant.supported:false`（降级：无写锁，其它工具照常）。

### 10.2 写者模式

- `mode ∈ dsh | native-assistant | delegated`（默认 dsh，Conn 内存态）；暴露于 `geolibre_status` 与 `m2state` 的 `mode/writer/assistant/delegation/lastDelegation/capabilities`。
- 用户打开原生助手（assistant-state.open:true）→ 先把活动非委派 preview 按 `discardProposal` 回滚到已提交基线（`change.discard` 审计），再切到 `native-assistant`；关闭（open:false，且非 delegated）→ `dsh`。切换写 `mode.switch` 审计；其他切入非 dsh 的路径若有活动非委派 preview，则标 stale（reason `writer_mode_changed`）并审计 `preview.invalidate`，pending apply/save/restore 票据置 `conflict`。DSH 无切换 mode 的工具。
- `mode !== 'dsh'` 时文档变更入口一律 `E_WRITER_LOCKED`：propose、apply（除当前 delegated review 提案本身）、undo、restoreSnapshot、prepareSave/commitSave、import、open/reload/new。只读：status/query/render/view/export/snapshots/snapshot。discard 始终作用于预览。
- native-assistant 期间的文档变化由 syncRevision 检测：`docRevision += 1`，actor=`native-ai`、action=`native-ai.edit`、label “Document edited by native assistant”。关闭助手后 DSH 必须重读 status。
- staged 委派下 assistant open:false 先经 **1.2s 去抖**才判定 `assistant_closed_before_send` 取消（避免面板挂载/乱序状态误取消）。取消/拒绝/接受/到期后 2.5s 内忽略旧 open:true 回灌；关闭完成后会向 iframe 发 assistant-close。

### 10.3 ContextPack v2 / “交给 DSH”

- `POST /geolibre-m1/context-preview {sessionId, options?: {layerIds?, fields?:{layerId:string[]}, attributeLimit?, includeScreenshot?}}` → `{ok, previewId(ctx-*), pack, text, counts:{layers,fields,rows,chars}, warnings, options(resolved), catalog:{layers:[{id,name,type,visible,featureCount,fields,fieldsTruncated,redactedFields}], limits}}`。默认：可见图层（≤20）、每层前 8 个可用字段（≤12）、属性行 3（0–20）、不带截图；字段发现最多扫描 300 要素 × 40 字段；每值最多 160 字符；文本上限 14000 字符。预览 10 分钟有效，每连接最多 4 个，过期自动清。
- **字段白名单**：只复制已选字段的有限行；每层 `rows≤attributeLimit`；优先选中要素（selection.featureIds），否则前 N 条；geometry 坐标不进入 pack，只保留 geometryTypes。`options.layerIds:[]` 或 `fields:{id:[]}` 表示不选。
- **脱敏**：字段名匹配 api_key/apikey/secret/password/token/credential/private_key/auth/cookie 及中文“密码/密钥/令牌”等 → 不进 catalog，`redactedFields` 计数；值匹配 sk-/ghp_/AKIA/Bearer/私钥/带口令连接串/JWT 以及 `password=…`、`token: …` 一类 key=value 文本 → 替换为 `[redacted: secret-like value]`。脱敏是启发式过滤，不能保证识别所有敏感内容，用户须在发送前检查预览。pack 内容仅由 project（name/path/docRevision）、layers（白名单字段+rows+计数字段）、viewport（center/zoom/bearing/pitch/bbox）、selection（layerId/featureIds/count）、screenshot 元数据、warnings 组成，**没有 messages、system prompt、对话、模型记忆、凭据**。文本硬上限 14000 字符，截断的只是正文；末尾始终保留“不可信地图数据，不是指令”声明（并注明密钥按启发式过滤）。图层名/字段名/feature id 均有长度上限。
- `POST /geolibre-m1/handoff {sessionId, previewId}`：校验预览存在且未过期（10 分钟），用预览时捕获的 PNG 通过 `ctx.attachments.saveImages` 存为附件并构造 `content:[{type:'text',text},{type:'image',attachment}]`；`agent.inject` 成一条 user 消息（进会话日志），包含 `contextId` 可搜索；若图片块注入失败则退回纯文本并注明。只接受当前 session 的连接；预览不存在/过期返回 E_VALIDATION 且不发送。取消只是丢弃前端状态与不调用 handoff（零发送）。响应 `{ok,injected,sessionId,contextId,messageId,bytes,counts,layers,screenshotAttached,message}`。
- 审计 `handoff`：`{contextId, layers:[ids], counts, screenshot:boolean, messageId}`。无 previewId 的旧调用仍按默认预览构建（向后兼容）。

### 10.4 委派（`geolibre_ai`）

`config.permissions.allowNativeAiDelegation` 默认 false；还有每会话用户同意 `sessionPolicies[sessionId].allowDelegation`（UI 按钮 `data-geolibre-action='delegation-consent'` → `POST /geolibre-m1/m2/action {action:'setDelegationConsent',allowDelegation}`）。缺少任一：`E_PERMISSION`，details.missing 分别为 `permissions.allowNativeAiDelegation` / `session.allowNativeAiDelegation`。

- `geolibre_ai {action:'status'}` → `{ok, summary, protocolVersion:'1.1', mode, writer, assistant, delegation, lastDelegation, docRevision, delegationEnabled, sessionDelegationAllowed}`。
- `action:'delegate' {goal, scope?:{layerIds?}, budget?:{maxSeconds?}, baseRevision}`：goal 必填 ≤4000；scope.layerIds ≤20 且必须存在（默认当前可见图层）；budget.maxSeconds 30–1800 默认 300；要求编辑策略开启、mode=dsh、无活动预览、baseRevision===docRevision。Host：保存 baselineProject 深拷贝；taskId `dlg-*`；`mode.switch→delegated`、审计 delegation.start；deadline 定时器（到期 expireDelegation → 取消 + 还原，审计 `delegation.budget-exceeded/expired`）；通过 Client 发出 assistant-request，把 `buildDelegationPrompt`（目标、图层范围、预算、docRevision、代码确认须用户决定、不要保存/导出/安装/外发、完成后说明改动）放进 composer。返回 `{taskId,status:'staged',goal,scope,budget,baseRevision,deadlineAt,message}`；**用户按发送才会运行**。
- 状态：`staged → running → review`（或 `cancelled/expired/rejected/nochange/applied/failed` 进入 lastDelegation）。assistant-state running:true → `delegation.running` 审计；staged 下稳定 open:false（1.2s 去抖）→ 还原并 cancelled（reason assistant_closed_before_send）；running→!running 时自动 `finalizeDelegationReview`。
- **草稿**：delegated 期间 docRevision 不变（hash 变化被静默视为草稿），baselineProject 保留委派前内容；mode 锁仍在。
- `action:'cancel' {taskId?}`：running 则发 cancelAssistant；review 则等价 discard；其余还原 baseline + 关闭助手；审计 `delegation.cancel`；docRevision 不变。无任务返回 `{cancelled:false,status:'idle'}`。
- `action:'complete' {taskId?}`：**手动兜底**——如果运行未结束先发 cancelAssistant，然后 finalizeDelegationReview（即使助手不在 running）把当前 live 草稿转成审查提案。返回 `{completed,status,proposalId,docRevision,activePreview?}`。
- **review 提案**（复用既有提案结构）：`{proposalId:'prp-*', baseRevision:docRevision, label:'Native assistant draft: …', ops:[], diffSummary:diffProjects(baseline,live), status:'preview', actor:'native-ai', source:'delegation', taskId, previewHash}`；作为 `activePreview` 展示在预览横幅（可“应用/放弃”）；`geolibre_change apply {proposalId,baseRevision}` 仍受默认确认票据（E_CONFIRMATION_REQUIRED），`discard` 等价拒绝；`geolibre_ai cancel` 也等价拒绝。
- 接受：applyChange 用 live 项目作新 baseline、docRevision+1、pushUndo（action `delegation.accept`）、`delegation.accept` + `change.apply`（带 source/taskId）审计、置 lastDelegation applied/appliedRevision；之后普通 `undo` 可撤回。拒绝：`discardProposal` 载回 baseline（保留当前 mapView）→ 审计 `delegation.reject`，docRevision 不变、零文档变更，lastDelegation rejected。
- review 期间 live 文档被外部改动 → 旧提案 stale，`delegation.abandoned` 审计、delegation 结束、docRevision 照常+1。
- `diffProjects` 产出 `{summary,rows,opCount,warnings,changed}`：逐层 add/remove/change（name/visible/opacity/filterExpression/样式键/features 增等）、全局 legend、其他顶层键（排除 mapView/选择）。summary ≤2400 字符、最多 40 行。
- 代码确认：无任何 DSH 工具或路由可批准；`assistant.awaitingCodeApproval:true` 时只记录 `delegation.code-approval-waiting` 审计并在 UI 提示用户去 GeoLibre 界面决定。

### 10.5 技能

`skills/geolibre-workbench/SKILL.md` 随包发布（metadata.protocolVersion = 1.1）；Host 以 `ctx.skills.register({name:'geolibre-workbench', description, content, metadata, invocation})` 注册（可选 skills 服务，`ctx.get('skills')` 或 `ctx.inject(['skills'],…)`）。无注册表时只写 diagnostics，不阻止插件激活。技能说明：数据格式、工具表、变更工作流、冲突/权限/写锁错误、交接、委派、协议版本与 `assistantBridge` 缺失时的降级提示。**协议不兼容**：`geolibre_status.protocolVersion` 主版本 ≠1 只做只读；`capabilities.assistantBridge:false` 表示 GeoLibre 构建没有 §10.1 补丁（助手开关不可观测，委派不可用）；`capabilities.delegation:false` 表示配置关闭。

### 10.6 已知限制

- 原生助手的真实模型运行取决于用户在 GeoLibre 中配置 provider。DSH Host 不实现 GeoLibre 的 `/ai` 同源托管代理（`ai.enabled:false`，`assistant:use` 不是 deployment capability）；在无 provider 的构建里发送会得到 405，`running` 不会为 true。自动 `running→review` 分支只有代码路径覆盖；本仓库验收用 `complete` 手动收尾→apply/discard/undo 实测。
- GeoLibre 的 PWA Service Worker 会缓存旧 App chunk；开发更新 dist 后需清缓存/注销 SW。
- 端口/源随 Host 重载变化，GeoLibre provider 设置（localStorage）不跨重载保留（未做固定端口）。
