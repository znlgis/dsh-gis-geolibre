# M1 进度（第二轮补齐）

> 日期：2026-12-25 · 状态：M1 的 Exit 相关项已补齐并实测；仍有少量计划内项未完成（见下），不宣称 M1 100%。

## 本轮补齐并实测（Desktop，DSH 0.3.0-rc.5 + GeoLibre 3.15.0）

- **保存确认（用户操作）**：`geolibre_project save` 工具不再直接写盘，改为返回 `E_CONFIRMATION_REQUIRED`，提示由用户点击工作台顶栏“保存”按钮。工作台顶栏新增 `保存` 按钮 → `POST /geolibre-m1/save`（鉴权路由）→ Host 用 `getProjectState` 取脱敏项目、`writeProjectAtomically` 原子写回 `conn.projectPath`；有界状态条显示已保存路径与字节数。实测：点击保存后 `.m1-work.geolibre` mtime 更新、14825 字节，界面显示“已保存到工作区”。
- **“交给 DSH”（摘要→确认→发送）**：顶栏新增 `交给 DSH` 按钮 → `POST /geolibre-m1/context-preview` 生成有界上下文（项目/stateSeq、可见图层 ≤50、视口、选择 ≤20 个 id 含计数；≤4000 字符；注明地图数据只是数据）→ 在工作台内展示预览 + “确认发送/取消” → `POST /geolibre-m1/handoff` → Host 用 `ctx.agents.get(sessionId)` 取 Agent 并 `agent.inject(UserMessage)`（不唤醒模型，下一次提问时带上）。
  - 实测：预览面板出现；“确认发送”后界面显示“已交给 DSH”，并在当前会话中出现一条用户消息“[GeoLibre 地图上下文]（用户从地图工作台发送）…”。选择信息来自 embed v2 的 `selectionChanged` 事件（`getSummary` 新增 `selection`；本轮无选中，显示 0 个要素）。
- **查询 `schema` 模式**：`geolibre_query mode=schema` 返回字段名/类型/非空计数；`summary` 不变；`sql` 仍返回 `E_UNSUPPORTED`。
- **资源 grant 的 Range**：`/r/<grantId>/<filename>` 支持单段 `Range`（206/416、`accept-ranges: bytes`），JSON/GeoJSON 类型为 `application/json`；过期 410、未知 404。
- **稳定资源引用（已实现，未实测）**：保存时把 `geoOrigin/r/<grantId>/…` 字符串重写为 `dshgl://workspace/<URL 编码相对路径>` 占位符；`open/reload` 时把占位符解析为新的短期 grant（临时加载副本），校验必须在 `workspaceRoots` 内。样例项目图层是内联 GeoJSON，保存文件未出现 grant URL，因此这条路径未在真实数据上断言。
- **内存审计**：`auditLog` 记录 `handoff` 与 `save`（时间、会话、动作、路径/字节等），`GET /geolibre-m1/audit` 可读；仅内存、不持久化，工具调用未全部纳入。
- 顶栏状态：连接状态、图层数、项目名、`r<stateSeq>`（仍是快照计数，不是正式 `docRevision`）。

## 仍未完成（M1 计划内）

- 正式 `docRevision / savedRevision / viewHash / dirty` 模型与跨保存/应用修订冲突（当前只有 `stateSeq` 计数；dirty 未跟踪）。
- `geolibre_render`：`bbox` 目标、`width/height` 真正生效、`loading=true` `data-geolibre-load-state` 读取、超时/取消（工具 `exec.signal`）与 `includeLegend`。
- 可点击的“地图卡片”：目前地图 PNG 仍作为工具结果的图片附件 + 文本；未有回到工作台的卡片式 UI 入口（工作台可由右侧栏 tab 或聊天输入区 GeoLibre 地图按钮打开）。
- `geolibre_query` 的只读 SQL 模式与分页/取消。
- 双会话 / 双 tab 隔离回归（本轮仍是单会话验证）。
- grant 的过期/续期/越界实测与占位符真实数据回归。
- 主题 / locale 同步、键盘可达性未验证。
- 骨架级审计 UI（仅内存路由，无“操作记录”面板）；`geolibre_project new` 仍不支持。

## 建议下一轮顺序

1. 双会话隔离回归；正式 revision/dirty（M2 的一部分前置）。
2. render 的 bbox/就绪/取消；只读 SQL 查询（借助 GeoLibre SQL 工作区或受限自实现）。
3. 可点击地图卡片（DSH 工具呈现器公共入口需先确认）。
4. 占位符 + Range 的真实数据回归与 grant 过期测试。

## 第三轮（可点击地图卡片 + 双会话回归）

