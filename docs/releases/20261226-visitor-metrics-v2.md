# GTMBuddy 统计口径 V2 正式发布记录

2026-12-26 · 北京时间 · ERICEPC/GTMBuddy

[访问概览](https://allfde.com/gtm/live/#overview?site=main&d=7&o=0) · [访客与时长](https://allfde.com/gtm/live/#audience?site=main&d=7&o=0) · [埋点行为分析](https://allfde.com/gtm/live/#points?site=main&d=7&o=0)

## 体验与范围

在访问概览点“浏览器 UV”旁的 ⓘ 看去重口径，点数字查看每个浏览器一行的明细。“平均活跃时长”会说明计时覆盖和历史局限。“埋点行为分析”可切换按按钮或按页面，检查分子、分母、未匹配点击和事件明细。没有分母时显示横线。

本次按发布人的明确指令跳过研发 02，直接发布正式中台。由 Codex 在 baozeying 的授权工作区执行发布与验收。只更新 GTMBuddy 报表、交互、导出与相关传输配置。官网应用及采集服务仍在 `b847e8b4f00d359e8a3e3abbbe480b6d3e8db43b`，无数据库迁移、历史数据回写、材料切换或权限调整。主线上其他尚未发布的材料功能保留在仓库内。

**本次验收显示“报表 V2 · 采集 V1”。** 旧记录可按浏览器汇总、裁切和合并重叠计时、重新匹配曝光及点击。未采集的 5 秒持续浏览显示“—”。旧记录缺少的焦点、身份和认证回访无法补齐。鼠标移动、自动滚动等仍可能延长旧版计时。官网采集与接收改动见 [官网 PR #9](https://github.com/ERICEPC/allfde/pull/9)，本次未发布。

## 发布来源与验收

|北京时间|发布与验收提交，均已核实在 main 历史中|个人分支整合提交与主线|
|---|---|---|
|15:13:59|统计口径及气泡 `0e7a66db0adf982b99e9e6e5ec4513e775a70451`|[PR #3](https://github.com/ERICEPC/GTMBuddy/pull/3) · `e12a03fa7b383e64a5f6ae7fe63b7237950c1a69` 合入 `a4032abb0d5fbcd6eb4754d5cb5998ccdcc9631d`|
|15:33:25|慢网同步和首屏修正 `40e7d0e009f099c2b97fab0da5341e6d461bb68a`|[PR #4](https://github.com/ERICEPC/GTMBuddy/pull/4) · `c9ae89361ec1a2aa72ba3446e4b9d36cc8323cda` 合入 `11acf147eff47fecbfd89f04846ce234ba085091`|

- 首次发布前通过 22 项逻辑和 3 项浏览器测试。公网验收发现首批响应在慢网络下超过旧的 4.5 秒上限，反复中止。后续改为连续 30 秒未收到数据才中止，重试从已完成的批次继续。首次读取期间可查看气泡，汇总未完成时禁用报表导出。
- 最终正式提交通过 26 项逻辑及 5 项浏览器测试，主线整合版本通过 30 项逻辑及 7 项浏览器测试。无失败、无跳过。覆盖新旧采集、日期裁切、触屏、键盘、气泡、明细、导出、慢网、断线重复、资料和权限回归。测试数据隔离，未在正式环境创建测试客户、登录、表单或跟进记录。
- 首页将原有两张 PNG 移至首次报表完成后按需加载。逐字节核对原图及拆出的脚本。仅 GTM 的事件读取路径启用 JSON 压缩，报表脚本和样式也启用压缩。原代理、日志、CSP 和材料路径均已核对。备份后执行配置校验，平滑重载 Nginx，并核验首批响应能解压为正式环境数据。
- [正式入口](https://allfde.com/gtm/) 跳转正常。外网 25 个入口和静态资源均返回 200，类型和解压后 SHA-256 均与部署提交一致。Chrome 已同步全部批次，气泡可在同步前后打开，概览、访客明细及独立汇总对齐。按按钮和按页面复核全部可见行的匹配访客与曝光访客比例，无分母显示横线。实测周期和本机筛选可切换，已恢复为近 7 天全部访客。390 像素下时长说明从底部展开，无横向溢出。导出用合成数据验收，避免下载正式访客记录。

## 目录、配置与回退

|版本|live|current|
|---|---|---|
|本次最终版本|`/srv/gtmbuddy/releases/20261226T073323Z-40e7d0e009f099c2b97fab0da5341e6d461bb68a-live`|`/srv/gtmbuddy/releases/20261226T073323Z-40e7d0e009f099c2b97fab0da5341e6d461bb68a`|
|修正前，已含统计 V2|`/srv/gtmbuddy/releases/20261226T071357Z-0e7a66db0adf982b99e9e6e5ec4513e775a70451-live`|`/srv/gtmbuddy/releases/20261226T071357Z-0e7a66db0adf982b99e9e6e5ec4513e775a70451`|
|两次发布前的原版|`/srv/gtmbuddy/releases/837ec0bb747c9601d848c97cceebb1ecdd5ceb3a-live`|`/srv/gtmbuddy/releases/837ec0bb747c9601d848c97cceebb1ecdd5ceb3a`|

- GTM 配置文件为 `/etc/nginx/snippets/allfde-gtmbuddy.conf`，改前摘要 `02ec8cdb58b15961c6cbc1decb748beaf1303bdfeeeed7f343ea6c9dffa727d9`，改后摘要 `cd01ef6c30e233951c45c8eac126166d89fb249cd54273f2b372f89c6da182de`。备份在 `/srv/gtmbuddy/releases/20261226T073323Z-40e7d0e009f099c2b97fab0da5341e6d461bb68a-config/before.conf`，同目录的 `after.conf` 保存本次配置。
- 发布人持有 `/srv/gtmbuddy/.release.lock` 后，核对当前 `REVISION`、两条实际软链及配置摘要。若已有后续部署，先对照最新记录。只撤回慢网修正时选第二行，完整撤回本次需求时选第三行。对照 `PREVIOUS_RELEASE` 和 `PREVIOUS_LIVE_RELEASE`，将 `current` 和 `live` 原子切回目标。恢复已核对摘要的配置备份，执行 `nginx -t` 并平滑重载。再次核对入口、脚本和事件读取。保留业务数据和发布目录，官网应用无需重启。
