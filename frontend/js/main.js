/* 路由：#/ 官网各页；#/app/<页> 工作台；#/login 独立演示模式的登录 */
(function (root) {
  const U = root.U;
  const publicDemo = root.AFD_CONFIG.publicDemo;
  function parse() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [p, qs] = raw.split('?'); const parts = p.split('/').filter(Boolean);
    const query = Object.fromEntries(new URLSearchParams(qs || '')); return { parts, query };
  }
  let lastPage = null;
  /* 点了大下拉里的链接就收起菜单，鼠标移出导航后恢复悬停展开。 */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('.hd .mega a'); if (!a) return;
    document.documentElement.classList.add('mega-off'); document.activeElement?.blur?.();
    const on = () => { document.documentElement.classList.remove('mega-off'); };
    document.addEventListener('mousemove', function mv(ev) { if (!ev.target.closest('.hd .nav')) { on(); document.removeEventListener('mousemove', mv); } });
  });
  async function go() {
    const { parts, query } = parse();
    const [route, dest] = parts;
    if (['app', 'login', 'signin', 's', 'gtm'].includes(route) ||
        (route === 'solutions' && /^\d+$/.test(dest)) ||
        (route === 'market' && dest === 'live')) {
      return location.replace('https://allfde.com/' + location.hash);
    }
    const resume = null;
    const page = parts[0] || '';
    const sub = parts[1] || '';
    const fromDetail = page === 'solutions' && sub === 'catalog' && U.$('#solutions-catalog:not(.cards-mode)');
    const changePage = lastPage !== null && (page !== lastPage || fromDetail);
    const inPage = page === lastPage && !fromDetail && !resume;
    lastPage = page;
    const render = () => root.Public.render(page, sub, query, resume, inPage);
    if (changePage && !resume) return root.Public.transitionPage(render);
    render();
    if (resume) requestAnimationFrame(() => window.scrollTo({ top: resume.y, behavior: 'instant' }));
  }
  window.addEventListener('hashchange', go);
  document.addEventListener('DOMContentLoaded', () => {
    U.$('.skip-link')?.addEventListener('click', (event) => {
      event.preventDefault();
      const main = U.$('#main, .app #content');
      if (!main) return;
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    // 官网只挂载桌宠，不绑定在线客服或预约表单。
    if (publicDemo || root.AFD_CONFIG.localFull) root.KefuPet?.mount(null, { showQuestions: false });
    else root.Kefu.init();
    go();
  });
})(window);