- **可点击地图卡片**：通过 `tool.call.toolview`（keyed，按工具名 `geolibre_render`）注册自定义 React 视图（`client.js` 的 `GeoLibreRenderCard`）。它读取工具结果的 text JSON 与 image 附件，用 `props.loadImage(attachment)` 取网关授权 URL 渲染图片，并显示“打开 GeoLibre 工作台”按钮，点击调用 `ctx.sidebarRight.openTab('geolibre-workbench')`。实测：`geolibre_render` 后对话中出现地图卡片（截图 + 视口摘要 + 按钮 + “state #N”），点按钮可重新打开并连接工作台（`geolibre_status` 恢复 connected）。
  - 注：用 CUA 按屏幕坐标点该按钮未命中（坐标换算易偏）；改用无障碍树的 `Invoke` 操作成功。卡片首次渲染在对话底部，需在对话区滚到底部（Ctrl+End 或鼠标滚轮）。
- **双会话隔离回归（实测）**：
  1. 会话 1（“实施地图卡片与双会话回归”）工作台已连接 → 点击“新会话”，新会话右侧栏**没有**出现会话 1 的 GeoLibre tab（未串线）。
  2. 新会话发了一条测试消息（“请只回复 OK，不要调用任何工具。”）后出现 composer 的“GeoLibre 地图”按钮；在新会话打开工作台并连接（加载了默认 sample 项目）。
  3. 此时在会话 1 调用 `geolibre_status` → 返回 `E_NOT_CONNECTED`（工具不会看到/操作另一个会话的工作台，`sessionId` 路由正确）。
  4. 切回会话 1 后工作台自动重连，`geolibre_status` 返回 connected:true、project “Python authoring round trip”、1 层。
- **已知行为/限制**：DSH 在切走会话时会卸载该会话的右栏 tab（keepMounted 默认 false），其 SSE 连接随之关闭，所以**已连接的 tab 不会跨会话同时在线**；需要切回重新连接。为避免切回瞬间工具拿到尚未加载完的空项目，Client 现在等收到首个 `geolibre:state` 快照后才建立 SSE 工具通道（`startChannel` 前 `await requestProjectState(8000)`）。
- 测试留下的新会话（“请只回复 OK，不要调用任何工具。”）仍在侧边栏；没有删除它。

## 第四轮（修订语义 + bbox 截图 + 取消）

- **修订模型（Host 端，实测）**：`geolibre_status` 现在返回 `docRevision`、`savedRevision`、`viewHash`、`savedViewHash`、`dirty`。
  - `docRevision`：对 `getProjectState` 快照去掉 `mapView` 与 `selectedLayerId` 后的 JSON 做 sha256（前 16 位），哈希变化即 +1；初始为 1。`viewHash`：只对 center/zoom/bearing/pitch 做指纹（数值四舍五入 5 位，**不含由容器尺寸推导的 bbox**，否则面板宽度变化会误报 dirty）。
  - `open/reload` 后重置并设 `docRevision = savedRevision = 1`、`dirty = false`，同时记 `savedViewHash`。
  - `dirty` = `docRevision !== savedRevision` 或 `viewHash !== savedViewHash`。
  - 实测：open 后 doc=1/saved=1/dirty=false；`geolibre_view set` 新视口后 dirty=true（viewHash 变化）；点击顶栏“保存”按钮后 savedViewHash=viewHash、dirty=false；`geolibre_project import` 临时 GeoJSON 后 doc=2/saved=1/dirty=true；再点“保存”后 doc=2/saved=2/dirty=false，保存文件含 2 层与当前视口。
  - 限制：`docRevision` 是“内容哈希变化次数”的近似，不是持久化 ID；`getSummary` 的 `stateSeq` 仍保留为原始快照计数（顶栏 `rN` 仍显示它）；没有基于 expectedDocRevision 的冲突拒绝、也没有跨 Host 重载的持久化修订。
- **`geolibre_render target=bbox`（实测）**：校验 bbox 为 4 个有限数字 → 记下当前视口 → `setView {bbox}` → 等 2.5s → `exportImage` 存 PNG → `setView` 恢复原 center/zoom/bearing/pitch → 等 2.5s。实测 bbox [-91,30,-77,42] 返回 1063×1181 PNG（1,536,100 B），视口恢复到之前 zoom 14 的位置。返回中带 `bbox` 与 `docRevision`/`dirty`。bbox fit 会因图层 padding 比目标略大（如返回 viewport bbox −92.7…−75.3），属正常 fitBounds 行为。
- **取消**：`callClient` 支持 `AbortSignal`（`exec.signal`），`geolibre_render` 的等待/请求可被中止返回 `E_CANCELLED`；已实现，但本轮未做真实取消的实测。
- 未做：`width/height` 生效、`loading=true` 的 `data-geolibre-load-state` 就绪信号、`includeLegend`。
- 备注：`set_plugin` 重载后 Host 的 loopback 端口变化，旧 iframe 内页面会因跨源无法 `loadProject`（CORS 报错）；必须关闭并重新打开 GeoLibre 工作台 tab。重载后当轮 SDK 工具名会短暂缺失（下一模型步恢复）。

