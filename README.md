<div align="center">

<img src="assets/repository-cover.webp" width="100%" alt="RailMate · 12306 抢票助手：查车次、选席别、盯余票" />

# RailMate · 12306 抢票助手

**在一个浏览器页面里查车次、选席别、盯余票。**

<a href="https://github.com/ZhangLiang-cn/12306assistant/raw/refs/heads/main/downloads/RailMate-4.3.2.zip"><img src="assets/download-button.svg" width="330" alt="一键下载完整版 RailMate 4.3.2 ZIP" /></a>

[下载完整版 ZIP](https://github.com/ZhangLiang-cn/12306assistant/raw/refs/heads/main/downloads/RailMate-4.3.2.zip) · 免费 · 无需编译 · 解压后安装

**安装要求：必须使用 Google Chrome（谷歌浏览器），其他浏览器不兼容。** [前往 Chrome 官网下载](https://www.google.com/chrome/)

[**查看操作手册（PDF）**](docs/RailMate-4.3.2-Windows-Guide.pdf) · [下载 PDF](https://github.com/ZhangLiang-cn/12306assistant/raw/refs/heads/main/docs/RailMate-4.3.2-Windows-Guide.pdf) · Windows · v4.3.2

![License](https://img.shields.io/badge/License-MIT-blue)
![Version](https://img.shields.io/badge/版本-v4.3.2-245f8e)
![Extension](https://img.shields.io/badge/Extension-Manifest%20V3-327a98)
![Payment](https://img.shields.io/badge/Payment-手动付款-4f7469)

[快速上手](#快速上手) · [核心功能](#核心功能) · [界面截图](#界面截图) · [问题反馈](https://github.com/ZhangLiang-cn/12306assistant/issues) · [项目官网](https://www.aibotcn.com/)

</div>

---

RailMate 是 **AIBOTCN 独立开发**的浏览器扩展，不是铁路 12306 官方产品。扩展在现有官网会话中辅助选择车次、乘车人和席别。默认由你在官网提交；支付始终由你在官网完成。

## 核心功能

| 功能 | 怎么用 |
| :--- | :--- |
| **车站与日期** | 用中文、拼音或首字母选站；可选发车时段、单程/往返和普通/学生票。往返两程独立选择、监控和付款。 |
| **车次与席别筛选** | 按车种、车组和席别筛选，分页看列表；筛选显示的席别和实际接受的购买席别分开设置。 |
| **预售期外预览** | 可查看目标日期的可用时刻或带日期标记的参考班次。预览不是余票；进入购票流程前仍需重新核对目标日期。 |
| **余票监控** | 按勾选车次和可接受席别检查余票，支持开售等待、状态显示和一键停止。 |
| **官网选票与候补** | 默认协助选票后由你提交。自动提交、无票转候补都需主动启用；遇到验证或信息不符，到官网处理。 |
| **支付提醒** | 进入官网支付页后提醒，可手动停止响铃；不自动付款。支持浅色、深色主题。 |

## 界面截图

以下是原版界面在 Chromium 中的**离线实渲染截图**。线路、余票、价格、账号状态及乘车人均为演示数据，不是实时查询、订单或成交记录。

| 浅色工作台 | 深色工作台 |
| :---: | :---: |
| [<img src="docs/screenshots/workspace-light.webp" alt="浅色工作台：车次查询、监控设置、席别与提醒" width="100%">](docs/screenshots/workspace-light.webp) | [<img src="docs/screenshots/workspace-dark.webp" alt="深色工作台：车次查询、监控设置、席别与提醒" width="100%">](docs/screenshots/workspace-dark.webp) |

## 快速上手

**安装和登录 12306 都要在同一个 Chrome 用户配置中完成。**

第一次用？[Windows 操作手册（5 页）](docs/RailMate-4.3.2-Windows-Guide.pdf)包含解压安装、官网登录、车次与席别选择、余票监控、手动付款，以及常见问题和更新卸载。

1. 点击上方 **一键下载完整版**，或[直接下载 RailMate 4.3.2 ZIP](https://github.com/ZhangLiang-cn/12306assistant/raw/refs/heads/main/downloads/RailMate-4.3.2.zip)，下载后选择「全部解压」。
2. 在 Google Chrome 地址栏输入 `chrome://extensions/`，按回车打开扩展管理页。
3. 打开 **开发者模式 → 加载已解压的扩展程序**，选择仓库内的 [`RailMate`](RailMate/) 文件夹，而不是 ZIP 本身。要选的是打开后能直接看到 `manifest.json` 的文件夹。
4. 点击扩展图标打开工作台。先在 [铁路 12306 官网](https://www.12306.cn/)登录，再返回助手同步账号。扩展未在 Chrome 网上应用店分发，请按以上步骤手动安装。

```text
选路线和日期 → 查询车次 → 勾选车次、乘车人和席别 → 开始监控 → 在官网核对并付款
```

## 权限、数据与使用边界

- 扩展声明 `scripting` 权限，网页访问权限限于 `www.12306.cn` 和 `kyfw.12306.cn`。登录在官网完成；助手不提供收集或保存账号密码的表单。
- 当前代码读取官网会话状态与所需乘车人信息用于对应操作。浅深主题、动画开关用于本地界面偏好。对外反馈请务必去掉姓名、证件、订单号及账号信息。
- 自动提交会按官网实时票价发送订单请求。候补可能涉及预付款和兑现截止时间，使用前请核对。停止监控不会撤销已发出的请求。状态不明确时先查官网订单，不要重复提交。
- 不要把设置值当实际查询速度。请按平台规则使用合理频率，遇到限流、验证码或风控提示时停止并回官网，不连续重试。票量、车次及结果以官网为准，不承诺抢票成功。
- 本仓库发布检查覆盖界面、筛选交互和扩展文件结构，不包含真实下单、候补提交或支付测试。

## 源码结构

```text
RailMate/
├── manifest.json            # Manifest V3 与权限
├── worker.js                # 扩展按钮与工作台标签页
├── desk.html / desk.js      # 工作台、筛选、监控与提醒
├── bridge.js / schedule.js  # 与官网交互、开售时间
└── compute.js               # 本地车次处理
docs/screenshots/            # 标注离线演示的浅色与深色截图
```

## AIBOT · 研发与探索

[文档中心](https://github.com/ZhangLiang-cn/AIBOT-Document-Center) · [AIBOT Agent](https://github.com/ZhangLiang-cn/aibot-agent) · [ACX 平台](https://github.com/ZhangLiang-cn/acx-platform) · [全部项目](https://github.com/ZhangLiang-cn?tab=repositories)

## 参与项目

[贡献指南](CONTRIBUTING.md) · [社区行为准则](CODE_OF_CONDUCT.md) · [安全策略](SECURITY.md) · [无障碍访问](ACCESSIBILITY.md) · [问题反馈](https://github.com/ZhangLiang-cn/12306assistant/issues/new/choose)

## 联系与版权

| 渠道 | 信息 |
| :--- | :--- |
| 维护 | AIBOTCN · 张亮 |
| 技术交流 | [lightzhangpro@gmail.com](mailto:lightzhangpro@gmail.com) |
| 项目官网 | [AIBOTCN](https://www.aibotcn.com/) |
| 问题反馈 | [GitHub Issues](https://github.com/ZhangLiang-cn/12306assistant/issues)，附版本和脱敏复现步骤。 |

**© 2026 AIBOTCN / 张亮。** 项目原创代码及有权授权的配套文档采用 [MIT License](LICENSE)，免费获取，允许修改与商用，须保留版权及许可声明。第三方商标、名称、素材及数据不因本许可获得额外授权，详见 [第三方权利说明](THIRD_PARTY_NOTICES.md)。铁路 12306 的名称仅用于说明兼容对象，本项目无官方隶属、合作或背书关系。

---

<div align="center"><strong>AIBOT · 研发与探索</strong></div>
