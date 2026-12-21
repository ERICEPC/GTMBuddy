// Shared presentation controls for the product and solution catalogues.
(function (root) {
  const login = root.PreviewLogin;
  const { download } = root.AllfdeUI;
  const previewSeconds = 180;
  const restricted = (kind, label = '下载') => `<button type="button" class="btn btn-sm" data-access-login="${kind}" aria-haspopup="dialog">${label}</button>`;

  function materialLink(url, filename, label) {
    const path = url.split('?')[0];
    const local = root.AFD_CONFIG.siteLogin && /^assets\/(case-media|case-one-page|nx-cases|sol|buddy-one-page|video\/full|pdf)\//.test(path);
    return download(local ? '/api/website/download/' + path : url, filename, label);
  }

  function actions(url, filename, label = '下载') {
    if (!url) return '';
    if (!login) return download(url, filename, label);
    const action = login.materialDownload ? materialLink(url, filename, label) : restricted('materials', label);
    return `<div class="material-access">${action}</div>`;
  }

  // Keep the actual page count in the reader. Check before fetching or rendering the next page.
  function allowPage(page, total, resume = true) {
    if (!login?.guest || page <= login.limit(total)) return true;
    login.choose('pages', resume ? page : undefined);
    return false;
  }

  function demoGate() {
    return `<section class="demo-gate" data-login-reason="viewDemo" aria-label="在线演示">${login.signInButton}</section>`;
  }

  function demoAction(number) {
    if (!login || !root.AFD_CONFIG.siteLogin || !/^\d{2}$/.test(number)) return '';
    const label = '下载 Demo ZIP';
    if (!login.demoDownload) return restricted('demo', label);
    return `<a class="btn btn-red" href="/api/website/download/demo/${number}.zip">${label}</a>`;
  }

  function guardVideo(video) {
    if (!login) return;
    if (!login.materialDownload) {
      video.controlsList?.add('nodownload');
      video.addEventListener('contextmenu', event => event.preventDefault());
    }
    if (!login.guest) return;
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    const parent = video.parentElement;
    parent.classList.add('preview-video');
    const end = root.U.h(`<div class="preview-end" data-login-reason="video" hidden>
      <strong role="status">3 分钟试看已结束</strong>
      <div><button type="button" class="btn btn-sm" data-replay>重新试看</button>${login.signInButton}</div>
    </div>`);
    parent.append(end);
    let blocked = false;
    function check() {
      if (!blocked && (video.currentTime < previewSeconds || video.duration <= previewSeconds)) return;
      const first = !blocked;
      blocked = true;
      video.pause();
      video.controls = false;
      end.hidden = false;
      if (video.currentTime > previewSeconds) video.currentTime = previewSeconds;
      if (first && video.isConnected && !video.closest('[hidden]')) login.choose('video');
    }
    function reset() {
      blocked = false;
      end.hidden = true;
      video.controls = true;
    }
    video.addEventListener('emptied', reset);
    for (const name of ['play', 'playing', 'seeking', 'seeked', 'timeupdate', 'ended']) {
      video.addEventListener(name, check);
    }
    end.querySelector('[data-replay]').addEventListener('click', () => {
      reset();
      video.currentTime = 0;
      video.play().catch(() => {});
    });
  }
  root.MaterialAccess = { actions, allowPage, demoGate, demoAction, guardVideo, restricted };
})(window);
