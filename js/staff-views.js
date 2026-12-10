/* 9 Staff Role Dashboards (V4.0 Flows Styled in Main.dc Design) */
window.AMCStaffViews = (() => {
  const { esc, t, today, addDays, datefmt, deptName, roleName, personName, overdue, state, ui, badge } = window.AMC;

  const activeC = c => !['resolved', 'closed'].includes(c.status);
  const activeT = tk => !['done', 'verified'].includes(tk.status);
  const cname = c => t(c.desc, c.descMr || c.desc);
  const aname = a => t(a.purpose, a.purposeMr || a.purpose);
  const tname = tk => t(tk.title, tk.titleMr || tk.title);
  const activeQueue = () => state.appointments.filter(a => a.status === 'waiting').sort((a, b) => (a.token || '').localeCompare(b.token || ''));
  const serving = () => state.appointments.find(a => a.status === 'serving');
  let agendaMode = 'cards', agendaIdx = 0, offCaseMode = 'cards', offCaseIdx = 0, offCaseQuery = '';
  let paSchedMode = 'list', paSchedIdx = 0, paArrMode = 'list', paArrIdx = 0, hdReqMode = 'cards', hdReqIdx = 0;

  function shiftDayStr(d, n) {
    const dt = new Date(d + 'T12:00:00');
    dt.setDate(dt.getDate() + n);
    return dt.toISOString().slice(0, 10);
  }

  function monSunWeek(anchorStr) {
    const anchor = new Date(anchorStr + 'T12:00:00');
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - ((anchor.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(start);
      dt.setDate(start.getDate() + i);
      return { d: dt.toISOString().slice(0, 10), wd: dt.toLocaleDateString(ui.lang === 'mr' ? 'mr-IN' : 'en-IN', { weekday: 'short' }), num: dt.getDate() };
    });
  }

  function pagerControls(total, idx, mode, modeFn, stepFn) {
    if (!total) return '';
    return `<div class="agenda-bar">
        <span class="muted">${total} ${t(total === 1 ? 'item' : 'items', 'नोंदी')}</span>
        <div class="agenda-switch">
          <button type="button" aria-pressed="${mode === 'cards'}" onclick="${modeFn}('cards')">${t('Cards', 'कार्ड')}</button>
          <button type="button" aria-pressed="${mode === 'list'}" onclick="${modeFn}('list')">${t('List', 'यादी')}</button>
        </div>
      </div>
      ${mode === 'cards' && total > 1 ? `<div class="agenda-pager">
        <button type="button" aria-label="${t('Previous', 'मागील')}" onclick="${stepFn}(-1)">‹</button>
        <div class="agenda-progress"><span>${idx + 1} / ${total}</span><div class="agenda-track"><i style="width:${Math.round(((idx + 1) / total) * 100)}%"></i></div></div>
        <button type="button" aria-label="${t('Next', 'पुढील')}" onclick="${stepFn}(1)">›</button>
      </div>` : ''}`;
  }

  function comparePhotosHtml(c) {
    const photos = [...(c.photos || []), ...state.tasks.filter(tk => tk.link === c.id).flatMap(tk => tk.photos || [])];
    return `<div class="nm-compare">${[['before', t('Before', 'पूर्वी')], ['after', t('After', 'नंतर')]].map(([stage, label]) => {
      const p = photos.filter(x => x.stage === stage && x.src).at(-1);
      return `<div><span>${label}</span>${p ? `<img src="${esc(p.src)}" alt="${esc(label)}">` : `<div class="nm-nophoto">📷<small>${t('No photo uploaded', 'फोटो उपलब्ध नाही')}</small></div>`}</div>`;
    }).join('')}</div>`;
  }

  const cView = () => state.complaints.filter(c => {
    if (ui.role === 'nagarsevak' || ui.role === 'ward') return c.ward === '14' || c.ward === '12';
    if (ui.role === 'field') return state.tasks.some(tk => tk.assignee === 'field' && tk.link === c.id);
    return true;
  });
  const aView = () => state.appointments;
  const tView = () => state.tasks.filter(tk => {
    if (ui.role === 'field') return tk.assignee === 'field';
    if (ui.role === 'officer') return tk.assignee === 'officer' || tk.assignee === 'field';
    return true;
  });

  function pageHead(title, sub = '', actions = '') {
    return `<div class="staff-pagehead"><div><div class="staff-eyebrow">${esc(roleName(ui.role))}</div><h1>${esc(title)}</h1>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}</div><div class="staff-actions">${actions}</div></div>`;
  }

  const canAssignRole = () => ['admin', 'pa', 'commissioner', 'officer', 'ward', 'grievance', 'helpdesk'].includes(ui.role);
  const canAssignComplaint = c => canAssignRole() && ['received', 'assigned', 'progress', 'reopened'].includes(c.status);

  function linkedComplaintChip(a) {
    const c = a.link ? state.complaints.find(x => x.id === a.link) : null;
    if (!c) {
      const src = a.source ? t(a.source[0].toUpperCase() + a.source.slice(1), a.source === 'citizen' ? 'नागरिक' : a.source === 'helpdesk' ? 'मदत कक्ष' : a.source) : t('Direct visit', 'थेट भेट');
      return `<div class="pa-visit-source">${t('Source', 'स्रोत')}: ${esc(src)} · ${t('No linked complaint', 'संलग्न तक्रार नाही')}</div>`;
    }
    const isLate = overdue(c);
    const deptColor = (window.AMC.depts[c.dept] && window.AMC.depts[c.dept][2]) || 'var(--accent)';
    return `<div class="pa-grievance-wrap">
      <div class="pa-chip-kicker">${t('Linked complaint', 'संलग्न तक्रार')}</div>
      <div class="pa-grievance-row">
        <button type="button" class="pa-grievance-chip ${isLate ? 'is-overdue' : ''}" onclick="AMCStaffFlow.openRecord('c','${esc(c.id)}')">
          <span class="pa-chip-dot" style="background:${esc(deptColor)}"></span>
          <span class="pa-chip-text">
            <b>${esc(c.id)}</b> · ${esc(deptName(c.dept))} · ${t('Ward', 'प्रभाग')} ${esc(c.ward)} (${esc(c.location)})
          </span>
          ${isLate ? `<span class="pa-chip-alert">${t('Overdue', 'मुदतबाह्य')}</span>` : c.priority === 'high' ? `<span class="pa-chip-alert is-high">${t('High', 'तातडी')}</span>` : ''}
          <span class="pa-chip-arrow">›</span>
        </button>
        ${canAssignComplaint(c) ? `<button type="button" class="btn small pa-chip-assign" onclick="AMCStaffFlow.assignComplaintModal('${esc(c.id)}')">${t('Assign', 'सोपवा')}</button>` : ''}
      </div>
    </div>`;
  }

  function rowHtml(x, k = 'c') {
    const title = k === 'c' ? cname(x) : k === 'a' ? aname(x) : tname(x);
    const topMeta = k === 'c'
      ? `${esc(x.id)} · ${esc(deptName(x.dept))} · ${t('Ward', 'प्रभाग')} ${esc(x.ward)}`
      : esc(x.id);
    const sub = k === 'c'
      ? `${x.citizen} · ${x.location}${x.priority === 'high' ? ` · ${t('High priority', 'तातडीचे')}` : ''}`
      : k === 'a' ? `${x.citizen} · ${datefmt(x.date)} · ${x.time}` : `${deptName(x.dept)} · ${datefmt(x.due)}`;
    const late = k !== 'a' && overdue(x);
    const showAssign = k === 'c' && canAssignComplaint(x);
    if (showAssign) {
      return `<div class="list-row ${late ? 'is-overdue' : ''}">
        <button type="button" class="list-row-main" onclick="AMCStaffFlow.openRecord('${k}','${esc(x.id)}')"><small class="list-row-meta">${topMeta}</small><strong>${esc(title)}</strong><small>${esc(sub)}</small></button>
        <div class="list-row-side">
          <span style="display:grid;justify-items:end;gap:4px">${badge(x.status)}${late ? `<small style="color:var(--red);font-weight:800">${t('Overdue', 'मुदतबाह्य')}</small>` : ''}</span>
          <button type="button" class="btn small primary" onclick="AMCStaffFlow.assignComplaintModal('${esc(x.id)}')">${t('Assign', 'सोपवा')}</button>
        </div>
      </div>`;
    }
    return `<button type="button" class="list-row ${late ? 'is-overdue' : ''}" onclick="AMCStaffFlow.openRecord('${k}','${esc(x.id)}')">
      <span class="list-row-main"><small class="list-row-meta">${topMeta}</small><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>
      <span style="display:grid;justify-items:end;gap:4px">${badge(x.status)}${late ? `<small style="color:var(--red);font-weight:800">${t('Overdue', 'मुदतबाह्य')}</small>` : ''}</span>
    </button>`;
  }

  function commissionerHome() {
    const cs = cView(), cur = serving() || activeQueue()[0], risk = cs.filter(c => overdue(c) || c.status === 'review' || c.status === 'reopened');
    const vis = aView().filter(a => a.date === today());
    const upcomingVis = aView()
      .filter(a => a.date >= today() && ['pending', 'confirmed', 'rescheduled', 'waiting', 'serving'].includes(a.status))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const agendaCard = a => `<article class="pa-visit-card ${a.status === 'waiting' ? 'is-waiting' : ''}">
      <div class="pa-visit-top">
        <div class="pa-visit-timegroup">
          <span class="schedule-time">${esc(a.time)} · ${esc(datefmt(a.date))}</span>
          <span class="pa-visit-id">${esc(a.id)}</span>
        </div>
        ${badge(a.status)}
      </div>
      <button type="button" class="pa-visit-body" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')">
        <strong>${esc(a.citizen)}</strong>
        <p>${esc(aname(a))}</p>
      </button>
      ${linkedComplaintChip(a)}
      <div class="pa-visit-foot">
        ${['pending', 'confirmed', 'rescheduled', 'waiting'].includes(a.status) ? `<button type="button" class="btn small" onclick="AMCStaffFlow.rescheduleApptModal('${esc(a.id)}')">${t('Reschedule', 'वेळ बदला')}</button>` : ''}
        <button type="button" class="btn small primary" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')">${t('Open', 'उघडा')} ›</button>
      </div>
    </article>`;
    const agendaHtml = !upcomingVis.length
      ? `<p class="muted">${t('No upcoming appointments.', 'आगामी भेटी नाहीत.')}</p>`
      : `<div class="pa-sched-list" style="padding:0">${upcomingVis.slice(0, 4).map(agendaCard).join('')}</div>`;
    return pageHead(`${t('Namaskar', 'नमस्कार')}, ${personName('commissioner').split(' ')[0]}`, `${t('Commissioner’s office', 'आयुक्त कार्यालय')} · ${datefmt(today())}`, `<button type="button" class="btn primary" onclick="AMCApp.goStaff('queue')">${t('Open live cabin', 'भेट कक्ष उघडा')}</button>`) +
      `<div class="metric-rail">
        <button type="button" class="metric-card" onclick="AMCApp.goStaff('appointments')"><span>${t('Visits today', 'आजच्या भेटी')}</span><strong>${vis.length}</strong></button>
        <button type="button" class="metric-card red" onclick="AMCApp.goStaff('reports')"><span>${t('Overdue', 'मुदतबाह्य')}</span><strong>${cs.filter(overdue).length}</strong></button>
        <button type="button" class="metric-card amber" onclick="AMCApp.goStaff('complaints','review')"><span>${t('Verification', 'पडताळणी')}</span><strong>${cs.filter(c => c.status === 'review').length}</strong></button>
      </div>
      <div class="staff-split">
        <div class="staff-stack">
          <section class="panel-spotlight">
            <div class="panel-head"><div><div class="panel-kicker">${t(cur?.status === 'serving' ? 'LIVE IN CABIN' : 'UP NEXT IN QUEUE', cur?.status === 'serving' ? 'सध्या भेट कक्षात' : 'पुढील नागरिक')}</div><h2>${t(cur?.status === 'serving' ? 'Current meeting' : 'Next citizen in queue', cur?.status === 'serving' ? 'सध्याची भेट' : 'पुढील नागरिक')}</h2></div><button type="button" class="btn small" onclick="AMCApp.goStaff('queue')">${t('Live queue', 'थेट रांग')} ›</button></div>
            ${cur ? `<div style="display:grid;gap:10px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><small style="color:#CBD5E1">${esc(cur.token || cur.time)} · ${esc(cur.id)}</small><h3 style="font:700 22px/1.2 var(--font-display);color:#fff;margin-top:2px">${esc(cur.citizen)}</h3></div>${badge(cur.status)}</div>
              <p style="font-weight:600;color:#E2E8F0;margin:0">${esc(aname(cur))}</p>
              <div class="staff-actions">
                ${cur.status === 'waiting' && !serving() ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.callIntoCabin('${esc(cur.id)}')">${t('Call citizen into cabin', 'केबिनमध्ये बोलवा')}</button>` : ''}
                <button type="button" class="btn" onclick="AMCApp.goStaff('queue')">${t('Open cabin view', 'भेट कक्ष पहा')}</button>
              </div>
            </div>` : `<p style="color:#CBD5E1;margin:0">${t('No waiting citizens in queue.', 'रांगेत प्रतीक्षेत नागरिक नाहीत.')}</p>`}
          </section>
          <section class="panel panel-schedule"><div class="panel-head"><div><div class="panel-kicker">${t('APPOINTMENTS', 'भेटीचे वेळापत्रक')}</div><h2>${t('Upcoming visits', 'आगामी भेटी')} (${upcomingVis.length})</h2></div><button type="button" class="text-link" onclick="AMCApp.goStaff('appointments')">${t('All visits', 'सर्व भेटी')} ›</button></div>
            ${agendaHtml}
          </section>
          <section class="panel-urgent"><div class="panel-head"><div><div class="panel-kicker">${t('ACTION NEEDED', 'तातडीची कार्यवाही')}</div><h2>${t('Requires attention', 'लक्ष देणे आवश्यक')} (${risk.length})</h2></div><button type="button" class="btn small" onclick="AMCApp.goStaff('complaints')">${t('All grievances', 'सर्व तक्रारी')} ›</button></div>
            ${risk.map(c => rowHtml(c, 'c')).join('') || `<p class="muted">${t('Nothing urgent pending.', 'तातडीचे काम प्रलंबित नाही.')}</p>`}
          </section>
        </div>
        <div class="staff-stack">
          ${mapPreview(cs)}
          <section class="panel"><div class="panel-head"><div><div class="panel-kicker">${t('TASKS', 'पाठपुरावा')}</div><h2>${t('Department follow-up', 'विभागीय पाठपुरावा')}</h2></div></div>
            ${tView().filter(activeT).map(tk => rowHtml(tk, 't')).join('') || `<p class="muted">${t('No open tasks.', 'प्रलंबित कामे नाहीत.')}</p>`}
          </section>
        </div>
      </div>`;
  }

  function paHome() {
    const all = aView(), dayList = all.filter(a => a.date === ui.v4Day).sort((a, b) => a.time.localeCompare(b.time)), q = activeQueue();
    const week = monSunWeek(ui.v4Day);
    const sIdx = dayList.length ? ((paSchedIdx % dayList.length) + dayList.length) % dayList.length : 0;
    const schedShown = paSchedMode === 'cards' && dayList.length > 3 ? [dayList[sIdx]] : dayList;
    const aIdx = q.length ? ((paArrIdx % q.length) + q.length) % q.length : 0;
    const arrShown = paArrMode === 'cards' && q.length > 3 ? [q[aIdx]] : q;
    const canCallIn = !serving();
    const isTodaySelected = ui.v4Day === today();
    const fullDay = new Date(ui.v4Day + 'T12:00:00').toLocaleDateString(ui.lang === 'mr' ? 'mr-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const dayRel = isTodaySelected ? t('Today', 'आज') : ui.v4Day < today() ? t('Past', 'मागील') : t('Upcoming', 'आगामी');
    const dayRelCls = isTodaySelected ? 'is-today' : ui.v4Day < today() ? 'is-past' : 'is-upcoming';
    const schedRow = a => `<article class="pa-visit-card ${a.status === 'waiting' ? 'is-waiting' : a.status === 'completed' ? 'is-completed' : ''}">
      <div class="pa-visit-top">
        <div class="pa-visit-timegroup">
          <span class="schedule-time">${esc(a.time)}</span>
          <span class="pa-visit-id">${esc(a.id)}</span>
        </div>
        ${badge(a.status)}
      </div>
      <button type="button" class="pa-visit-body" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')">
        <strong>${esc(a.citizen)}</strong>
        <p>${esc(aname(a))}</p>
      </button>
      ${linkedComplaintChip(a)}
      <div class="pa-visit-foot">
        ${['confirmed', 'rescheduled'].includes(a.status) && a.date === today() ? `<button type="button" class="btn small primary" onclick="AMCStaffFlow.checkIn('${esc(a.id)}')">${t('Check in', 'हजेरी')}</button>` : ''}
        ${a.status === 'waiting' && canCallIn ? `<button type="button" class="btn small primary" onclick="AMCStaffFlow.callIntoCabin('${esc(a.id)}')">${t('Call in', 'कक्षामध्ये बोलवा')}</button>` : ''}
        ${['pending', 'confirmed', 'rescheduled', 'waiting'].includes(a.status) ? `<button type="button" class="btn small" onclick="AMCStaffFlow.rescheduleApptModal('${esc(a.id)}')">${t('Reschedule', 'वेळ बदला')}</button>` : ''}
        <button type="button" class="btn small" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')">${t('Open visit', 'तपशील पहा')} ›</button>
      </div>
    </article>`;
    const arrRow = a => `<article class="pa-arrival-card">
      <div class="pa-arrival-top">
        <span class="pa-token">${esc(a.token || a.time)}</span>
        <button type="button" class="pa-visit-body" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')">
          <strong>${esc(a.citizen)}</strong>
          <p>${esc(aname(a))}</p>
        </button>
        ${badge(a.status)}
      </div>
      ${linkedComplaintChip(a)}
      <div class="pa-visit-foot">
        ${canCallIn ? `<button type="button" class="btn small primary" onclick="AMCStaffFlow.callIntoCabin('${esc(a.id)}')">${t('Call in', 'कक्षामध्ये बोलवा')}</button>` : ''}
        <button type="button" class="btn small" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')">${t('Open', 'उघडा')} ›</button>
      </div>
    </article>`;

    return pageHead(t('Office calendar', 'कार्यालयीन दिनदर्शिका'), datefmt(today()), `<button type="button" class="btn primary" onclick="AMCStaffFlow.newAppointmentModal()">+ ${t('Book a visit', 'भेट नोंदवा')}</button>`) +
      `<div class="staff-split">
        <section class="panel" style="padding:0;overflow:hidden">
          <div class="panel-head" style="padding:14px 16px;margin:0;border-bottom:1px solid var(--line)">
            <h2>${isTodaySelected ? t('Today’s schedule', 'आजचे वेळापत्रक') : esc(fullDay)}</h2>
            <span class="pill blue">${dayList.length} ${t(dayList.length === 1 ? 'visit' : 'visits', 'भेटी')}</span>
          </div>
          <div class="pa-cal-wrap">
            <div class="pa-calnav">
              <button type="button" class="pa-navbtn" aria-label="${t('Previous day', 'मागील दिवस')}" onclick="AMCStaffViews.shiftDay(-1)">‹</button>
              <div class="pa-date-pill">
                <b>${esc(fullDay)}</b>
                <span class="pa-day-rel ${dayRelCls}">${dayRel}</span>
              </div>
              <label class="pa-date-btn" title="${t('Pick any date', 'दिनांक निवडा')}" aria-label="${t('Pick any date', 'दिनांक निवडा')}">📅<input type="date" aria-label="${t('Calendar date', 'दिनांक')}" value="${ui.v4Day}" onchange="AMCStaffViews.setDay(this.value)"></label>
              <button type="button" class="pa-navbtn" aria-label="${t('Next day', 'पुढील दिवस')}" onclick="AMCStaffViews.shiftDay(1)">›</button>
              ${!isTodaySelected ? `<button type="button" class="btn small primary" onclick="AMCStaffViews.setDay('${today()}')">${t('Today', 'आज')}</button>` : ''}
            </div>
            <div class="pa-week">${week.map(w => { const cnt = all.filter(a => a.date === w.d).length; const isTod = w.d === today(); return `<button type="button" class="${w.d === ui.v4Day ? 'active' : ''}${isTod ? ' is-today' : ''}" aria-pressed="${w.d === ui.v4Day}" onclick="AMCStaffViews.setDay('${w.d}')"><small>${w.wd}</small><strong>${w.num}</strong>${cnt ? `<em class="pa-wk-cnt">${cnt}</em>` : '<em class="pa-wk-cnt is-empty"></em>'}</button>`; }).join('')}</div>
          </div>
          <div class="pa-sched-list">
            ${dayList.length ? `${dayList.length > 3 ? pagerControls(dayList.length, sIdx, paSchedMode, 'AMCStaffViews.setPaSchedMode', 'AMCStaffViews.stepPaSched') : ''}${schedShown.map(schedRow).join('')}` : `<p class="muted" style="text-align:center;padding:18px 0">${t('No visits scheduled for this day.', 'या दिवशी कोणत्याही भेटी नियोजित नाहीत.')}</p>`}
          </div>
        </section>
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Live arrivals', 'थेट आगमन')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('queue')">${t('Manage queue', 'रांग व्यवस्थापन')} ›</button></div>
            ${q.length ? `${q.length > 3 ? pagerControls(q.length, aIdx, paArrMode, 'AMCStaffViews.setPaArrMode', 'AMCStaffViews.stepPaArr') : ''}<div class="pa-arrivals">${arrShown.map(arrRow).join('')}</div>` : `<p class="muted" style="text-align:center;padding:12px 0">${t('No citizens waiting in queue.', 'रांगेत कोणीही प्रतीक्षेत नाही.')}</p>`}
          </section>
          <section class="panel" style="padding:0;overflow:hidden">
            <div class="panel-head" style="padding:16px 18px 12px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('Quick actions', 'जलद कृती')}</h2></div>
            <button type="button" class="nm-action-row" onclick="AMCApp.goStaff('appointments')"><span class="nm-action-ico">📅</span><div><b>${t('Book or reschedule', 'भेट नोंदवा किंवा बदला')}</b></div><span>›</span></button>
            <button type="button" class="nm-action-row" onclick="AMCStaffFlow.newComplaintJourney()"><span class="nm-action-ico">📄</span><div><b>${t('Register a grievance', 'तक्रार नोंदवा')}</b></div><span>›</span></button>
            <button type="button" class="nm-action-row" onclick="AMCApp.goStaff('tasks')"><span class="nm-action-ico">☑️</span><div><b>${t('Follow-up directions', 'पाठपुरावा निर्देश')}</b></div><span>›</span></button>
          </section>
        </div>
      </div>`;
  }

  function helpdeskHome() {
    const qStr = ui.v4Search.trim().toLowerCase();
    const cs = cView().filter(x => !qStr || [x.citizen, x.mobile, x.id, cname(x)].join(' ').toLowerCase().includes(qStr));
    const booked = aView().filter(a => a.date === today() && ['confirmed', 'rescheduled'].includes(a.status));
    const q = activeQueue();
    const cIdx = cs.length ? ((hdReqIdx % cs.length) + cs.length) % cs.length : 0;
    const shownCs = hdReqMode === 'cards' && cs.length ? [cs[cIdx]] : cs.slice(0, 8);
    return pageHead(t('Citizen service counter', 'नागरिक सेवा कक्ष'), datefmt(today()), `<button type="button" class="btn" onclick="AMCApp.goStaff('board')">${t('Public display', 'सार्वजनिक फलक')}</button>`) +
      `<div class="staff-split">
        <div class="staff-stack">
          <section class="panel-action" style="display:grid;gap:12px">
            <h2>${t('Who are you helping?', 'आपण कोणाला मदत करत आहात?')}</h2>
            <input type="search" aria-label="${t('Find citizen', 'नागरिक शोधा')}" value="${esc(ui.v4Search)}" oninput="AMCStaffViews.setSearch(this.value)" placeholder="${t('Name, phone or request number', 'नाव, फोन किंवा तक्रार क्रमांक')}" style="height:44px;padding:0 12px;border:1.5px solid var(--accent-border);border-radius:12px;background:#fff">
            <div class="nm-counter-actions">
              <button type="button" onclick="AMCStaffFlow.newComplaintJourney()"><span>➕</span><b>${t('New complaint', 'नवीन तक्रार')}</b></button>
              <button type="button" onclick="AMCStaffFlow.newAppointmentModal()"><span>📅</span><b>${t('Book visit', 'भेट नोंदवा')}</b></button>
              <button type="button" onclick="AMCApp.goStaff('appointments')"><span>🎟️</span><b>${t('Check in', 'हजेरी')}</b></button>
            </div>
          </section>
          <section class="panel">
            <div class="panel-head"><h2>${t('Citizen requests', 'नागरिकांच्या तक्रारी')}</h2></div>
            ${cs.length ? `${pagerControls(cs.length, cIdx, hdReqMode, 'AMCStaffViews.setHdMode', 'AMCStaffViews.stepHd')}${shownCs.map(c => rowHtml(c, 'c')).join('')}` : `<p class="muted" style="text-align:center;padding:12px 0">${t('No matching citizen or request.', 'नागरिक किंवा तक्रार सापडली नाही.')}</p>`}
          </section>
        </div>
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Expected visitors', 'अपेक्षित नागरिक')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('appointments')">${t('All visits', 'सर्व भेटी')} ›</button></div>
            ${booked.map(a => `<div class="list-row"><span class="list-row-main"><strong>${esc(a.citizen)}</strong><small>${esc(a.time)} · ${esc(aname(a))}</small></span><button type="button" class="btn small primary" onclick="AMCStaffFlow.checkIn('${esc(a.id)}')">${t('Check in', 'हजेरी')}</button></div>`).join('') || `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
          <section class="panel">
            <div class="panel-head"><h2>${t('Waiting now', 'सध्या प्रतीक्षेत')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('queue')">${t('Queue', 'रांग')} ›</button></div>
            ${q.length ? `<div class="pa-arrivals">${q.map(a => `<button type="button" class="pa-arrival-row" onclick="AMCStaffFlow.openRecord('a','${esc(a.id)}')"><span class="pa-token">${esc(a.token || a.time)}</span><span class="list-row-main"><strong>${esc(a.citizen)}</strong><small>${esc(aname(a))}</small></span><span>›</span></button>`).join('')}</div>` : `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
        </div>
      </div>`;
  }

  function offCasesHtml(cs) {
    const q = offCaseQuery.trim().toLowerCase();
    const list = cs.filter(c => !q || [c.id, c.citizen, c.location, cname(c), deptName(c.dept)].join(' ').toLowerCase().includes(q));
    if (!list.length) return `<p class="muted">${t('No matching cases.', 'तक्रारी सापडल्या नाहीत.')}</p>`;
    const idx = ((offCaseIdx % list.length) + list.length) % list.length;
    const shown = offCaseMode === 'cards' ? [list[idx]] : list.slice(0, 8);
    return `<div class="agenda-bar">
        <span class="muted">${list.length} ${t('items', 'नोंदी')}</span>
        <div class="agenda-switch">
          <button type="button" aria-pressed="${offCaseMode === 'cards'}" onclick="AMCStaffViews.setOffMode('cards')">${t('Cards', 'कार्ड')}</button>
          <button type="button" aria-pressed="${offCaseMode === 'list'}" onclick="AMCStaffViews.setOffMode('list')">${t('List', 'यादी')}</button>
        </div>
      </div>
      ${offCaseMode === 'cards' && list.length > 1 ? `<div class="agenda-pager">
        <button type="button" aria-label="${t('Previous', 'मागील')}" onclick="AMCStaffViews.stepOff(-1)">‹</button>
        <div class="agenda-progress"><span>${idx + 1} / ${list.length}</span><div class="agenda-track"><i style="width:${Math.round(((idx + 1) / list.length) * 100)}%"></i></div></div>
        <button type="button" aria-label="${t('Next', 'पुढील')}" onclick="AMCStaffViews.stepOff(1)">›</button>
        ${list.length > 5 ? `<label class="report-jump"><span>${t('Go to', 'जा')}</span><input type="number" min="1" max="${list.length}" value="${idx + 1}" onchange="AMCStaffViews.jumpOff(this.value)"></label>` : ''}
      </div>` : ''}
      ${shown.map(c => rowHtml(c, 'c')).join('')}`;
  }

  function officerHome() {
    const cs = cView().filter(activeC).sort((a, b) => Number(overdue(b)) - Number(overdue(a)));
    const ts = tView().filter(activeT);
    const groups = [
      ['received', t('New intake', 'नवीन तक्रारी')],
      ['assigned', t('Assigned', 'सोपवले')],
      ['progress', t('Working', 'काम सुरू')],
      ['review', t('Review', 'पडताळणी')],
      ['reopened', t('Reopened', 'पुन्हा सुरू')]
    ];
    return pageHead(t('Department workbench', 'विभाग कार्यक्षेत्र'), datefmt(today()), `<button type="button" class="btn primary" onclick="AMCStaffFlow.newTaskModal()">+ ${t('Create work order', 'काम तयार करा')}</button>`) +
      `<div class="nm-triage">${groups.map(([s, l]) => `<button type="button" onclick="AMCApp.goStaff('complaints','${s}')"><span class="nm-triage-lbl"><i class="nm-dot ${s}"></i><span>${l}</span></span><b>${cs.filter(c => c.status === s).length}</b></button>`).join('')}</div>` +
      `<div class="staff-split">
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Cases to act on', 'कृती आवश्यक तक्रारी')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('complaints')">${t('Open inbox', 'तक्रार कक्ष')} ›</button></div>
            ${cs.length > 8 ? `<input type="search" class="report-search" style="margin-bottom:10px" aria-label="${t('Search this section', 'या विभागात शोधा')}" placeholder="${t('Search this section', 'या विभागात शोधा')}" value="${esc(offCaseQuery)}" oninput="AMCStaffViews.setOffQuery(this.value)">` : ''}
            <div id="offCasesBody">${offCasesHtml(cs)}</div>
          </section>
          ${mapPreview(cs)}
        </div>
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Team work orders', 'पथकाची कामे')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('tasks')">${t('All work', 'सर्व कामे')} ›</button></div>
            ${ts.map(tk => rowHtml(tk, 't')).join('') || `<p class="muted">${t('No open work orders.', 'सुरू कामे नाहीत.')}</p>`}
          </section>
        </div>
      </div>`;
  }

  function fieldHome() {
    const ts = tView(), work = ts.filter(activeT), done = ts.length - work.length;
    const cur = work.find(tk => tk.status === 'progress') || work[0];
    const pct = ts.length ? Math.round((done / ts.length) * 100) : 0;
    const c = cur && cur.link ? cView().find(x => x.id === cur.link) : null;
    const rest = ts.filter(tk => !cur || tk.id !== cur.id);
    return pageHead(t('My work today', 'आजची माझी कामे'), datefmt(today())) +
      `<div class="nm-fieldmeter">
        <div class="nm-fieldmeter-head"><span>${t('Completed', 'पूर्ण झालेली कामे')}</span><b>${done}/${ts.length}</b></div>
        <div class="nm-fieldmeter-bar"><span style="width:${pct}%"></span></div>
      </div>
      ${cur ? `<section class="panel nm-workhero">
        <div class="nm-worktop">
          <span class="panel-kicker">${t('UP NEXT', 'पुढील काम')}</span>
          ${badge(cur.status)}
        </div>
        <h2 class="nm-worktitle">${esc(tname(cur))}</h2>
        <div class="nm-workdue">🕒 ${t('Due', 'मुदत')} ${datefmt(cur.due)}</div>
        ${c ? `<div class="nm-location">
          <div class="nm-minimap">${mapGraphic(mapGroups([c]), false)}</div>
          <div class="nm-locmeta">
            <span class="panel-kicker">${t('SERVICE LOCATION', 'सेवेचे ठिकाण')}</span>
            <strong>${esc(c.location)}</strong>
            <small class="muted">${esc(c.ward)}</small>
            <button type="button" class="link-btn" onclick="AMCApp.goStaff('localmap')">${t('Explore locality', 'परिसर पहा')} ›</button>
          </div>
        </div>` : ''}
        <div class="nm-workactions">
          ${cur.status === 'pending' ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.startTask('${esc(cur.id)}')">${t('Start work', 'काम सुरू करा')}</button>` : ''}
          ${cur.status === 'progress' ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.completeTaskModal('${esc(cur.id)}')">✓ ${t('Submit completed work', 'पूर्ण काम पाठवा')}</button><button type="button" class="btn" onclick="AMCStaffFlow.addPhotoModal('${esc(cur.id)}','t')">${t('Add photo update', 'फोटो अपडेट जोडा')}</button>` : ''}
        </div>
        <button type="button" class="link-btn nm-worklink" onclick="AMCStaffFlow.openRecord('t','${esc(cur.id)}')">${t('Open work instructions', 'कामाच्या सूचना उघडा')} ›</button>
      </section>` : `<section class="panel"><p class="muted" style="text-align:center;padding:18px 0">${t('Nothing pending here', 'येथे काहीही प्रलंबित नाही')}</p></section>`}
      <section class="panel">
        <div class="panel-head">
          <h3>${t('Other assignments', 'इतर कामे')}</h3>
          <button type="button" class="link-btn" onclick="AMCApp.goStaff('tasks')">${t('All assignments', 'सर्व कामे')} ›</button>
        </div>
        ${rest.length ? rest.map(tk => rowHtml(tk, 't')).join('') : `<p class="muted" style="text-align:center;padding:18px 0">${t('Nothing pending here', 'येथे काहीही प्रलंबित नाही')}</p>`}
      </section>`;
  }

  function wardHome() {
    const cs = cView(), op = cs.filter(activeC);
    const sortedOpen = [...op].sort((a, b) => Number(overdue(b)) - Number(overdue(a)));
    const areas = mapGroups(cs);
    return pageHead(t('Ward operations', 'प्रभाग कामकाज'), `${t('Ward 14 / 12 · Amravati', 'प्रभाग १४ / १२ · अमरावती')} · ${datefmt(today())}`, `<button type="button" class="btn primary" onclick="AMCStaffFlow.newTaskModal()">+ ${t('Assign work', 'काम सोपवा')}</button>`) +
      `<div class="nm-wardband">
        <div><small>${t('Open issues', 'सुरू तक्रारी')}</small><b>${op.length}</b></div>
        <div><small>${t('Overdue', 'मुदत संपली')}</small><b>${op.filter(overdue).length}</b></div>
        <div><small>${t('Resolved', 'निराकरण')}</small><b>${cs.length - op.length}</b></div>
      </div>` +
      `<div class="staff-split">
        <div class="staff-stack">
          ${mapPreview(cs)}
          <section class="panel">
            <div class="panel-head"><h2>${t('Needs attention', 'लक्ष आवश्यक')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('complaints')">${t('All cases', 'सर्व तक्रारी')} ›</button></div>
            ${sortedOpen.map(c => rowHtml(c, 'c')).join('') || `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
        </div>
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Ward work', 'प्रभागातील कामे')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('tasks')">${t('All work', 'सर्व कामे')} ›</button></div>
            ${tView().map(tk => rowHtml(tk, 't')).join('') || `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
          <section class="panel" style="padding:0;overflow:hidden">
            <div class="panel-head" style="padding:16px 18px 12px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('Locality summary', 'परिसर आढावा')}</h2></div>
            ${areas.map(g => `<button type="button" class="nm-area-row" onclick="AMCStaffViews.selectMapLoc('${esc(g.loc)}', true)"><span>📍 ${esc(g.loc)}</span><b>${g.open} ${t('open', 'सुरू')}</b><span>›</span></button>`).join('') || `<p class="muted" style="padding:14px">—</p>`}
          </section>
        </div>
      </div>`;
  }

  function grievanceHome() {
    const cs = cView(), rev = cs.filter(c => c.status === 'review'), cur = rev[0];
    const escCases = cs.filter(c => overdue(c) || c.status === 'reopened');
    return pageHead(t('Resolution review', 'निराकरण पडताळणी'), datefmt(today()), `<button type="button" class="btn primary" onclick="AMCApp.goStaff('complaints','review')">${t('Open review inbox', 'पडताळणी कक्ष')}</button>`) +
      `<div class="staff-split">
        <div class="staff-stack">
          <section class="panel" style="display:grid;gap:12px">
            <div class="panel-head" style="margin:0"><span>${t('Ready for review', 'पडताळणीस तयार')}</span><strong style="font-size:26px">${rev.length}</strong></div>
            ${cur ? `
              <div>
                <h2 style="font:700 20px/1.25 var(--font-display)">${esc(cname(cur))}</h2>
                <small class="muted">${esc(cur.location)} · ${esc(cur.id)}</small>
              </div>
              ${comparePhotosHtml(cur)}
              <button type="button" class="btn primary" onclick="AMCStaffFlow.openRecord('c','${esc(cur.id)}')">✓ ${t('Inspect evidence & decide', 'पुरावा तपासा व निर्णय घ्या')}</button>
            ` : `<p class="muted" style="text-align:center;padding:14px 0">${t('No cases waiting for verification. Completed work will appear here for review.', 'पडताळणीसाठी तक्रारी नाहीत.')}</p>`}
          </section>
          <section class="panel">
            <div class="panel-head"><h2>${t('Review queue', 'पडताळणी रांग')}</h2></div>
            ${rev.slice(1).map(c => rowHtml(c, 'c')).join('') || `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
        </div>
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Escalations & reopened cases', 'वरिष्ठ व पुन्हा सुरू तक्रारी')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('complaints')">${t('All cases', 'सर्व तक्रारी')} ›</button></div>
            ${escCases.map(c => rowHtml(c, 'c')).join('') || `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
          ${mapPreview(cs)}
        </div>
      </div>`;
  }

  const isClosed = c => ['resolved', 'closed'].includes(c.status);
  let mapFilter = 'all', mapSelected = '', mapQuery = '', mapZoom = 1;

  function mapGroups(cs) {
    const groups = new Map();
    cs.forEach(c => {
      const key = c.location || t('Unspecified locality', 'परिसर उपलब्ध नाही');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(c);
    });
    return [...groups].map(([loc, items], i) => ({
      loc,
      items,
      i,
      open: items.filter(c => !isClosed(c)).length,
      late: items.filter(overdue).length
    }));
  }

  function filteredMap(cs) {
    const q = mapQuery.trim().toLowerCase();
    return cs.filter(c =>
      (mapFilter === 'all' ||
        (mapFilter === 'open' && !isClosed(c)) ||
        (mapFilter === 'late' && overdue(c)) ||
        (mapFilter === 'done' && isClosed(c))) &&
      (!q || [c.location, c.ward, cname(c), deptName(c.dept), c.id].join(' ').toLowerCase().includes(q))
    );
  }

  function mapGraphic(groups, interactive = true) {
    const coords = [[24, 30], [70, 39], [45, 72], [78, 72], [23, 73], [52, 21], [11, 53], [85, 20], [58, 50], [37, 43], [89, 85], [10, 17]];
    const allGroups = mapGroups(cView());
    return `<div class="nm-mapcanvas">
      <div class="nm-maplayer" style="transform:scale(${interactive ? mapZoom : 1})">
        <svg class="nm-mapart" viewBox="0 0 600 340" preserveAspectRatio="none" aria-hidden="true">
          <rect width="600" height="340" fill="#e9eee6"/>
          <g fill="#d5e5cb"><path d="M0 0H155L110 91 0 123Z"/><path d="M430 0H600V105L480 78Z"/><path d="M0 264L122 245 169 340H0Z"/><path d="M410 247L600 208V340H473Z"/></g>
          <g fill="#e1e0d7" stroke="#f7f7f1" stroke-width="3"><path d="M160 12h98v65h-98z M284 9h119v61h-119z M12 139h92v72H12z M144 116h101v74H144z M280 110h112v87H280z M430 117h143v72H430z M180 237h78v96h-78z M286 245h109v86H286z"/></g>
          <g stroke="#d5d8d1" stroke-width="15" fill="none" stroke-linecap="round"><path d="M-15 111Q170 80 317 91T618 115M-20 228Q169 208 320 222T620 206M127 -15Q132 135 149 350M265 -15L268 350M410 -15Q408 160 436 350M-10 320L615 18"/></g>
          <g stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"><path d="M-15 111Q170 80 317 91T618 115M-20 228Q169 208 320 222T620 206M127 -15Q132 135 149 350M265 -15L268 350M410 -15Q408 160 436 350M-10 320L615 18"/></g>
          <path d="M-20 155Q142 141 260 153T622 164" stroke="#dcbf82" stroke-width="10" fill="none"/>
          <path d="M-20 155Q142 141 260 153T622 164" stroke="#fff2cc" stroke-width="6" fill="none"/>
          <g font-family="system-ui" font-size="12" fill="#67796a"><text x="16" y="25">${t('Amravati', 'अमरावती')}</text><text x="448" y="322">${t('Illustrative map', 'नमुना नकाशा')}</text></g>
        </svg>
        ${groups.map((g, i) => {
      const stable = allGroups.findIndex(x => x.loc === g.loc);
      const [x, y] = coords[(stable >= 0 ? stable : i) % coords.length];
      if (i >= coords.length) return '';
      const color = g.late ? 'late' : g.open ? 'open' : 'done';
      return `<button type="button" class="nm-pin ${color} ${mapSelected === g.loc ? 'selected' : ''}" style="left:${x}%;top:${y}%" ${interactive ? `onclick="AMCStaffViews.selectMapLoc('${esc(g.loc)}')"` : 'disabled'} aria-label="${esc(g.loc)}: ${g.items.length}"><span>${g.items.length}</span><small>${esc(g.loc)}</small></button>`;
    }).join('')}
      </div>
      ${interactive ? `<div class="nm-zoom"><button type="button" aria-label="${t('Zoom in', 'मोठा करा')}" onclick="AMCStaffViews.zoomMap(0.2)">+</button><button type="button" aria-label="${t('Zoom out', 'लहान करा')}" onclick="AMCStaffViews.zoomMap(-0.2)">−</button></div>` : ''}
      <span class="nm-mapnotice">${t('Illustrative positions · not GPS', 'नमुना ठिकाणे · GPS नाही')}</span>
    </div>`;
  }

  function mapPreview(cs) {
    return `<section class="panel nm-mappreview">
      <div class="panel-head"><h2>${t('On the map', 'नकाशावर')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('localmap')">${t('Explore', 'पहा')} ›</button></div>
      ${mapGraphic(mapGroups(cs), false)}
      <div class="nm-mapfoot"><span>${cs.length} ${t('requests', 'तक्रारी')} · ${mapGroups(cs).length} ${t('areas', 'परिसर')}</span><button type="button" class="text-link" onclick="AMCApp.goStaff('localmap')">${t('View local issues', 'स्थानिक तक्रारी पहा')} ›</button></div>
    </section>`;
  }

  function renderLocalMap() {
    const cs = cView(), shown = filteredMap(cs), groups = mapGroups(shown);
    const chosen = groups.find(g => g.loc === mapSelected) || groups[0];
    const mapLink = loc => 'https://www.openstreetmap.org/search?query=' + encodeURIComponent((loc ? loc + ', ' : '') + 'Amravati, Maharashtra, India');
    return pageHead(t('Local map', 'स्थानिक नकाशा'), t('Your permitted complaint locations', 'आपल्या प्रवेशातील तक्रारींची ठिकाणे'), `<button type="button" class="btn" onclick="AMCApp.goStaff('home')">‹ ${t('Back home', 'मुखपृष्ठ')}</button>`) +
      `<section class="panel nm-mapfull">
        <div class="nm-maphead">
          <div><small class="muted">${t('Amravati · locality explorer', 'अमरावती · परिसर नकाशा')}</small><h2>${t('Issues by area', 'परिसरातील तक्रारी')}</h2></div>
          <a class="text-link" target="_blank" rel="noopener" href="${esc(mapLink(''))}">${t('City map', 'शहर नकाशा')} ↗</a>
        </div>
        <div class="nm-maptools">
          <input type="search" aria-label="${t('Search map', 'नकाशा शोधा')}" placeholder="${t('Search area or issue', 'परिसर किंवा समस्या शोधा')}" value="${esc(mapQuery)}" oninput="AMCStaffViews.setMapQuery(this.value)" style="height:42px;padding:0 12px;border:1.5px solid var(--line-strong);border-radius:12px;background:#fff">
          <div class="nm-segments">
            ${[['all', t('All', 'सर्व'), cs.length], ['open', t('Open', 'सुरू'), cs.filter(c => !isClosed(c)).length], ['late', t('Overdue', 'मुदत संपली'), cs.filter(overdue).length], ['done', t('Resolved', 'निराकरण'), cs.filter(isClosed).length]].map(([k, l, n]) =>
        `<button type="button" aria-pressed="${mapFilter === k}" onclick="AMCStaffViews.setMapFilter('${k}')">${l} <b>${n}</b></button>`
      ).join('')}
          </div>
        </div>
        <div class="nm-mapbody">
          ${mapGraphic(groups, true)}
          <div class="nm-maplist">
            <div class="nm-area-select">${groups.map(g => `<button type="button" class="${chosen === g ? 'on' : ''}" onclick="AMCStaffViews.selectMapLoc('${esc(g.loc)}')">${esc(g.loc)} <b>${g.items.length}</b></button>`).join('')}</div>
            ${chosen ? `<div class="nm-area-title"><h3>${esc(chosen.loc)}</h3><a target="_blank" rel="noopener" href="${esc(mapLink(chosen.loc))}">${t('Open map', 'नकाशा उघडा')} ↗</a></div>${chosen.items.map(c => rowHtml(c, 'c')).join('')}` : `<p class="muted" style="padding:18px;text-align:center">${t('No matching issues', 'तक्रारी सापडल्या नाहीत')}</p>`}
          </div>
        </div>
        <div class="nm-maplegend">
          <span><i class="open"></i>${t('Open', 'सुरू')}</span>
          <span><i class="late"></i>${t('Overdue', 'मुदत संपली')}</span>
          <span><i class="done"></i>${t('Resolved', 'निराकरण')}</span>
          <small>${t('Map layout is schematic; no official ward boundaries or precise locations.', 'नकाशा नमुना आहे; अधिकृत प्रभाग सीमा किंवा अचूक ठिकाणे नाहीत.')}</small>
        </div>
      </section>`;
  }

  function nagarsevakHome() {
    const cs = cView(), op = cs.filter(activeC);
    const sortedOpen = [...op].sort((a, b) => Number(overdue(b)) - Number(overdue(a)));
    const areas = mapGroups(cs);
    return pageHead(t('My constituency', 'माझा प्रभाग'), `${t('Ward 14 / 12 · Amravati', 'प्रभाग १४ / १२ · अमरावती')} · ${datefmt(today())}`, `<button type="button" class="btn primary" onclick="AMCStaffFlow.newComplaintJourney()">+ ${t('Help a citizen', 'नागरिकाला मदत करा')}</button>`) +
      `<div class="nm-wardband">
        <div><small>${t('Open issues', 'सुरू तक्रारी')}</small><b>${op.length}</b></div>
        <div><small>${t('Overdue', 'मुदत संपली')}</small><b>${op.filter(overdue).length}</b></div>
        <div><small>${t('Resolved', 'निराकरण')}</small><b>${cs.length - op.length}</b></div>
      </div>` +
      `<div class="staff-split">
        <div class="staff-stack">
          ${mapPreview(cs)}
          <section class="panel">
            <div class="panel-head"><h2>${t('Needs attention', 'लक्ष आवश्यक')}</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('complaints')">${t('All cases', 'सर्व तक्रारी')} ›</button></div>
            ${sortedOpen.map(c => rowHtml(c, 'c')).join('') || `<p class="muted">${t('Nothing pending here.', 'येथे काही प्रलंबित नाही.')}</p>`}
          </section>
        </div>
        <div class="staff-stack">
          <section class="panel" style="padding:0;overflow:hidden">
            <div class="panel-head" style="padding:16px 18px 12px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('Citizen assistance', 'नागरिक सहाय्य')}</h2></div>
            <button type="button" class="nm-action-row" onclick="AMCStaffFlow.newComplaintJourney()"><span class="nm-action-ico">📄</span><div><b>${t('Report on behalf of citizen', 'नागरिकाच्या वतीने तक्रार')}</b></div><span>›</span></button>
            <button type="button" class="nm-action-row" onclick="AMCStaffFlow.newAppointmentModal()"><span class="nm-action-ico">📅</span><div><b>${t('Arrange a meeting', 'भेट ठरवा')}</b></div><span>›</span></button>
            <button type="button" class="nm-action-row" onclick="AMCApp.goStaff('complaints')"><span class="nm-action-ico">👥</span><div><b>${t('Citizen requests', 'नागरिकांच्या तक्रारी')}</b></div><span>›</span></button>
          </section>
          <section class="panel" style="padding:0;overflow:hidden">
            <div class="panel-head" style="padding:16px 18px 12px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('Locality summary', 'परिसर आढावा')}</h2></div>
            ${areas.map(g => `<button type="button" class="nm-area-row" onclick="AMCStaffViews.selectMapLoc('${esc(g.loc)}', true)"><span>📍 ${esc(g.loc)}</span><b>${g.open} ${t('open', 'सुरू')}</b><span>›</span></button>`).join('') || `<p class="muted" style="padding:14px">—</p>`}
          </section>
        </div>
      </div>`;
  }

  function adminHome() {
    const deptCount = Object.keys(window.AMC.depts).length;
    const roleCount = Object.keys(window.AMC.roles).length;
    const activeComplaints = cView().filter(activeC).sort((a, b) => Number(overdue(b)) - Number(overdue(a)));
    return pageHead(t('Organization settings', 'संस्था मांडणी'), esc(t(state.settings.city, state.settings.cityMr))) +
      `<div class="staff-stack" style="max-width:850px">
        <div class="nm-org"><span class="nm-org-ico">🏛️</span><div><h2>${esc(t(state.settings.city, state.settings.cityMr))}</h2><small>${t('Demonstration organization', 'नमुना संस्था')}</small></div></div>
        <section class="panel">
          <div class="panel-head"><h2>${t('Complaints to assign', 'सोपवायच्या तक्रारी')} (${activeComplaints.length})</h2><button type="button" class="text-link" onclick="AMCApp.goStaff('complaints')">${t('All grievances', 'सर्व तक्रारी')} ›</button></div>
          ${activeComplaints.map(c => rowHtml(c, 'c')).join('') || `<p class="muted">${t('No active complaints.', 'सध्या सक्रिय तक्रारी नाहीत.')}</p>`}
        </section>
        <section class="panel" style="padding:0;overflow:hidden">
          <div class="panel-head" style="padding:16px 18px 12px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('Organization', 'संस्था')}</h2></div>
          <button type="button" class="nm-action-row" onclick="AMCStaffFlow.openSettingsTab('general')"><span class="nm-action-ico">🏛️</span><div><b>${t('Municipality information', 'महानगरपालिका माहिती')}</b><small>${t('Name and resolution targets', 'नाव व निराकरण लक्ष्य')}</small></div><span>›</span></button>
          <button type="button" class="nm-action-row" onclick="AMCStaffFlow.openSettingsTab('departments')"><span class="nm-action-ico">📄</span><div><b>${t('Department directory', 'विभाग निर्देशिका')}</b><small>${deptCount} ${t('departments', 'विभाग')}</small></div><span>›</span></button>
          <button type="button" class="nm-action-row" onclick="AMCStaffFlow.openSettingsTab('roles')"><span class="nm-action-ico">👥</span><div><b>${t('Roles and access', 'भूमिका व प्रवेश')}</b><small>${roleCount} ${t('demo roles', 'नमुना भूमिका')}</small></div><span>›</span></button>
        </section>
        <section class="panel" style="padding:0;overflow:hidden">
          <div class="panel-head" style="padding:16px 18px 12px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('System', 'प्रणाली')}</h2></div>
          <button type="button" class="nm-action-row" onclick="AMCApp.goStaff('reports')"><span class="nm-action-ico">📊</span><div><b>${t('Reports', 'अहवाल')}</b></div><span>›</span></button>
          <button type="button" class="nm-action-row" onclick="AMCApp.goStaff('audit')"><span class="nm-action-ico">🕒</span><div><b>${t('Activity history', 'कृती नोंद')}</b></div><span>›</span></button>
          <button type="button" class="nm-action-row" onclick="AMCStaffFlow.openSettingsTab('demo')"><span class="nm-action-ico">⚙️</span><div><b>${t('Demo data', 'नमुना माहिती')}</b></div><span>›</span></button>
        </section>
      </div>`;
  }

  const dashboards = {
    commissioner: commissionerHome,
    pa: paHome,
    helpdesk: helpdeskHome,
    officer: officerHome,
    field: fieldHome,
    ward: wardHome,
    grievance: grievanceHome,
    nagarsevak: nagarsevakHome,
    admin: adminHome
  };

  return {
    cView, aView, tView, cname, aname, tname, activeQueue, serving, pageHead, rowHtml, comparePhotosHtml,
    renderDashboard: () => (dashboards[ui.role] || commissionerHome)(),
    renderLocalMap,
    setDay: d => { ui.v4Day = d; paSchedIdx = 0; window.AMCApp.render(); },
    shiftDay: n => { ui.v4Day = shiftDayStr(ui.v4Day, n); paSchedIdx = 0; window.AMCApp.render(); },
    setPaSchedMode: m => { paSchedMode = m; window.AMCApp.render(); },
    stepPaSched: d => { paSchedIdx += d; window.AMCApp.render(); },
    setPaArrMode: m => { paArrMode = m; window.AMCApp.render(); },
    stepPaArr: d => { paArrIdx += d; window.AMCApp.render(); },
    setHdMode: m => { hdReqMode = m; window.AMCApp.render(); },
    stepHd: d => { hdReqIdx += d; window.AMCApp.render(); },
    setSearch: s => { ui.v4Search = s; hdReqIdx = 0; window.AMCApp.render(); },
    setMapFilter: f => { mapFilter = f; mapSelected = ''; window.AMCApp.render(); },
    setMapQuery: q => { mapQuery = q; mapSelected = ''; window.AMCApp.render(); },
    setAgendaMode: m => { agendaMode = m; window.AMCApp.render(); },
    stepAgenda: d => { agendaIdx += d; window.AMCApp.render(); },
    setOffMode: m => { offCaseMode = m; const el = document.getElementById('offCasesBody'); if (el) el.innerHTML = offCasesHtml(cView().filter(activeC).sort((a, b) => Number(overdue(b)) - Number(overdue(a)))); },
    stepOff: d => { offCaseIdx += d; const el = document.getElementById('offCasesBody'); if (el) el.innerHTML = offCasesHtml(cView().filter(activeC).sort((a, b) => Number(overdue(b)) - Number(overdue(a)))); },
    jumpOff: v => { offCaseIdx = Math.max(0, Math.floor(Number(v) || 1) - 1); const el = document.getElementById('offCasesBody'); if (el) el.innerHTML = offCasesHtml(cView().filter(activeC).sort((a, b) => Number(overdue(b)) - Number(overdue(a)))); },
    setOffQuery: q => { offCaseQuery = q; offCaseIdx = 0; const el = document.getElementById('offCasesBody'); if (el) el.innerHTML = offCasesHtml(cView().filter(activeC).sort((a, b) => Number(overdue(b)) - Number(overdue(a)))); },
    selectMapLoc: (loc, openPage = false) => { mapSelected = loc; if (openPage) window.AMCApp.goStaff('localmap'); else window.AMCApp.render(); },
    zoomMap: d => { mapZoom = Math.min(1.6, Math.max(1, mapZoom + d)); window.AMCApp.render(); }
  };
})();
