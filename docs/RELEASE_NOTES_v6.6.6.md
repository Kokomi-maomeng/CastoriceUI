# CastoriceUI v6.6.6

## 中文

- 面板拒绝长度冲突或格式异常的 JSON 请求、外部 HTTPS 响应和管理接口响应。读取订阅、登录背景和协议统计时会拒绝截断的数据。
- 修复 Vite、minimatch 和两个 semver 分支的已知安全问题。开发与预览服务器只允许回环地址，命令行指定其他监听地址时会停止启动。
- 更新 CodeQL、构建工具、Python 依赖和浏览器测试环境。源码构建需要已修补的 Node.js 22、24 或 26，推荐使用 24.24.0 或同系列较新版本。
- 升级时保留面板设置和历史数据。系统和代理核心的安全更新需单独维护。请在 [发行页](https://github.com/Kokomi-maomeng/CastoriceUI/releases/tag/v6.6.6) 下载安装包及校验文件，按 [部署指南](https://github.com/Kokomi-maomeng/CastoriceUI/blob/v6.6.6/docs/DEPLOYMENT.md#5-install-or-upgrade) 升级。

## English

- The panel rejects ambiguous HTTP body lengths and transfer framing in JSON requests, public HTTPS downloads and management API responses. It discards incomplete upstream bodies when loading subscriptions, backgrounds and protocol statistics.
- Updated Vite, minimatch and both semver lines for security fixes. Development and preview servers enforce loopback binding even when command-line flags override the host.
- Updated CodeQL, build dependencies, Python packages and browser tooling. Use a patched Node.js 22, 24 or 26 release for source builds. Node.js 24.24.0 or a later 24.x patch is recommended.
- The upgrade preserves panel settings and history. Maintain system packages and proxy cores separately. Download the archive and checksums from the [release](https://github.com/Kokomi-maomeng/CastoriceUI/releases/tag/v6.6.6) and follow the [deployment guide](https://github.com/Kokomi-maomeng/CastoriceUI/blob/v6.6.6/docs/DEPLOYMENT.md#5-install-or-upgrade).
