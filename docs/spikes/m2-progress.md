# M2 进度（可控修改）

> 日期：2026-12-25 · 状态：**核心能力已实现并完成真实工作台验收；少量边界未测，见末尾**。
> 运行环境：DSH Desktop 0.3.0-rc.5（profile `desktop`）+ GeoLibre 3.15.0 本地 dist（`D:/self/code/GeoLibre/apps/geolibre-desktop/dist`）；工作区根 `D:/self/code/dsh-gis-geolibre`。
> 变更实现全部在 DSH 插件侧（`index.js` / `client.js` / 新增 `m2.js` / `tests/m2.test.mjs` / `fixtures/population-density.geolibre` / `docs/evidence/*`），**未修改 GeoLibre 源码或构建产物**。

## 交付与实现摘要

- **M2-1 声明式变更**：新增纯函数模块 `m2.js`：`layer.setStyle / setVisibility / setFilter / add / remove / legend.set` 的批次原子校验、字段级 `diffSummary`、`documentFingerprint / viewFingerprint / sha256Hex`。最多 64 ops / 1 MiB 以下；错误带 `opIndex/op/reason`；未知 op 返回 `E_UNSUPPORTED`，超量 `E_TOO_LARGE`。修复了一个关键 GeoLibre 语义坑：项目快照的顶层 `styles` 覆盖 `layers[].style`，因此 setStyle / add / remove 同步维护两处，否则预览/重载会回退到旧样式。
- **M2-2 修订与冲突**：`docRevision` 仅对文档内容指纹变化递增；`viewHash` 只含 center/zoom/bearing/pitch；外部编辑检测与预览 stale、`baseRevision` CAS、带 `currentRevision/reason` 的 `E_CONFLICT`、磁盘 sha256 校验；未绑定样例 10 秒启动结算避免初始 dirty 误报。
- **M2-3 预览与应用**：`propose` 经内存 grant `loadProject` 预览（不写项目文件/临时文件）；`geolibre_render includeLegend:true` 对 LayerStyle 分级/规则/自定义图例绘制叠加图例；`apply` 提交当前规范化 live 项目；`discard` 恢复基线并保留预览期间视图；失败回滚尽力恢复并报告 `rolledBack`；关闭 tab 丢弃预览并审计。
- **M2-4 撤销与快照**：Host 会话内 undo 栈（默认 50）覆盖 change.apply、用户文档编辑、import、snapshot.restore；撤销生成**新** `docRevision`。持久快照位于 `$DSH_HOME/geolibre-workbench/snapshots/<projectKey>`，支持 pre-save / pre-restore / manual、列出、maxSnapshots 轮转、恢复前自动 pre-restore 快照；快照恢复时重写 `dshgl://workspace` 占位符。
- **M2-5 保存与导出**：`save/saveAs` 要求 `expectedDocRevision` 与覆盖时 `expectedSavedHash`；确认票据 + 原子写（临时文件/fsync/rename）+ pre-save 快照 + 可移植 URL 重写 + 新 `savedFileHash`；磁盘哈希变化拒绝且不覆盖。`export` 生成 map/data/project 新文件 ArtifactRef，不覆盖已有文件。
- **M2-6 持久审计**：JSONL 按项目 key 落盘 `audit/<projectKey>.jsonl`（未绑定 `unbound.jsonl`），内存保留 1000 条；工具调用、UI 操作、用户外部编辑、确认裁决、保存、导出、handoff 同源记录；工作台 Activity 面板显示时间、actor、动作、前后修订、错误码/摘要。
- **M2-7 权限与确认**：`config.permissions.read / edit.enabled / edit.requireConfirmation`、`history.maxSnapshots/maxUndo`、`dataDir`。只读策略下 propose/apply/undo/save 工具均返回 `E_PERMISSION`；apply 默认生成 10 分钟票据并显示批准/拒绝横幅；保存/恢复始终需显式用户确认；UI 可按会话开启“可撤销修改自动应用”，不适用于保存/恢复。UI 只读时显示“只读策略”。
- **M2-8 同一操作两种调用方**：变更/撤销/保存/快照恢复/确认服务在 Host 实现一次，工具与 UI 路由共享；UI 保存按 prepare→confirm 两段票据流程；更新 Operation/预览/确认/快照/保存冲突/审计界面与焦点样式。
- **M2-9 分级设色与图例**：新增 `fixtures/population-density.geolibre`（6 个多边形，字段 population/area_km2/density，值 30–366.7），默认已应用 3 类分级（0–99 Low #dbeafe，100–249 Medium #60a5fa，≥250 High #1d4ed8）和 GeoLibre 原生 LegendConfig（panelVisible:true，title “Population density (people/km²)”）。截图与导出产物见 `docs/evidence/`。
- **M2-10 测试与文档**：`npm test` → `tests/m2.test.mjs` 7/7 通过；本文件、GWB 协议 v1.0（`docs/protocol/geolibre-workbench-v1.md`）与 README 已更新。

