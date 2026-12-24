# GeoLibre Workbench Protocol (GWB) v1 — 草案 0.1（M0 后）

> 状态：草案，未实现。M0 只验证了官方 embed v2 的回环（见 `docs/spikes/m0-findings.md`）。本稿沿用开发计划 2.5 的草案，并补入 M0 实测到的通道、来源与错误约定。
> 相关：`docs/geolibre-dsh-plugin-development-plan.md`（2.5）、`docs/adr/0002-independent-origin.md`、`docs/adr/0004-workbench-protocol.md`。

## 1. 分层

- **传输**：GeoLibre iframe ⇄ 工作台 tab。页面间只用 `window.postMessage`；大对象走 loopback HTTP grant（未实现）。
- **来源**：`sharing.embedOrigins` 只列精确来源：`dsh-app://app`（DSH Desktop，方案 A）与当前 DSH HTTP origin（`http://127.0.0.1:<port>`，Web GUI）。禁止 `*`；不用 `null`。
- **命名空间**：官方 embed v2 用 `{ v: 2, source: "geolibre", type, payload, requestId }`；GWB 用 `{ protocol: "geolibre-workbench", v: 1, channelId, ... }`，两者在同一 iframe 中共存，按 `protocol` 字段区分。
- **控制面**：DSH 工具 → Host 插件服务（实例表、权限、审计、修订）→ 已连接 tab（`ctx.webServer` 鉴权路由 + SSE）→ postMessage → GeoLibre。tab 关闭，实例即离线（`E_NOT_CONNECTED`）。

## 2. 消息封装（草案）

~~~json
{ "protocol": "geolibre-workbench", "v": 1, "channelId": "…", "type": "request", "id": "r-1", "method": "changes.propose", "params": {} }
~~~

- `type`：`request` / `response` / `event`；`response` 带 `id` 与 `ok`、`result` 或 `error`。
- 双向校验：`event.origin` 精确等于对端来源；`event.source` 为对端 window；`channelId` 匹配。`targetOrigin` 只用精确来源（M0 实测 `dsh-app://app` 可作 `postMessage` 目标；若浏览器拒绝，则回退 `*` 只作发送目标，并仍靠来源校验过滤入站）。
- 主版本不匹配：`E_UNSUPPORTED`；不猜测降级。`ready` 先于 `handshake`。
- 握手顺序（M0 的 Client 实现作为参考）：iframe 在文件加载后发 `ready { version: 2 }`（embed v2）；Client 发 `loadProject`；收到 `projectLoaded` 后建立 SSE 通道。GWB 的 `handshake` 尚未实现。

## 3. 方法（v1 草案，全部待实现；M1 起逐步加入）

| 方法 | 类型 | 关键参数 | 结果 |
|---|---|---|---|
| `state.get` | 只读 | — | 项目摘要、`docRevision`、`savedRevision`、`dirty`、`viewHash`、图层摘要、视口、选择、模式、能力集 |
| `query.run` | 只读 | `{ layerId?, mode: schema/summary/sql, sql?, where?, groupBy?, metrics?, limit, offset }` | `{ columns, rows, rowCount, truncated, durationMs }` |
| `render.capture` | 只读 | `{ target: viewport/bbox, bbox?, width?, height?, includeLegend? }` | `{ artifactRef, width, height, docRevision, viewHash, readiness }` |
| `view.set` | 展示 | `{ center, zoom, bearing?, pitch?, bbox? }` | 视口 + `viewHash`；不进 `docRevision` |
| `highlight.set` | 展示 | `{ layerId, featureIds?, filter?, fit? }` / `{ layerId }` 清除 | 选择摘要；不进 `viewHash` / `dirty` / `docRevision` |
| `changes.propose` | 预览 | `{ baseRevision, label, ops }` | `{ proposalId, baseRevision, diffSummary, warnings }` |
| `changes.apply` / `changes.discard` | 变更 / 预览 | `{ proposalId, baseRevision }` / `{ proposalId }` | `{ docRevision, appliedOps, … }` / `{ discarded: true }` |
| `history.undo` | 变更 | `{ expectedRevision }` | `{ docRevision, undoneSummary }` |
| `project.serialize` / `project.open` | 项目 IO | `{ format: "geolibre" }` / `{ resourceRef, expectedSavedHash? }` | 上传 grant + 摘要 / 新项目入实例（`docRevision=1`） |
| `context.build` | 上下文 | `{ scope, includeScreenshot?, attributeLimit? }` | 有界 `ContextPack` |
| `ai.status` / `ai.delegate` / `ai.cancel` | M3 | 目标、范围、预算、`baseRevision` | 任务 id / 事件 |

文档 ops（需 `baseRevision`）：`layer.setStyle`、`layer.setVisibility`、`layer.setFilter`、`layer.add`、`layer.remove`、`legend.set`。
展示方法（免 `baseRevision`、不进修订）：`view.set`、`highlight.set`。

## 4. 修订与保存规则（草案）

- `docRevision`：仅文档内容变化递增（apply、undo、用户在 GeoLibre / 原生助手中的图层/样式/可见性/过滤/图例变更；连续手势去抖合并）。
- `viewHash`：只哈希 `mapView` 的取景字段（center、zoom、bearing、pitch、bbox）；选择/高亮不计入。
- `dirty` = `docRevision !== savedRevision || viewHash !== savedViewHash`。
- 提案在 `docRevision` 变化时失效（`E_CONFLICT` + `details.currentRevision`）；展示方法不使提案失效。
- 保存由 Host 编排 `project.serialize` 后原子写；`save`/`saveAs` 必带 `expectedDocRevision`，覆盖时必带 `expectedSavedHash`。
- 预览只在内存；预览与未保存状态永不落盘，除非显式 save。

## 5. 资源与错误

- 资源 grant：`/r/<grantId>` 支持 `GET/HEAD`、`Range`（M1）、过期 410、未知 404；项目文件内只存 `dshgl://workspace/<relpath>` 占位符（M1，未实现）。
- 错误码：`E_NOT_CONNECTED`、`E_UNSUPPORTED`、`E_VALIDATION`、`E_PERMISSION`、`E_CONFLICT`、`E_WRITER_LOCKED`、`E_TIMEOUT`、`E_CANCELLED`、`E_TOO_LARGE`、`E_INTERNAL`。
- 工具面统一返回：成功含 `ok` + 摘要；失败含 `ok:false`、`connected`、`code`、`message`（M0 `geolibre_probe` 采用此形态）。

## 6. M0 已实证的桥接细节（供 M1 实现参考）

- 工具执行上下文 `exec.agent.id` 是会话标识；Host 按它选择连接的 tab。
- `output.render(args, value)` 可返回 `{ type:'image', attachment: ImageAttachmentRef }` 与文本块；附件来自 `ctx.attachments.saveImages([{ data, mediaType:'image/png', name }])`。
- `ctx.webServer.register({ kind:'exact', path, auth:'required', handler })` 对 DSH Desktop 页面（`dsh-app://app`）的同文档相对 `fetch` / `EventSource` 可达；请求体上限由 handler 自定。
- iframe 的 `frame-ancestors` 必须包含 `dsh-app://app` 与当前 DSH HTTP origin（HTTP Web GUI 用）。
- `exportImage` 返回 PNG data URL；截图 1063×1211、110 KB 在 M0 中正常回传。可再按目标尺寸缩放（M1 校准）。
- 页面加载时的 `ready` 可重复出现；实现须幂等。iframe 重挂载/重载会重发 `ready`。
- 关闭 tab 即关闭 EventSource → Host 立刻移除连接；下一次工具调用得到 `E_NOT_CONNECTED`（已实测）。
