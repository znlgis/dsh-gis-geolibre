# ADR-0002 GeoLibre 从独立 origin 提供

- 状态：接受，并按 M0 实测**修订**。
- 原决策：GeoLibre 由插件自有 `127.0.0.1` loopback HTTP 服务提供；`sharing.embedOrigins` 只写本次 DSH GUI 的精确 HTTP origin。
- M0 实测：DSH Desktop 的页面来源是 `dsh-app://app`，不是 HTTP 地址；原 embed 白名单只接受 http(s)/`*`，导致 `ready` 永不触发。
- 修订（经用户批准方案 A）：精确放行 `dsh-app://app`，不放开通配；`frame-ancestors` 同时列 `dsh-app://app` 与当前 DSH HTTP origin；`dshOrigin` 由 `ctx.webServer.protocol/port` 推导。GeoLibre 侧补丁见 `docs/patches/geolibre-0001-embed-origin-dsh-desktop.patch`。
- 后果：GeoLibre 上游化时需带此兼容补丁；HTTP Web GUI 也同时可用（白名单同时包含 http origin）。
