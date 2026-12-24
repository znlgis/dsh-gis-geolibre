# M1 进度（进行中）：最小可用子集

> 日期：2026-12-25 · 状态：M1 子集已端到端验证，M1 其余项见“未完成”。

## 已完成并实测（Desktop，DSH 0.3.0-rc.5 + GeoLibre 3.15.0）

- **客户端**：iframe 改用 `?loading=true&embed=1`，接入 GeoLibre 的 `geolibre:*-project` 项目桥（`geolibre:ready` → `geolibre:request-state` → `geolibre:state`），并保留 embed v2 控制；SSE 通道迁到 `/geolibre-m1/events`、`/geolibre-m1/ack`。状态栏显示连接状态、图层数、项目名与 stateSeq。
- **工作区根**：新增插件配置 `workspaceRoots`（本轮为仓库根）。`resolveWorkspacePath` 只允许根内相对/绝对路径，越界返回 `E_PERMISSION`。项目保存用同目录临时文件 + `rename` 原子替换。
- **工具**（新增 5 个；`geolibre_probe` 保留为 M0 回归）：
  - `geolibre_status`：layer 列表、viewport、renderer、项目名/layer 数/stateSeq、projectPath。
  - `geolibre_render`：当前视口 PNG 附件（1063×1211、110 KB），返回 `docRevision`（stateSeq）与 viewport。
  - `geolibre_view`：`set`（bbox 或 center/zoom/bearing/pitch）、`highlight`、`clear`；不写项目文件。setView 为动画，约 2.5 s 后状态更新。
  - `geolibre_query`：`mode=summary`（要素数、几何类型、字段类型/非空/去重计数/数值 min/max/mean），上限 50000 要素、40 字段。
  - `geolibre_project`：`save`（默认上次打开路径）、`open`、`reload`（从磁盘重载并重置视口）、`import`（`addData` 导入工作区 GeoJSON，返回新 layerIds），`new` 暂返回 `E_UNSUPPORTED`。
- **实测片段**：保存 `.m1-roundtrip.geolibre`（14868 B、version 0.2.0、1 层、center [-84,36]/zoom 6）→ 把视口移到 [0,0]/zoom 2 → `reload` 后视口与图层恢复；`import` 后图层 1 → 2；`open` 保存文件后恢复 1 层。

## 未完成 / 与 M1 计划的差距

- 工作台外壳只有一条状态栏（无确认条、预览横幅等；保存无确认 UI）；无 `docRevision`/`viewHash`/dirty 的正式实现（目前只用 stateSeq 计数）。
- `geolibre_query` 无 SQL/schema 模式、无分页与只读 SQL 校验。
- `geolibre_render` 无 bbox 目标、无尺寸参数生效、无 `loading=true` 就绪信号读取与超时/取消；`includeLegend` 未做。
- 无 “交给 DSH” 上下文交接、无地图卡片（可点击打开工作台）、无审计/操作记录、无权限分级确认、无撤销。
- 资源 grant 未做 Range/过期/续期（仅简单 15 分钟签发的 GET）；项目文件内未做 `dshgl://workspace/…` 占位符重写（保存的 URL 仍含临时 grant 或原数据）。
- 未做双会话/双 tab 隔离回归；仅单会话验证。
- `geolibre_project open/reload` 走官方 embed v2 `loadProject(url)`（grant URL 现带文件名后缀，便于 `addData` 格式识别）；未做 `expectedSavedHash` 校验/冲突处理。
- 主题/locale 同步、键盘可达性未验证。

## 下一步建议顺序

1. 双会话隔离回归；dirty 与 revision 的正式语义（M2 起）。
2. 稳定资源引用映射（dshgl://workspace 占位符）与 grant 的 Range/过期。
3. 地图卡片与 “交给 DSH” v1（M1-8/M1-9）。
4. `geolibre_query` 的 schema/SQL 只读模式与分页。
5. 工作台确认条与权限分级（M2）。
