# 灵讯群 · 交互界面作品集

《我在修真世界卖假药》的宗门群聊 Part，重点展示移动端群聊产品界面、信息架构、状态管理和本地/静态运行边界。

> 当前为正式公开前的本地候选版本。公开仓库、GitHub Pages 在线体验和原画质录屏入口，会在录屏完成并通过画面级隐私审计后一起发布，避免提前留下失效链接。

## 已完成范围

- 响应式群聊主界面，以及群资料、成员目录、事件记录、聊天记录搜索等多页面交互。
- 设置页、角色记忆编辑和浏览器本地持久化。
- GitHub Pages 作品集展示模式：固定占位消息呈现完整视觉状态，不调用模型或聊天接口。
- 本地 Node mock 服务：零配置体验前后端通信边界。
- 可选 Claude CLI 适配层：保留真实模型接入源码，但不附带任何账号、密钥或私人配置。

本仓库只展示已经整理完成的灵讯群部分，不包含同一游戏中尚未公开的其他玩法源码。

## 三种运行边界

### GitHub Pages 展示模式

Pages 使用固定占位对话（showcase），浏览器不会请求 `/v1/messages`。聊天发送、重试、模型、力度、补刀、定时和调试类控件会被禁用；群资料、成员、事件、搜索、设置和记忆编辑仍可交互。

页面会明确披露占位内容，不把它包装成实时 AI 回复。

### 本地 mock

需要 Node.js 20 或更高版本。仓库没有第三方 npm 运行依赖：

```powershell
npm start
```

然后打开 `http://127.0.0.1:8787`。默认 mock 无需账号、密钥或环境文件，适合检查完整的前后端请求流程。

### 可选 Claude CLI

已在本机登录 Claude CLI 时，可以通过 `XZ_MODE=claude` 显式启用真实适配层。PowerShell 示例：

```powershell
$env:XZ_MODE='claude'
npm start
```

仓库不会读取或保存凭据；启动子进程前还会移除继承环境中的 Anthropic 认证变量。此模式只面向本地开发，不会部署到 GitHub Pages。

## 公开提示词

[`prompts/prompts.public.mjs`](prompts/prompts.public.mjs) 是本项目正式采用的公开版提示词，不是为了仓库临时缩减的示例。文件中的 `mockLines` 仅供本地 mock 服务返回预设文本；Pages 展示使用独立的固定占位消息。

## 本地检查

```powershell
npm test
npm run build:pages
npm run preview:pages
```

构建产物位于忽略提交的 `dist/`。静态预览默认地址为 `http://127.0.0.1:4173`。

发布审计会检查：

- 私人路径、网络地址、凭据形态和内部文档名；
- 环境文件、日志、缓存、构建产物和未批准的大文件；
- HTML、manifest、README 的本地引用；
- 原创 PNG 素材闭包和第三方说明；
- Pages 构建是否意外携带本地后端或未批准文件。

## 目录

```text
assets/                    页面实际使用的原创视觉素材
prompts/prompts.public.mjs 正式公开提示词
src/                       Pages 展示运行时与固定占位数据
scripts/                   Pages 构建和本地静态预览
tests/                     行为、引用与发布脱敏审计
index.html                 单页交互界面
server.mjs                 本地 mock / Claude CLI 后端
```

录屏交付后才会加入完整的 `docs/` 视频包；原片保留原画质，不做强制压缩。

## 字体、素材与版权

页面会从 Google Fonts 请求 Ma Shan Zheng、Noto Sans SC 和 Noto Serif SC；离线或请求失败时会回退到系统中文字体。详情见[第三方说明](THIRD_PARTY_NOTICES.md)。

仓库内 PNG 视觉素材均为作者原创，保持原始文件质量。代码与素材仅为求职作品集公开展示；除适用法律允许的情形外，不授予开源许可，也不授予复制、修改、再发布或商业使用权。All rights reserved.
