# ADR-0004 新增版本化 Workbench 协议（GWB）

- 状态：接受；M0 只立草案，未实现。
- 决策：在官方 embed v2 之外定义 `geolibre-workbench` 协议 v1；优先官方扩展或 GeoLibre 内置受信插件，二者共用同一协议。
- M0 结果：回环只用到官方 embed v2 的 `loadProject/listLayers/getViewport/getRenderer/exportImage`；GWB 的 `changes.*`、`query.run`、`render.capture`、`project.serialize`、`view.set/highlight.set`、`ai.*` 均未实现。协议 0.1 草案见 `docs/protocol/geolibre-workbench-v1.md`。
- M0 发现的规范事实：修订号（M2）与展示态解耦；embed 与 GWB 共享 `postMessage` 通道与来源校验，`sharing.embedOrigins` 的精确匹配规则不变。