## 真实工作台验收证据（2026-12-25 本会话）

```text
工具面：geolibre_change（新增）已出现在当前会话；geolibre_status 返回 savedFileHash、activePreview、undoAvailable、policy、layerStyles、legend 诊断。
```

| 验收/场景 | 实测结果 |
|---|---|
| AC-13 密度 query→propose→render→确认 apply→save | 用 fixture `regions`：SQL 返回 6 行（East Valley 366.7、Central 286.7、Southeast 158.5、Northeast 150、Southwest 63.6、Northwest 30）；`propose(baseRevision 1)` 预览三层色（截图与图例一致）；`apply` 工具返回 `E_CONFIRMATION_REQUIRED`，界面显示预览横幅 + “批准应用/拒绝”；点“批准应用”后 `docRevision 1→2`、activePreview 清空、dirty=true；再经保存票据+“确认保存”后 `savedRevision=2`、dirty=false，磁盘 fixture 出现 `styles.regions.vectorStyleMode="graduated"`、3 个 stops、`legend.panelVisible=true`，无 `http://127.0.0.1` grant 残留。 |
| AC-14 预览中用户编辑 → 旧 baseRevision apply | 在预览（warm palette, baseRevision 1）期间通过 GeoLibre 原生图层面板点“隐藏图层”。Host 下一次同步检测 `docRevision 1→2`、预览标 stale 并清空 activePreview、图层 `visible:false` 被保留、undoAvailable=true。随后用旧 `{proposalId, baseRevision:1}` 调 apply → `E_CONFLICT`，`details:{currentRevision:2, requestedBaseRevision:1, reason:"stale_preview"}`；隐藏编辑未被覆盖。重读 `docRevision=2` 后重提（setVisibility true + 蓝色分级）并批准 → 成功 `docRevision 2→3`。 |
| AC-15 discard / 关闭 | 预览 warm palette 期间磁盘文件 sha256 与预览前完全相同；discard 后 `docRevision=1, dirty=false, activePreview=null`，样式/标题回退到已保存蓝色版；UI“放弃”按钮实测同效。关闭 tab 的预览丢弃写审计 `preview.discard`（代码路径已实现，未单独做关闭瞬间断言）。 |
| AC-16 apply 后 undo；恢复快照 | 连续两次工具 undo：`3→4` 撤销 re-apply，回到 warm+隐藏；`4→5` 撤销“Edit in GeoLibre during preview”，回到 visible=true 与已保存的蓝色分级、undoAvailable=false；每次生成新修订并写 `history.undo`。快照列表含 pre-save，工具 `restoreSnapshot` 返回 `E_CONFIRMATION_REQUIRED`；UI 点“确认恢复”后 `docRevision 5→6`、恢复旧快照视图与内容、新增 `pre-restore` 快照、dirty=true。后又通过快照面板“恢复→确认恢复”实测 `docRevision 3→4`，并手动“立即快照”生成 manual r3 快照。 |
| AC-17 保存期间磁盘外部改动 | 复制 fixture 为临时 `m2-disk-test.geolibre`，打开后用脚本把磁盘项目改名（合法 JSON）使哈希变化；`geolibre_project save(expectedDocRevision:1, expectedSavedHash:<打开时hash>)` → `E_CONFLICT`，`details.reason="disk_changed"`、`currentSavedHash` 与期望不同；磁盘仍为外部改名后的完整文件（15150 B）。测试后副本已删除。 |
| AC-18 只读 / 未确认保存 | 临时在 profile `cordis.patch.yml` 的 `config.permissions.edit.enabled=false`（先备份）并重载，新 tab 显示“只读策略”徽标；propose/apply/undo/save 工具均返回 `E_PERMISSION`（missing=permissions.edit.enabled）。测试后已还原原配置并重载，policy 恢复 editEnabled=true。未确认保存：工具 `save/saveAs` 只返回 `E_CONFIRMATION_REQUIRED` 票据，未点界面确认前目标文件不存在/未变；省略 expectedDocRevision 返回 `E_VALIDATION`，过期修订/缺 hash 分别 `E_CONFLICT`/`E_VALIDATION`。 |
| AC-19 中途失败批次原子 | 单元测试：合法 setVisibility + 非法 setStyle 的批次抛 `E_VALIDATION, opIndex=1`，输入项目逐字节未变；工具实测非法颜色返回 `E_VALIDATION`，`details:{opIndex:0,op:"layer.setStyle",reason:"style.fillColor must be a hex color"}`。预览加载失败时 Host 尽力回滚并返回 `E_INTERNAL, rolledBack`（代码路径实现；未制造真实加载失败）。 |
| AC-26 propose 后 view/highlight 再 apply | 预览（base 1）期间 `geolibre_view set center[-82.1,35.4], zoom 5.2, pitch 15` → `docRevision` 仍为 1、activePreview 仍 preview、dirty=true、viewHash 改变；用原 baseRevision 1 apply → 批准成功 `docRevision 1→2`；保存后磁盘 `mapView` 等于最新视图。 |
| 其余工具面实测 | 复合提案：layer.add（内联 GeoJSON）+ setFilter + setVisibility + 全局/按层 legend.set，预览后 status 显示新增层 `test-overlay`、fillColor #16a34a、regions `filterExpression [">",["get","density"],100]`；discard 后完全回退。`resourceRef:"fixtures/m2-resource-test.geojson"` 解析预览成功（测试后删除）。`layer.add` 非 geojson 类型/超量/非法规则由单测覆盖 `E_UNSUPPORTED`/`E_TOO_LARGE`/`E_VALIDATION`。 |
| UI 同源操作实测 | 预览横幅“应用”`docRevision 1→2`；横幅“放弃”回退且 clean；顶栏“撤销”`2→3`；“本会话自动应用”切换开→工具 propose+apply 直接成功（无确认票据）→按当前 expectedRevision undo 成功 → 切回关；保存横幅“确认保存”成功；快照面板列出快照、立即快照、恢复确认成功；Activity 面板展开显示 persistent 项目最近 200 条（含 export、change.apply、history.undo、snapshot.restore、change.propose、tool:geolibre_change E_CONFLICT 等，带 actor 与 r→r）。 |
| 导出 | `docs/evidence/m2-density-map.png` 900×1441、1,626,668 B（includeLegend，三层色 + 图例，sha256 c8919083…）；`m2-density-data.geojson` 6 要素 4,042 B；`m2-density-export.geolibre` 15,159 B（可移植占位符）；重复导出同一数据路径返回 `E_EXISTS`，不覆盖。导出图见 `docs/evidence/`。 |
| 新 tab 初始干净 | 修复启动结算后，重载插件→关闭重开 tab→等待稳定：默认样例 `docRevision=1, savedRevision=1, dirty=false, undoAvailable=false`，不再出现启动瞬间 1→2 的伪外部编辑日志。 |

