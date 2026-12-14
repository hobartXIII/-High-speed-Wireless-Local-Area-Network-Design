/* 第 6 章：狀態轉移圖、M/M/1 模擬與 Little's Law、M/M/S/K 計算器、剩餘服務時間鋸齒圖、PK 公式曲線 */
(function () {
  const { S, clear, svgRoot, arrowDefs, Timeline } = WL;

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
  // 固定種子的亂數（mulberry32），每次重繪結果一樣
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const expo = (r, rate) => -Math.log(1 - r()) / rate;
  const f3 = v => (isFinite(v) ? v.toFixed(3) : '∞');
  const f4 = v => (!isFinite(v) ? '∞' : v !== 0 && Math.abs(v) < 1e-4 ? v.toExponential(2) : v.toFixed(4));

  /* ---------- 1. 四種模型的狀態轉移圖（p.11、p.15、p.29、p.34） ---------- */
  (function chain() {
    const fig = document.getElementById('fig-chain-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-chain'), 720, 170, '狀態轉移圖');
    const out = document.getElementById('chain-out');
    const M = {
      mm1: { n: 7, inf: true, mu: () => 'μ', txt: 'M/M/1：λₙ = λ（全部），μₙ = μ（全部）→ pₙ = ρⁿ p₀，ρ = λ/μ，要 ρ < 1' },
      mms: { n: 7, inf: true, s: 3, mu: i => (i < 3 ? (i === 1 ? 'μ' : i + 'μ') : '3μ'), txt: 'M/M/S（S = 3）：λₙ = λ；μₙ = nμ（n < S）、Sμ（n ≥ S）→ 前 S 個狀態離開速率一路變大，之後固定 Sμ；要 λ/(Sμ) < 1' },
      mm1k: { n: 6, inf: false, mu: () => 'μ', txt: 'M/M/1/K（K = 5）：λₙ = λ（n < K）、0（n = K）；μₙ = μ → 狀態 K 沒有往右的箭頭，到了就擋人；不需要 ρ < 1' },
      mmsk: { n: 6, inf: false, s: 2, mu: i => (i === 1 ? 'μ' : '2μ'), txt: 'M/M/S/K（S = 2、K = 5）：λₙ = λ（n < K）；μₙ = nμ（n < S）、Sμ（S ≤ n ≤ K）→ 第 9 節保養廠的例子' },
    };
    let cur = 'mm1';
    function draw() {
      clear(svg);
      const ar = arrowDefs(svg);
      const m = M[cur], n = m.n, gap = m.inf ? 86 : 100, x0 = 50, y = 85, r = 20;
      if (m.s) {
        const xa = x0 + gap - 30, xb = x0 + (m.s - 1) * gap + 30;
        S('rect', { x: xa, y: 30, width: xb - xa, height: 112, rx: 6, fill: 'none', stroke: 'var(--red)', 'stroke-dasharray': '4 3' }, svg);
        S('text', { x: (xa + xb) / 2, y: 160, 'text-anchor': 'middle', 'font-size': 10.5, fill: 'var(--red)', text: `μₙ = nμ 會變的區域（1 到 S−1）` }, svg);
      }
      for (let i = 0; i < n; i++) {
        const x = x0 + i * gap;
        const last = !m.inf && i === n - 1;
        if (i < n - 1 || m.inf) {
          const x2 = i < n - 1 ? x + gap : x + gap * 0.62;
          if (i < n - 1) {
            S('path', { d: `M${x + r * 0.7} ${y - r * 0.7} Q${(x + x2) / 2} ${y - 46} ${x2 - r * 0.7} ${y - r * 0.7}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.6, 'marker-end': ar('accent') }, svg);
            S('text', { x: (x + x2) / 2, y: y - 40, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--accent)', text: 'λ' }, svg);
            S('path', { d: `M${x2 - r * 0.7} ${y + r * 0.7} Q${(x + x2) / 2} ${y + 46} ${x + r * 0.7} ${y + r * 0.7}`, fill: 'none', stroke: 'var(--orange)', 'stroke-width': 1.6, 'marker-end': ar('orange') }, svg);
            S('text', { x: (x + x2) / 2, y: y + 50, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--orange)', text: m.mu(i + 1) }, svg);
          }
        }
        S('circle', { cx: x, cy: y, r, fill: last ? 'var(--red-soft)' : 'var(--surface-2)', stroke: last ? 'var(--red)' : 'var(--fg)', 'stroke-width': 1.5 }, svg);
        S('text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, text: last ? 'K' : String(i) }, svg);
        S('text', { x, y: 22, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted t-mono', text: `p${i < 10 ? '₀₁₂₃₄₅₆₇₈₉'[i] : i}` }, svg);
      }
      if (m.inf) {
        const x = x0 + (n - 1) * gap;
        S('path', { d: `M${x + r * 0.7} ${y - r * 0.7} Q${x + gap / 2} ${y - 46} ${x + gap - 20} ${y - 10}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }, svg);
        S('path', { d: `M${x + gap - 20} ${y + 10} Q${x + gap / 2} ${y + 46} ${x + r * 0.7} ${y + r * 0.7}`, fill: 'none', stroke: 'var(--orange)', 'stroke-width': 1.6, 'stroke-dasharray': '4 3', 'marker-end': ar('orange') }, svg);
        S('text', { x: x + gap - 4, y: y + 5, 'font-size': 18, 'font-weight': 700, cls: 't-muted', text: '…' }, svg);
      }
      out.textContent = m.txt + '\n上排箭頭：到達（n → n+1），下排箭頭：離開（n → n−1）。每一條「相鄰兩格的切線」都滿足 λₙ₋₁ pₙ₋₁ = μₙ pₙ。';
    }
    makeSeg(fig.querySelector('.controls'), [['mm1', 'M/M/1'], ['mms', 'M/M/S'], ['mm1k', 'M/M/1/K'], ['mmsk', 'M/M/S/K']], v => { cur = v; draw(); });
    draw();
  })();

  /* ---------- 2. M/M/1 模擬與 Little's Law ---------- */
  (function sim() {
    const fig = document.getElementById('fig-sim-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-sim'), 720, 290, 'M/M/1 模擬');
    const out = document.getElementById('sim-out');
    const TMAX = 300, MU = 1;
    let rho = 0.75, seed = 7, cust = [], steps = [], nMax = 6;
    function gen() {
      const r = rng(seed * 1000 + Math.round(rho * 100));
      cust = []; let t = 0, lastDep = 0;
      while (true) {
        t += expo(r, rho);
        if (t > TMAX) break;
        const s = expo(r, MU), start = Math.max(t, lastDep), dep = start + s;
        cust.push({ a: t, st: start, d: dep });
        lastDep = dep;
      }
      const ev = [];
      cust.forEach(c => { ev.push([c.a, 1]); ev.push([c.d, -1]); });
      ev.sort((x, y) => x[0] - y[0]);
      steps = [[0, 0]]; let n = 0; nMax = 6;
      ev.forEach(([tt, d]) => { n += d; steps.push([tt, n]); if (n > nMax) nMax = n; });
    }
    const nAt = u => { let n = 0; for (const [t, v] of steps) { if (t > u) break; n = v; } return n; };
    function render(p) {
      const u = p / 40 * TMAX;
      clear(svg);
      // 上：佇列與服務台
      const inSys = cust.filter(c => c.a <= u && c.d > u);
      const serving = inSys.find(c => c.st <= u);
      const waiting = inSys.filter(c => c !== serving);
      S('text', { x: 10, y: 22, 'font-size': 12, 'font-weight': 700, text: `到達 λ = ${rho}` }, svg);
      S('line', { x1: 110, y1: 18, x2: 150, y2: 18, stroke: 'var(--accent)', 'stroke-width': 2 }, svg);
      S('rect', { x: 150, y: 6, width: 400, height: 26, rx: 4, fill: 'var(--surface-2)', stroke: 'var(--border)' }, svg);
      const show = Math.min(waiting.length, 19);
      for (let i = 0; i < show; i++) S('circle', { cx: 540 - i * 20, cy: 19, r: 8, fill: 'var(--orange-soft)', stroke: 'var(--orange)' }, svg);
      if (waiting.length > show) S('text', { x: 158, y: 24, 'font-size': 11, 'font-weight': 700, fill: 'var(--orange)', text: `+${waiting.length - show}` }, svg);
      S('circle', { cx: 590, cy: 19, r: 16, fill: serving ? 'var(--green-soft)' : 'var(--surface-2)', stroke: serving ? 'var(--green)' : 'var(--border)', 'stroke-width': 1.5 }, svg);
      if (serving) S('circle', { cx: 590, cy: 19, r: 8, fill: 'var(--green)' }, svg);
      S('text', { x: 615, y: 23, 'font-size': 11.5, text: `服務 μ = ${MU}` }, svg);
      S('text', { x: 350, y: 48, 'text-anchor': 'middle', 'font-size': 10.5, cls: 't-muted', text: `排隊中 ${waiting.length} 人（橘）＋服務中 ${serving ? 1 : 0} 人（綠）= N(t) = ${inSys.length}` }, svg);
      // 下：N(t)
      const X = t => 50 + t / TMAX * 650, top = 66, bot = 270;
      const Y = n => bot - n / nMax * (bot - top);
      S('line', { x1: 50, y1: bot, x2: 700, y2: bot, stroke: 'var(--muted)' }, svg);
      S('line', { x1: 50, y1: top, x2: 50, y2: bot, stroke: 'var(--muted)' }, svg);
      const stepY = Math.max(1, Math.ceil(nMax / 6));
      for (let k = 0; k <= nMax; k += stepY) {
        S('text', { x: 44, y: Y(k) + 4, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted t-mono', text: k }, svg);
        S('line', { x1: 50, y1: Y(k), x2: 700, y2: Y(k), stroke: 'var(--border)', 'stroke-dasharray': '2 3' }, svg);
      }
      for (let t = 0; t <= TMAX; t += 50) S('text', { x: X(t), y: bot + 14, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted t-mono', text: t }, svg);
      S('text', { x: 14, y: top - 4, 'font-size': 11, cls: 't-muted', text: 'N(t)' }, svg);
      let d = `M${X(0)} ${Y(0)}`, area = 0, prevT = 0, prevN = 0;
      for (const [t, n] of steps) {
        if (t > u) break;
        area += prevN * (t - prevT);
        d += ` H${X(t)} V${Y(n)}`;
        prevT = t; prevN = n;
      }
      area += prevN * (u - prevT);
      d += ` H${X(u)}`;
      S('path', { d, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.4 }, svg);
      const Lth = rho / (1 - rho);
      S('line', { x1: 50, y1: Y(Lth), x2: 700, y2: Y(Lth), stroke: 'var(--red)', 'stroke-dasharray': '6 4' }, svg);
      S('text', { x: 698, y: Y(Lth) - 4, 'text-anchor': 'end', 'font-size': 10.5, fill: 'var(--red)', text: `理論 L = ρ/(1−ρ) = ${Lth.toFixed(2)}` }, svg);
      // 統計
      const arrived = cust.filter(c => c.a <= u).length;
      const done = cust.filter(c => c.d <= u);
      const Lhat = u > 0 ? area / u : 0, lam = u > 0 ? arrived / u : 0;
      const What = done.length ? done.reduce((s, c) => s + c.d - c.a, 0) / done.length : NaN;
      out.textContent =
        `時間 t = ${u.toFixed(1)}，目前 N(t) = ${inSys.length}；到達 ${arrived} 人，離開 ${done.length} 人\n` +
        `實測平均人數 L̂ = ∫N dt / t = ${Lhat.toFixed(3)}（理論 ${Lth.toFixed(3)}）\n` +
        `實測到達率 λ̂ = ${lam.toFixed(3)}；已離開者的平均停留時間 Ŵ = ${isNaN(What) ? '—' : What.toFixed(3)}（理論 1/(μ−λ) = ${(1 / (MU - rho)).toFixed(3)}）\n` +
        `Little's Law 檢查：λ̂ × Ŵ = ${isNaN(What) ? '—' : (lam * What).toFixed(3)} ≈ L̂ = ${Lhat.toFixed(3)}`;
    }
    gen();
    const tl = Timeline(fig, { duration: 40, render, format: t => `t = ${(t / 40 * TMAX).toFixed(0)} / ${TMAX}` });
    const ctl = document.getElementById('sim-ctl');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn'; btn.textContent = '🎲 換一組亂數';
    btn.addEventListener('click', () => { seed++; gen(); tl.redraw(); });
    ctl.appendChild(btn);
    makeSeg(ctl, [['0.5', 'ρ = 0.5'], ['0.75', 'ρ = 0.75（郵局）'], ['0.9', 'ρ = 0.9']], v => { rho = +v; gen(); tl.redraw(); }, '0.75');
  })();

  /* ---------- 3. M/M/S/K 計算器（式 3、4） ---------- */
  (function calc() {
    const fig = document.getElementById('fig-calc-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-calc'), 720, 210, 'pₙ 長條圖');
    const out = document.getElementById('calc-out');
    const $ = id => document.getElementById(id);
    const inL = $('calc-l'), inM = $('calc-m'), inS = $('calc-s'), inK = $('calc-k'), inInf = $('calc-inf');
    function compute() {
      const lam = +inL.value, mu = +inM.value, s = Math.max(1, Math.round(+inS.value)), inf = inInf.checked;
      let K = Math.max(1, Math.round(+inK.value));
      inK.disabled = inf;
      clear(svg);
      if (!(lam > 0 && mu > 0)) { out.textContent = 'λ、μ 要大於 0'; return; }
      const rho = lam / (s * mu);
      if (inf && rho >= 1) {
        out.textContent = `ρ = λ/(Sμ) = ${f4(rho)} ≥ 1：容量無限時系統不穩定，佇列會無限變長（p.18、p.27）。\n可以勾掉「K = ∞」改成容量有限的模型，就不需要 ρ < 1。`;
        S('text', { x: 360, y: 110, 'text-anchor': 'middle', 'font-size': 14, fill: 'var(--red)', 'font-weight': 700, text: '不穩定：ρ ≥ 1' }, svg);
        return;
      }
      if (!inf && K < s) K = s;
      // 式 3：qₙ = ∏ λ/μᵢ₊₁
      const q = [1];
      const NMAX = inf ? 20000 : K;
      for (let n = 1; n <= NMAX; n++) {
        const mun = Math.min(n, s) * mu;
        q.push(q[n - 1] * lam / mun);
        if (inf && n > s && q[n] < 1e-15 * q.reduce((a, b) => a + b, 0)) break;
      }
      const tot = q.reduce((a, b) => a + b, 0);
      const p = q.map(v => v / tot);
      let L = 0, Lq = 0;
      p.forEach((v, n) => { L += n * v; Lq += Math.max(0, n - s) * v; });
      const pK = inf ? 0 : p[K];
      const lamEff = lam * (1 - pK);
      const W = L / lamEff, Wq = Lq / lamEff;
      // 長條圖
      let show = inf ? Math.max(s + 4, p.findIndex((v, n) => n > s && v < 0.002)) : K;
      if (show < 0) show = p.length - 1;
      const nb = Math.min(show, 30) + 1;
      const pmax = Math.max(...p.slice(0, nb));
      const bw = Math.min(40, 640 / nb), x0 = 50, base = 180;
      S('line', { x1: x0, y1: base, x2: x0 + nb * bw, y2: base, stroke: 'var(--muted)' }, svg);
      for (let n = 0; n < nb; n++) {
        const h = p[n] / pmax * 140;
        const c = !inf && n === K ? 'red' : n >= s ? 'orange' : 'accent';
        S('rect', { x: x0 + n * bw + 2, y: base - h, width: bw - 4, height: Math.max(h, 0.5), fill: `var(--${c}-soft)`, stroke: `var(--${c})` }, svg);
        if (nb <= 16 || n % 2 === 0) S('text', { x: x0 + n * bw + bw / 2, y: base + 14, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted t-mono', text: n }, svg);
        if (nb <= 12) S('text', { x: x0 + n * bw + bw / 2, y: base - h - 4, 'text-anchor': 'middle', 'font-size': 9.5, cls: 't-mono', text: p[n].toFixed(3) }, svg);
      }
      S('text', { x: x0, y: 16, 'font-size': 11, cls: 't-muted', text: `pₙ（n = 0 到 ${nb - 1}${inf && nb - 1 < p.length - 1 ? '，後面太小沒畫' : ''}）` }, svg);
      const model = `M/M/${s}${inf ? '' : '/' + K}`;
      let txt = `${model}：λ/μ = ${f4(lam / mu)}，ρ = λ/(Sμ) = ${f4(rho)}${!inf ? '（容量有限，不需要 ρ < 1）' : ''}\n` +
        `p₀ = ${f4(p[0])}${!inf ? `，p_K = p${K} = ${f4(pK)}（呼損率）` : ''}\n` +
        `L = ${f4(L)}，Lq = ${f4(Lq)}，忙碌的服務台平均 ${f4(L - Lq)} 台\n` +
        (!inf ? `λeff = λ(1 − p_K) = ${f4(lamEff)}，被擋掉 λp_K = ${f4(lam * pK)}\n` : '') +
        `W = L/${inf ? 'λ' : 'λeff'} = ${f4(W)}，Wq = Lq/${inf ? 'λ' : 'λeff'} = ${f4(Wq)}（時間單位和 λ 相同；λ 是每小時，W 就是小時，× 60 = ${f3(W * 60)} / ${f3(Wq * 60)} 分鐘）`;
      if (inf && s === 1) txt += `\n公式對照：λ/(μ−λ) = ${f4(lam / (mu - lam))}，λ²/(μ(μ−λ)) = ${f4(lam * lam / (mu * (mu - lam)))}`;
      out.textContent = txt;
    }
    const ctl = $('calc-ctl');
    const presets = document.createElement('div');
    presets.className = 'seg';
    presets.innerHTML = '<button type="button" data-p="post">郵局 M/M/1</button><button type="button" data-p="garage">保養廠 M/M/2/5</button><button type="button" data-p="theater">戲院 M/M/3/30</button>';
    ctl.prepend(presets);
    const P = { post: [30, 40, 1, 5, true], garage: [2, 1.5, 2, 5, false], theater: [6, 12, 3, 30, false] };
    presets.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const v = P[b.dataset.p];
      inL.value = v[0]; inM.value = v[1]; inS.value = v[2]; inK.value = v[3]; inInf.checked = v[4];
      compute();
    });
    [inL, inM, inS, inK, inInf].forEach(el => el.addEventListener('input', compute));
    inInf.addEventListener('change', compute);
    compute();
  })();

  /* ---------- 4. 剩餘服務時間 R(t) 的鋸齒圖（p.60–61） ---------- */
  (function residual() {
    const fig = document.getElementById('fig-res-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-res'), 720, 220, '剩餘服務時間鋸齒圖');
    const out = document.getElementById('res-out');
    const LAM = 0.5, ES = 1, TVIEW = 40, TRUN = 5000;
    let kind = 'M', seed = 3;
    function draw() {
      const r = rng(seed * 17 + (kind === 'M' ? 1 : 2));
      const cs = []; let t = 0, lastDep = 0;
      while (true) {
        t += expo(r, LAM);
        if (t > TRUN) break;
        const sv = kind === 'M' ? expo(r, 1 / ES) : ES;
        const st = Math.max(t, lastDep);
        cs.push({ a: t, st, s: sv, d: st + sv });
        lastDep = st + sv;
      }
      clear(svg);
      const X = x => 40 + x / TVIEW * 660, base = 190, top = 20, ymax = 4.5;
      const Y = v => base - Math.min(v, ymax) / ymax * (base - top);
      S('line', { x1: 40, y1: base, x2: 700, y2: base, stroke: 'var(--muted)' }, svg);
      S('line', { x1: 40, y1: top, x2: 40, y2: base, stroke: 'var(--muted)' }, svg);
      S('text', { x: 10, y: top + 4, 'font-size': 11, cls: 't-muted', text: 'R(t)' }, svg);
      for (let k = 0; k <= TVIEW; k += 5) S('text', { x: X(k), y: base + 14, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted t-mono', text: k }, svg);
      for (let k = 1; k <= 4; k++) S('text', { x: 34, y: Y(k) + 4, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted t-mono', text: k }, svg);
      let area = 0, wsum = 0;
      cs.forEach(c => {
        const e = Math.min(c.d, TRUN);
        area += (c.s * c.s - (c.d - e) * (c.d - e)) / 2;
        wsum += c.st - c.a;
        if (c.st < TVIEW) {
          const e2 = Math.min(c.d, TVIEW);
          const h2 = c.d - e2;
          S('path', { d: `M${X(c.st)} ${base} L${X(c.st)} ${Y(c.s)} L${X(e2)} ${Y(h2)} L${X(e2)} ${base} Z`, fill: 'var(--accent-soft)', stroke: 'var(--accent)', 'stroke-width': 1.2 }, svg);
          if (c.st > c.a + 1e-9) S('line', { x1: X(c.a), y1: base + 3, x2: X(c.st), y2: base + 3, stroke: 'var(--orange)', 'stroke-width': 3 }, svg);
        }
      });
      const Rm = area / TRUN, ES2 = kind === 'M' ? 2 : 1, Rth = LAM * ES2 / 2;
      S('line', { x1: 40, y1: Y(Rm), x2: 700, y2: Y(Rm), stroke: 'var(--muted)', 'stroke-dasharray': '6 4' }, svg);
      S('text', { x: 698, y: Y(Rm) - 4, 'text-anchor': 'end', 'font-size': 10.5, cls: 't-muted', text: `平均 R̄ = ${Rm.toFixed(3)}` }, svg);
      const rho = LAM * ES;
      out.textContent =
        `${kind === 'M' ? '指數服務時間（cv² = 1，E[S²] = 2）' : '固定服務時間（cv² = 0，E[S²] = 1）'}，λ = ${LAM}、E[S] = ${ES}、ρ = ${rho}\n` +
        `模擬 ${TRUN} 單位時間、${cs.length} 位顧客（圖只畫前 ${TVIEW}；橘線是那位顧客排隊等的時間）\n` +
        `實測 E[R] = 三角形面積和 ÷ 時間 = ${Rm.toFixed(3)}，理論 λE[S²]/2 = ${Rth.toFixed(3)}\n` +
        `實測平均等候 E[W] = ${(wsum / cs.length).toFixed(3)}，PK 公式 E[R]/(1−ρ) = ${(Rth / (1 - rho)).toFixed(3)}（亂數模擬，會有一點誤差）`;
    }
    const ctl = fig.querySelector('.controls');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn'; btn.textContent = '🎲 換一組亂數';
    btn.addEventListener('click', () => { seed++; draw(); });
    ctl.appendChild(btn);
    makeSeg(ctl, [['M', '指數服務（M/M/1）'], ['D', '固定服務（M/D/1）']], v => { kind = v; draw(); });
    draw();
  })();

  /* ---------- 5. PK 公式曲線（p.63、p.65） ---------- */
  (function pk() {
    const fig = document.getElementById('fig-pk-wrap');
    if (!fig) return;
    const svg = svgRoot(document.getElementById('fig-pk'), 720, 260, 'PK 公式曲線');
    const out = document.getElementById('pk-out');
    const inR = document.getElementById('pk-r'), inC = document.getElementById('pk-c');
    const Ls = (r, c) => r / (1 - r) + r * r / (2 * (1 - r)) * (c - 1);
    const X = r => 50 + r * 640, YMAX = 12, top = 14, base = 230;
    const Y = v => base - Math.min(v, YMAX) / YMAX * (base - top);
    function curve(c, color, w) {
      let d = '';
      for (let r = 0; r <= 0.985; r += 0.005) {
        const v = Ls(r, c);
        d += (d ? ' L' : 'M') + `${X(r).toFixed(1)} ${Y(v).toFixed(1)}`;
        if (v > YMAX) break;
      }
      S('path', { d, fill: 'none', stroke: color, 'stroke-width': w }, svg);
    }
    function draw() {
      const r = +inR.value, c = +inC.value;
      document.getElementById('pk-rv').textContent = r.toFixed(2);
      document.getElementById('pk-cv').textContent = c.toFixed(1);
      clear(svg);
      S('line', { x1: 50, y1: base, x2: 690, y2: base, stroke: 'var(--muted)' }, svg);
      S('line', { x1: 50, y1: top, x2: 50, y2: base, stroke: 'var(--muted)' }, svg);
      for (let k = 0; k <= YMAX; k += 2) {
        S('text', { x: 44, y: Y(k) + 4, 'text-anchor': 'end', 'font-size': 10, cls: 't-muted t-mono', text: k }, svg);
        S('line', { x1: 50, y1: Y(k), x2: 690, y2: Y(k), stroke: 'var(--border)', 'stroke-dasharray': '2 3' }, svg);
      }
      for (let k = 0; k <= 10; k += 2) S('text', { x: X(k / 10), y: base + 14, 'text-anchor': 'middle', 'font-size': 10, cls: 't-muted t-mono', text: (k / 10).toFixed(1) }, svg);
      S('text', { x: 690, y: base - 6, 'text-anchor': 'end', 'font-size': 11, cls: 't-muted', text: 'ρ' }, svg);
      S('text', { x: 56, y: top + 10, 'font-size': 11, cls: 't-muted', text: 'Ls' }, svg);
      [0, 1, 2].forEach(cc => curve(cc, 'var(--muted)', 1.2));
      S('text', { x: 80, y: top + 26, 'font-size': 11, cls: 't-muted', text: '灰線由右到左：cv² = 0（M/D/1）、1（M/M/1）、2' }, svg);
      S('text', { x: 80, y: top + 44, 'font-size': 11, 'font-weight': 700, fill: 'var(--accent)', text: `藍線：目前的 cv² = ${c.toFixed(1)}` }, svg);
      curve(c, 'var(--accent)', 2.4);
      const v = Ls(r, c);
      S('line', { x1: X(r), y1: base, x2: X(r), y2: Y(v), stroke: 'var(--accent)', 'stroke-dasharray': '3 3' }, svg);
      S('circle', { cx: X(r), cy: Y(v), r: 5, fill: 'var(--accent)' }, svg);
      const Lq = v - r, W = v / r, Wq = W - 1, mm1 = r / (1 - r);
      out.textContent =
        `ρ = ${r.toFixed(2)}、cv² = ${c.toFixed(1)}：Ls = ρ/(1−ρ) + ρ²/(2(1−ρ))·(cv² − 1) = ${mm1.toFixed(3)} + ${(v - mm1).toFixed(3)} = ${v.toFixed(3)}\n` +
        `Lq = Ls − ρ = ${Lq.toFixed(3)}；Ws = Ls/λ = ${W.toFixed(3)} × E[S]；Wq = Ws − E[S] = ${Wq.toFixed(3)} × E[S]\n` +
        `同樣 ρ 的 M/M/1（cv² = 1）：Ls = ${mm1.toFixed(3)}，${c < 1 ? '現在比較短' : c > 1 ? '現在比較長' : '一樣'}`;
    }
    [inR, inC].forEach(el => el.addEventListener('input', draw));
    draw();
  })();
})();
