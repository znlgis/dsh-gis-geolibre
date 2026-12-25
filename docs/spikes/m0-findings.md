# M0 技术验证：结果与证据

> 日期：2026-12-25 · 状态：**通过（Go，带条件）**，可以进入 M1。
> 对应计划：`docs/geolibre-dsh-plugin-development-plan.md` M0（M0-1…M0-8）。本文件取代早些时候的“阻塞、待决策”记录。

## 结论

M0 的退出门已达成：在工作台右侧栏中打开示例 `.geolibre` 项目、看到地图、经 DSH 工具返回截图附件；关掉工作台后返回 `E_NOT_CONNECTED`。
唯一偏离默认约定之处：GeoLibre 3.15.0 原本的嵌入来源白名单只接受 `http(s)` 或 `*`，而 DSH Desktop 页面来源是自定义 scheme `dsh-app://app`。
经用户批准（方案 A），对 GeoLibre 做了**最小、精确**的兼容改动——只允许 `dsh-app://<host>`，不使用通配符，仍拒绝 `null` 与其他 scheme。改动见 `docs/patches/geolibre-0001-embed-origin-dsh-desktop.patch`。

## 环境与制品

- DSH 0.3.0-rc.5 Desktop；当前窗口 URL `dsh-app://app/`；Host HTTP 端口在重启后会变化（本轮为 52757）。插件的 `dshOrigin` 由 `ctx.webServer.protocol/port` 动态推导，不再写死端口。
- GeoLibre 工作区 HEAD `1ff87c20`（package.json 3.15.0）；`npm ci` 需临时使用 `https://registry.npmjs.org`（npmmirror 缺 `maplibre-gl-components@0.33.2`）。未改全局 npm 配置。
- GeoLibre Web 构建：Vite 输出到 `apps/geolibre-desktop/dist`（约 218 MB，含生成的 service worker）；`@geolibre/embed` 也单独构建以跑单测。
- 探针插件：原 `packages/geolibre-workbench`（**当前已拉平到仓库根**，见 README），本地目录安装到 desktop profile，`fiberPhase: active`。

## 已验证项

| 计划项 | 结果 | 证据 |
|---|---|---|
| M0-1 脚手架 | 通过 | Host bundle + Client bundle 安装为 active；不 import DSH 私有包；只使用 `webServer`、`tools`、`attachments`、`slots`、`sidebarRightTabs`、`sidebarRight`。 |
| 入口 | 通过 | `conversation.composer.dock` 的“GeoLibre 地图”按钮打开 `sidebar.right.pane.tab`；`sidebarRightTabs.register` 的 guide 条目已注册。 |
| M0-2 独立 origin 托管 | 通过 | Host 插件用 Node `http` 起 `127.0.0.1` 临时端口；GeoLibre 首页/资源/`deployment.json` 200；`frame-ancestors` 含 `dsh-app://app` 与当前 DSH HTTP origin。 |
| M0-3 embed v2 回环 | 通过（需方案 A 补丁） | 页面收到 `ready` → 发 `loadProject` → 收到 `projectLoaded`（GeoLibre 界面显示项目名 Python authoring round trip）→ `listLayers` / `getViewport` / `getRenderer` / `exportImage` 均返回。 |
| M0-4 工具往返与截图附件 | 通过 | 当前会话调用 `geolibre_probe` 返回 `{ ok:true, connected:true, layers:[{id:"cities",...}], renderer:"maplibre", viewport:{center:[0,20],zoom:0.6,bbox:[-180,-66.13,180,90]}, screenshot:{attachmentId:"sha256:8f847…",mediaType:"image/png",width:1063,height:1211,bytes:110215} }`；图片作为附件在对话中显示。 |
| 离线语义 | 通过 | 关闭右侧栏 GeoLibre tab 后立即调用 `geolibre_probe` 返回 `{ ok:false, connected:false, code:"E_NOT_CONNECTED" }`。 |
| M0-5 通道选型 | 通过 | DSH Desktop 页面（`dsh-app://app`）对同文档相对地址的 `fetch('/geolibre-m0/config')` 与 `EventSource('/geolibre-m0/events')` 能到达 `ctx.webServer.register` 的 `auth:'required'` 路由；SSE 下发、POST ack 回传、Host 等待应答的往返成功。 |
| 会话标识 | 通过 | 工具执行上下文 `exec.agent.id` 即 `sessionId`（本轮 `session-273ce06a-…`）；Host 以 `sessionId` 找连接实例。 |
| 图片块 | 通过 | `ctx.attachments.saveImages([{ data, mediaType:'image/png', name }])` 返回 `ImageAttachmentRef`；工具 `output.render` 返回 `[{type:'text',...},{type:'image',attachment}]`，对话中出现图片。 |
| M0-7 差距与落点 | 部分 | 见下“差距清单确认”；协议草案见 `docs/protocol/geolibre-workbench-v1.md`。落点选择：GeoLibre 内置受信插件（未来）——M0 用探针把桥接逻辑暂放在 DSH Client 中；变更/修订等仍待 M2。 |
| M0-8 评审 | 通过 | ADR-001…004 已按实测更新（`docs/adr/`）。 |