## 单元测试（`npm test` → 7 pass）

1. 分级样式 + 全局 legend + 按层 legend 单批原子应用，原项目不变，diff rows/摘要正确；同时断言 `project.styles.cities` 与 layer.style 同步。
2. 非法 op 整批拒绝并带 opIndex；未知 op `E_UNSUPPORTED`；65 ops `E_TOO_LARGE`。
3. 样式颜色/枚举/边界/未知字段/stops/rules/labels 校验与 minZoom<=maxZoom、graduated 必填项等跨字段约束。
4. MapLibre 布尔过滤器常见/嵌套/literal 语法通过；非法/未知算子/非布尔/缺操作数拒绝；setFilter 应用与 null 清除。
5. layer.add 内联、重复 id、不支持类型、setVisibility、legend order/overrides 清理、remove 双写清理。
6. legend 校验：空 title、非法颜色、缺失 layer。
7. 文档指纹忽略 mapView/选择；viewFingerprint 忽略 bbox、对 zoom 敏感。

## 未覆盖 / 已知边界（不宣称完成）

- **M3 范围**：写者模式/写锁（`E_WRITER_LOCKED`）、`geolibre_ai`、原生助手事件审计 `native-ai`、`geolibre-workbench` 技能、委派、上下文完整版均未实现。
- **未逐项实测**：`permissions.read=false`（代码提供 `E_PERMISSION`，只读 edit 已测）；票据过期/拒绝分支（工具返回票据与 UI 批准已测，纯过期/拒绝按钮未点击）；快照超过 maxSnapshots 的自动轮转实测；保存期间实时变化导致保存后仍 dirty 的并发注入；`snapshot` 工具的直调（UI 立即快照已测）；真实加载失败回滚；`saveAs` 覆盖已存在目标且有 expectedSavedHash 的路径（save 覆盖已测，saveAs 新目标已测）；用键盘 Tab 顺序重测新增 UI 控件。
- **已知副作用**：预览/放弃/撤销/恢复通过 `loadProject` 重载，会重置 GeoLibre 内部选择/原生撤销栈，可能短暂加载；GeoLibre 原生图例面板与 shell 叠加图例同时存在时（includeLegend）会各画一份，这是按设计保留（原生面板用于交互，叠加层用于导出/聊天截图）。
- **启动结算窗口**：未绑定样例 10 秒内的首帧文档/视图归一化并入初始基线；用户若在该窗口内编辑未绑定样例，可能被并入基线而不标 dirty。绑定 `projectPath` 的项目不结算。
- **样例故事图**：内置 `fixtures/sample.geolibre` 自带 `storymap`（A tour），GeoLibre 打开会默认进入演示模式并移动视图；M2 的新演示 fixture 已移除 storymap/bookmarks，不要将其行为误认为 M2 修订错误。
- **过滤器**：结构性 MapLibre 布尔表达式校验（允许算子白名单），不是完整类型检查器；不认识的合法新算子可能被拒。未在真实渲染上逐个验证所有 setFilter 变体（已验证 preview 的 filterExpression 写回与回退）。
- **审计/快照路径**：未绑定时的早期审计写入 `unbound.jsonl`，打开项目后不回填；`saveAs` 到新路径后快照按新路径 key 归属，旧路径历史留在旧 key。
- **兼容性**：`geolibre_project save` 的返回码从 M1 的 `E_REVISION_CONFLICT` 统一为 M2 的 `E_CONFLICT(details.reason)`，并按 AC-29 改为缺 expectedDocRevision → `E_VALIDATION`；客户端已同步按票据流程处理。
- **安装注意**：profile 中安装的是 v0.0.3 tarball 副本，不是指向本仓库的符号链接。本次验证是把变更文件复制到 profile 的 `node_modules/@dsh-gis/dsh-gis-geolibre` 后调用 `plugin_manager set_plugin enabled:true` 重载；正式发布时应版本递增/打包后再从本地目录或新 tarball 安装，避免 profile 误留旧代码。

## 关键文件

- 实现：`index.js`（Host 服务/路由/工具/策略/保存/快照/审计）、`client.js`（嵌入桥、M2 UI、保存票据、类感知图例叠加）、`m2.js`（纯变更模型与校验）。
- 测试：`tests/m2.test.mjs`（`npm test`）。
- 示例：`fixtures/population-density.geolibre`（已保存的 3 类分级人口密度项目）。
- 证据：`docs/evidence/m2-density-map.png`、`docs/evidence/m2-density-data.geojson`、`docs/evidence/m2-density-export.geolibre`。
