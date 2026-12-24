# ADR-0001 外层 React，只有地图是 iframe

- 状态：接受（M0 已实证）
- 决策：右侧栏 tab 正文是 DSH React 外壳，单个 iframe 承载 GeoLibre。
- M0 证据：`sidebarRightTabs` + `slots` 注册的 tab 能在右侧栏打开，iframe 内 GeoLibre 完整渲染；页面来源 `dsh-app://app` 需列入 `frame-ancestors`。
- 未完成：主题 / locale 同步、键盘与焦点、spec 中“工具结果卡片”的呈现方式。
- 注意：这是对 DSH 插件页面优先 React 指引的有意例外；理由与备选见开发计划 2.4。