## 第五轮（render width/height 生效）

- GeoLibre 的 `exportImage` 命令不接受参数（`engine.captureImage()` 无参），我们不改 GeoLibre 源码，因此在 **Client** 增加伪方法 `exportImageSized`：先调 `exportImage` 取原图 dataURL，再用浏览器 `Image` + `canvas` 以高质量插值重采样到指定像素（`canvas.toDataURL('image/png')`）；只给一个维度时按原比例算另一维；两者都夹到 64–8000 px 并取整。
- Host `geolibre_render`：指定 `width`/`height` 时改调 `exportImageSized`（120s 超时），否则走原 `exportImage`（零回归）。返回增加 `requested`、`resampled`、`native`（原生 1063×1205）；越界/非数字返回 `E_VALIDATION`。
- 实测（渲染器 1063×1205）：`width=800` → PNG 800×907、72,054 B；`width=400,height=300` → 400×300、17,126 B（双维按请求拉伸）；`width=10` → `E_VALIDATION`；不传宽高 → 原生 1063×1205、110,012 B。所有调用 `docRevision=1、dirty=false` 不变。
- **就绪**：`exportImage` 内部已等 `engine.getRenderStatus()` 的 `pending` 为空并稳定 500ms 后才截图（`captureEngineImage`，最长 30s 超时，超时/错误会变成工具错误）；`data-geolibre-load-state` 属性在 GeoLibre 源码中不存在，跨源 iframe 也无法读 DOM。故 `loading=true` 哨兵未实现，现有保证是 exportImage 的内建就绪等待 + `callClient` 超时（`E_TIMEOUT`）+ `AbortSignal` 取消。
- `includeLegend` 仍未做（需要在 PNG 上合成图例；GeoLibre 不暴露合成能力，Host 无图像库）。

## 第六轮（M1 剩余项：SQL/分页、includeLegend、ping 就绪、grant 回归）

- **只读 SQL（新文件 `sql.js`，已实测）**：`geolibre_query mode=sql` 对单图层内联 GeoJSON properties 执行受限只读 SELECT：列名或 `*`、`COUNT/SUM/AVG/MIN/MAX` 单聚合、`WHERE`（`= != <> < > <= >=`、`LIKE`（%/_）、`IN`、`BETWEEN`、`IS [NOT] NULL`、AND/OR/NOT/括号）、`ORDER BY`（ASC/DESC，可多列）、`LIMIT`（上限 50，默认 20）、`OFFSET`；返回 `columns/rows/rowCount/matchedCount/hasMore/totalFeatures`。工具参数新增 `sql`、`limit`、`offset`。多语句、INSERT/UPDATE/DELETE、JOIN/GROUP BY/子查询、未知列被拒绝并给出 `E_UNSUPPORTED`/`E_VALIDATION`。实测：`SELECT name, pop FROM cities ORDER BY pop DESC LIMIT 1 OFFSET 0` → B/90，`hasMore:true`；OFFSET 1 → A/10，`hasMore:false`；DELETE 被拒。单元测试（6 条合成要素）验证了 WHERE/ORDER/LIKE/IN/IS NULL/COUNT/AVG 与拒绝路径。**不是完整 SQL**（无表达式投影、GROUP BY、JOIN），已注明。
- **`geolibre_render includeLegend`（已实测）**：Client 在 canvas 右下角绘制图例（标题取 `project.legend.title` 或 "Legend"，可见图层前 8 个，名称 + 按 `style.circleRadius/fillColor/strokeColor` 画的点/方块），返回 `legend:{drawn,title,entries,masked}`。实测 `width:700, includeLegend:true` → 700×794 PNG，图例 1 层（Cities 蓝点）可见。
- **就绪哨兵（替代 `data-geolibre-load-state`）**：将 embed v2 的 `ping` 加入 Client 允许方法；`geolibre_render` 在导出前轮询 `ping`（最多 10 次，间隔 300ms），`ready` 才继续，返回 `readiness:{ready,version,attempts}`；失败返回 `E_NOT_READY`。实测 `readiness {ready:true, version:"3.15.0", attempts:1}`。GeoLibre 源码没有 `data-geolibre-load-state` 属性，故未实现该属性读取。
- **grant Range / 占位符真实回归（已实测）**：`geolibre_project import` 返回 `grantUrl` 与 `grantExpiresAt`（15 分钟）。用 Node fetch 实测：完整 GET 200/245 B（`application/json`，`accept-ranges: bytes`）；`Range: bytes=0-19` → 206 `bytes 0-19/245`；越界 Range → 416 `bytes */245`；HEAD → 200。保存经过 `import` 的项目后，磁盘 JSON 中出现 `dshgl://workspace/.m1-g.geojson` 且无 `/r/` 残留；`reload` 后经占位符重写成功恢复 2 个图层（Cities、.m1-g），docRevision 重置 1、dirty=false。
- **仍未完成**（如实记录，见下节）。

