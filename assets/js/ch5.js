/* 第 5 章：OFDM 符元與 GI、20 MHz RU 切法、DL/UL OFDMA 時序、UORA 的 OBO 倒數、BSS Color 與 Spatial Reuse 判斷、TWT */
(function () {
  const { S, clear, svgRoot, Timeline } = WL;

  function makeSeg(host, opts, cb, first) {
    const seg = document.createElement('div');
    seg.className = 'seg';
    seg.innerHTML = opts.map(([v, l], i) => `<button type="button" data-v="${v}"${(first == null ? i === 0 : v === first) ? ' class="on"' : ''}>${l}</button>`).join('');
    host.prepend(seg);
    seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      cb(b.dataset.v);
    });
    return seg;
  }
  function box(g, x, y, w, h, label, o) {
    o = o || {};
    S('rect', { x, y, width: w, height: h, rx: o.rx == null ? 4 : o.rx, fill: o.fill || 'var(--surface-2)', stroke: o.stroke || 'var(--border)', 'stroke-width': o.sw || 1.2, 'stroke-dasharray': o.dash, opacity: o.op }, g);
    if (label) S('text', { x: x + w / 2, y: y + h / 2 + 4, 'text-anchor': 'middle', 'font-size': o.fs || 12, 'font-weight': o.fw || 600, fill: o.color || 'var(--fg)', text: label }, g);
  }
  const soft = c => `var(--${c}-soft)`, col = c => `var(--${c})`;
  // 時間軸上的方塊：只畫到目前時間 u
  function tblock(g, X, y, s, e, u, label, c, o) {
    o = o || {};
    if (u <= s) return;
    const x1 = X(s), x2 = X(Math.min(u, e)), h = o.h || 22;
    S('rect', { x: x1, y: y - h / 2, width: Math.max(1, x2 - x1), height: h, rx: 3, fill: o.fill || (c ? soft(c) : 'var(--surface-2)'), stroke: c ? col(c) : 'var(--border)', 'stroke-width': 1.3, 'stroke-dasharray': o.dash }, g);
    if (label && u >= s + (e - s) * 0.4) S('text', { x: (X(s) + X(e)) / 2, y: y + 4, 'text-anchor': 'middle', 'font-size': o.fs || 10.5, 'font-weight': 700, fill: c ? col(c) : 'var(--fg)', text: label }, g);
  }
  const phase = (list, u) => { let m = list[0][1]; for (const [a, t] of list) if (u >= a) m = t; return m; };
  const pct = v => (v * 100).toFixed(1) + '%';

  /* ---------- 1. OFDM 符元長度、GI 與效率（p.36–38） ---------- */
  (function sym() {
    const fig = document.getElementById('fig-sym-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-sym'), 720, 270, 'OFDM 符元長度與 GI');
    const out = document.getElementById('sym-out');
    let giAc = 0.8, giAx = 0.8;
    const T0 = 0, T1 = 17;
    const X = t => 110 + (t - T0) / (T1 - T0) * 590;
    function row(y, label, sub, T, gi, c) {
      S('text', { x: 8, y: y - 2, 'font-size': 12, 'font-weight': 700, text: label }, svg);
      S('text', { x: 8, y: y + 13, 'font-size': 10.5, cls: 't-muted', text: sub }, svg);
      let t = 0, n = 0;
      while (t + gi + T <= 16.0001) {
        box(svg, X(t), y - 14, X(t + gi) - X(t), 28, gi >= 0.8 ? 'GI' : '', { fill: 'var(--surface-2)', fs: 10 });
        box(svg, X(t + gi), y - 14, X(t + gi + T) - X(t + gi), 28, T > 4 ? `資料符元 ${T} µs` : `${T}`, { fill: soft(c), stroke: col(c), color: col(c), fs: 10.5 });
        if (n === 0) S('path', { d: `M${X(t + gi + T) - 6} ${y - 16} Q${(X(t) + X(t + gi + T)) / 2} ${y - 40} ${X(t + gi / 2)} ${y - 16}`, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '3 3' }, svg);
        t += gi + T; n++;
      }
      return n;
    }
    function draw() {
      clear(svg);
      for (let k = 0; k <= 16; k += 2) {
        S('line', { x1: X(k), y1: 20, x2: X(k), y2: 128, stroke: 'var(--border)', 'stroke-dasharray': '2 3' }, svg);
        S('text', { x: X(k), y: 140, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted t-mono', text: k }, svg);
      }
      S('text', { x: X(16.9), y: 140, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted', text: 'µs' }, svg);
      const nAc = row(50, '11n/ac', '312.5 kHz', 3.2, giAc, 'orange');
      const nAx = row(106, '11ax', '78.125 kHz', 12.8, giAx, 'accent');
      // 頻域示意
      S('text', { x: 8, y: 172, 'font-size': 12, 'font-weight': 700, text: '頻域（20 MHz）' }, svg);
      const F = f => 110 + f * 590;
      [[190, 16, 'orange', '11n/ac：64 個子載波（畫 16 根示意）'], [240, 64, 'accent', '11ax：256 個子載波（畫 64 根示意）']].forEach(([y, n, c, l]) => {
        S('line', { x1: F(0), y1: y, x2: F(1), y2: y, stroke: 'var(--muted)' }, svg);
        for (let i = 0; i < n; i++) {
          const x = F((i + 0.5) / n);
          S('line', { x1: x, y1: y, x2: x, y2: y - 26, stroke: col(c), 'stroke-width': n > 20 ? 1.2 : 2 }, svg);
        }
        S('text', { x: 8, y: y - 6, 'font-size': 10.5, fill: col(c), text: l.split('：')[0] }, svg);
        S('text', { x: F(1), y: y + 14, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted', text: l }, svg);
      });
      const eAc = 3.2 / (3.2 + giAc), eAx = 12.8 / (12.8 + giAx);
      out.textContent =
        `11n/ac：符元 3.2 µs + GI ${giAc} µs = ${(3.2 + giAc).toFixed(1)} µs，效率 3.2 ÷ ${(3.2 + giAc).toFixed(1)} = ${pct(eAc)}；16 µs 內放得下 ${nAc} 個符元（${nAc} 段 GI）\n` +
        `11ax：符元 12.8 µs + GI ${giAx} µs = ${(12.8 + giAx).toFixed(1)} µs，效率 12.8 ÷ ${(12.8 + giAx).toFixed(1)} = ${pct(eAx)}；同樣時間只有 ${nAx} 段 GI\n` +
        `效率比 11ax ÷ 11n/ac = ${(eAx / eAc).toFixed(4)}` + (giAc === 0.4 && giAx === 0.8 ? '　← 就是 p.22 的「5.88% due to CP」' : '');
    }
    const ctl = fig.querySelector('.controls');
    makeSeg(ctl, [['0.8', '11ax GI 0.8'], ['1.6', '1.6'], ['3.2', '3.2 µs']], v => { giAx = +v; draw(); });
    makeSeg(ctl, [['0.8', '11n/ac GI 0.8'], ['0.4', '0.4 µs']], v => { giAc = +v; draw(); });
    draw();
  })();

  /* ---------- 2. 20 MHz 的 RU 切法（p.44、p.46） ---------- */
  (function ru() {
    const fig = document.getElementById('fig-ru-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-ru'), 720, 200, '20 MHz RU 切法');
    const out = document.getElementById('ru-out');
    const L = {
      a: { name: '9 × 26', left: [26, 26, 26, 26], center: 26, right: [26, 26, 26, 26], t: [234, 18, 4] },
      b: { name: '4 × 52 + 1 × 26', left: [52, 52], center: 26, right: [52, 52], t: [234, 18, 4] },
      c: { name: '2 × 106 + 1 × 26', left: [106], center: 26, right: [106], t: [238, 10, 0] },
      d: { name: '1 × 242', full: 242, t: [242, 8, 0] },
      e: { name: '3 × 26 + 1 × 52 + 1 × 106', left: [26, 26, 52], center: 26, right: [106], t: null },
    };
    const COLORS = ['accent', 'orange', 'green', 'purple', 'red'];
    const X = k => 40 + (k + 128) / 256 * 640;   // 子載波編號 −128..127
    let cur = 'a';
    function draw() {
      clear(svg);
      const l = L[cur], y = 40, h = 90;
      // 保護帶
      box(svg, X(-128), y, X(-122) - X(-128), h, '', { fill: 'var(--surface-2)', dash: '3 3' });
      box(svg, X(122), y, X(128) - X(122), h, '', { fill: 'var(--surface-2)', dash: '3 3' });
      S('text', { x: X(-125), y: y + h + 16, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted', text: '保護帶' }, svg);
      S('text', { x: X(125), y: y + h + 16, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted', text: '保護帶' }, svg);
      S('line', { x1: X(0), y1: y - 2, x2: X(0), y2: y + h + 4, stroke: 'var(--muted)', 'stroke-width': 1.5, 'stroke-dasharray': '2 2' }, svg);
      let users = 0, ci = 0;
      const put = (a, b, tones) => {
        const c = COLORS[ci++ % COLORS.length];
        box(svg, X(a) + 1, y, X(b) - X(a) - 2, h, '', { fill: soft(c), stroke: col(c) });
        S('text', { x: (X(a) + X(b)) / 2, y: y + h / 2 + 4, 'text-anchor': 'middle', 'font-size': tones >= 52 ? 13 : 11, 'font-weight': 700, fill: col(c), text: tones }, svg);
        S('text', { x: (X(a) + X(b)) / 2, y: y - 8, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted', text: 'STA' + (++users) }, svg);
      };
      if (l.full) put(-122, 122, l.full);
      else {
        const half = (arr, a, b) => {
          const tot = arr.reduce((p, q) => p + q, 0);
          let s = a;
          arr.forEach(v => { const e = s + (b - a) * v / tot; put(s, e, v); s = e; });
        };
        half(l.left, -122, -16);
        put(-16, 16, l.center);
        half(l.right, 16, 122);
      }
      S('text', { x: X(0), y: y + h + 16, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted', text: 'DC' }, svg);
      S('text', { x: X(-128), y: y + h + 36, 'font-size': 10, cls: 't-muted', text: '−10 MHz' }, svg);
      S('text', { x: X(128), y: y + h + 36, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted', text: '+10 MHz' }, svg);
      S('text', { x: X(0), y: y + h + 36, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted', text: '頻率 →（寬度依子載波數按比例畫，示意）' }, svg);
      out.textContent = `切法 ${l.name}：同一個 PPDU 可以同時服務 ${users} 個站台\n` +
        (l.t ? `p.46 Table 2：資料子載波（含 pilot）${l.t[0]} 個，其中 pilot ${l.t[1]} 個；null 子載波 ${l.t[2]} 個；總共 256 個` : 'p.44 有畫這種混合切法；p.46 的表沒有列它的子載波數');
    }
    makeSeg(fig.querySelector('.controls'), Object.keys(L).map(k => [k, L[k].name]), v => { cur = v; draw(); });
    draw();
  })();

  /* ---------- 3. DL OFDMA 與 UL OFDMA 的時序（p.47、p.49–50、p.64） ---------- */
  (function mu() {
    const fig = document.getElementById('fig-mu-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-mu'), 720, 250, 'DL 與 UL OFDMA 時序');
    const msg = document.getElementById('mu-msg');
    const TE = 10, X = t => 80 + t / TE * 620;
    const C = ['accent', 'orange', 'green', 'purple'];
    let mode = 'dl';
    const MSG = {
      dl: [[0, 'AP 先用 EDCA 競爭通道，取得一個 TXOP。'], [1.5, 'AP 送 HE MU PPDU：前導裡的 HE-SIG-B 告訴每個站台自己的 RU。'], [2.3, '4 個站台的資料放在不同的 RU 上同時送；資料短的補 padding，大家一起結束。'], [7, 'SIFS 之後，4 個站台同時回 Block Ack（用上行多使用者傳送，p.61）。'], [8.4, '一個 TXOP 就送完 4 個站台的資料，只競爭一次。']],
      ul: [[0, 'AP 競爭通道。'], [1, 'AP 送 Trigger Frame：每個站台的 RU、MCS、目標接收功率、傳多久。'], [2, 'SIFS 後，4 個站台依 Trigger 的指示同時上傳 HE TB PPDU，長度一樣（不足的補 padding）。'], [7, 'SIFS 後，AP 用一個 Multi-STA BlockAck 一次確認 4 個站台。'], [8.4, '上行也只競爭一次；站台不用各自搶通道。']],
    };
    const LEN = [4.6, 3.4, 4.0, 2.6];
    function render(u) {
      clear(svg);
      const rows = ['AP', 'STA1', 'STA2', 'STA3', 'STA4'];
      rows.forEach((r, i) => {
        const y = 30 + i * 44;
        S('text', { x: 10, y: y + 4, 'font-size': 12, 'font-weight': 700, text: r }, svg);
        S('line', { x1: X(0), y1: y + 14, x2: X(TE), y2: y + 14, stroke: 'var(--border)' }, svg);
      });
      if (mode === 'dl') {
        tblock(svg, X, 30, 0, 1.5, u, '競爭', null, { dash: '3 3' });
        tblock(svg, X, 30, 1.5, 2.3, u, '前導', null, { h: 26 });
        // AP 的 MU PPDU：4 個 RU 疊在一起
        for (let k = 0; k < 4; k++) {
          const y = 21 + k * 6;
          if (u > 2.3) {
            const e = Math.min(u, 2.3 + LEN[k]);
            S('rect', { x: X(2.3), y, width: X(e) - X(2.3), height: 5, fill: col(C[k]) }, svg);
            if (u > 2.3 + LEN[k]) S('rect', { x: X(2.3 + LEN[k]), y, width: X(Math.min(u, 7)) - X(2.3 + LEN[k]), height: 5, fill: 'var(--surface-2)', stroke: col(C[k]), 'stroke-width': 0.6, 'stroke-dasharray': '2 2' }, svg);
          }
        }
        if (u > 3) S('text', { x: X(4.6), y: 58, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted', text: '4 個 RU（虛線 = padding）' }, svg);
        for (let k = 0; k < 4; k++) {
          const y = 74 + k * 44;
          tblock(svg, X, y, 2.3, 2.3 + LEN[k], u, '收資料', C[k], { h: 14, fill: 'transparent', dash: '2 2' });
          tblock(svg, X, y, 7.4, 8.4, u, 'BA', C[k]);
        }
      } else {
        tblock(svg, X, 30, 0, 1, u, '競爭', null, { dash: '3 3' });
        tblock(svg, X, 30, 1, 2, u, 'Trigger', 'red');
        for (let k = 0; k < 4; k++) {
          const y = 74 + k * 44;
          tblock(svg, X, y, 2.4, 2.4 + LEN[k], u, 'HE TB PPDU', C[k]);
          if (u > 2.4 + LEN[k]) tblock(svg, X, y, 2.4 + LEN[k], 7, u, '', C[k], { fill: 'var(--surface-2)', dash: '2 2' });
        }
        tblock(svg, X, 30, 7.4, 8.6, u, 'M-BA', 'red');
      }
      if (u > (mode === 'dl' ? 7 : 2)) {
        const a = mode === 'dl' ? 7 : 2, b = a + 0.4;
        S('text', { x: (X(a) + X(b)) / 2, y: 242, 'text-anchor': 'middle', 'font-size': 9.5, cls: 't-muted', text: 'SIFS' }, svg);
      }
      if (u > 7) S('text', { x: (X(7) + X(7.4)) / 2, y: 242, 'text-anchor': 'middle', 'font-size': 9.5, cls: 't-muted', text: 'SIFS' }, svg);
      S('line', { x1: X(u), y1: 14, x2: X(u), y2: 232, stroke: 'var(--red)', 'stroke-width': 1, opacity: 0.6 }, svg);
      msg.textContent = phase(MSG[mode], u);
    }
    const tl = Timeline(fig, { duration: TE, render, format: t => '' });
    makeSeg(fig.querySelector('.controls'), [['dl', 'DL OFDMA'], ['ul', 'UL OFDMA']], v => { mode = v; tl.set(0); });
  })();

  /* ---------- 4. UORA 的 OBO 倒數（p.52） ---------- */
  (function uora() {
    const fig = document.getElementById('fig-uora-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-uora'), 720, 300, 'UORA OBO 倒數');
    const out = document.getElementById('uora-out');
    const stepEl = document.getElementById('uora-step');
    const STA = [{ n: 'STA1', a: true }, { n: 'STA2', a: true }, { n: 'STA3', a: false }, { n: 'STA4', a: true }];
    const TR1 = [['AID 0', 'y'], ['AID 0', 'y'], ['AID 0', 'y'], ['AID 2045', 'r'], ['AID 2045', 'r'], ['AID 3', 'g']];
    const TR2 = [['AID 0', 'y'], ['AID 0', 'y'], ['AID 2045', 'r'], ['AID 2045', 'r'], ['AID 6', 'g'], ['AID 0', 'g']];
    // 每一步：OBO、各站台說明、Trigger、PPDU（RU 編號 → 誰）
    const STEPS = [
      { obo: [3, 5, 4, 2], note: ['', '', '', ''], tr: null, tx: {}, t: '起始狀態（講義給的 OBO）：STA1 = 3、STA2 = 5、STA3（未關聯）= 4、STA4 = 2。' },
      { obo: [3, 5, 4, 2], note: ['', '', '', ''], tr: TR1, tx: {}, t: '第 1 輪：AP 送 Trigger。RU1–RU3 是 AID 0（3 個，給已關聯站台搶）；RU4–RU5 是 AID 2045（2 個，給未關聯站台搶）；RU6 是 AID 3，指定給 STA4。' },
      { obo: [0, 2, 2, 2], note: ['3 − 3 = 0', '5 − 3 = 2', '4 − 2 = 2', '分到專屬 RU6'], tr: TR1, tx: {}, t: '倒數：已關聯的 STA1、STA2 各減 3（AID 0 的 RU 數）；未關聯的 STA3 減 2（AID 2045 的 RU 數）；STA4 有專屬 RU，這輪不倒數。' },
      { obo: [0, 2, 2, 2], note: ['Rand(3) → RU2', '', '', '用 RU6'], tr: TR1, tx: { 2: 0, 6: 3 }, t: '傳送：STA1 的 OBO 到 0，從 3 個 AID 0 的 RU 隨機挑一個（Rand(3)），挑到 RU2；STA4 用專屬的 RU6。其他 RU 這輪沒人用。' },
      { obo: [4, 2, 2, 2], note: ['送完重選 = 4', '', '', ''], tr: null, tx: {}, t: 'STA1 送完後重新選 OBO，講義給的值是 4。現在 OBO = 4、2、2、2。' },
      { obo: [4, 2, 2, 2], note: ['', '', '', ''], tr: TR2, tx: {}, t: '第 2 輪 Trigger：講義寫 AID 0 有 2 個 RU、AID 2045 有 2 個 RU（RU5 是 AID 6 的專屬 RU）。' },
      { obo: [2, 0, 0, 0], note: ['4 − 2 = 2', '2 − 2 = 0', '2 − 2 = 0', '2 − 2 = 0'], tr: TR2, tx: {}, t: '倒數：大家都減 2。STA2、STA3、STA4 的 OBO 都到 0。' },
      { obo: [2, 0, 0, 0], note: ['繼續等', 'Rand(2) → RU2', 'Rand(2) → RU4', 'Rand(2) → RU1'], tr: TR2, tx: { 1: 3, 2: 1, 4: 2 }, t: '傳送：STA4、STA2 在 AID 0 的 2 個 RU 裡各挑一個（RU1、RU2），STA3 在 AID 2045 的 2 個 RU 裡挑到 RU4，剛好沒撞。如果兩個站台挑到同一個 RU 就會碰撞，這就是「頻域上的 ALOHA」。' },
    ];
    const FILL = { y: 'var(--yellow-soft)', r: 'var(--red-soft)', g: 'var(--green-soft)' };
    const SC = ['accent', 'orange', 'red', 'green'];
    let k = 0;
    function draw() {
      clear(svg);
      const s = STEPS[k];
      S('text', { x: 20, y: 18, 'font-size': 11.5, 'font-weight': 700, cls: 't-muted', text: '站台與 OBO' }, svg);
      STA.forEach((st, i) => {
        const y = 40 + i * 62;
        box(svg, 20, y, 240, 48, '', { fill: 'var(--surface)', stroke: col(SC[i]) });
        S('text', { x: 32, y: y + 20, 'font-size': 13, 'font-weight': 700, fill: col(SC[i]), text: st.n }, svg);
        S('text', { x: 32, y: y + 38, 'font-size': 10.5, fill: st.a ? 'var(--muted)' : 'var(--red)', text: st.a ? 'associated' : 'not associated' }, svg);
        S('text', { x: 140, y: y + 22, 'font-size': 14, 'font-weight': 700, cls: 't-mono', text: 'OBO = ' + s.obo[i] }, svg);
        if (s.note[i]) S('text', { x: 140, y: y + 39, 'font-size': 10.5, fill: 'var(--accent)', text: s.note[i] }, svg);
      });
      S('text', { x: 330, y: 18, 'font-size': 11.5, 'font-weight': 700, cls: 't-muted', text: 'AP → Trigger' }, svg);
      S('text', { x: 520, y: 18, 'font-size': 11.5, 'font-weight': 700, cls: 't-muted', text: '站台 → AP（上傳）' }, svg);
      for (let r = 1; r <= 6; r++) {
        const y = 30 + (r - 1) * 42;
        if (s.tr) box(svg, 300, y, 150, 38, `${s.tr[r - 1][0]}　RU${r}`, { fill: FILL[s.tr[r - 1][1]], fs: 11.5 });
        else box(svg, 300, y, 150, 38, '', { fill: 'transparent', dash: '3 3' });
        const who = s.tx[r];
        if (who != null) {
          box(svg, 500, y, 190, 38, `PPDU from ${STA[who].n}　RU${r}`, { fill: soft(SC[who]), stroke: col(SC[who]), color: col(SC[who]), fs: 11.5 });
          S('line', { x1: 455, y1: y + 19, x2: 495, y2: y + 19, stroke: col(SC[who]), 'stroke-width': 1.5 }, svg);
        } else if (s.tr && Object.keys(s.tx).length) box(svg, 500, y, 190, 38, '沒人用', { fill: 'transparent', dash: '3 3', color: 'var(--muted)', fs: 10.5, fw: 400 });
      }
      out.textContent = s.t;
      stepEl.textContent = `步驟 ${k + 1} ／ ${STEPS.length}`;
    }
    fig.querySelector('[data-act="next"]').addEventListener('click', () => { k = (k + 1) % STEPS.length; draw(); });
    fig.querySelector('[data-act="reset"]').addEventListener('click', () => { k = 0; draw(); });
    draw();
  })();

  /* ---------- 5. BSS Color + Spatial Reuse 判斷（p.79–81） ---------- */
  (function sr() {
    const fig = document.getElementById('fig-sr-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-sr'), 720, 250, 'Spatial Reuse 判斷');
    const msg = document.getElementById('sr-msg');
    const rIn = document.getElementById('sr-rssi'), pIn = document.getElementById('sr-pd');
    const rv = document.getElementById('sr-rssiv'), pv = document.getElementById('sr-pdv');
    const Y = d => 20 + (-50 - d) / 45 * 200;   // −50（上）… −95（下）
    function verdict(rssi, pd, intra) {
      if (rssi >= -62) return ['busy', '忙：超過 CCA-ED（−62 dBm），任何訊號都要讓'];
      if (intra) return rssi >= -82 ? ['busy', '忙：同色、高於 CCA-SD（−82 dBm），要讓（記 Intra-BSS NAV）'] : ['idle', '閒：低於 −82 dBm，解不出來，照常競爭'];
      if (rssi < -82) return ['idle', '閒：低於 −82 dBm，照常競爭'];
      if (rssi < pd) return ['sr', `可以忽略它（低於 OBSS_PD ${pd} dBm）→ 照送，但要降低發射功率`];
      return ['busy', `忙：異色但高於 OBSS_PD ${pd} dBm，要讓（記 Basic NAV）`];
    }
    function draw() {
      const rssi = +rIn.value, pd = +pIn.value;
      rv.textContent = rssi + ' dBm'; pv.textContent = pd + ' dBm';
      clear(svg);
      // 刻度
      S('line', { x1: 80, y1: Y(-50), x2: 80, y2: Y(-95), stroke: 'var(--muted)' }, svg);
      for (let d = -50; d >= -95; d -= 5) {
        S('line', { x1: 76, y1: Y(d), x2: 80, y2: Y(d), stroke: 'var(--muted)' }, svg);
        S('text', { x: 72, y: Y(d) + 4, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted t-mono', text: d }, svg);
      }
      S('text', { x: 10, y: 14, 'font-size': 10.5, cls: 't-muted', text: '收到的功率（dBm）' }, svg);
      const line = (d, label, c, dash) => {
        S('line', { x1: 80, y1: Y(d), x2: 600, y2: Y(d), stroke: col(c), 'stroke-width': 1.4, 'stroke-dasharray': dash }, svg);
        S('text', { x: 598, y: Y(d) - 4, 'text-anchor': 'end', 'font-size': 10.5, 'font-weight': 700, fill: col(c), text: label }, svg);
      };
      line(-62, 'CCA-ED −62', 'red');
      line(-82, 'CCA-SD −82', 'orange');
      line(pd, 'OBSS_PD ' + pd, 'purple', '5 4');
      // 兩個情境欄
      [['同色（intra-BSS）', true, 150], ['異色（inter-BSS）', false, 360]].forEach(([t, intra, x]) => {
        const [v] = verdict(rssi, pd, intra);
        const c = v === 'busy' ? 'red' : v === 'sr' ? 'green' : 'accent';
        S('text', { x: x + 70, y: 236, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, text: t }, svg);
        S('circle', { cx: x + 70, cy: Y(rssi), r: 9, fill: soft(c), stroke: col(c), 'stroke-width': 2 }, svg);
        S('text', { x: x + 86, y: Y(rssi) + 4, 'font-size': 11.5, 'font-weight': 700, fill: col(c), text: v === 'busy' ? '讓' : v === 'sr' ? 'SR：照送' : '閒置' }, svg);
      });
      // 發射功率示意
      const frac = 1 - (pd + 82) / 20 * 0.65;
      S('text', { x: 620, y: 34, 'font-size': 10.5, 'font-weight': 700, text: 'SR 發射功率' }, svg);
      S('rect', { x: 640, y: 44, width: 30, height: 180, rx: 3, fill: 'var(--surface-2)', stroke: 'var(--border)' }, svg);
      S('rect', { x: 640, y: 44 + 180 * (1 - frac), width: 30, height: 180 * frac, rx: 3, fill: 'var(--green-soft)', stroke: 'var(--green)' }, svg);
      S('text', { x: 655, y: 240, 'text-anchor': 'middle', 'font-size': 9.5, cls: 't-muted', text: '示意' }, svg);
      const a = verdict(rssi, pd, true)[1], b = verdict(rssi, pd, false)[1];
      msg.textContent = `同色：${a}。\n異色：${b}。` + (pd > -82 ? `\nOBSS_PD 調到 ${pd} dBm（高於預設 −82），所以 SR 傳送時發射功率要跟著降低（p.79）。` : '\nOBSS_PD = −82 dBm（預設）時，異色和同色的判斷一樣，沒有 SR 的空間。');
      msg.className = 'status ' + (verdict(rssi, pd, false)[0] === 'sr' ? 'ok' : 'info');
      msg.style.whiteSpace = 'pre-line';
    }
    rIn.addEventListener('input', draw); pIn.addEventListener('input', draw);
    draw();
  })();

  /* ---------- 6. TWT（p.86–87） ---------- */
  (function twt() {
    const fig = document.getElementById('fig-twt-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-twt'), 720, 200, 'TWT 時序');
    const msg = document.getElementById('twt-msg');
    const TE = 20, X = t => 110 + t / TE * 590;
    const AWAKE1 = [[1, 2], [4, 5.6], [12, 13.6]];
    const AWAKE2 = [[0, 0.8], [8, 9.6], [16, 17.6]];
    const MSG = [[0, 'AP 送 Beacon。STA2 用 Broadcast TWT：醒著讀 Beacon 裡公布的排程，讀完就睡。'], [1, 'STA1 用 Individual TWT：和 AP 協商（Negotiate a schedule）自己的喚醒時間，談好就睡。'], [4, 'STA1 約好的時間到了：醒來等 AP 的 TWT trigger，交換資料後再睡。'], [8, 'Broadcast TWT 的時間到：STA2 醒來，AP 送 trigger，交換資料。'], [10, '下一個 Beacon。STA1、STA2 都在睡，不用醒來聽每個 Beacon。'], [12, 'STA1 的下一個 TWT。'], [16, 'STA2 的下一個 Broadcast TWT。'], [18, '大部分時間都在睡覺 → 省電；而且醒來的時間錯開，也減少站台之間的競爭（p.86）。']];
    function lane(y, name, aw, u, c) {
      S('text', { x: 10, y: y + 4, 'font-size': 12, 'font-weight': 700, text: name }, svg);
      if (u > 0) S('rect', { x: X(0), y: y - 9, width: X(Math.min(u, TE)) - X(0), height: 18, rx: 3, fill: 'var(--surface-2)' }, svg);
      if (u > 7) S('text', { x: X(6.6), y: y + 4, 'text-anchor': 'middle', 'font-size': 9.5, cls: 't-muted', text: 'sleep' }, svg);
      aw.forEach(([a, b]) => tblock(svg, X, y, a, b, u, b - a >= 1.2 ? 'Awake' : '', c, { h: 18, fs: 9.5 }));
    }
    function render(u) {
      clear(svg);
      S('text', { x: 10, y: 44, 'font-size': 12, 'font-weight': 700, text: 'AP' }, svg);
      S('line', { x1: X(0), y1: 52, x2: X(TE), y2: 52, stroke: 'var(--border)' }, svg);
      [0, 10, 20].forEach(t => tblock(svg, X, 40, t, t + 0.6, u + 0.0001, 'B', 'orange', { h: 20, fs: 9.5 }));
      tblock(svg, X, 40, 1, 1.9, u, '協商', 'purple', { h: 20, fs: 9.5 });
      [4, 12].forEach(t => tblock(svg, X, 40, t, t + 0.6, u, 'T', 'red', { h: 20, fs: 9.5 }));
      [8, 16].forEach(t => tblock(svg, X, 40, t, t + 0.6, u, 'T', 'red', { h: 20, fs: 9.5 }));
      lane(100, 'STA1 個別', AWAKE1, u, 'accent');
      lane(150, 'STA2 廣播', AWAKE2, u, 'accent');
      S('text', { x: X(TE), y: 190, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted', text: 'B = Beacon　T = TWT trigger　（時間為示意）' }, svg);
      S('line', { x1: X(u), y1: 22, x2: X(u), y2: 170, stroke: 'var(--red)', opacity: 0.6 }, svg);
      msg.textContent = phase(MSG, u);
    }
    Timeline(fig, { duration: TE, render, format: () => '' });
  })();
})();
