**简体中文** | [English](README.en.md)

# @dsh-gis/dsh-gis-geolibre

[![CI](https://github.com/znlgis/dsh-gis-geolibre/actions/workflows/ci.yml/badge.svg)](https://github.com/znlgis/dsh-gis-geolibre/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

把 [GeoLibre](https://github.com/opengeos/GeoLibre) 地图工作台放进 [DeepSeek Harness](https://github.com/deepseek-ai)（DSH）的右侧栏：一个内嵌的实时 GIS 面板，加上一组能读取并驱动同一张地图的 DSH 工具。

**GeoLibre 已随插件打包**——安装即用，不需要单独的 GeoLibre 源码、另外构建或配置 `runtimeDir`。内置 GeoLibre 当前是 **v3.15.0**；GeoLibre 有新版本时随本插件一起升级即可，插件运行时不依赖外部 GeoLibre 安装。

> 当前插件版本 **0.0.8** · 内置 GeoLibre **3.15.0**（上游 tag `v3.15.0`，commit `b8dc9cc8`）· 要求 DSH `^0.3.0-rc.5` · Host 仅用 Node 内置模块，无第三方 npm 依赖。

![在 DSH Desktop 中连接并使用内置 GeoLibre 的工作台](docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp)

*DSH Desktop 实机：`geolibre-workbench` 没有任何 GeoLibre 配置，工作台直接加载内置 GeoLibre 3.15.0、显示 `cities` 图层，状态栏为绿色的“已连接 DSH”。*

## 目录

- [亮点](#亮点)
- [环境要求](#环境要求)
- [安装与启用](#安装与启用)
- [快速上手](#快速上手)
- [配置](#配置)
- [工具](#工具)
- [示例：人口密度分级设色](#示例人口密度分级设色)
- [工作台界面](#工作台界面)
- [安全与限制](#安全与限制)
- [项目结构](#项目结构)
- [测试与 CI](#测试与-ci)
- [更新内置 GeoLibre](#更新内置-geolibre)
- [故障排查](#故障排查)
- [相关文档](#相关文档)
- [许可与致谢](#许可与致谢)

## 亮点

- **开箱即用的内置运行时**：`runtime/geolibre/` 是一份完整可运行的 GeoLibre v3.15.0 Web 构建（上游稳定 tag + 两个 DSH 兼容补丁，构建记录见 `runtime/build-info.json`）。无需外部 GeoLibre、无需首次运行再下载应用。
- **右侧栏实时工作台**：GeoLibre 运行在插件自有的 loopback HTTP origin 上，通过 `postMessage` 与 DSH 客户端握手；地图、编辑、SQL 工作区、处理工具、导出与原生助手都能在面板里使用。
- **读得懂、改得动**：8 个 `geolibre_*` 工具覆盖状态读取、取景/高亮、PNG 渲染、只读 SQL 查询、声明式改图（先预览再确认）、工程打开/保存/快照/导出，以及原生助手委派试点。
- **受控写入**：`docRevision` + 内容/哈希 CAS、10 分钟确认票据、只读策略、会话级自动应用开关、撤销栈、原子写盘与持久化审计；工具本身不能替用户确认保存或恢复。
- **DSH 原生助手协作（M3 试点）**：打开 GeoLibre 自带助手后自动切换写者模式并写锁，DSH 的文档写入会得到 `E_WRITER_LOCKED`；支持把可编辑、限界的上下文包交给 DSH，或把提示词草稿转给 GeoLibre 原生助手（由用户亲自按发送）。
- **中英双语界面**：跟随 DSH 的语言与明暗主题；切换前会检查未保存修改、活动预览、待确认操作、委派或写者模式，避免静默丢失工作。
- **零第三方依赖**：Host/客户端/纯逻辑模块与测试只用 Node 内置模块和浏览器原生能力；`npm test` 开箱即跑。

## 环境要求

- **DSH Desktop 0.3.0-rc.5** 或兼容的 0.3.0 发行版（`engines.dsh` 为 `^0.3.0-rc.5`）。
- 基于 Chromium 的 DSH Desktop：工作台运行在跨源 iframe 中。
- **无需额外安装 GeoLibre**：插件自带 `runtime/geolibre/`（约 218 MB、1712 个文件）并由 Host 通过 loopback origin 提供。
- 只在开发/测试时需要 **Node.js 22+**（内置 coverage 与 lcov reporter 所需；CI 使用 Node 22、24、26）。重建内置 GeoLibre 需要 Node 22（上游 `.nvmrc` 为 `22`，`engines.node >=22.19`）。

> CI 的单元/集成测试在 Ubuntu 与 Windows 上运行；真实 DSH Desktop 实机验证在 Windows 上完成（无任何 GeoLibre 配置，状态 `connected:true`，1 个 `cities` 图层，`assistant.supported:true`）。

## 安装与启用

在 DSH 的 **插件 / Plugin Manager** 中任选一种方式安装 bundle：

- **npm**：添加包名 `@dsh-gis/dsh-gis-geolibre`（发布节奏见仓库 Release）。
- **GitHub tag 源码包**：粘贴 tag 压缩包地址（发布相应 tag 后可用），例如 `https://github.com/znlgis/dsh-gis-geolibre/archive/refs/tags/v0.0.8.tar.gz`。
- **本地目录**：在 **添加插件 / Add plugin** 中选择仓库根目录；开发时也可以用插件管理器的 `install_bundle` 指向该目录。

安装后无需任何 GeoLibre 配置：打开 **GeoLibre 地图** 页签，工作台会直接加载内置 GeoLibre。想允许打开/保存本地文件时，再按需设置 `workspaceRoots`（插件管理器 → **GeoLibre 地图工作台** → config，或 profile 的 `cordis.patch.yml`）：

```yaml
- insert:
    - id: geolibre-workbench
      name: '@dsh-gis/dsh-gis-geolibre'
      config:
        requestTimeoutMs: 30000
        workspaceRoots:
          - 'C:/path/to/your/maps'
        # 以下均为可选：
        dataDir: 'C:/Users/<you>/.dsh/geolibre-workbench'   # 默认值
        history:
          maxSnapshots: 20                                    # 每个工程保留的快照数
          maxUndo: 50                                         # 每个工作台连接的撤销深度
        permissions:
          read: true
          edit:
            enabled: true                                     # false = 只读文档策略
            requireConfirmation: true                         # DSH apply 默认等待界面批准
          save:
            requireConfirmation: true                         # 保存/恢复始终需要显式确认（不可关闭）
          allowNativeAiDelegation: false                      # M3 试点，默认关闭（还需会话内开关）
```

从 **底部输入区的“GeoLibre 地图”按钮** 或右侧栏引导打开工作台。`permissions` 等可选项属于 `config:` 之下，不要写在条目顶层或 `disabled` 旁边。

## 快速上手

1. 安装并打开 **GeoLibre 地图** 页签。第一次加载需要 GeoLibre 下载远程底图（OpenFreeMap 样式与瓦片），可能要等一会儿；状态栏从“GeoLibre 加载中…”变为绿色的 **“已连接 DSH”** 即就绪。
2. 直接对 DSH 说你想做什么，例如：
   - “看一下 GeoLibre 当前有哪些图层、视口在哪、有没有未保存修改” → `geolibre_status`
   - “把 `cities` 按人口分级设色，先给我预览，不要直接应用” → `geolibre_change action=propose`
   - “把当前地图导出成 1200 像素宽的 PNG，带图例” → `geolibre_render`
   - “查一下 `cities` 里人口大于 20 的要素” → `geolibre_query`
3. **先预览、后确认**：`propose` 只创建预览；确认无误后用同一 `proposalId` 和 `baseRevision` 调 `apply`。默认需要在工作台的预览横幅里点 **应用 / Apply**（用户可在本会话内开启“自动应用”，仅对可撤销修改生效）。
4. **保存需要你点头**：`geolibre_project action=save` 只返回 `E_CONFIRMATION_REQUIRED` 与确认票据，工作台会显示“确认保存 / 拒绝”；工具永远不直接写盘。写之前会检查 `expectedDocRevision` 与 `expectedSavedHash`。
5. 想体验“原生助手代理改图”：先在配置里把 `permissions.allowNativeAiDelegation` 设为 `true`，再在工作台打开会话开关；`geolibre_ai delegate` 只把提示词放进 GeoLibre 助手输入框，**需要你在 GeoLibre 界面亲自按发送**（消耗 GeoLibre 自己的模型额度），代码执行也只在 GeoLibre 界面确认。

## 配置

配置文件位于插件条目 `geolibre-workbench` 的 `config:` 下（参见 [cordis.patch.yml](cordis.patch.yml)）。插件不导出 JSON Schema，profile 的 `cordis.patch.yml` 是唯一事实来源。

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `runtimeDir` | 未设置 | **仅供开发的覆盖项**：指向外部 GeoLibre 构建目录（需含 `index.html`）。未设置或为空字符串时使用内置 `runtime/geolibre`。外部构建需包含 `docs/patches/` 中的两个补丁，否则 `assistant.supported` 为 `false`。 |
| `workspaceRoots` | `[]` | 允许工作台读写的绝对目录（`open`、`save`、`saveAs`、`import`、`new`、`export`、`resourceRef`）。为空时文件工具返回 `E_PERMISSION`；符号链接/junction 逃逸会被拒绝。 |
| `requestTimeoutMs` | `30000` | 默认工作台客户端调用超时。 |
| `projectFile` | 内置 `fixtures/sample.geolibre` | 可选：首次加载的示例工程。 |
| `dshOrigin` | 自动推导 | 可选：DSH 页面 origin 覆盖；通常由运行的 DSH Web 服务推导。 |
| `dataDir` | `$DSH_HOME/geolibre-workbench`（回退 `~/.dsh/geolibre-workbench`） | 快照与审计 JSONL 的插件数据目录。 |
| `history.maxSnapshots` | `20` | 每个工程保留的快照数，clamp 到 1–200。 |
| `history.maxUndo` | `50` | 每个工作台连接的撤销深度，clamp 到 1–200。 |
| `permissions.read` | `true` | `false` 时所有受控工具返回 `E_PERMISSION`。 |
| `permissions.edit.enabled` | `true` | `false` 时启用只读策略：propose/apply/undo/import/save(As)/restore/open/reload/new 返回 `E_PERMISSION`，UI 显示“只读策略”。 |
| `permissions.edit.requireConfirmation` | `true` | `true` 时 DSH 的 `apply` 需要工作台批准（或本会话的自动应用开关）；不可逆保存/恢复始终显式确认。 |
| `permissions.allowNativeAiDelegation` | `false` | M3 试点：仅打开此开关还不够，还需在工作台打开“原生助手委派（本会话）”开关。代码执行确认始终只在 GeoLibre 中完成。 |

安全相关的完整规则见 [docs/protocol/geolibre-workbench-v1.md](docs/protocol/geolibre-workbench-v1.md)。

## 工具

| 工具 | 作用 |
| --- | --- |
| `geolibre_probe` | 健康检查：连接的图层、视口、渲染器，并返回工作台截图。 |
| `geolibre_status` | 完整状态：图层与样式摘要、视口、工程/路径、修订状态（`docRevision`、`savedRevision`、`savedFileHash`、`viewHash`、`savedViewHash`、`dirty`）、策略、活动预览、撤销可用性、写者模式、助手与委派状态。 |
| `geolibre_view` | 相机（`center`/`zoom`/`bearing`/`pitch` 或 `bbox`）与要素高亮/清除。只影响呈现：更新 `viewHash`/dirty，不改 `docRevision`，也不会让预览失效。 |
| `geolibre_render` | 当前视口或指定 `bbox` 的 PNG（取景后恢复），可选 `width`/`height` 重采样、`includeLegend`（按 GeoLibre `LayerStyle` 的分级/分类/规则与自定义图例绘制）、`timeoutMs` 超时；返回可点击的地图卡片。 |
| `geolibre_query` | `summary` / `schema`，或受限的只读 SQL 子集：表达式、标量函数、`WHERE`、`GROUP BY`、`HAVING`、`DISTINCT`、`INNER/LEFT JOIN ... ON`、`ORDER BY`、`LIMIT`（≤ 50）/ `OFFSET`。不支持子查询或写入。 |
| `geolibre_change` | `action: propose/apply/discard/undo`。`propose` 提交类型化文档操作生成预览；用同一 `proposalId` 和 `baseRevision` 调 `apply`（默认返回 `E_CONFIRMATION_REQUIRED`，在工作台批准后生效）；`discard` 还原到已提交文档；`undo` 传 `expectedRevision`，生成一个**新**修订。操作：`layer.setStyle`、`layer.setVisibility`、`layer.setFilter`、`layer.add`、`layer.remove`、`legend.set`。 |
| `geolibre_project` | `open`、`reload`、`import`、`new`（不覆盖已有文件）；`save`/`saveAs` 需要 `expectedDocRevision`（覆盖已有文件还需 `expectedSavedHash`），只生成确认票据、从不直接写入；`snapshots`、`snapshot`、`restoreSnapshot`（显式确认票据）；`export`（`artifact` 为 `map` / `data` / `project`，`path` 必须是 `workspaceRoots` 内尚不存在的新文件，返回 ArtifactRef，不覆盖）。 |
| `geolibre_ai` | M3 试点：`action: status/delegate/cancel/complete`。`status` 返回写者模式、助手状态、活动/最近委派与授权开关；`delegate` 需要 `goal`、`baseRevision`（可选 `scope.layerIds`、`budget.maxSeconds` 30–1800），并要求配置开关 + 会话授权、写者模式为 `dsh` 且无活动预览；它把提示词放进 GeoLibre 原生助手输入框并进入 `delegated` 草稿模式，**需要用户按下发送**（消耗 GeoLibre 自己的模型/额度）。委派期间 `docRevision` 保持 `baseRevision`，DSH 文档写入返回 `E_WRITER_LOCKED`，读取/查询/渲染仍可用。完成后（或手动 `complete`）草稿转为普通审查提案（`activePreview.source='delegation'`）：`apply` 确认接受，`discard` 零改动拒绝；`cancel` 停止并恢复基线。 |

所有工具都按会话隔离：只会看到连接到调用方会话 id 的工作台；没有打开的页签时返回 `E_NOT_CONNECTED`。变更类错误在 `details` 中带上 `opIndex`/`op`/`reason`（校验）或 `currentRevision`/`reason`（冲突）。

## 示例：人口密度分级设色

下面是传给 `geolibre_change` 的 `propose` 参数示例（工程可用 [fixtures/population-density.geolibre](fixtures/population-density.geolibre)）：

```json
{
  "action": "propose",
  "baseRevision": 1,
  "label": "Population density choropleth (3 classes)",
  "ops": [
    { "op": "layer.setStyle", "layerId": "regions", "style": {
        "vectorStyleMode": "graduated", "vectorStyleProperty": "density", "vectorStyleClassCount": 3,
        "vectorStyleClassificationScheme": "manual", "vectorStyleColorRamp": "blues",
        "vectorStyleStops": [
          { "value": 0,   "color": "#dbeafe", "label": "Low (0–99)" },
          { "value": 100, "color": "#60a5fa", "label": "Medium (100–249)" },
          { "value": 250, "color": "#1d4ed8", "label": "High (≥ 250)" }
        ],
        "fillOpacity": 0.86, "strokeColor": "#ffffff", "strokeWidth": 2.2,
        "labels": { "transform": "none", "sizeExpression": "", "visibilityExpression": "", "numberFormatEnabled": false }
    }},
    { "op": "legend.set", "legend": {
        "title": "Population density (people/km²)", "groupByLayer": true,
        "order": ["regions"], "panelVisible": true, "panelPosition": "top-right"
    }}
  ]
}
```

接着调用 `geolibre_render({ width: 900, includeLegend: true })` 查看预览图；在工作台批准后修订变为 2，再用 `geolibre_project({ action: "save", expectedDocRevision: 2, expectedSavedHash })` 保存并确认。已保存的演示工程与导出样本在 `fixtures/` 和 `docs/evidence/`。

## 工作台界面

- **顶栏**：连接状态（如绿色的“已连接 DSH”）、图层数、工程名、`doc rN / saved rM` 与未保存标记、只读策略徽标，以及撤销、快照、交给 DSH、保存、操作记录等按钮。
- **写者模式徽标**（`data-geolibre-mode`）：`DSH 主导` / `原生助手接管中 · DSH 只读` / `委派草稿中`。打开 GeoLibre 自带助手会切到 `native-assistant`，同时出现写锁提示；关闭助手回到 `dsh`，此后应重新读取 `docRevision`（原生助手期间的编辑会以 actor `native-ai` 审计）。切换写者模式会让旧预览与待确认票据失效。
- **预览与确认横幅**：预览显示 `label`、`baseRevision` 与差异摘要，提供 **应用 / Apply** 和 **放弃 / Discard**；DSH 发起的 apply、保存、另存、快照恢复会显示一条确认横幅（含目标与细节），票据 10 分钟内有效，只能在已鉴权的工作台界面批准。
- **交给 DSH**：打开可编辑、限界的上下文摘要——选择图层与字段白名单、每图层属性行数（0–20，默认 3）、是否附带地图截图；任何改动都会重建 Host 侧预览（返回 `contextId`）。只有点 **确认发送** 才会向当前会话注入一条用户消息（文本 + 可选截图附件）；取消不发送。疑似敏感字段被排除，疑似敏感值被脱敏。
- **快照与操作记录**：快照面板列出当前工程的持久化快照并可“立即快照”、恢复（恢复前自动创建 pre-restore 快照，恢复是新的未保存修订，不写工程文件）。操作记录显示当前工程最近 200 条持久化审计（时间、actor、动作、修订变化、错误码、摘要）；无路径的未保存工程回退为当前会话内存记录。
- **保存冲突**：两步保存先捕获 `docRevision` 与 `savedFileHash` 再确认。若期间文档有变化，对话框提供“用最新内容覆盖”的重新准备流程；若磁盘文件被外部修改，则说明磁盘冲突且**不**提供覆盖。
- **布局**：顶部固定为 GeoLibre iframe，下方是可滚动的控制区（状态栏、提示、横幅、交接编辑、快照、审计）；两者之间有可拖动的水平分隔条，默认 3:1（地图 75% / 控件 25%，地图 25%–85%），双击或 `Home` 恢复默认，方向键微调，比例保存在 `localStorage['geolibre-workbench.mapRatio']`。调整比例不会重载或卸载 iframe。
- **语言与主题**：跟随 DSH 的 zh/en 与明暗主题（通过 GeoLibre 的 `locale` / `theme` 查询参数）；切换会重载 iframe、工程与页签连接，因此存在未保存修改、活动预览、待确认操作、活动委派、保存中或非 `dsh` 写者模式时会被拒绝并说明原因。页签使用 `keepMounted: true`，切换会话后连接仍在。
- **自动应用开关**（仅当编辑启用且需要确认时显示）：“本会话自动应用”只授权本页签会话内 DSH 对可撤销修改的 `apply`；保存与快照恢复仍需始终显式确认。
- **原生助手委派控件**（仅当 `permissions.allowNativeAiDelegation=true` 时显示）：会话开关、委派横幅（task id、状态、目标、预算与剩余时间、差异摘要）、**取消委派** 与 **完成委派（手动收尾）**；手动收尾用于原生运行未自动收尾的情况，会把当前草稿转为普通审查提案。

## 安全与限制

- **隔离的 origin**：GeoLibre iframe 由插件自有的 loopback HTTP origin 提供（`127.0.0.1` 随机端口）；DSH 路由（`/geolibre-m1/*`、config、status、M2 action、snapshots、audit）要求 DSH 鉴权。页面 CSP 的 `frame-ancestors` 同时允许当前 DSH HTTP origin 与 `dsh-app://app`。
- **文件边界**：文件访问限制在 canonicalize 后的 `workspaceRoots`（导出与快照文件同样受限；指向根外的符号链接/junction 会被拒绝）。数据/URL grant 15 分钟有效、上限 2048 条并在签发时清理；`/r/<grantId>` 支持 GET/HEAD/Range；文件 grant 可复用，**内存 grant 一次性**，预览工程不落盘。保存/导出时本连接的 grant URL 重写为可移植的 `dshgl://workspace/<relative>` 占位符，打开/恢复时重新签发（快照恢复同理）。内置运行时同样只按规范化路径从运行时目录（默认 `runtime/geolibre`，或显式 `runtimeDir`）提供。
- **受限 SQL**：只查询内联 GeoJSON 的属性；无 eval/写入；JOIN 的嵌套循环上限 2,000,000 行对；三值 NULL 逻辑；线性时间 LIKE；拒绝有歧义的裸 JOIN 列；表达式嵌套上限 64；`LIMIT 0` 按子集规则钳为 1。`setFilter` 仅按 MapLibre 布尔运算符白名单做结构校验，插件不做完整类型检查/编译。
- **写入安全**：保存用同目录临时文件 + fsync + 原子 rename；覆盖要求 `expectedDocRevision` 与匹配的 `expectedSavedHash`/已记录哈希，修订或磁盘冲突时不静默覆盖。`docRevision` 是内容变更计数器，在 open/reload/new 时重置为 1；`viewHash` 覆盖 center/zoom/bearing/pitch（不含 bbox/选区/高亮）。
- **启动收敛（startup settlement）**：对未绑定工作区文件的示例工程（没有 `projectPath`），在最初 10 秒内、且没有撤销历史或预览时，GeoLibre 自动演示/首帧规范化引起的文档或相机变化会被吸收为初始干净基线；从工作区文件打开的工程不这样处理。
- **审计与快照**：持久化在 `dataDir` 下的 JSONL/JSON；审计每次读取取最近 200 条，快照按 `history.maxSnapshots` 轮转。它们属于插件数据，不是 DSH 会话事件。未保存工程的快照与审计按 DSH 会话分域（`unbound-<sha256(sessionId)[:16]>`），不同会话不能互相列出或恢复未保存工作。快照索引更新按工程串行；索引损坏时会报告并备份到一旁，不会用空列表覆盖。
- **重载式编辑**：preview/discard/undo/快照恢复会通过 GeoLibre 的 `loadProject` 重载整个工程，原生选区与 GeoLibre 自带的撤销栈会被清空；本插件的撤销栈按页签连接保存在内存（不跨重载），跨重载回滚用持久化快照。
- **M3 原生助手限制**：写者锁和委派状态来自 [GeoLibre 助手桥接补丁](docs/patches/geolibre-0002-assistant-embed-bridge.patch)；内置运行时已包含它。通过 `runtimeDir` 使用外部构建时也必须带该补丁，否则 `assistant.supported:false`（M2 工具仍可用）。DSH Host 不实现 GeoLibre 同源 `/ai` 托管代理（`ai.enabled:false`），也绝不注入 DSH 凭据；原生助手需要你在 GeoLibre 的助手卡片里配置自己的 provider。当前环境没有可用的原生模型 provider，因此真实模型运行未端到端验证：审查/接受/拒绝/撤销闭环用手动 `geolibre_ai complete` 验证过，`native-ai.edit` 通过助手打开时在地图中手动编辑验证过。详见 [docs/spikes/m3-progress.md](docs/spikes/m3-progress.md)。
- **已知限制（内置 GeoLibre 3.15.0）**：在 DSH 的显示缩放下，`geolibre_probe` / `geolibre_render` 导出 PNG 使用地图 canvas 的后备缓冲像素尺寸，而屏幕上的 iframe 被 CSS 缩放；导出图可能出现白边、球体显得较小，但实时工作台本身正常铺满面板（见 [docs/runtime-bundle.md](docs/runtime-bundle.md)）。另外，内置构建**不包含**可选的 JupyterLite Notebook 站点（需额外的 `jupyter lite` CLI；Notebook 面板会提示不可用），地图、SQL 工作区、处理工具、导出与助手桥不受影响。
- **尚未实现/未覆盖**：完整 MapLibre 表达式类型检查；UI 模态焦点陷阱与完整读屏器适配；完整 SQL 方言（无子查询/UNION/窗口函数）；原生 LLM 自动完成；Host 重载后稳定的 loopback 端口与 provider 设置持久化。自动化测试使用脚本化的 GWB 工作台与纯模块 fixture，不覆盖真实 GeoLibre/MapLibre 渲染、真实原生助手模型运行、鼠标键盘走查、剪贴板流程、实时委派预算过期与哈希不匹配后的浏览器重试。
- 与 GeoLibre、DeepSeek Harness 均无隶属关系。GeoLibre 由 Qiusheng Wu 以 MIT 许可发布，许可与第三方声明随内置运行时提供（`runtime/LICENSE-GeoLibre.txt`、`runtime/geolibre/licenses/`）。

## 项目结构

仓库根目录就是 npm 包 `@dsh-gis/dsh-gis-geolibre`（ESM，无构建步骤）。

| 路径 | 说明 |
| --- | --- |
| [index.js](index.js) | Host 插件：loopback GeoLibre origin、SSE 请求通道与 ack、`geolibre_*` 工具、DSH 路由、M2 控制平面、快照/审计存储、M3 写者模式与委派。 |
| [client.js](client.js) | DSH 客户端：右侧栏页签、输入区按钮、地图 toolview、状态机、M2 预览/确认/快照/审计 UI、保存票据流程、能识别图例类别的叠加绘制、编辑式交接与写者模式 UI。无静态 import，只向 DSH loader 要 `react`。 |
| [m2.js](m2.js) | 纯逻辑：声明式变更模型、校验、diff 与指纹。 |
| [m3.js](m3.js) | 纯逻辑：ContextPack v2 构建/格式化（字段/行数限界、敏感信息脱敏、不可信数据提示）、`diffProjects`、委派提示词构建与选项校验。 |
| [sql.js](sql.js) | 受限只读 SQL 子集（无依赖）。 |
| [runtime/geolibre/](runtime/geolibre) | **内置 GeoLibre v3.15.0 Web 构建**（embed 模式：`GEOLIBRE_EMBED=1`、`GEOLIBRE_PGLITE_CDN=1`，无 Service Worker，入口 `main-1s3V3HJ9.js`）。[runtime/build-info.json](runtime/build-info.json) 记录版本、commit 与构建方式；[runtime/LICENSE-GeoLibre.txt](runtime/LICENSE-GeoLibre.txt) 为上游 MIT 许可。 |
| [skills/geolibre-workbench/SKILL.md](skills/geolibre-workbench/SKILL.md) | 随包发布、由 Host 注册的 DSH 技能（GWB v1.1）。 |
| [fixtures/](fixtures) | `sample.geolibre`（带 story map）与 `population-density.geolibre` 演示工程。 |
| [tests/](tests) | 217 个 `node:test` 用例 + `helpers/harness.mjs`（真实 Host 经 loopback HTTP/SSE 驱动脚本化工作台）。 |
| [scripts/real-runtime-smoke.mjs](scripts/real-runtime-smoke.mjs) | 手动真实浏览器冒烟：Playwright + Edge 加载内置 GeoLibre、验证 v2 `loadProject`/`listLayers` 与助手桥，可截图。 |
| [docs/protocol/geolibre-workbench-v1.md](docs/protocol/geolibre-workbench-v1.md) | 已实现的 GWB v1.1 协议语义（错误码、票据、写者模式、委派、交接）。 |
| [docs/runtime-bundle.md](docs/runtime-bundle.md) | 内置运行时的来源、构建、补丁与升级步骤、实机验证与已知问题。 |
| [docs/patches/](docs/patches) | 两个基于上游 v3.15.0 的 GeoLibre 补丁：`geolibre-0001-embed-origin-dsh-desktop.patch`（embed origin 与广播目标）和 `geolibre-0002-assistant-embed-bridge.patch`（原生助手状态桥）。 |
| [docs/adr/](docs/adr)、[docs/spikes/](docs/spikes)、[docs/reviews/](docs/reviews)、[docs/evidence/](docs/evidence) | 架构决策记录、M0–M3 过程与验收证据、v0.0.6 安全/一致性审计、导出的地图/数据/截图。 |
| [cordis.patch.yml](cordis.patch.yml)、[package.json](package.json)、[locale/](locale)、[icon.svg](icon.svg)、[LICENSE](LICENSE) | DSH bundle 补丁、包元数据与发布白名单、中英文案、图标、MIT 许可。 |

### 分层与边界

- **Host（`index.js`）** 只依赖 Node 内置模块与 `./m2.js`、`./m3.js`、`./sql.js`。它负责启动 loopback 静态/Grant 服务、注册 DSH 路由与 8 个工具、维护每个连接的修订/预览/撤销/票据状态，并落盘快照与审计。
- **客户端（`client.js`）** 是 DSH 模块加载器里的单文件插件：负责 iframe、消息协议、UI 与请求转发，不直接访问文件系统。
- **纯逻辑（`m2.js` / `m3.js` / `sql.js`）** 没有 I/O 与第三方依赖，被 Host 与测试直接 import。

## 测试与 CI

需要 Node.js 22 或更新版本（内置 coverage 与 lcov reporter 需要）。不需要安装依赖或先构建 GeoLibre——内置运行时已随仓库提交。

```sh
npm test                 # tests/ 下的全部 node:test 用例（当前 217 个）
npm run test:coverage    # 覆盖率门槛：行 >= 90、分支 >= 80、函数 >= 75，并生成 lcov.info
npm run check:syntax     # 对 index.js、m2.js、m3.js、sql.js、client.js 做 node --check
npm pack --dry-run       # 检查发布文件清单（含内置运行时，约 1730 个文件）
```

CI（[.github/workflows/ci.yml](.github/workflows/ci.yml)）在 push 到 `main`、PR 和手动 `workflow_dispatch` 时触发：`test` 矩阵在 Ubuntu 与 Windows、Node 22/24/26 上跑语法检查、全量测试与 `npm pack --dry-run`；`coverage` job 在 Node 24 上强制门槛并上传 `lcov.info` 产物。CI 不安装 DSH Desktop：工作台侧用脚本化 GWB 客户端在真实 loopback HTTP/SSE 上模拟。

**真实浏览器冒烟（手动）**：需要一份含 Playwright 的安装（不是插件依赖）和 Edge；脚本通过 `PLAYWRIGHT_MODULE` 或 `GEOLIBRE_REPO` 定位 Playwright：

```powershell
$env:PLAYWRIGHT_MODULE = 'D:/path/to/GeoLibre/node_modules/playwright'
node scripts/real-runtime-smoke.mjs --plain-map --screenshot docs/evidence/geolibre-3.15.0-real-runtime.png
```

它加载内置 GeoLibre v3.15.0 的 iframe，等待 v2 `ready`，用与 `client.js` 相同的 v2 调用加载示例工程、列图层、开关原生助手桥，并可加载去掉 story map 的变体确认普通地图视图。**实机验证**（DSH Desktop，无任何 GeoLibre 配置）：`geolibre_status` 返回 `connected:true`、1 个 `cities` 图层、`assistant.supported:true`；`geolibre_probe` 成功返回截图；截图见 [docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp](docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp)。

## 更新内置 GeoLibre

内置运行时以**已构建文件**随仓库提交，因此用户不需要在运行期联网拉取 GeoLibre；升级 GeoLibre = 发布新的插件版本。要刷新内置运行时：

1. 确认上游最新**稳定 tag**（当前 `v3.15.0`，commit `b8dc9cc8f33504d37759657f2bf3c30d2475a1fc`）。不要用 `main` 开发提交冒充稳定版。
2. 在一个 detached worktree 中检出该 tag（不要改动用户自己的 GeoLibre 主检出），按 [docs/runtime-bundle.md](docs/runtime-bundle.md) 安装依赖（npm ci；某些镜像源缺包时改用 npmjs 官方源）并应用 `docs/patches/` 的两个补丁；上游若移动了代码，需要 rebase 补丁并重新生成补丁文件。
3. 以 embed 模式构建并把 `apps/geolibre-desktop/dist-dsh/` 整体替换到 `runtime/geolibre/`：

   ```sh
   GEOLIBRE_EMBED=1 GEOLIBRE_PGLITE_CDN=1 npm run build -w geolibre-desktop -- --outDir dist-dsh
   ```

4. 更新 `runtime/build-info.json`（版本、tag、commit、构建时间、补丁与构建命令）、上游 `LICENSE`，并在 `tests/package.test.mjs` 更新固定版本号。
5. 跑 `npm test`、`npm pack --dry-run`，以及 `scripts/real-runtime-smoke.mjs`；在 DSH Desktop 里完全重启后实机确认 `geolibre_status` 为 `connected` 且 `geolibre_probe` 成功。

## 故障排查

- **首次打开等很久**：GeoLibre 在 iframe 内初始化，需从远程 OpenFreeMap 加载底图样式与瓦片；状态栏先显示“GeoLibre 加载中…”，随后变为“项目加载中…”再到绿色的“已连接 DSH”。网络慢时更久，属正常。
- **一直显示“GeoLibre 加载中…” / `geolibre_status` 返回 `E_NOT_CONNECTED`**：
  - 先确认是较新的插件（0.0.8+ 已修复 `dsh-app://app` 父页收不到 `ready`/`ack` 的问题）。在旧版本里 GeoLibre 其实已加载，但事件只发给 HTTP origin，父窗口收不到；升级后需**完全退出并重启 DSH Desktop**。
  - 如果在运行中原地改过 `client.js`：DSH 的客户端 bundle URL 带 rev 哈希，热改会让旧 rev 404，页签不可用；**彻底重启 DSH Desktop**，而不是只刷新页面。仅 `runtime/geolibre/**` 的更新不改变 rev，刷新 DSH 页面即可重载 iframe。
  - 确认状态栏为“已连接 DSH”且 `geolibre_status.ok === true`；`geolibre_probe` 的 `diagnostics.runtimeSource` 应为 `bundled` 且 `runtimePresent: true`。
- **`E_PERMISSION` / 无法读文件**：检查 `workspaceRoots` 是否配置、目标路径是否在根内（以及是否通过符号链接/junction 指向根外）；`permissions.read` 或 `permissions.edit.enabled` 是否为 `false`。
- **`assistant.supported: false`**：说明当前供应的 GeoLibre 构建缺少助手桥补丁。移除 `runtimeDir` 覆盖以使用内置运行时（其已含补丁），或为外部构建打上 `docs/patches/geolibre-0002-assistant-embed-bridge.patch`。
- **`E_WRITER_LOCKED`**：GeoLibre 原生助手当前持有写者权；在 GeoLibre 里关闭助手（✕）让模式回到 `dsh`，之后重新读取 `docRevision` 再改图。读取/查询/渲染在写锁下仍可用。
- **`E_CONFIRMATION_REQUIRED`**：这是设计行为——在工作台的预览/保存/恢复横幅里批准即可；可撤销修改可在会话内切到“自动应用”，但保存与恢复始终需要显式确认。
- **`E_CONFLICT` / `E_UNSAVED_CHANGES`**：先重新读取 `geolibre_status`；`open`/`reload`/`new` 默认拒绝丢弃未保存修改或活动预览，需要先保存/放弃预览，或显式传 `force: true`。
- **导出的 PNG 有大片白边、球体很小**：DSH 显示缩放下的已知 GeoLibre 3.15.0 捕获尺寸行为；实时面板显示正常，限制见 [docs/runtime-bundle.md](docs/runtime-bundle.md)。
- **Notebook 面板打不开 / 提示未构建**：内置运行时未构建可选的 JupyterLite 站点（需要 `jupyter lite` CLI），不影响地图、SQL、处理工具、导出与助手桥。

## 相关文档

- [docs/protocol/geolibre-workbench-v1.md](docs/protocol/geolibre-workbench-v1.md) – GWB v1.1 协议（工具、变更、票据、写者模式、交接与委派）
- [docs/runtime-bundle.md](docs/runtime-bundle.md) – 内置 GeoLibre 的构建、补丁、刷新与实机验证记录
- [docs/patches/](docs/patches) – 针对上游 v3.15.0 的 GeoLibre 补丁
- [docs/adr/](docs/adr) – 架构决策（iframe shell、独立 origin、Host 控制面、workbench 协议、原生助手写者锁）
- [docs/spikes/](docs/spikes) – M0–M3 过程笔记与验收证据；[docs/reviews/audit-2026-12-25.md](docs/reviews/audit-2026-12-25.md) – v0.0.6 审计
- [docs/evidence/](docs/evidence) – 导出的地图、数据、工程与实机截图
- [skills/geolibre-workbench/SKILL.md](skills/geolibre-workbench/SKILL.md) – 打包给会话的 GeoLibre 工作台技能

## 许可与致谢

- 本插件：MIT（[LICENSE](LICENSE)）。
- GeoLibre：MIT，Copyright (c) 2026 Qiusheng Wu（[runtime/LICENSE-GeoLibre.txt](runtime/LICENSE-GeoLibre.txt)）；第三方声明在 `runtime/geolibre/licenses/`。
- GeoLibre 源码：<https://github.com/opengeos/GeoLibre>；DeepSeek Harness：<https://github.com/deepseek-ai>。
- 与 GeoLibre、DeepSeek Harness 均无隶属关系；插件内置的运行时基于 GeoLibre 上游稳定版本并附有两个小型兼容补丁。

---

[English](README.en.md) · **简体中文**
