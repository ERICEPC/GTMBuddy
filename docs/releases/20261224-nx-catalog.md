# 2026-12-24 · N+X 材料版本清单首批发布

本次从 ERICEPC/GTMBuddy 的 40d55fd4cdaa6f9ee5383da402bb5353f0af487a 更新正式中台。按本次发布指令跳过研发 02。只改材料页和对应的 Nginx 脚本摘要，保留原后台、统计和素材访问权限。未开通线上文件写入、审批、生效及外部同步。

## 清单数据

- 截止北京时间 2026-12-24。使用官网 025d93de5c0715ce9bea277cf20b4945fafecb97 上线的 27 案基线。正式官网运行 f4828dc72de3bb9c804c91cf1936f77a17c30f51，核对 case-materials.nx27.json 的 SHA-256 为 e6ed848f0100cf8dc48fbedaa20fdce3fc80c7433cbd86e4bb98ab4e61c644fd。
- 27 案 108 个位置，现版 100 件，6 个空缺，2 个已撤下。独立版号 61 件，官网生效日 66 件。缺证据的保留待核。来源记录不证明旧版曾经上线。文件上传和审核仍是当前页面的演示，刷新后清空。
- 材料页内嵌一次性只读快照，范围是公开案例与版本、日期和状态。后续官网发布后需要同步刷新快照。替换 NX_PUBLIC_START 与 NX_PUBLIC_END 之间的数据时须按 JSON 序列化并转义小于号，同时更新两个 Nginx 模板的材料脚本摘要。保留沙盒与 frame-ancestors 限制。

## 核验和恢复

在仓库根目录运行 `node --test tests/*.test.cjs`。有 Playwright 和 Chrome 时另运行 `node --test tests/nx-catalog.browser.cjs`。正式入口为 [N+X 材料管理](https://allfde.com/gtm/live/#nx-materials?site=main&d=7&o=0)。选择 01 的 PDF 查看 v1.7、来源记录和日期，再切换其他三项。复查 22 号截图、31 号撤下、32 号已收录，验证演示更新不会覆盖官网状态。

发布人持有 GTMBuddy 发布锁时核实旧目录、配置及文件摘要。先让两份 Nginx 配置兼容新旧脚本摘要，通过 nginx -t 并重载，切换 live 和 current，再收回旧脚本摘要。以 current/REVISION 为准，记录 PREVIOUS_LIVE_RELEASE、PREVIOUS_RELEASE 和两份配置备份。恢复前核对当前 SHA，在锁内临时允许两个已核脚本摘要，恢复两条旧软链和原配置后复验。无需重启官网或迁移数据库。
