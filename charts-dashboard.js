/* BonoAlerta · Gráficos de la cartera (Apache ECharts).
   Solo lectura: calcula todo en el navegador con los expedientes ya cargados de la empresa actual. */
(function (global) {
  'use strict';
  const array = value => Array.isArray(value) ? value : [];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const normal = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
  const fmt = new Intl.NumberFormat('es-CR');
  const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const MONTHS_LONG = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

  // Paleta validada (dataviz validate_palette.js) contra la tarjeta clara #ffffff y la oscura #192e34.
  const PALETTE = {
    light: {series:['#257de0','#f47230','#00b894'], single:'#257de0', ordinal:['#84b9f3','#519ced','#257de0','#1b64be','#0f4a96'],
      grid:'#e7e7e7', axis:'#c2c2c2', spark:'#a3b1b3', up:'#006c10', down:'#b23a2f', hover:'rgba(13,91,102,.06)'},
    dark: {series:['#338ced','#e76624','#00a888'], single:'#338ced', ordinal:['#1757ac','#2370cd','#338ced','#6aabf1','#9dc8f7'],
      grid:'rgba(255,255,255,.08)', axis:'rgba(255,255,255,.24)', spark:'#6f8a8e', up:'#53c556', down:'#ff9a90', hover:'rgba(255,255,255,.05)'}
  };
  const STATUS = {good:'#0aac23', warning:'#fbb315', serious:'#f18a59', critical:'#dc3c3d'};
  const MILESTONES = {
    reg:{label:'Registrado', re:/^REGISTRADO( BATCH)?$/}, rev:{label:'Revisado por la entidad', re:/^REVISADO POR LA ENTIDAD$/},
    apr:{label:'Aprobado en revisión BANHVI', re:/^APROBADO EN REVISION BANHVI$/}, emi:{label:'Emitido', re:/^EMITIDO$/},
    frm:{label:'Formalizado', re:/^FORMALIZAD[OA]$/}, pag:{label:'Pagado', re:/^PAGAD[OA]\b/}, liq:{label:'Caso liquidado', re:/^CASO LIQUIDADO$/}
  };
  const PERIODS = [['6','6 meses'],['12','12 meses'],['24','24 meses'],['all','Todo']];

  function dayOf(value) {
    const parsed = global.BonoCase?.parseDate?.(value);
    if (parsed != null) return parsed;
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || ''));
    return match ? Date.UTC(+match[3], +match[2] - 1, +match[1]) / 864e5 : null;
  }
  function todayDay() {
    const iso = global.BonoCase?.todayISO?.() || new Date().toISOString().slice(0, 10);
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 864e5;
  }
  const monthKey = day => new Date(day * 864e5).toISOString().slice(0, 7);
  const monthStart = (key, offset = 0) => { const [y, m] = key.split('-').map(Number); return Date.UTC(y, m - 1 + offset, 1) / 864e5; };
  const monthLabel = key => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${String(y).slice(2)}`; };
  const monthLong = key => { const [y, m] = key.split('-').map(Number); return `${MONTHS_LONG[m - 1]} ${y}`; };
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  const median = values => quantile([...values].sort((a, b) => a - b), .5);

  function caseModel(watch, profile) {
    const states = array(watch.last_states).map((state, index) => ({index, day:dayOf(state.date), text:String(state.description || '').trim()}))
      .filter(state => state.day != null && state.text);
    const m = {};
    for (const state of states) {
      const key = normal(state.text);
      for (const [id, def] of Object.entries(MILESTONES)) if (def.re.test(key) && (m[id] == null || state.day < m[id])) m[id] = state.day;
    }
    if (m.reg == null && states.length) m.reg = Math.min(...states.map(state => state.day));
    const latest = [...states].sort((a, b) => b.day - a.day || a.index - b.index)[0];
    return {watch, profile:profile || {}, m, latest:latest?.text || null, entity:String(profile?.financial_entity || '').trim() || 'Sin entidad registrada', modality:profile?.modality || 'unconfirmed'};
  }

  function mount({container, getData, onOpen = () => {}}) {
    if (typeof container === 'string') container = document.querySelector(container);
    if (!container) throw new Error('Falta el contenedor de gráficos');
    let charts = [], observers = [], dirty = true, filters = {period:'12', entity:'', modality:''}, tableViews = new Set(), deadlineFocus = null;
    const isDark = () => document.documentElement.classList.contains('admin-dark');
    const visible = () => !container.classList.contains('hidden') && container.offsetParent !== null;
    const css = name => getComputedStyle(container).getPropertyValue(name).trim();

    function theme() {
      const dark = isDark(), pal = PALETTE[dark ? 'dark' : 'light'];
      return {...pal, dark, ink:css('--ink') || (dark ? '#e6f1ef' : '#12323a'), muted:css('--muted') || (dark ? '#aec3c4' : '#6b7f83'),
        surface:css('--card') || (dark ? '#192e34' : '#ffffff'), line:css('--line') || (dark ? '#365359' : '#dfe7e1'), font:"'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"};
    }
    function base(t, description) {
      return {
        backgroundColor:'transparent', animationDuration:650, animationEasing:'cubicOut', animationDurationUpdate:450,
        textStyle:{fontFamily:t.font, color:t.muted, fontSize:12},
        aria:{enabled:true, label:{description}},
        tooltip:{confine:true, backgroundColor:t.surface, borderColor:t.line, borderWidth:1, padding:[10, 12], textStyle:{color:t.ink, fontFamily:t.font, fontSize:12},
          extraCssText:`border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,${t.dark ? '.45' : '.12'});`, className:'bc-tooltip'}
      };
    }
    const tipRow = (color, value, label, stroke = true) => `<div class="bc-tip-row"><i class="${stroke ? 'bc-key-line' : 'bc-key-dot'}" style="background:${color}"></i><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
    const tipHead = text => `<div class="bc-tip-head">${esc(text)}</div>`;
    const valueAxis = (t, extra = {}) => ({type:'value', minInterval:1, axisLabel:{color:t.muted, formatter:value => fmt.format(value)}, splitLine:{lineStyle:{color:t.grid, width:1, type:'solid'}}, axisLine:{show:false}, axisTick:{show:false}, ...extra});
    const categoryAxis = (t, data, extra = {}) => ({type:'category', data, axisLine:{lineStyle:{color:t.axis}}, axisTick:{show:false}, axisLabel:{color:t.muted}, ...extra});

    function rowsFromData() {
      const data = getData() || {}, profiles = new Map(array(data.profiles).map(p => [p.watch_id, p]));
      return array(data.watches).map(w => caseModel(w, profiles.get(w.id)));
    }

    function dispose() {
      observers.forEach(o => o.disconnect()); observers = [];
      charts.forEach(c => { try { c.dispose(); } catch {} }); charts = [];
    }
    function chartIn(el, option) {
      const chart = global.echarts.init(el, null, {renderer:'canvas'});
      chart.setOption(option);
      const observer = new ResizeObserver(() => chart.resize());
      observer.observe(el);
      observers.push(observer); charts.push(chart);
      return chart;
    }

    function card({id, title, subtitle, wide = false, current = false, table}) {
      const fig = document.createElement('figure');
      fig.className = `bc-card${wide ? ' bc-wide' : ''}`;
      fig.dataset.bcCard = id;
      const showTable = tableViews.has(id);
      fig.innerHTML = `<figcaption><div><h4></h4><p></p></div><div class="bc-card-tools">${current ? '<span class="bc-tag">Situación actual</span>' : ''}<button type="button" class="bc-toggle" aria-pressed="${showTable}"><i class="bi ${showTable ? 'bi-bar-chart' : 'bi-table'}" aria-hidden="true"></i><span>${showTable ? 'Ver gráfico' : 'Ver tabla'}</span></button></div></figcaption><div class="bc-plot" role="img"></div><div class="bc-table" hidden></div>`;
      fig.querySelector('h4').textContent = title;
      fig.querySelector('figcaption p').textContent = subtitle;
      const plot = fig.querySelector('.bc-plot'), tableBox = fig.querySelector('.bc-table');
      plot.setAttribute('aria-label', `${title}. ${subtitle}`);
      if (table) {
        const tbl = document.createElement('table'), thead = tbl.createTHead().insertRow(), body = tbl.createTBody();
        table.columns.forEach(col => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = col; thead.appendChild(th); });
        table.rows.forEach(row => { const tr = body.insertRow(); row.forEach((cell, i) => { const c = i === 0 ? document.createElement('th') : document.createElement('td'); if (i === 0) c.scope = 'row'; c.textContent = cell; tr.appendChild(c); }); });
        tableBox.appendChild(tbl);
      }
      plot.hidden = showTable; tableBox.hidden = !showTable;
      fig.querySelector('.bc-toggle').addEventListener('click', event => {
        const on = !tableViews.has(id); if (on) tableViews.add(id); else tableViews.delete(id);
        plot.hidden = on; tableBox.hidden = !on;
        const button = event.currentTarget; button.setAttribute('aria-pressed', String(on));
        button.innerHTML = `<i class="bi ${on ? 'bi-bar-chart' : 'bi-table'}" aria-hidden="true"></i><span>${on ? 'Ver gráfico' : 'Ver tabla'}</span>`;
        if (!on) charts.forEach(c => { if (c.getDom() === plot) c.resize(); });
      });
      return {fig, plot};
    }
    function emptyCard(id, title, subtitle, message, current) {
      const {fig, plot} = card({id, title, subtitle, current});
      plot.removeAttribute('role'); plot.className = 'bc-empty'; plot.textContent = message;
      fig.querySelector('.bc-toggle').hidden = true;
      return fig;
    }

    function sparkline(values, t, color) {
      if (values.length < 2) return '';
      const w = 104, h = 30, max = Math.max(1, ...values), step = w / (values.length - 1);
      const pts = values.map((v, i) => [i * step, h - 3 - (v / max) * (h - 8)]);
      const last = pts[pts.length - 1];
      return `<svg class="bc-spark" viewBox="-4 -4 ${w + 8} ${h + 6}" width="${w + 8}" height="${h + 6}" aria-hidden="true"><polyline points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${t.spark}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4" fill="${color}" stroke="${t.surface}" stroke-width="2"/></svg>`;
    }

    function draw() {
      dirty = false; dispose();
      const t = theme();
      if (!global.echarts) { container.innerHTML = '<div class="bc-shell"><p class="bc-empty">La biblioteca de gráficos no se cargó. Recargá la página con Ctrl+F5.</p></div>'; return; }
      const all = rowsFromData();
      const entities = [...new Set(all.map(r => r.entity))].sort((a, b) => a.localeCompare(b, 'es'));
      const modalityList = array(global.BonoCase?.modalities);
      const modalities = [...new Set(all.map(r => r.modality))];
      if (filters.entity && !entities.includes(filters.entity)) filters.entity = '';
      if (filters.modality && !modalities.includes(filters.modality)) filters.modality = '';
      const rows = all.filter(r => (!filters.entity || r.entity === filters.entity) && (!filters.modality || r.modality === filters.modality));
      const today = todayDay(), thisMonth = monthKey(today);
      const earliest = Math.min(today, ...rows.map(r => r.m.reg).filter(d => d != null));
      const span = filters.period === 'all' ? Math.min(60, Math.max(6, (new Date(today * 864e5).getUTCFullYear() - new Date(earliest * 864e5).getUTCFullYear()) * 12 + new Date(today * 864e5).getUTCMonth() - new Date(earliest * 864e5).getUTCMonth() + 1)) : Number(filters.period);
      const months = Array.from({length:span}, (_, i) => monthKey(monthStart(thisMonth, i - span + 1)));
      const start = monthStart(months[0]), prevStart = filters.period === 'all' ? null : monthStart(months[0], -span);
      const inPeriod = day => day != null && day >= start && day <= today;
      const inPrev = day => prevStart != null && day != null && day >= prevStart && day < start;
      const metaDays = (() => { const counts = {}; rows.forEach(r => { const d = Number(r.profile.deadline_days) || 90; counts[d] = (counts[d] || 0) + 1; }); return Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 90); })();
      const periodText = filters.period === 'all' ? `los últimos ${span} meses con datos` : `los últimos ${span} meses`;

      const shell = document.createElement('div'); shell.className = 'bc-shell';
      const optionList = (items, value, allLabel) => `<option value="">${allLabel}</option>` + items.map(([id, label]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
      shell.innerHTML = `<header class="bc-head"><div><p class="eyebrow">ANALÍTICA</p><h3 id="charts-title">Gráficos de la cartera</h3><p>Calculados con el historial BANHVI guardado de cada expediente. Solo lectura.</p></div></header>
        <div class="bc-filters" role="group" aria-label="Filtros de los gráficos">
          <div class="bc-segmented" role="radiogroup" aria-label="Período">${PERIODS.map(([id, label]) => `<button type="button" role="radio" aria-checked="${filters.period === id}" data-bc-period="${id}">${label}</button>`).join('')}</div>
          ${entities.length > 1 ? `<label class="bc-select"><span>Entidad</span><select data-bc-filter="entity">${optionList(entities.map(e => [e, e]), filters.entity, 'Todas')}</select></label>` : ''}
          ${modalities.length > 1 ? `<label class="bc-select"><span>Modalidad</span><select data-bc-filter="modality">${optionList(modalities.map(id => [id, modalityList.find(m => m.id === id)?.label || id]), filters.modality, 'Todas')}</select></label>` : ''}
          <span class="bc-count">${fmt.format(rows.length)} expedientes${filters.entity || filters.modality ? ` · <button type="button" class="bc-link" data-bc-reset>Quitar filtros</button>` : ''}</span>
        </div>
        <div class="bc-kpis"></div><div class="bc-grid"></div>`;
      container.replaceChildren(shell);
      shell.querySelectorAll('[data-bc-period]').forEach(b => b.addEventListener('click', () => { filters.period = b.dataset.bcPeriod; draw(); }));
      shell.querySelectorAll('[data-bc-filter]').forEach(s => s.addEventListener('change', () => { filters[s.dataset.bcFilter] = s.value; draw(); }));
      shell.querySelector('[data-bc-reset]')?.addEventListener('click', () => { filters.entity = ''; filters.modality = ''; draw(); });

      const grid = shell.querySelector('.bc-grid');
      if (!rows.length) { grid.innerHTML = '<p class="bc-empty bc-wide">No hay expedientes con estos filtros.</p>'; return; }

      // ---------- KPIs ----------
      const count = (key, test) => rows.filter(r => test(r.m[key])).length;
      const monthly = key => months.map(mk => rows.filter(r => r.m[key] != null && monthKey(r.m[key]) === mk).length);
      const emiNow = count('emi', inPeriod), emiPrev = count('emi', inPrev), frmNow = count('frm', inPeriod), frmPrev = count('frm', inPrev);
      const formalDays = rows.filter(r => inPeriod(r.m.frm) && r.m.emi != null && r.m.frm >= r.m.emi).map(r => r.m.frm - r.m.emi);
      const formalMedian = median(formalDays);
      const delta = (now, prev) => {
        if (prevStart == null) return `<small class="bc-delta">en ${esc(periodText)}</small>`;
        const diff = now - prev, cls = diff > 0 ? 'up' : diff < 0 ? 'down' : '', icon = diff > 0 ? 'bi-arrow-up-right' : diff < 0 ? 'bi-arrow-down-right' : 'bi-dash';
        return `<small class="bc-delta ${cls}"><i class="bi ${icon}" aria-hidden="true"></i>${diff > 0 ? '+' : ''}${fmt.format(diff)} vs. ${span} meses anteriores</small>`;
      };
      const active = rows.filter(r => r.watch.enabled).length;
      const over = formalMedian != null && formalMedian > metaDays;
      const kpis = [
        `<article><span>Expedientes en la cartera</span><strong>${fmt.format(rows.length)}</strong><small class="bc-delta">${fmt.format(active)} con monitoreo activo</small></article>`,
        `<article><span>Emitidos en el período</span><div class="bc-kpi-value"><strong>${fmt.format(emiNow)}</strong>${sparkline(monthly('emi').slice(-12), t, t.series[1])}</div>${delta(emiNow, emiPrev)}</article>`,
        `<article><span>Formalizados en el período</span><div class="bc-kpi-value"><strong>${fmt.format(frmNow)}</strong>${sparkline(monthly('frm').slice(-12), t, t.series[2])}</div>${delta(frmNow, frmPrev)}</article>`,
        `<article><span>Mediana emitido → formalizado</span><strong>${formalMedian == null ? '—' : `${fmt.format(Math.round(formalMedian))} días`}</strong>${formalMedian == null ? '<small class="bc-delta">Sin formalizaciones en el período</small>' : `<small class="bc-status ${over ? 'serious' : 'good'}"><i class="bi ${over ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'}" aria-hidden="true"></i>${over ? `Sobre la meta interna de ${metaDays} días` : `Dentro de la meta interna de ${metaDays} días`} · ${fmt.format(formalDays.length)} casos</small>`}</article>`
      ];
      shell.querySelector('.bc-kpis').innerHTML = kpis.join('');

      // ---------- 1. Hitos por mes ----------
      const series = [['reg', 'Registrados'], ['emi', 'Emitidos'], ['frm', 'Formalizados']].map(([key, name], i) => ({key, name, color:t.series[i], data:monthly(key)}));
      const anyMonthly = series.some(s => s.data.some(Boolean));
      if (!anyMonthly) grid.appendChild(emptyCard('monthly', 'Hitos BANHVI por mes', `Registros, emisiones y formalizaciones en ${periodText}.`, 'Sin hitos en este período.'));
      else {
        const {fig, plot} = card({id:'monthly', wide:true, title:'Hitos BANHVI por mes', subtitle:`Expedientes que alcanzaron cada hito, según la fecha publicada por BANHVI, en ${periodText}.`,
          table:{columns:['Mes', ...series.map(s => s.name)], rows:months.map((mk, i) => [monthLong(mk), ...series.map(s => fmt.format(s.data[i]))])}});
        grid.appendChild(fig);
        const zoom = months.length > 18;
        chartIn(plot, {...base(t, `Hitos por mes. ${series.map(s => `${s.name}: ${s.data.reduce((a, b) => a + b, 0)}`).join('. ')}.`),
          color:series.map(s => s.color),
          legend:{top:0, left:0, icon:'roundRect', itemWidth:12, itemHeight:12, itemGap:18, textStyle:{color:t.muted, fontSize:12}},
          grid:{top:44, left:4, right:8, bottom:zoom ? 52 : 4, containLabel:true},
          tooltip:{...base(t).tooltip, trigger:'axis', axisPointer:{type:'shadow', shadowStyle:{color:t.hover}},
            formatter:params => tipHead(monthLong(months[params[0].dataIndex])) + params.map(p => tipRow(p.color, fmt.format(p.value), p.seriesName)).join('')},
          xAxis:categoryAxis(t, months.map(monthLabel), {axisLabel:{color:t.muted, hideOverlap:true}}),
          yAxis:valueAxis(t),
          dataZoom:zoom ? [{type:'inside', startValue:months.length - 12, endValue:months.length - 1}, {type:'slider', height:22, bottom:8, startValue:months.length - 12, endValue:months.length - 1, borderColor:t.line, fillerColor:t.dark ? 'rgba(135,223,202,.12)' : 'rgba(13,91,102,.08)', handleStyle:{color:t.surface, borderColor:t.axis}, moveHandleStyle:{color:t.axis}, textStyle:{color:t.muted}, dataBackground:{lineStyle:{color:t.axis}, areaStyle:{color:t.grid}}, labelFormatter:i => monthLabel(months[i] || months[months.length - 1])}] : [],
          series:series.map(s => ({name:s.name, type:'bar', data:s.data, barMaxWidth:16, barGap:'20%', barCategoryGap:'38%', itemStyle:{borderRadius:[4, 4, 0, 0]}, emphasis:{focus:'series'}, blur:{itemStyle:{opacity:.25}}}))
        });
      }

      // ---------- 2. Avance del trámite (cohorte registrada en el período) ----------
      const cohort = rows.filter(r => inPeriod(r.m.reg));
      const funnelKeys = ['reg', 'apr', 'emi', 'frm', 'pag'];
      if (!cohort.length) grid.appendChild(emptyCard('funnel', 'Avance del trámite', `Expedientes registrados en ${periodText}.`, 'Ningún expediente se registró en este período.'));
      else {
        const counts = funnelKeys.map(key => cohort.filter(r => r.m[key] != null).length);
        const labels = funnelKeys.map(key => MILESTONES[key].label);
        const {fig, plot} = card({id:'funnel', title:'Avance del trámite', subtitle:`De los ${fmt.format(cohort.length)} expedientes registrados en ${periodText}, cuántos alcanzaron cada hito.`,
          table:{columns:['Hito', 'Expedientes', '% de registrados'], rows:labels.map((l, i) => [l, fmt.format(counts[i]), `${Math.round(counts[i] / cohort.length * 100)} %`])}});
        plot.style.height = `${60 + funnelKeys.length * 46}px`;
        grid.appendChild(fig);
        chartIn(plot, {...base(t, `Avance del trámite. ${labels.map((l, i) => `${l}: ${counts[i]}`).join('. ')}.`),
          grid:{top:6, left:10, right:44, bottom:4, containLabel:true},
          tooltip:{...base(t).tooltip, trigger:'item', formatter:p => tipHead(labels[p.dataIndex]) + tipRow(t.ordinal[p.dataIndex], `${fmt.format(counts[p.dataIndex])} · ${Math.round(counts[p.dataIndex] / cohort.length * 100)} %`, 'de los registrados', false)},
          xAxis:valueAxis(t, {max:cohort.length, splitNumber:4}),
          yAxis:categoryAxis(t, labels, {inverse:true, axisLabel:{color:t.ink, fontSize:12, fontWeight:500}}),
          series:[{type:'bar', barMaxWidth:22, data:counts.map((v, i) => ({value:v, itemStyle:{color:t.ordinal[i], borderRadius:[0, 4, 4, 0]}})),
            label:{show:true, position:'right', distance:8, color:t.ink, fontWeight:600, formatter:p => fmt.format(p.value)},
            emphasis:{itemStyle:{opacity:.82}}, showBackground:true, backgroundStyle:{color:t.dark ? 'rgba(255,255,255,.03)' : 'rgba(13,91,102,.035)', borderRadius:[0, 4, 4, 0]}}]
        });
      }

      // ---------- 3. Tiempo por etapa ----------
      const transitions = [
        {label:'Revisión BANHVI', from:r => r.m.rev ?? r.m.reg, to:r => r.m.apr, note:'revisado por la entidad → aprobado'},
        {label:'Formalización', from:r => r.m.emi, to:r => r.m.frm, note:'emitido → formalizado'},
        {label:'Liquidación', from:r => r.m.pag, to:r => r.m.liq, note:'pagado → caso liquidado'},
        {label:'Ciclo completo', from:r => r.m.reg, to:r => r.m.frm, note:'registrado → formalizado'}
      ].map(tr => {
        const days = rows.filter(r => inPeriod(tr.to(r)) && tr.from(r) != null && tr.to(r) >= tr.from(r)).map(r => tr.to(r) - tr.from(r)).sort((a, b) => a - b);
        return {...tr, n:days.length, med:quantile(days, .5), q1:quantile(days, .25), q3:quantile(days, .75)};
      }).filter(tr => tr.n);
      if (!transitions.length) grid.appendChild(emptyCard('times', 'Tiempo por etapa', `Etapas completadas en ${periodText}.`, 'Sin etapas completadas en este período.'));
      else {
        const {fig, plot} = card({id:'times', title:'Tiempo por etapa', subtitle:`Mediana en días de las etapas que terminaron en ${periodText}. La línea marca el rango donde cae la mitad de los casos.`,
          table:{columns:['Etapa', 'Mediana (días)', 'Mitad de los casos (días)', 'Expedientes'], rows:transitions.map(tr => [`${tr.label} (${tr.note})`, fmt.format(Math.round(tr.med)), `${fmt.format(Math.round(tr.q1))}–${fmt.format(Math.round(tr.q3))}`, fmt.format(tr.n)])}});
        plot.style.height = `${60 + transitions.length * 52}px`;
        grid.appendChild(fig);
        chartIn(plot, {...base(t, `Tiempo por etapa. ${transitions.map(tr => `${tr.label}: mediana ${Math.round(tr.med)} días`).join('. ')}.`),
          grid:{top:6, left:10, right:64, bottom:4, containLabel:true},
          tooltip:{...base(t).tooltip, trigger:'axis', axisPointer:{type:'shadow', shadowStyle:{color:t.hover}}, formatter:params => {
            const tr = transitions[params[0].dataIndex];
            return tipHead(`${tr.label} · ${tr.note}`) + tipRow(t.single, `${fmt.format(Math.round(tr.med))} días`, 'mediana') + tipRow(t.muted, `${fmt.format(Math.round(tr.q1))}–${fmt.format(Math.round(tr.q3))} días`, 'la mitad de los casos') +
              (tr.label === 'Formalización' ? `<div class="bc-tip-note">Meta interna: ${metaDays} días</div>` : '') + `<div class="bc-tip-note">${fmt.format(tr.n)} expedientes</div>`;
          }},
          xAxis:valueAxis(t, {name:'días', nameLocation:'end', nameGap:6, nameTextStyle:{color:t.muted, align:'left'}}),
          yAxis:categoryAxis(t, transitions.map(tr => tr.label), {inverse:true, axisLabel:{color:t.ink, fontWeight:500}}),
          series:[
            {type:'bar', barMaxWidth:20, data:transitions.map(tr => Math.round(tr.med)), itemStyle:{color:t.single, borderRadius:[0, 4, 4, 0]},
              emphasis:{itemStyle:{opacity:.82}}, z:2},
            {type:'custom', z:3, silent:true, data:transitions.map((tr, i) => [i, tr.q1, tr.q3, Math.round(tr.med)]), renderItem:(params, api) => {
              const a = api.coord([api.value(1), api.value(0)]), b = api.coord([api.value(2), api.value(0)]), m = api.coord([api.value(3), api.value(0)]), cap = 5;
              const style = {stroke:t.ink, lineWidth:1.5, opacity:.5};
              return {type:'group', children:[
                {type:'line', shape:{x1:a[0], y1:a[1], x2:b[0], y2:b[1]}, style},
                {type:'line', shape:{x1:a[0], y1:a[1] - cap, x2:a[0], y2:a[1] + cap}, style},
                {type:'line', shape:{x1:b[0], y1:b[1] - cap, x2:b[0], y2:b[1] + cap}, style},
                {type:'text', style:{x:Math.max(b[0], m[0]) + 8, y:m[1], text:`${fmt.format(api.value(3))} d`, fill:t.ink, font:`600 12px ${t.font}`, verticalAlign:'middle', align:'left'}}]};
            }}
          ]
        });
      }

      // ---------- 5. Estado BANHVI actual ----------
      const stateCounts = new Map();
      rows.forEach(r => { const k = r.latest || 'Sin consulta guardada'; stateCounts.set(k, (stateCounts.get(k) || 0) + 1); });
      let states = [...stateCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
      if (states.length > 8) { const rest = states.slice(7).reduce((s, [, v]) => s + v, 0); states = [...states.slice(0, 7), [`Otros (${states.length - 7} estados)`, rest]]; }
      {
        const pretty = s => (s.charAt(0) + s.slice(1).toLocaleLowerCase('es')).replace(/\bbanhvi\b/gi, 'BANHVI');
        const {fig, plot} = card({id:'states', current:true, title:'Estado BANHVI actual', subtitle:'Último estado publicado por BANHVI para cada expediente.',
          table:{columns:['Estado', 'Expedientes'], rows:states.map(([k, v]) => [k, fmt.format(v)])}});
        plot.style.height = `${60 + states.length * 40}px`;
        grid.appendChild(fig);
        chartIn(plot, {...base(t, `Estado BANHVI actual. ${states.map(([k, v]) => `${k}: ${v}`).join('. ')}.`),
          grid:{top:6, left:10, right:40, bottom:4, containLabel:true},
          tooltip:{...base(t).tooltip, trigger:'item', formatter:p => tipHead(states[p.dataIndex][0]) + tipRow(t.single, `${fmt.format(p.value)} · ${Math.round(p.value / rows.length * 100)} %`, 'de la cartera', false)},
          xAxis:valueAxis(t, {splitNumber:4}),
          yAxis:categoryAxis(t, states.map(([k]) => /^Otros \(/.test(k) ? k : pretty(k)), {inverse:true, axisLabel:{color:t.ink, width:190, overflow:'truncate'}}),
          series:[{type:'bar', barMaxWidth:20, data:states.map(([, v]) => v), itemStyle:{color:t.single, borderRadius:[0, 4, 4, 0]},
            label:{show:true, position:'right', distance:8, color:t.ink, fontWeight:600}, emphasis:{itemStyle:{opacity:.82}}}]
        });
      }

      // ---------- 6. Etapa interna ----------
      const stageList = array(global.BonoCase?.stages);
      if (stageList.length) {
        const norm = id => global.BonoCase?.normalizeStage ? global.BonoCase.normalizeStage(id) : id;
        const stageCounts = stageList.map(s => rows.filter(r => norm(r.profile.workflow_stage || 'prequalification') === s.id).length);
        const {fig, plot} = card({id:'stages', current:true, title:'Etapa interna del equipo', subtitle:'Dónde está cada expediente en el trabajo de tu equipo (lo que BANHVI no publica).',
          table:{columns:['Etapa interna', 'Expedientes'], rows:stageList.map((s, i) => [s.label, fmt.format(stageCounts[i])])}});
        plot.style.height = `${60 + stageList.length * 40}px`;
        grid.appendChild(fig);
        chartIn(plot, {...base(t, `Etapa interna. ${stageList.map((s, i) => `${s.label}: ${stageCounts[i]}`).join('. ')}.`),
          grid:{top:6, left:10, right:40, bottom:4, containLabel:true},
          tooltip:{...base(t).tooltip, trigger:'item', formatter:p => tipHead(stageList[p.dataIndex].label) + tipRow(t.single, fmt.format(p.value), 'expedientes', false)},
          xAxis:valueAxis(t, {splitNumber:4}),
          yAxis:categoryAxis(t, stageList.map(s => s.label), {inverse:true, axisLabel:{color:t.ink}}),
          series:[{type:'bar', barMaxWidth:20, data:stageCounts, itemStyle:{color:t.single, borderRadius:[0, 4, 4, 0]},
            label:{show:true, position:'right', distance:8, color:t.ink, fontWeight:600}, emphasis:{itemStyle:{opacity:.82}}}]
        });
      }
      // ---------- 4. Plazo de formalización (emitidos pendientes) ----------
      const pending = rows.map(r => { let info = null; try { info = global.BonoCase?.formalizationInfo?.(r.watch, r.profile); } catch {} return {r, info}; })
        .filter(x => x.info && !x.info.completed && Number.isFinite(Number(x.info.days)));
      const buckets = [
        {key:'over', label:'Vencido', color:STATUS.critical, test:d => d < 0},
        {key:'d10', label:'0–10 días', color:STATUS.serious, test:d => d >= 0 && d <= 10},
        {key:'d30', label:'11–30 días', color:STATUS.warning, test:d => d > 10 && d <= 30},
        {key:'ok', label:'Más de 30 días', color:STATUS.good, test:d => d > 30}
      ].map(b => ({...b, items:pending.filter(x => b.test(Number(x.info.days))).sort((a, c) => Number(a.info.days) - Number(c.info.days))}));
      if (!pending.length) grid.appendChild(emptyCard('deadline', 'Plazo para formalizar', 'Expedientes emitidos que aún no se formalizan.', 'No hay expedientes emitidos pendientes de formalizar.', true));
      else {
        const {fig, plot} = card({id:'deadline', current:true, wide:true, title:'Plazo para formalizar', subtitle:`${fmt.format(pending.length)} expedientes emitidos sin formalizar, según los días que faltan para la meta interna. Tocá una barra para ver los casos.`,
          table:{columns:['Días para la meta', 'Expedientes'], rows:buckets.map(b => [b.label, fmt.format(b.items.length)])}});
        plot.style.height = `${60 + buckets.length * 44}px`;
        const body = document.createElement('div'); body.className = 'bc-split';
        const list = document.createElement('div'); list.className = 'bc-drill';
        plot.before(body); body.append(plot, fig.querySelector('.bc-table'), list);
        grid.appendChild(fig);
        const showBucket = key => {
          deadlineFocus = key; const b = buckets.find(x => x.key === key);
          if (!b) { const hint = document.createElement('p'); hint.className = 'bc-drill-hint'; hint.innerHTML = '<i class="bi bi-hand-index" aria-hidden="true"></i> Tocá una barra para ver los expedientes de ese grupo y abrirlos.'; list.replaceChildren(hint); return; }
          const head = document.createElement('div'); head.className = 'bc-drill-head';
          head.innerHTML = `<strong></strong><button type="button" class="bc-link">Cerrar</button>`;
          head.querySelector('strong').textContent = `${b.label} · ${b.items.length} expedientes`;
          head.querySelector('button').onclick = () => showBucket(null);
          const ul = document.createElement('ul');
          if (!b.items.length) { const none = document.createElement('p'); none.className = 'bc-drill-hint'; none.textContent = 'No hay expedientes en este grupo.'; list.replaceChildren(head, none); return; }
          b.items.slice(0, 30).forEach(x => {
            const li = document.createElement('li'), name = document.createElement('span'), days = document.createElement('small'), btn = document.createElement('button');
            name.textContent = x.r.watch.label || 'Sin nombre';
            const d = Number(x.info.days); days.textContent = d < 0 ? `vencido hace ${fmt.format(-d)} días` : `faltan ${fmt.format(d)} días`;
            btn.type = 'button'; btn.className = 'ghost'; btn.textContent = 'Ver'; btn.onclick = () => onOpen(x.r.watch.id);
            li.append(name, days, btn); ul.appendChild(li);
          });
          list.replaceChildren(head, ul);
        };
        const chart = chartIn(plot, {...base(t, `Plazo para formalizar. ${buckets.map(b => `${b.label}: ${b.items.length}`).join('. ')}.`),
          grid:{top:6, left:10, right:40, bottom:4, containLabel:true},
          tooltip:{...base(t).tooltip, trigger:'item', formatter:p => tipHead(buckets[p.dataIndex].label) + tipRow(buckets[p.dataIndex].color, fmt.format(p.value), 'expedientes', false) + '<div class="bc-tip-note">Tocá para ver la lista</div>'},
          xAxis:valueAxis(t, {splitNumber:4}),
          yAxis:categoryAxis(t, buckets.map(b => b.label), {inverse:true, axisLabel:{color:t.ink, fontWeight:500}}),
          series:[{type:'bar', barMaxWidth:22, cursor:'pointer', data:buckets.map(b => ({value:b.items.length, itemStyle:{color:b.color, borderRadius:[0, 4, 4, 0]}})),
            label:{show:true, position:'right', distance:8, color:t.ink, fontWeight:600}, emphasis:{itemStyle:{opacity:.82}}}]
        });
        chart.on('click', p => showBucket(buckets[p.dataIndex]?.key === deadlineFocus ? null : buckets[p.dataIndex]?.key));
        showBucket(deadlineFocus);
      }
    }

    document.fonts?.ready?.then(() => { if (visible() && charts.length) draw(); });
    new MutationObserver(() => { if (visible()) draw(); else dirty = true; }).observe(document.documentElement, {attributes:true, attributeFilter:['class']});
    return {
      render() { if (visible()) draw(); else { dirty = true; dispose(); } },
      refresh() { if (dirty && visible()) draw(); },
      reset() { filters = {period:'12', entity:'', modality:''}; tableViews.clear(); deadlineFocus = null; dirty = true; dispose(); container.replaceChildren(); }
    };
  }

  global.BonoCharts = {mount, caseModel};
})(window);
