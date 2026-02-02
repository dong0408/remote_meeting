# WebRTC Video Call Project

## 简介 (Introduction)
这是一个基于 WebRTC 技术的实时视频通话全栈项目。项目实现了基本的点对点（P2P）视频通话功能，支持多端（PC、移动端）互通，并配置了 HTTPS 以支持局域网内的设备访问。

---

## 技术栈 (Tech Stack)

### 前端 (Frontend)
- **框架**: Vue 3 (Composition API)
- **语言**: TypeScript
- **构建工具**: Vite
- **状态管理**: Pinia (管理 WebRTC 连接状态、媒体流)
- **UI 组件库**: Element Plus
- **样式引擎**: UnoCSS (原子化 CSS)
- **通信协议**: Socket.io-client, WebRTC API (RTCPeerConnection, getUserMedia)

### 后端 (Backend)
- **运行环境**: Node.js
- **Web 框架**: Express
- **信令服务**: Socket.io (处理 SDP 交换、ICE 候选分发、房间管理)
- **安全协议**: HTTPS (使用 OpenSSL 自签名证书)

---

## 快速开始 (Quick Start)

### 1. 环境准备
确保本机已安装 Node.js (推荐 v18+)。

### 2. 生成证书 (HTTPS)
为了在局域网内使用摄像头权限，必须启用 HTTPS。我们在项目根目录预置了生成脚本（或手动生成）：

```bash
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -keyout certs/key.pem -out certs/cert.pem -days 365 -nodes -subj "/C=CN/ST=BeiJing/L=BeiJing/O=Dev/OU=Dev/CN=localhost"
```

### 3. 启动后端 (Signaling Server)
```bash
cd server
npm install
node index.js
```
> 服务将在 `https://0.0.0.0:3001` 启动。

### 4. 启动前端 (Client)
```bash
cd client
npm install
npm run dev
```
> 服务将在 `https://0.0.0.0:5173` 启动。

---

## 使用指南 (Usage)

1. **PC 端**: 浏览器打开 `https://localhost:5173`。
2. **移动端/同事**: 浏览器打开 `https://<你的局域网IP>:5173` (例如 `https://192.168.1.5:5173`)。
   - **注意**: 由于使用自签名证书，浏览器会提示“不安全”。请点击高级 -> 继续访问 (Proceed)。
3. **建立通话**:
   - 复制任意一端的 "Your ID"。
   -在另一端的输入框粘贴 ID，点击 **Call**。
   - 对方会自动接通（或点击 Answer）。
4. **功能**:
   - **切换视图**: 点击右下角小窗口，可切换主视图显示本地还是远端画面。
   - **挂断**: 点击 Hang Up 结束通话。

---

## 后期可升级优化点 (Future Improvements)

### 1. 基础体验优化
- **STUN/TURN 服务器**: 目前使用的是 Google 的公共 STUN 服务器。在复杂的网络环境（如对称型 NAT、企业防火墙）下可能无法连通。
  - *升级方案*: 部署 coturn 服务，搭建自己的 STUN/TURN 服务器。
- **房间机制**: 目前是基于 ID 的点对点呼叫。
  - *升级方案*: 实现类似 Google Meet 的“房间”概念，通过 URL 分享直接入会。

### 2. 多人会议 (Mesh / SFU / MCU)
- 目前仅支持 1v1。
- **Mesh 架构**: 简单的多人，客户端两两互连（适合 3-4 人）。
- **SFU 架构 (推荐)**: 引入 mediasoup 或 Janus 等流媒体服务器，由服务端转发流，降低客户端负载（适合中型会议）。

### 3. 功能增强
- **屏幕共享**: 利用 `getDisplayMedia` 实现桌面分享。
- **文字聊天/文件传输**:利用 WebRTC DataChannel 实现实时且私密的文件传输。
- **美颜/滤镜**: 结合 Canvas 或 WebGL 处理视频流。
- **录制功能**: 服务端录制或客户端 `MediaRecorder` 录制。

### 4. 生产环境部署
- **Nginx 反向代理**: 使用 Nginx 代理前端和 API，配置正式的 SSL 证书（Let's Encrypt）。
- **PM2 进程守护**: 使用 PM2 管理 Node.js 后端进程。