## M1 末尾仍余（需要 M2 或额外授权/时间）

- `expectedDocRevision` 保存冲突拒绝（`/geolibre-m1/save` 尚无版本前置条件；M2 范畴）。
- `geolibre_project new`（当前 `E_UNSUPPORTED`）。
- 审计 UI 面板（仅 `/geolibre-m1/audit` 内存路由）。
- 主题/locale 逐项核对、键盘可达性专项测试（外壳只用 DSH 主题 token，未做系统化验证）。
- 双会话同时在线（依赖 DSH 切走会话卸载 tab 的行为，未改）。
- 真实取消（`AbortSignal`）未触发实测。
- `data-geolibre-load-state`（GeoLibre 无该属性；已用 ping 就绪替代）。
- SQL 不是完整方言，无 GROUP BY/JOIN/表达式投影。

## 第七轮（冲突保护、geolibre_project new、审计 UI）

- **`expectedDocRevision` 冲突保护（已实测）**：`/geolibre-m1/save` 可选 `expectedDocRevision`；与 `syncRevision` 后的 `docRevision` 不一致 → HTTP 409 `E_REVISION_CONFLICT`（含 current docRevision/savedRevision，并写审计 `save-conflict`），不写盘。`geolibre_project save` 工具路径也做只读校验：传入过期的 `expectedDocRevision` 先返回 `E_REVISION_CONFLICT`，正确时仍返回 `E_CONFIRMATION_REQUIRED`（用户点顶栏“保存”才写）。实测：new+import 后 doc=2，传 expectedDocRevision 1 → 冲突；传 2 → 进入确认门禁。**注意**：工作台“保存”按钮当前不带 expectedDocRevision（它读的是同一连接最新状态），所以冲突保护主要约束带版本的调用方；没做“保存时遇到冲突弹窗让用户合并”。
- **未保存修改守卫（已实测）**：`open`/`reload`/`new` 在脏（docRevision≠savedRevision 或 viewHash≠savedViewHash）且未传 `force:true` 时返回 `E_UNSAVED_CHANGES`。首版因 `conn` 的修订计数未在守卫前刷新而漏拦（import 后无 force 的 open 直接成功了）；已改为守卫前先 `await syncRevision`。复测：new → import → 无 force open 被拦（doc=2/saved=1）；force reload 成功。给 `geolibre_project` 参数新增 `force`、`name`、`expectedDocRevision`。
- **`geolibre_project new`（已实测）**：以当前项目设置（basemap/样式等）去掉 `layers` 与选择、`name` 用传参或 Untitled Project，`flag:'wx'` 独占写入（不覆盖，已存在返回 `E_EXISTS`），随后 `loadProject` 载入并重置修订（doc=1/clean）。实测 new `.m1-new.geolibre` → name “M1 Empty”、0 层、8,268 B；对已存在路径再 new → `E_EXISTS`。
- **审计 UI + 全工具审计（已实测）**：`withAudit` 包装全部 6 个工具，记录 `sessionId`/action/参数摘要/ok/code/耗时；`/geolibre-m1/audit` 支持 `?sessionId=` 过滤；工作台顶栏新增**“操作记录 / 收起记录”**按钮，打开面板显示当前会话最近 100 条（时间、action、错误码、路径/SQL 摘要）带“刷新/关闭”。实测 CUA 点击后看到 `tool:geolibre_project × E_CONFIRMATION_REQUIRED / E_REVISION_CONFLICT / E_UNSAVED_CHANGES` 等条目。仍是内存记录，Host 重载即清空。
- **仍未做**：主题/locale 逐项核对与键盘可达性专项（本轮未做）；双会话同时在线；真实 `AbortSignal` 取消实测；完整 SQL 方言（GROUP BY/JOIN/表达式投影）；保存冲突 UI 弹窗。

