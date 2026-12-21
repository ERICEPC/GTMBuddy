/* 官网的版面内容：导航、首页各区块、资源市场、合作模式、小浣熊企服版入口。口径同 content.js（平台统一称为 Agent OS）。
 * 图片来自成果分支已有素材（公司介绍、平台介绍、解决方案手册），界面截图均为设计原型 · 演示数据。 */
(function (root) {
  const C = root.ALLFDE;
  C.brand.os = '企业级 Agent OS';
  C.nav = [
    { id: 'home', label: '首页', path: '/home' },
    { id: 'buddies', label: '四款小浣熊', path: '/buddies' },
    { id: 'platform', label: 'Agent OS', path: '/platform' },
    { id: 'solutions', label: '行业与场景', path: '/solutions' },
    { id: 'pricing', label: '商业模式', path: '/pricing' },
    { id: 'partners', label: '合作伙伴', path: '/partners' }
  ];


  C.web = {
    hero: {
      pill: ['新', '小浣熊企服版：一个 Agent OS，四款小浣熊，更多行业应用'],
      lead: '四款小浣熊面向销售、项目、客服和营销团队。Agent OS 提供统一的账号、记忆、知识和资源入口，集中管理模型权限，支持智能体应用的开发、运营与迭代。'
    },
    get proof() { return [['2014', '商汤成立'], ['数千家', '服务的企业客户'], ['约 80,000P', '全部算力节点合计'], ['10 万亿+', '日均 Token 调用'], [String(root.SOLUTIONS.length), '行业和场景智能体解决方案包']]; },
    problems: [
      { e: '002-office', t: '个人工具与企业账号', d: '独立使用的 AI 工具难以统一管理，个人经验也不易复用。', fix: '个人智能体关联企业账号，用量和成果可查询。' },
      { e: '003-teamwork', t: '多智能体任务分工与协作', d: '复杂业务通常涉及多个步骤和不同岗位的分工。', fix: '指挥官分派，专家团队执行，关键步骤由人确认。' },
      { e: '028-planning', t: '业务目标、项目与任务管理', d: '智能体任务与业务目标关联，便于汇总进度。', fix: '项目记录包括目标、任务及智能体执行进度。' },
      { e: '031-archive', t: '团队经验与工作记忆', d: '工作要求与业务经验分散时，人员交接较难。', fix: '统一记忆经确认后更新，支持版本回退。' },
      { e: '084-library', t: '业务资料与回答出处', d: '企业资料分散时，智能体回答的依据较难核对。', fix: '知识库按权限检索，回答可附出处。' },
      { e: '040-security', t: '权限、Key 与模型用量', d: '不同应用分别维护账号和 Key 时，费用归属较难核对。', fix: '统一身份管理权限，Nexus 按人员与任务计量。' }
    ],
    analogy: [
      ['电脑操作系统', 'Agent OS 里对应的'],
      ['程序和进程', '智能体：个人智能体、专家团队、四款小浣熊', '长任务可等待、可恢复'],
      ['用户与权限', '统一身份：一次登录，一处停、处处停', '智能体也登记，有主人、有部门'],
      ['文件系统', '统一记忆与知识库：确认后生效，带出处', '按租户、部门、本人分层'],
      ['驱动程序', 'Nexus：模型、计算、存储、数据库的监管控', '每次调用先预留、后结算'],
      ['任务管理器', '管理控制台：用量、告警、审计、回放', '平台管理员只看资源，不看业务'],
      ['应用商店', '资源市场：样板间、技能、MCP 插件与开发 SDK，复刻后再改', '行业和场景方案包']
    ],
    stack: [
      { cls: 'apps', n: '小浣熊与应用', s: '四款 ＋ N + X', its: ['销售小浣熊', '项目小浣熊', '客服小浣熊', 'GTM 小浣熊', 'N + X 的小浣熊', '企业自建应用'] },
      { os: true, rows: [
        { n: '智能体平台', s: '开发 · 运行 · 协作', its: ['个人智能体', '专家团队', '编排与技能', '待我确认', '记忆入口'] },
        { n: '能力与资源', s: '中层四模块', its: ['资源市场', 'MemoryHub', '知识库', '语音'] },
        { n: '统一身份', s: '账户 · 租户 · 权限', its: ['一次登录', '四层逐次判权', '二次验证'] },
        { n: 'Nexus', s: '资源的监、管、控', its: ['模型接入', '额度与计量', '计算 · 存储 · 数据库'] },
        { n: '平台底座与管理控制台', s: '运行与治理', its: ['多租户', '审计与回放', '告警巡检'] }
      ] },
      { cls: 'base', n: '模型与算力', s: '商汤或企业自有', its: ['日日新 SenseNova', '开源与第三方模型', '国产算力'] }
    ],
    buddyShots: { sales: 'assets/sol/08/', project: 'assets/shot/pb_fork.webp', kefu: 'assets/sol/13/', hr: 'assets/sol/10/' },
    caseSummaries: {
      '01': "案例覆盖护理交班、病历起草和院内运营查询，集中记录 AI 用量。",
      '02': "高校教学、科研与模型额度管理",
      '03': "制造业智能体中台集中处理销售、招聘与自评。",
      '04': "客诉分析结论由质量人员复核",
      '05': "本案例涵盖基金 AI 项目接入、投研周报起草和参数核对。",
      '06': "投后团队通过经营看板与月度复盘跟踪企业。",
      '07': "AI 辅助客户经理整理档案和服务商机。",
      '08': "大客户销售记录拜访和风险提醒。",
      '09': "开发团队配置、发布和监控智能体应用。",
      '10': "辅助简历筛选与面试安排",
      '11': "无人机巡检与售后",
      '12': "AI 找片与电视售后",
      '13': "统一热线受理、工单分派与三率考核。",
      '14': "数据中台供数，智能体中台执行。",
      '15': "一线销售记录拜访并准备方案报价。",
      '16': "客房屏幕承载咨询与住客服务",
      '17': "辅助清单编制与审计复核",
      '18': "律所通过 AI 处理来件和文书草稿。",
      '19': "支持门店执行与销售复盘",
      '20': "小浣熊工作台处理订货与工单，对外内容由负责人确认。",
      '21': "规章检索与出处核对",
      '22': "分析师归类车主反馈并起草报告，模版库提供场景样例。",
      '23': "硬件与模型订阅配套"
    },
    mosaic: [
      { k: '医疗', s: '三级医院', img: 'photo/x_med.webp', no: '01', cls: 'w2 h2' },
      { k: '教育', s: '高校', img: 'photo/x_edu.webp', no: '02', cls: 'w2' },
      { k: '先进制造', s: '电子元器件', img: 'photo/x_chip.webp', no: '03' },
      { k: '消费零售', s: '快消', img: 'photo/x_retail.webp', no: '19' },
      { k: '智能硬件', s: '无人机', img: 'photo/dev_drone.webp', no: '11', cls: 'w2' },
      { k: '智能硬件', s: '电视', img: 'photo/tv_home.webp', no: '12' },
      { k: '客服', s: '服务热线', img: 'photo/kf_seat.webp', no: '13' },
      { k: '文旅酒店', s: '连锁酒店', img: 'photo/dev_hotel.webp', no: '16', cls: 'w2' },
      { k: '专业服务', s: '律所', img: 'photo/p_lead.webp', no: '18', cls: 'w2' },
      { k: '具身智能', s: '机器人', img: 'photo/x_robot.webp', no: '', cls: 'w2' }
    ],
    gov: [
      { t: '多租户与额度分配', d: '平台支持多个单位及部门分配额度。平台管理员可查看资源和运行状态。' },
      { t: '任务执行与回放记录', d: '任务记录可回放执行步骤、工具调用及引用的知识。' },
      { t: '模型用量结算', d: '调用前预留额度，完成后按实际用量结算。' }
    ],
    deploy: [
      ['01', '算力盘点', '实施团队核对现有算力规模及芯片类型，评估资源纳管条件。'],
      ['02', '安装与部署', '系统支持单机起步、三节点高可用及离线部署。'],
      ['03', '岗位场景试点', '业务团队用高频场景的真实样本验证流程与效果。'],
      ['04', '原厂交付支持', '商汤或授权伙伴提供配置、培训与验收支持。']
    ],
    logos: [['互联网科技', ['jd', 'mihoyo', 'kingsoft_office', 'yuewen', 'sangfor']], ['AIGC', ['kimi', 'shengshu', 'hidream', 'sandai', 'wenzhun']], ['金融', ['cmb', 'nbcb', 'boc', 'abc_zj', 'haitong']],
      ['传统行业', ['cmcc', 'csg', 'geely', 'crcc_first_survey', 'nanjing_museum']], ['科研机构', ['tsinghua', 'sii', 'slai', 'qizhi']], ['具身智能', ['agibot', 'galbot', 'youibot', 'dreame', 'imotion']], ['数字化服务', [{ id: 'digital-china', name: '神州数码' }]]]
  };

  /* 资源市场：Agent OS 中层模块，统一承载模版库（样板间、前后端开发模版与 SDK 包）、技能中心、插件中心，统一版本管理与监管控。对客不写底座来源。 */
  C.tpl = {
    lead: '资源市场是 Agent OS 的中层模块，设模版库、技能中心与插件中心。平台收录行业样板间、开发模版与 SDK 包、技能和插件，提供统一版本管理及监、管、控。获授权的团队可体验样板间，复制到自己的项目后调整字段、业务规则和系统接入。',
    kinds: [
      { k: 'room', t: '样板间', s: '模版库', where: '资源市场 · 模版库 → 项目小浣熊', e: '003-teamwork', d: '样板间是可体验的 Buddy 应用。获授权的样板间可复制到项目中，按业务规则配置。' },
      { k: 'sdk', t: '开发模版与 SDK 包', s: '模版库', where: '资源市场 · 模版库 → 项目小浣熊 · 自己的开发工具', e: '004-programming', d: '前后端开发模版与 SDK 包包括页面外框、身份、请求层、智能体对话和知识检索等组件。平台统一维护这些组件，并提供版本升级。' },
      { k: 'skill', t: '技能', s: '技能中心', where: '资源市场 · 技能中心 → 智能体平台', e: '042-ai', d: '技能提供可复用的智能体模版和评测样例。实施团队可按业务规则调整智能体团队及其配置。' },
      { k: 'mcp', t: 'MCP 与插件', s: '插件中心', where: '资源市场 · 插件中心 → 智能体平台', e: '047-network', d: 'MCP 与插件用于连接企业系统及办公协同工具。智能体可在授权范围内调用业务功能。' }
    ],
    markets: [
      { t: '模版库', s: '样板间 ＋ 前后端开发模版与 SDK 包', shot: 'shot/pb_fork.webp', url: '资源市场 · 模版库',
        its: ['样板间：前端、后端代码的标准模版，做到六七成、可以直接体验', '开发模版与 SDK 包：外框、身份、请求层、智能体对话、知识检索等标准组件统一维护，可一键升级', '开发者在项目小浣熊里复刻，增删改成自己的应用'] },
      { t: '技能中心与插件中心', s: '供智能体平台使用', shot: 'shot/lib_home.webp', url: '资源市场 · 技能与插件',
        its: ['智能体模版就是技能：照技能复刻出一支智能体团队，再按自己的业务调优', '插件接企业自己的系统和工具，经 MCP 调用', '模版、技能、插件一个入口；项目小浣熊、智能体平台用的是同一份目录'] }
    ],
    govern: [
      { t: '版本管理', d: '模版、技能、插件和 SDK 包各自设有版本。发布、升级及回退记录可查，便于核对使用版本。' },
      { t: '发布与审核', d: '提交人移除客户信息后申请审核。审核后可按单位、指定范围或平台公开发布。' },
      { t: '监、管、控', d: '监、管、控支持查看资源使用方、使用版本及调用状态，并按单位授权、下架或停用。' }
    ],
    fly: [
      { n: '01', t: '业务试点', d: '客户的一个岗位，智能体在真实业务里跑通、评测过线' },
      { n: '02', t: '资源市场审核与发布', d: '去掉客户信息、经审核后发布；可只给本单位、给指定单位，或提交为平台公共' },
      { n: '03', t: '同业项目复刻', d: '先体验，再整套复刻或只复刻技能，按自己的字段、规则和系统改' },
      { n: '04', t: '审核后更新版本', d: '各家的改进经审核回到资源市场，下一家的起点更高' }
    ],
    real: ['13', '15', '04', '17', '07'],
    uses: [
      { t: '整套复用', d: '样板间连同智能体团队一起复刻到自己的项目，改字段、规则与对接。' },
      { t: '复用技能', d: '在智能体平台按技能搭智能体，应用用项目小浣熊或自己的开发工具单独做。' },
      { t: '原厂定制', d: '找不到合适的样板间，商汤原厂与伙伴按需定制，做完也可沉淀回资源市场。' }
    ],
    edge: '客户的数据、知识和记忆留在客户自己的环境里；进入资源市场的是去掉客户信息、经审核的做法。'
  };

  /* 小浣熊企服版入口：统一身份登录一次，按权限进各模块（与统一门户 buddy-portal 同一份目录与规则）。
   * use / admin：哪些能力可以「使用」「管理」这个入口；界面灰显只是提示，进入时统一身份与各模块逐次校验。 */
  C.entry = {
    buddies: [
      { id: 'sales', name: '销售小浣熊', desc: '拜访留痕、商机推进、AI 建议', icon: 'icon_salesbuddy.webp', landing: 'https://www.ericepc.com/web/?mode=live' },
      { id: 'project', name: '项目小浣熊', desc: '目标拆到人到天的任务闭环', icon: 'icon_projectbuddy.webp', landing: 'https://projectbuddy.allfde.com/' },
      { id: 'kefu', name: '客服小浣熊', desc: '智能客服与呼叫中心', icon: 'icon_kefu.webp', landing: 'https://partner.sensetime.com/voxone/login.html' },
      { id: 'gtm', name: 'GTM 小浣熊', desc: '选材、问答、生成方案', icon: 'icon_gtm.webp', landing: '#/buddies/gtm' }
    ],
    modules: [
      { id: 'base', name: '管理控制台', desc: '租户、组织与资源树', color: '#0f1e3d', ch: '底', use: [], admin: ['domain', 'tenant', 'root'] },
      { id: 'auth', name: '统一身份', desc: '账号、角色与 License', color: '#23406e', ch: '身', use: ['use'], admin: ['tenant', 'root'], landing: 'https://allfde.com/agentos/' },
      { id: 'nexus', name: 'Nexus', desc: '模型、计算、存储、数据库的监管控', color: '#23406e', ch: 'N', use: ['dev'], admin: ['domain', 'tenant', 'root'], landing: 'https://allfde.com/agentos/' },
      { id: 'agent', name: '智能体平台', desc: '搭建、运行与团队协作', color: '#23406e', ch: '智', use: ['use', 'dev'], admin: ['domain', 'tenant'], landing: 'https://allfde.com/agentos/' },
      { id: 'kb', name: '知识库', desc: '多模态 RAG，回答带出处', color: '#0f1e3d', ch: '知', use: ['use', 'dev'], admin: ['domain', 'tenant'], landing: 'https://allfde.com/agentos/' },
      { id: 'voice', name: '语音', desc: '识别与合成', color: '#e5242b', ch: '声', use: ['dev'], admin: ['tenant', 'root'] },
      { id: 'market', name: '资源市场应用', desc: '模版库、技能中心、插件中心', color: '#e5242b', ch: '市', use: ['dev'], admin: ['domain', 'tenant', 'root'], landing: '#/market/live' }
    ],
    consoles: [
      { id: 'me', role: 'use', name: '个人中心', desc: '我的账号、个人智能体与 Token 用量', color: '#23406e', ch: '我' },
      { id: 'devconsole', role: 'dev', name: '开发者管理端', desc: '我的应用、密钥、调用与资源申请', color: '#23406e', ch: '开' },
      { id: 'domain', role: 'domain', name: '域管理', desc: '本域成员、智能体与资源再分配', color: '#0f1e3d', ch: '域' },
      { id: 'tenantadmin', role: 'tenant', name: '租户管理', desc: '组织与域、License 分配、开通的模块', color: '#23406e', ch: '租' },
      { id: 'superadmin', role: 'root', name: '超管控制台', desc: '租户、资源水位与服务健康；不看业务数据', color: '#0f1e3d', ch: '超' },
      { id: 'license', role: 'tenant', name: 'License 交付签发中心', desc: 'License 签发与交付', color: '#23406e', ch: '证', landing: 'https://allfde.com/agentos/' }
    ]
  };
  /* 按能力码算每个入口的状态：use 可使用 · admin 可管理 · locked 无权限。平台超管只看资源与运行，不进业务小浣熊。 */
  C.entryAccess = function (caps) {
    const has = (x) => (caps || []).includes(x); const root = has('root');
    const st = (u, a) => (u ? 'use' : a ? 'admin' : 'locked');
    const out = {};
    C.entry.buddies.forEach((b) => { out[b.id] = st(has('use') && !root, false); });
    C.entry.modules.forEach((m) => { out[m.id] = st(m.use.some(has), m.admin.some(has)); });
    C.entry.consoles.forEach((x) => { out[x.id] = st(x.role === 'use' ? has('use') && !root : has(x.role), false); });
    return out;
  };

  /* 合作模式：商业模式、对客销售、伙伴价值、伙伴对客。不写折扣、提货价与示例金额；价格只写 Token Plan 公开价。 */
  C.biz = {
    lead: '商汤提供产品、Token Plan 和原厂支持，伙伴 FDE 负责现场演示、项目实施与培训。客户可按实际场景和部署要求确定采购及服务范围，价格按适用的商务条款执行。',
    model: {
      sensetime: { t: '商汤产品与原厂技术支持', its: ['小浣熊企服版：Agent OS ＋ 四款小浣熊 ＋ N + X', '模型与 Token Plan，经 Nexus 计量', '行业方案包的样板间与技能', '标杆打样、售前支持、培训带教'] },
      fde: { t: '伙伴 FDE 负责实施与培训', its: ['就近拜访，用样板间现场演示', '复刻样板间，按客户场景配置', '部署、培训、上线验收', '持续运营，跟着用量续费升档'] },
      customer: { t: '客户确定产品、试点及采购方式', its: ['按人订阅，或选永久授权版', '一个岗位先跑通，再按人扩', '数据、知识、记忆留在自己手里', '原厂与伙伴两层服务'] },
      money: [['产品', '软件授权与 Token Plan 经伙伴按标准价购买，Token 来自商汤'], ['差价', '伙伴预存款提货，按标准价对客，差价归伙伴，具体以正式合作协议为准'], ['服务', '伙伴 FDE 的部署、配置、培训与运营服务，收入归伙伴']]
    },
    chain: [
      { n: '01', t: '软件', d: '小浣熊企服版：Agent OS ＋ 四款小浣熊 ＋ N + X。客户选 订阅版或永久授权版。', e: '064-architecture', art: 'gear' },
      { n: '02', t: '用起来', d: '每个人、每个智能体干活都要调模型，经 Nexus 记到人、智能体和任务。', e: '044-automation', art: 'link' },
      { n: '03', t: '持续消耗', d: 'Token Plan 按人按月订阅。人多了、智能体多了，额度跟着升档。', e: '060-investment', art: 'chart-increasing' }
    ],
    income: [
      { t: '软件授权', d: '订阅版按人数与智能体数选档，附送等值 Token Plan；永久授权版装在企业自己的环境里。' },
      { t: '模型额度', d: 'Token Plan 按人订阅，公开价；订阅版附送，用得多再升档，就是「加油送车」。' },
      { t: '服务', d: '商汤原厂落地陪跑，伙伴就近交付；定制开发、门户与咨询按项目另计。' }
    ],
    segments: [
      { k: '中小客户', p: '商汤小浣熊一体机', d: '软硬件一体，开箱即用，按岗位装好常用的小浣熊，不用自己搭平台。', img: 'photo/x_retail.webp' },
      { k: 'KA 客户', p: '小浣熊企服版', d: 'Agent OS 全套能力：普通开发者也能低门槛开发、运营和迭代智能体，可私有化部署。', img: 'photo/v_core.webp' }
    ],
    sell: [
      ['01', '确认试点岗位', '销售、客服、HR、项目，或行业里最费人的那一环', 'bullseye'],
      ['02', '开展样板间演示', '方案包包含界面原型和 Demo，GTM 知识库一句话备好材料', 'film-projector'],
      ['03', '验证真实样本', '小范围跑通，评测过线再推广，原厂落地陪跑', 'bar-chart'],
      ['04', '按人员或岗位推广', '人数和智能体数增加，订阅档位随之升级', 'puzzle-piece']
    ],
    partnerEarn: [
      { t: '赚 Token 差价', d: '伙伴预存款提货，按标准价对客，差价是伙伴的收益，具体以正式合作协议为准。', e: '060-investment' },
      { t: '伙伴的产品，客户用 Token 买单', d: 'ISV 的行业方案与智能体进 N + X 家族；客户用 Token Plan 为伙伴的产品买单，Token 来自商汤。', e: '037-handshake' },
      { t: '交付服务', d: '部署、场景配置、培训与持续运营，伙伴 FDE 就近服务，服务收入归伙伴。', e: '035-project' }
    ],
    support: [
      ['样板间与技能', '方案包可整套复刻，再按客户改，不用从零开发'],
      ['标杆打样', '商汤 FDE 先把标杆做出来，伙伴照着复制'],
      ['售前与方案', 'GTM 知识库选材、方案生成、对客分享与留资'],
      ['统一方法', '统一架构、统一管理方法、一套记忆，伙伴 FDE 上手快']
    ],
    flow: [
      ['01', '申请', '在生态渠道官网申请，签合作协议'],
      ['02', '培训', '培训带教，开通演示租户与样板间'],
      ['03', '提货', '预存款提货 Token Plan'],
      ['04', '客户交付', '用样板间演示、复刻交付，按标准价对客'],
      ['05', '续费升档', '客户按人订阅、持续消耗，人多了升档']
    ],
    /* 生态 ISV 的 N + X 货架：伙伴的行业方案与智能体摆上商汤货架，客户用 Token 买单 */
    shelf: {
      lead: '四款通用小浣熊之外，生态 ISV 把自己的行业方案和智能体做成 N + X 的小浣熊，摆上商汤的货架。客户用 Token Plan 为 ISV 的产品买单，Token 来自商汤。',
      rows: [
        { k: '4', t: '通用小浣熊', d: '商汤出品，各行业都用', its: ['销售小浣熊', '项目小浣熊', '客服小浣熊', 'GTM 小浣熊'] },
        { k: 'N', t: '行业小浣熊', d: '按行业做的 Buddy，以后会越来越多', its: ['采销小浣熊', '造价小浣熊', '贷后小浣熊', '更多行业 …'] },
        { k: 'X', t: '场景智能体', d: '伙伴 ISV 的智能体与技能，进资源市场', its: ['岗位专家智能体', '行业技能', 'MCP 插件', '样板间'] }
      ],
      steps: [
        ['01', '在 Agent OS 上开发', '用智能体开发 SDK 与样板间，复用知识库、记忆、Nexus'],
        ['02', '上架资源市场', '经审核发布，进 N + X 家族，商汤与伙伴一起卖'],
        ['03', '客户用 Token 买单', '客户订阅 Token Plan，用的就是 ISV 的产品'],
        ['04', '用得越多，收益越多', 'ISV 提货赚 Token 差价，具体以正式合作协议为准']
      ]
    },
    /* 渠道伙伴的「加油送车」：油是 Token Plan，车是软件，也可以含硬件 */
    fuel: {
      lead: '「加油送车」为 Token Plan 配套方案。企业可按采购安排配置模型额度。小浣熊企服版软件授权与硬件的适用范围以报价和活动条款为准。',
      oil: { t: '油：Token Plan', d: '按人按月订阅的模型额度，公开价；人多了、智能体多了，升档续费。', e: '060-investment', art: 'fuel-pump' },
      cars: [
        { t: '送软件', d: '小浣熊企服版：Agent OS ＋ 四款小浣熊 ＋ N + X', e: '064-architecture', art: 'laptop' },
        { t: '送硬件', d: '商汤小浣熊一体机等软硬件一体的配置', e: '005-data', art: 'desktop-computer' },
        { t: '送全套', d: '软件和硬件一起送，开箱就能用', e: '003-teamwork', art: 'package' }
      ],
      also: '客户按项目买软件时，也可以配套送硬件。送什么按采购的额度和周期定，只适用于小浣熊企服版。'
    },
    deal: { a: '商汤', b: '伙伴', c: '客户', ab: '产品 · Token · 原厂支持', ba: '预存款提货', bc: '方案 · 交付 · 运营', cb: '按人订阅 Token Plan' }
  };

})(window);
