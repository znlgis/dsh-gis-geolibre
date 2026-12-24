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