## 第八轮（双会话同时在线；其余项的边界）

- **双会话同时在线（已实测）**：阅读 DSH `dsh-client-ui-sidebar-right` 的 tab 注册契约发现 `keepMounted: true` 可让侧栏 tab 在会话切换/隐藏后继续挂载（`retainsBody` / `keepTabMounted`）。已在 `sidebarRightTabs.register` 为 `geolibre-workbench` 加上 `keepMounted: true`。
  - 实测：会话 1 工作台已连接 → 切到会话 2，其右栏也恢复 GeoLibre 工作台（加载 sample）→ 此时在会话 1 调 `geolibre_status` 仍返回 `connected: true`、`Python authoring round trip`（改动前会得到 `E_NOT_CONNECTED`）。这证明会话 1 的 SSE 连接在切走后仍存活，双会话可同时保持各自连接（连接按 `clientId` 存，工具按 `sessionId` 找）。仍未做：从会话 2 的 agent 侧工具调用验证（当前只能从本会话调用工具）。
- **主题 / locale / 键盘可达性：未做代码改动，如实记为未完成。**
  - 主题：外壳使用 `--dsw-alias-*` CSS 变量（含 fallback），但未在深/浅色设置下逐项截图核对。
  - locale：未接入 `ctx.locale`，外壳字符串仍为硬编码中文；未做英文界面。
  - 键盘可达性：按钮均为原生 `<button type="button">`、面板有 `role="region"`/`aria-label`、审计面板有 `aria-expanded`；但未做完整 Tab 顺序/焦点陷阱/Esc 关闭/屏幕阅读器专项测试。
- **真实 `AbortSignal` 取消**：仍未触发实测（工具调用被平台 await，本会话无法在中途注入取消）。
- **完整 SQL 方言（GROUP BY/JOIN/表达式投影）**：未做。
- **保存冲突 UI 弹窗**：未做（仅 409 `E_REVISION_CONFLICT` 响应）。

## 第九轮（locale 接入；其余仍为边界）

- **接入 DSH locale 服务**：Client 插件 `inject` 增加 `locale`；`apply` 读 `ctx.locale.getLocale().active`（以 `en` 开头则英文，否则中文）并 `ctx.locale.subscribe` 监听切换，经模块级 `LANG_LISTENERS` 触发 `GeoLibreBody` 重渲染。已用 `t2(zh,en)` 翻译顶栏状态（已连接 DSH / Connected to DSH 等）、主要按钮（交给 DSH / Send to DSH、保存 / Save、操作记录 / Activity）、handoff 与审计面板的标题/按钮/aria-label。未翻译：更深的错误文案、handoff 正文、图例标题、卡片说明等。
- 重载后插件 fiberPhase 仍 `active`（`locale` 服务解析成功），中文界面正常显示。
- **未实测英文切换**：没有在本轮通过 DSH 设置实际切到 English；英文文案仅按 `getLocale().active` 分支实现，未验证。主题（深/浅色）、键盘可达性（Tab 顺序/Esc）、真实取消、完整 SQL 方言、保存冲突弹窗仍未做。

## 第十轮（英文切换实测 + Escape 关闭面板）

- **locale 订阅 bug 修复（用户把 DSH 设为 English 后发现）**：`LocaleRuntime.subscribe(fn: () => void)` 的回调**不传参数**，此前我们把手写的 `snap` 参数当成 snapshot（恒为 undefined → active 读到空 → 回落到 zh），所以切到英文后仍显示中文。已改为在回调里 `ctx.locale.getLocale()` 读取当前快照。
- **英文实测通过**：重载后顶栏显示 `Connected to DSH`、按钮 `Send to DSH / Save / Activity`；无障碍树确认 Button "Send to DSH"、Button "Activity"、Text "Connected to DSH"；展开 Activity 面板看到 `Activity (this session, last 100, memory only) / Refresh / Close / Hide log`，全部英文。**未翻译的深层文案仍为中文**（状态 detail、图层数 `图层 1`、handoff 正文、错误文案等）。
- **Escape 关闭面板（已实测）**：在工作台 body 加 `window` keydown Escape：优先关 handoff 预览/结果，其次关 Activity 面板。实测打开 Activity 后按 Escape，面板关闭且按钮回到 `Activity`。限制：焦点在跨源 GeoLibre iframe 里时 Escape 不会冒泡到父文档，只在 DSH 外壳按键时生效。
- **键盘可达性**：仍未做完整 Tab 顺序/焦点陷阱/读屏专项；本轮只验证了按钮可经无障碍 `Invoke`/`ExpandCollapse` 激活、Escape 可关面板。
- 主题深/浅色、真实取消、完整 SQL 方言、保存冲突弹窗仍未做。

