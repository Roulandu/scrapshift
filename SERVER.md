# 拆机狂潮 6.0 战斗预览版 · 好友联机

## 局域网开房

1. 主机需要 Node.js，已在 24.18.0 测试。解压服务包，保留同级的 dist 目录和 server.cjs。Windows 双击 Start-Server.cmd，其他系统在解压目录运行 `node server.cjs`。服务包不需要 npm install。启动脚本只启动服务，不会自动打开浏览器。
2. 主机在浏览器打开 http://127.0.0.1:5180/ ，选「多人联机」→「创建好友房间」。选择地图和模式，点「复制邀请链接」。朋友只需用电脑浏览器打开链接、输入代号、加入房间。也可先打开相同的服务地址，再输入六位房间码。地址栏中的 127.0.0.1 只指向各自电脑，分享时应使用房间给出的局域网链接。
3. 点击 AI 空位可换队。四种对抗模式最多 6 人，巨像围猎最多 3 名玩家合作。切到围猎前请先让红队真人换到蓝队。房主按「开始对战」，AI 会自动填满空位。开局后也能按 Esc 复制邀请链接。中途接管 AI 会沿用它当前的装备和血量，下一次重生使用自己的工坊配置。
4. 联机时 Esc 不会暂停全场。停止发送操作约 2.5 秒后 AI 接管。连接断开立即补位，原席位保留 18 秒，可在原标签页刷新重连。主动离开会释放席位。房主退出后由在线队员接手，结算后可重组房间。服务关闭后房间消失，工坊存档留在各自浏览器。不同站点之间可以手动导入或导出档案。

## 连接排查

- 若先前已启动服务，再启动会提示 EADDRINUSE。访问 http://127.0.0.1:5180/health 可检查协议号 9。5.0 与 6.0 预览一、预览二、预览三客户端与此服务不兼容，请通过同一主机提供的网页游玩。要关闭自己启动的服务，请在它的终端按 Ctrl+C。
- 朋友需能访问主机的 TCP 5180。检查是否同一网络、访客 Wi-Fi 是否隔离设备，以及系统是否允许 Node 在受信任的专用网络接受连接。无需关闭防火墙。局域网普通 HTTP 上若浏览器限制剪贴板，可选中链接手动复制。推荐使用默认 WebGL 2。
- 多网卡、VPN 或自定义端口时请核对邀请链接。在 PowerShell 中先设置 `$env:PUBLIC_URL="http://主机局域网地址:5180"` 再运行服务。默认 HOST 为 0.0.0.0，PORT 为 5180。设置 HOST=127.0.0.1 可限制为本机访问。

## 异地游玩

服务包未绑定公网域名。普通局域网地址无法跨互联网访问。可将服务包放到双方都能访问的主机，在站点根目录用反向代理提供 HTTPS。把 PUBLIC_URL 指向对外的完整来源（例如 https://game.example.com，不带路径和末尾斜线）。代理需要转发原始 Host，支持 /match 上的 WebSocket Upgrade 和长连接。TLS 在代理处终止，同一进程同时提供游戏页面与房间服务。使用代理时，后端可绑定 127.0.0.1。只上传 dist 无法提供联机。

房间码用于好友邀请，拿到链接的人都可以尝试加入。没有账号、云存档或跨进程房间迁移。请只分享给信任的人。公开运营前还需要访问控制、限流、容量与安全评估。单文件 SCRAPSHIFT.html 为独立的离线单人版。

## Quick start

Extract the server bundle, keep dist next to server.cjs, and run `node server.cjs` with Node.js 24, or use Start-Server.cmd on Windows. Open http://127.0.0.1:5180/ and choose EN → Multiplayer → Create private room. Share the invitation link with friends on your network. Click an AI slot to switch sides, then start the match. A reachable host with HTTPS and WebSocket forwarding on /match is needed to play across the internet. Set PUBLIC_URL to its public origin. Rooms are in memory and close on shutdown.
