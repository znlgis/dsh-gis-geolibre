# ADR-0003 控制面在 Host，数据面在浏览器

- 状态：接受（M0 通道已实证）。
- 决策：DSH 工具 → Host 的 GeoLibre 服务 → 已连接的工作台 tab → postMessage → GeoLibre；tab 关闭即离线。
- M0 证据：
  - `ctx.webServer.register` 的 `auth:'required'` 路由对 DSH Desktop 页面同文档相对 fetch/EventSource 可达（`/geolibre-m0/config`、`/geolibre-m0/events`、`/geolibre-m0/ack`）。
  - 工具上下文 `exec.agent.id` 可用作 `sessionId` 绑定。
  - 关闭 tab 后探针立即返回 `E_NOT_CONNECTED`。
  - 反例：在 HTTP 路由放 relay 页面给 `dsh-app` 页面当 iframe 会被信任栅栏 403 拒绝，不能作为方案。
- 未验证：断线重连、双会话隔离、Host 重启清实例。