## 第十一轮（把 DSH locale 传给 GeoLibre 自身：?locale=）

- 用户反馈“geolibre 本身没有切换为英文”：DSH locale 只驱动了外壳控件。GeoLibre 有自己的 i18n（`i18next`，代码 `apps/geolibre-desktop/src/i18n/index.ts`），其初始语言解析优先 `?locale=` / `?lang=` 查询参数（其次持久化设置、浏览器语言、默认 en），可用码含 `en`、`zh` 等；embed API 没有 locale 设置命令。
- 改动：Client 每次加载 iframe 时追加 `&locale=`（`state.locale`：DSH active 以 en 开头 → en，否则 zh）；`LANG_LISTENERS` 的监听同时更新 `state.locale`，主 effect 依赖从 `[sessionId]` 改为 `[sessionId, state.locale]`，切语言时清理旧 EventSource 并重新 `boot()`/重载 iframe，`loadProject` 重新加载默认项目。**切换语言会重载工作台（未保存的临时状态回到默认项目）。**
- 重载插件后 `geolibre_status` 仍返回 connected / `Python authoring round trip`。
- **视觉验证通过（解锁后截图）**：GeoLibre 顶部菜单 `Project / Edit / View / Add data / Controls / Help`，`Exit`、`Presentation tools`、`Layers`、`All/90/10/below` 比例尺/图层面板、`Coords / Zoom / Bearing / Pitch / BBox`、`Play automatically / Return to chapter view`、`Map CRS: Globe`、`Diagnostics` 均为英文，底图地名英文；同时 `geolibre_status` 仍 connected、`Python authoring round trip`。外壳仍有少量中文（`图层 1`、`会话 session-…`、handoff 正文等）未翻译。**切回中文也已实测**：DSH 切回中文后外壳按钮回中文（已连接 DSH / 交给 DSH / 保存 / 操作记录），GeoLibre 菜单也回中文（项目 / 编辑 / 视图 / 添加数据 / 控件 / 帮助；退出、演示工具、图层、自动播放、回到本章视图；底栏 坐标 / 缩放 / 方位角 / 俯仰角 / 边界框、地图 CRS、诊断信息），geolibre_status 仍 connected、doc=1、dirty=false。

## 第十二轮（主题深/浅色核对 + 键盘可达性专项：部分完成，深色未观察到生效）

- **主题核对（未能确认深色生效）**：通过 DSH 顶栏主题按钮 §切换到深色模式§（无障碍 §Invoke§）切换后，按钮标签确实变为 §切换到浅色模式§（再切回也变回），但截图取色显示会话区、外壳顶栏、工作区顶栏仍是 §(255,255,255)/(254,254,254)§，与浅色时一致；等待 2.5s 无变化；再切浅色→切深色（等 2.5s）仍白；按 F5 重载后仍白。DSH 主题 CSS 里深色由 §body[data-ds-dark-theme]§ 覆盖 §--dsw-alias-*§ token（§dsh-client-ui-theme/src/styles/design-platform.css§，token 名 §--dsw-alias-bg-base§/§label-primary§ 存在且我们的 header 确实引用），但本次会话里没观察到页面像素变暗，**无法确认 DSH 的深色主题实际生效**，因此“深色下外壳可读性”仍为未验证（不是我们插件的样式结论）。浅色下外壳顶栏/按钮/面板显示正常（历次截图）。
- **键盘可达性（部分）**：
  - 无障碍树里外壳按钮有 §Invoke§ / §ExpandCollapse§ 动作，可通过键盘等价动作激活（本次用 action 打开 Activity）。
  - Tab 从 DSH 主题按钮开始，下一次 Tab 焦点进入 GeoLibre iframe 内的 §项目名称§ Edit（无障碍 §Edit focused§），说明键盘焦点可以进入 iframe；Tab 完整遍历因 CUA 无障碍树读取每次较慢而在 60s 超时，未完成；焦点陷阱 / 读屏专项未做。
  - 此前已验证 Escape 关闭 Activity 面板（外壳焦点时生效；焦点在 iframe 内不会冒泡）。
  - §手头操作§（08:59）之后主题按钮状态：F5 后已回到浅色显示。
- **仍未做**：真实 §AbortSignal§ 取消实测、完整 SQL 方言（GROUP BY/JOIN/表达式投影）、保存冲突弹窗。

## 第十三轮（把 DSH colorScheme 传给 GeoLibre ?theme=；未解决，仍在排查）

