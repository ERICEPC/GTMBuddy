(function () {
  const scenes = ['销售经营', '研发交付', '人才招聘', '客服服务', '专业分析', '经营运营', '教学科研', '终端应用'];
  const sceneByCase = {
    '01': 4, '02': 6, '03': 1, '04': 4, '05': 5, '06': 5, '07': 0,
    '08': 0, '09': 1, '10': 2, '11': 7, '12': 7, '13': 3, '14': 5,
    '15': 0, '16': 7, '17': 4, '18': 4, '19': 5, '20': 5, '21': 3,
    '22': 4, '23': 7,
    '25': 4, '26': 5, '27': 6, '28': 5, '29': 5, '30': 4
  };
  const taxonomy = { scenes, primary: id => scenes[sceneByCase[id] ?? 5] };
  if (typeof module !== 'undefined') module.exports = taxonomy;
  else window.NX_TAXONOMY = taxonomy;
})();
