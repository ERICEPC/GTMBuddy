/* 小工具：转义、DOM、提示 */
(function (root) {
  const U = {};
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.$ = (sel, el) => (el || document).querySelector(sel);
  U.$$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  U.h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  U.toast = (msg, ms = 2600) => { document.querySelectorAll('.toast').forEach((x) => x.remove()); const t = U.h(`<div class="toast" role="status">${U.esc(msg)}</div>`); document.body.appendChild(t); setTimeout(() => t.remove(), ms); };
  U.fmtTime = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  U.rnd = (n = 6) => Math.random().toString(36).slice(2, 2 + n);
  /* 极简 Markdown：标题、列表、段落（只用于本站生成的方案草稿，先转义再排版） */
  U.md = (src) => {
    const lines = U.esc(src || '').split('\n'); const out = []; let inList = false;
    for (const l of lines) {
      const m = l.match(/^(#{1,3})\s+(.*)$/); const li = l.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
      if (li) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${li[1]}</li>`); continue; }
      if (inList) { out.push('</ul>'); inList = false; }
      if (m) out.push(`<h${m[1].length + 2}>${m[2]}</h${m[1].length + 2}>`); else if (l.trim()) out.push(`<p>${l}</p>`);
    }
    if (inList) out.push('</ul>');
    return out.join('');
  };
  /* 检索：二字切分的重合度（与 BFF 同一算法） */
  const norm = (s) => String(s || '').toLowerCase();
  U.grams = (s) => { const t = norm(s).replace(/[\s，。、？！：；,.?!:;（）()「」·]+/g, ' '); const out = new Set(); for (const w of t.split(' ')) { if (!w) continue; if (/^[a-z0-9.+-]+$/.test(w)) out.add(w); else for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2)); } return out; };
  U.score = (q, doc) => { const a = U.grams(q); if (!a.size) return 0; const d = norm(doc); let n = 0; for (const g of a) if (d.includes(g)) n++; return n / a.size; };
  root.U = U;
})(window);