- 用户反馈“DSH 切深色/浅色时，geolibre 一直是深色”。GeoLibre 自己的主题入口：`apps/geolibre-desktop/src/hooks/useThemeMode.ts` 的 `getInitialThemeMode()` 会在初始化时读 `?theme=dark|light`（否则 prefers-color-scheme），main.tsx 与 useThemeMode 都调用它；dist 产物里也确认有这段代码（`get("theme")`）。embed API 没有主题命令。
- 已实现：Client 注入 `theme` 服务，`ctx.theme.getTheme().active.colorScheme` → `THEME`（dark/light），`ctx.on('theme/change', …)` 订阅 → 更新 state.scheme → iframe 重载（与 locale 同一机制）；iframe URL 追加 `&theme=dark|light`。同时给 geolibre_status 加了诊断字段 `clientTheme` / `clientLocale` / `iframeSrc`。
- 实测：DSH 主题按钮显示“切换到深色模式”（即 DSH 认为是 light）、`geolibre_status.clientTheme === "light"`、`iframeSrc` 为 `…/?loading=true&embed=1&locale=zh&theme=light`，但 GeoLibre 界面仍是深色（顶栏、侧栏、面板）。关闭再打开 tab 强制重载 iframe 后仍然深色。DSH 自身界面在这台机器上切深色时像素也未变暗（上一轮记录），与用户描述不一致——theme 服务/按钮的状态和实际渲染可能不同步，也可能是别的原因。
- 排查过：GeoLibre 源码与 dist 的 `?theme=` 读取存在；setThemeMode 只有 user toggle 与 map recipe 调用；sample 项目 preferences 无 theme；desktop settings 的 theme.scheme 是指强调色不是明暗；没有 embed 专属 theme 覆盖；未见启动时改写 query 的代码。**尚未定位原因，问题未解决。**

## 第十四轮（用户确认 GeoLibre 已能跟随 DSH 主题切换；补主题轮询兜底与诊断）

- 用户告知“现在 GeoLibre 可以跟随 DSH 的主题切换”，并提醒“地图的底色一直是深色是正常的”——此前我把深色地图画布误读为 GeoLibre UI 仍是深色。
- 期间为主张跟随做了加固：在 `ctx.on('theme/change', ...)` 之外加了 500ms 轮询 `ctx.theme.getTheme().active.colorScheme` 的兜底（防止 change 事件与快照提交竞争），dispose 时清理；`geolibre_status` 新增 `bodyDark` / `themeSource` / `themeSnapshotScheme` 诊断字段。
- 重开工作台后诊断：`themeSource=system`、`bodyDark=false`、`themeSnapshotScheme=light`、`clientTheme=light`、`iframeSrc=…&theme=light`（此时 DSH 偏好为跟随系统-浅色）。用户已确认切换时 GeoLibre 会跟随，本轮以此为准记录为通过；我自己的自动化观察只看到跟随系统浅色的静态快照，未能独立复现切换瞬间。
- 待提交：轮询兜底 + 新增诊断字段 + 本轮记录。
- 用户再次澄清：“地图的底色一直是深色是正常的”——地图画布底色恒暗是 GeoLibre 的底图设计，不是 UI 主题没跟随。此前我把深色地图画布当成“GeoLibre 仍是深色”的判断作废。当前快照（DSH themeSource=system、light）下 clientTheme=light、iframeSrc 含 theme=light；主题跟随按用户确认记为通过。

## 第十五轮（SQL 方言扩展、timeoutMs 真实取消、保存冲突 UI、键盘可达性）

