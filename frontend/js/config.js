// Public pages only. No credentials, local accounts or private API configuration.
window.AFD_CONFIG = { publicDemo: true, publicSnapshot: true };
window.API = {
  siteSession: async () => ({role:'guest'}),
  employeeLogin: () => location.assign('https://allfde.com/#/signin'),
  market: async () => ({items:[{kind:'room', name:'资源目录', title:'资源目录', open:'https://allfde.com/#/market/live', desc:'在官网查看已发布的资源'}]})
};