## GeoLibre 侧改动（经批准的方案 A）

> 后续更新（bundled runtime）：为把 GeoLibre v3.15.0 随插件打包，0001 已在 v3.15.0 上重放并扩展（5 个文件，+62 / −11；含 `embedHost.ts`）：`dsh-app://app` 只用于入站来源校验，绝不再作为 `postMessage` 的 `targetOrigin`（浏览器会抛 `SyntaxError`，曾使 v2 `ack` 与事件整批中断）；自定义 scheme 的宿主改用 `"*"`（目标仍只是 `window.parent`）。详见 `docs/runtime-bundle.md`。下面的原始统计保留作 M0 记录。

补丁文件：`docs/patches/geolibre-0001-embed-origin-dsh-desktop.patch`（4 个文件，+20 / −5）：

- `apps/geolibre-desktop/src/lib/deployment-policy.ts`：`EMBED_ORIGIN` 正则增加 `dsh-app` 自定义 scheme 分支（仍拒绝 `*` 之外的通配）。
- `apps/geolibre-desktop/src/lib/embed-api.ts`：`parseEmbedOrigins` 对 `dsh-app:` 协议保留 `protocol + "//" + host`（原实现因 `URL.origin` 为 `"null"` 而丢弃）。
- `schema/deployment.schema.json`：`sharing.embedOrigins` 的 pattern 同步。
- `tests/embed-api.test.ts`：新增 `parseEmbedOrigins` 对 `dsh-app://app` 的用例。

验证：`node --import tsx --test tests/embed-api.test.ts tests/deployment-policy.test.ts` → 142 tests / 142 pass。
重建 `apps/geolibre-desktop/dist` 后复测通过。**尚未**同步后端 `group_policies` 的 origin 校验（M0 不用组策略）与文档，属后续上游化工作。
按批准范围未使用通配 `*`；未改动 DSH 本体。

## 未覆盖 / 留给 M1 的事项

- **双会话/双 tab 隔离**（M0-6）只验证了“单会话内 tab 关闭即离线”；两个会话不串线没有实际演练。实现按 `sessionId` 查找连接，理论成立，列为 M1 首个回归。
- 就绪信号：探针直接调 `exportImage()`（其内部等可见图层稳定）；尚未逐项验证 `loading=true` 的 `data-geolibre-load-state` 读取与错误分支、超时、取消。
- iframe sandbox / 全屏 / 主题同步 / locale 同步 / 键盘可达性未验证（M1-1）。
- 资源 grant 的 Range、过期与越界测试未验证（M1-2/M1-3）；M0 只做了最小 grant 的 `GET /r/<id>`。
- 项目保存/序列化、变更/修订/预览、GWB 协议方法都未实现；探针只用到官方 embed v2。
- 探针把 SSE/中继/工具放在 DSH 插件里，尚未做 GeoLibre 内置受信 workbench-bridge 插件（协议落点仍按 ADR-004）。

## 残留状态

- 右侧栏 GeoLibre tab 已关闭；插件仍安装并启用（停用/移除可经插件管理）。
- GeoLibre 工作区有上述 4 个文件的未提交修改与重建后的 `dist`（`dist` 被 .gitignore 忽略）。
- 本仓库未提交文件：`packages/geolibre-workbench`（当时路径，现已拉平到仓库根）、`docs/spikes/m0-findings.md`、`docs/adr/`、`docs/protocol/geolibre-workbench-v1.md`、`docs/patches/`。
- 临时诊断注入与脚本已从插件与工作区清理。