- **SQL 方言扩展（sql.js 重写）**：新增表达式解析/求值（算术 + - * / %、括号、负号、比较、AND/OR/NOT、IS [NOT] NULL、[NOT] LIKE、[NOT] IN、[NOT] BETWEEN、标量函数 LOWER/UPPER/LENGTH/ROUND/ABS/COALESCE）；§GROUP BY§（多列）、§HAVING§、§DISTINCT§、§ORDER BY§ 表达式或输出别名；§INNER JOIN / LEFT JOIN ... ON§（同一项目内按图层 id 或名称引用，跨层用 §alias.col§ 限定）；§COUNT/SUM/AVG/MIN/MAX§（支持 §COUNT(DISTINCT x)§）。§geolibre_query mode=sql§ 现在把所有项目图层（内联或必要时 getLayerFeatures）作为表传入，返回 §tables§ 列表。单元测试（Node，6 条合成要素 + 3 条 countries 表）验证：表达式投影、GROUP BY + 聚合、HAVING、INNER/LEFT JOIN、DISTINCT、标量函数、分页、空结果聚合（COUNT=0）、未知列/表拒绝、写操作与多语句拒绝。应用内实测（cities 2 条）：§SELECT name, pop * 2 AS dbl ... ORDER BY pop DESC§ → B/180, A/20；§COUNT(*)=2, SUM=100, AVG=50§；自连接 §cities a JOIN cities b ON a.pop = b.pop§ → A/A, B/B。限制：无子查询、无 UNION、无窗口函数、无 RIGHT/FULL JOIN；JOIN 用嵌套循环（行对上限 2,000,000）。
- **timeoutMs（真实 AbortSignal 取消）**：§geolibre_render§ 新增 §timeoutMs§（1–300000）。到期时通过 §AbortController§ 中止 §callClient§ 的 pending 请求与 §sleep§ 等待，返回 §E_TIMEOUT§（§aborted:true§）。修了一个 bug：就绪 ping 的 catch 把 abort 误当 §E_NOT_READY§；现在取消会向上传播。实测 §timeoutMs:150§ → §E_TIMEOUT§ "timed out after 150 ms..."；随后正常调用仍成功。§exec.signal§ 同样走这条组合信号。
- **保存冲突 UI（已实测）**：新增 §GET /geolibre-m1/revision§（按 sessionId 返回 docRevision/savedRevision/viewHash/dirty）。顶栏“保存”改为两步：先取 revision → 显示“将在 docRevision N 基础上保存。确认保存？[确认保存][取消]” → 确认时 POST §/geolibre-m1/save§ 带 §expectedDocRevision§。若为 409 §E_REVISION_CONFLICT§，显示 §alertdialog§ “保存冲突”（期望/当前 revision + 消息）与 [用最新版本覆盖保存] [取消]；覆盖保存用 409 返回的当前 docRevision 重试。
  - 实测：打开 sample 副本 → 点保存（确认条 docRevision 1）→ 在确认条打开时 import 一图层（doc 变 2）→ 点确认保存 → 409 冲突对话框“期望 docRevision 1，当前 2” → 点“用最新版本覆盖保存” → doc=2/saved=2/dirty=false，磁盘文件 2 层。
- **键盘可达性（仍只有部分）**：本轮再次尝试用 Tab 遍历（30 次 / 180s 上限，读无障碍树每步都很慢），但树里 §focused§ 命中多为聊天记录文本（不是真实焦点控件），没有得到可靠的完整焦点顺序；Tab 进入 iframe「项目名称」Edit（上一轮）与 Escape 关外壳面板（第十轮）仍有效。**完整 Tab 顺序、焦点陷阱、读屏专项仍未完成**——工具的无障碍树读取成本太高，且 after 多次读取 focal 信息丢失。不建议宣称键盘专项通过。

## 第十六轮（键盘可达性专项收口）

- 用 Windows UI Automation §AutomationElement.FocusedElement§ 做快速焦点读数（PowerShell 脚本，约 1s/次），配合 cua §pressKey('Tab')§ 走完了完整的关键路径，终于拿到可靠的焦点序列：
  - 从 composer 输入框（§发消息或创建任务…§ Edit）起：添加文件 → 访问模式 → 选择模型 → 开始录音 → 进度 → 打开任务树 → 再回到输入框 → … → §GeoLibre 地图§ 按钮 → §GeoLibre 工作台§ TabItem → 关闭 → 新标签页 → 分栏 → 全屏 → 收起右侧边栏 → **交给 DSH** → **保存** → **操作记录** → 进入 GeoLibre iframe 内的菜单（项目/编辑/视图/添加数据…）。
  - 说明：Tab 也覆盖 DSH 自身的侧边栏、会话列表、环境面板和聊天记录中的文件链接按钮（较长）。
- **键盘激活实测**：Shift+Tab 回到 §操作记录§ → Enter → 审计面板打开；Tab → §刷新§ → §关闭§；Enter 关闭。再次 Enter 打开后按 §Escape§ 也能关闭。
- **修复的焦点问题**：关闭审计面板后焦点原本掉到 §Document§（丢失）。已加 §auditReturnFocus§：打开时记录 §document.activeElement§，关闭（按钮或 Escape）时 §focus()§ 回原按钮。复测：关闭后焦点 = §操作记录§ Button（Enter 和 Escape 两条路径都通过）。
- **新增 focus-visible 样式**：§ctx.effect§ 注入 §<style data-geolibre-focus>§，对 §[data-geolibre-action]§、外链按钮、保存确认/冲突按钮、审计面板按钮给 §:focus-visible§ 2px 轮廓（§--dsw-alias-border-selected§，fallback #4c8dff），清理时移除。
- 仍未做的更细的：焦点陷阱（面板不是模态，未做 trap）、完整读屏朗读一致性审查、深色下的 focus 轮廓对比度。
