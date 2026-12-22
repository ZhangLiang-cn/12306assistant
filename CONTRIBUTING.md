# 贡献指南

感谢参与 RailMate（12306 抢票助手）的维护。本项目使用原生 HTML、CSS、JavaScript 和 Chrome Manifest V3。

## 开始工作

1. 阅读 [README](README.md) 和 [Windows 操作手册](docs/RailMate-4.3.2-Windows-Guide.pdf)，确认问题环境为 Google Chrome。
2. 普通问题先查 [Issues](https://github.com/ZhangLiang-cn/12306assistant/issues)，按模板提交。安全问题请按 [安全策略](SECURITY.md) 私下报告。
3. Fork 仓库，创建清晰命名的分支（如 `fix/station-picker`），保持修改范围聚焦。
4. 在 Chrome 打开 `chrome://extensions/`，启用开发者模式，加载含 `manifest.json` 的 `RailMate/` 目录。修改后重新加载扩展和工作台。
5. 使用虚构乘车人、车次与余票数据，在测试环境检查改动；不要提交真实购票订单、支付、候补请求或抓取账户凭据作为测试。
6. 提交 PR，写明原因、影响、验证方式、已知限制；界面改动附脱敏截图。

## 代码与验收

- 保持 Manifest V3 和现有文件结构，避免无必要的权限、依赖和格式化改动。
- 界面变化检查浅色/深色主题、不同窗口宽度、键盘焦点、错误及空状态。
- 涉及查询和监控时检查重复请求、取消、错误处理、登录状态及网络故障；遵守官方服务规则与合理频率，不绕过验证码、身份校验或限流。
- 保持真实的用户确认与官网付款边界。不把模拟测试当作真实下单证明。
- 不提交账号密码、Cookie、API Key、姓名、证件号、手机号、订单号或含个人信息的截图/日志。
- 行为和安装方式改变时同步 README 与手册；发布版本、安装包和源码应相符。

通过 PR 提交的原创修改按项目 [MIT 许可证](LICENSE) 授权；请确保有权提交，并保留第三方授权及版权声明。参与交流遵守 [社区行为准则](CODE_OF_CONDUCT.md)。
