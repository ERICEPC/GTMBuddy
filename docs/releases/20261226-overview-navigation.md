# 正式中台 · 访问概览首屏和业务导航

[访问概览](https://allfde.com/gtm/live/#overview?site=main&d=7&o=0) · [访客与账号](https://allfde.com/gtm/live/#audience?site=main&d=7&o=0) · [行为分析](https://allfde.com/gtm/live/#points?site=main&d=7&o=0) · [线索转化](https://allfde.com/gtm/live/#leads?site=main&d=7&o=0)

2026-12-26，北京时间。经使用者明确委托，Codex 在 baozeying 的授权工作区完成发布与验收，直接更新正式环境，未使用研发 02。官网汇总接口先行，实际运行 `8c4fd1d0f4e282deec1007e3e8d2f78a96d6ae3b`，见 [官网发布记录](https://github.com/ERICEPC/allfde/blob/main/eco_partnerships_allfde_buddy/docs/releases/20261226T095902Z-8c4fd1d0f4e282deec1007e3e8d2f78a96d6ae3b.md)。

## 两次页面切换

| 项目 | 首发 | 慢网补充 |
| --- | --- | --- |
| 切换复查完成 | 2026-12-26 18:07:19 | 2026-12-26 18:46:53 |
| 个人分支 | `codex/baozeying-gtm-first-paint` | `codex/baozeying-gtm-overview-trend` |
| 个人分支验收和 main 中选定的部署提交 | `82d42d71b07c19c701ff2a4802e443f0ab3260f0` | `aa50eea2a562cc98cbf1e30e65e310b6a758aed9` |
| 合入 main | [#6](https://github.com/ERICEPC/GTMBuddy/pull/6) · `2a75d771a77fb5ac88a8ade54716d985888eaacb` | [#7](https://github.com/ERICEPC/GTMBuddy/pull/7) · `0f190efd7c393ffffe4a6864d0d43239609083d4` |
| 运行脚本 | `live/dashboard-80812f68279a62e5a26b.js` | `live/dashboard-3b7c0a2115e654c3360d.js` |
| 清单 SHA-256 | `170413152d84e926d73d1dcf7967003bdceb5cf3d36e7ab963589e5b22815081` | `551f5622c28d1df821b21debe3b7e0ba614c2d1250e0f0ad4884b6d0a9d10ef7` |

首发的基础优化提交为 `010e4c507822526cc7f2fbb48ca8d6219a5af46b`。两次按已合入 main 的实际代码构建，用 `node deploy/build-live.cjs` 复现验收产物。材料管理入口、上传页、沙盒与权限未改。官网的原采集、历史库和经营数据继续沿用。无数据库迁移和写回。

- 按用户任务将 11 个业务入口归为四个。账号与密码并入用户账号的登录账号筛选。线索概览并入跟进列表的指标、产品排行与分布。保留旧页面地址、按旧名称搜索、导出和日期范围。
- 入口只内嵌固定汇总，页面和接口禁止共享缓存。版本化脚本按内容摘要缓存。今日、近 7 天及近 30 天可以先看数据、切换日期与趋势。慢网时概览提前请求，完整页面接手在途请求或已核实的版本。无变更只回应确认。版本过期、区间变化或数据保留范围调整时按需要重新取数。过大的明细仍可回退到游标分页。
- 两次均只调整 `/etc/nginx/snippets/allfde-gtmbuddy.conf` 中台片段。首发增加只读汇总的压缩、入口 HTML 的汇总引用、缓存及对应脚本摘要。第二次更新允许的脚本摘要，保留上版指纹脚本供切换中的浏览器完成加载。`nginx -t` 通过后重载，别名、站点和官网服务保持原配置。

## 验收结果

1. 最终代码通过中台 32 项单元和 25 项浏览器及跨仓用例。官网 54 项单元及 3 项浏览器用例通过。另查 320、390、1440 像素宽度，覆盖首屏和加载后的视图。
2. 正式域名 `/gtm/`、`/gtm/live/` 及 `/gtm/live/index.html` 通过。核验 HTML、压缩、内容摘要、缓存头、材料页和配套脚本。检查四个入口、日期切换、线索展开、账号筛选，旧 `#accounts` 和 `#pipeline` 保留原查看范围。
3. 正式浏览器五次观测，首次内容绘制 1.13 至 2.20 秒，中位数 1.89 秒。完整概览脚本就绪中位数 2.13 秒，首次更新完成中位数 2.85 秒。第一次打开此脚本时，趋势和汇总 1.89 秒可见，完整概览 11.70 秒，首次更新 11.76 秒。结果包含网络波动，刷新间隔不等于响应时限。
4. 只读比对原库、原始接口、新概览和浏览器指标。五个区间、11 个视图的对照及 48 组范围计算通过。生产无变化响应和本地迟到、重试、跨日、错序、切换、断线、版本丢失都已验证。使用等量合成事件，在两个隔离的内存库分别验证增量和全量路径。增补 17 行和 47 行时，概览分别只解码 17 行和 47 行，七个视图均相符。未人为增加登录、访问或线索。

## 上线后复查

18:47 至 18:48 正式入口、接口和浏览器核对通过。19:05 后验收端出现连接超时，随后使用者也确认其他网络打不开官网。再次核查时，官网跳转、HTTPS 和 SSH 均在返回业务数据前超时。中台显示连接中断，保留最后已确认的数据。上述性能结果仅覆盖成功加载的样本。

另在隔离环境连续追加 80 次，3,200 次无变化校验均未重新解码事件明细。该实验只验证报表的读取行为，无法确定主机连接超时的原因。排查时先核对主机状态和网关、官网健康情况，保留日志及新增数据。

## 发布位置

| 目录 | 当前正式版 | 上一个可独立使用的版本 | 本轮优化前 |
| --- | --- | --- | --- |
| `/srv/gtmbuddy/current` | `/srv/gtmbuddy/releases/20261226T104650Z-aa50eea2a562cc98cbf1e30e65e310b6a758aed9` | `/srv/gtmbuddy/releases/20261226T100717Z-82d42d71b07c19c701ff2a4802e443f0ab3260f0` | `/srv/gtmbuddy/releases/20261226T090226Z-28efa1f076f561ada81c7c1dcf1ad0676792c32a` |
| `/srv/gtmbuddy/live` | `/srv/gtmbuddy/releases/20261226T104650Z-aa50eea2a562cc98cbf1e30e65e310b6a758aed9-live` | `/srv/gtmbuddy/releases/20261226T100717Z-82d42d71b07c19c701ff2a4802e443f0ab3260f0-live` | `/srv/gtmbuddy/releases/20261226T090226Z-28efa1f076f561ada81c7c1dcf1ad0676792c32a-live` |
| 版本号 | `aa50eea2a562cc98cbf1e30e65e310b6a758aed9` | `82d42d71b07c19c701ff2a4802e443f0ab3260f0` | `28efa1f076f561ada81c7c1dcf1ad0676792c32a` |

- 慢网补充前的片段为 `/srv/gtmbuddy/releases/20261226T104650Z-aa50eea2a562cc98cbf1e30e65e310b6a758aed9-config/before.conf`。
- 本轮优化前的片段为 `/srv/gtmbuddy/releases/20261226T100717Z-82d42d71b07c19c701ff2a4802e443f0ab3260f0-config/before.conf`。
- 本轮最终片段的 SHA-256 为 `9258a50167bd79a55e4ce86eb0b745b9a9338c012060eef54a2ca658934635d4`。

## 回退核对

持有发布锁后核对 `current`、`live` 的实际目标、`REVISION`、网关片段摘要和官网 `RELEASE_COMMIT`，确认无更新版本。仅回退最近一次时，恢复“上一个可独立使用的版本”和慢网补充前的片段。撤回本轮功能时，恢复“本轮优化前”的两个目录及对应片段，再按需回退官网。原子替换两条软链接，验证配置后重新加载 Nginx，再检查正式入口、两套材料路径、接口和官网健康状态。不得回滚生产数据。
