/* Staff Workflows: Master-Detail Inbox, Live Cabin & Queue, Public Board, Reports & Modals */
window.AMCStaffFlow = (() => {
  const { esc, t, pair, today, addDays, datefmt, deptName, roleName, personName, overdue, depts, roles, statuses, state, seedState, save, ui, notify, audit, toast, badge, hist } = window.AMC;
  const SV = () => window.AMCStaffViews;
  const emojiRe = /(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*|\p{Regional_Indicator}{2})/gu;
  const stripEmojis = s => String(s || '').replace(emojiRe, '');
  let wsMode = 'list', wsIdx = 0, qMode = 'list', qIdx = 0, settingTab = 'general';

  function showModal(title, bodyHtml, submitLabel, onSubmit) {
    const root = document.getElementById('modalroot');
    root.innerHTML = `<div class="modal-back" onclick="if(event.target===this)AMCStaffFlow.closeModal()">
      <section class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head"><h2>${esc(title)}</h2><button type="button" onclick="AMCStaffFlow.closeModal()" style="border:0;background:rgba(255,255,255,.15);color:#fff;width:34px;height:34px;border-radius:17px;font-weight:800">×</button></div>
        <form id="staffModForm" style="display:contents">
          <div class="modal-body">${bodyHtml}</div>
          <div class="modal-foot"><button type="button" class="btn" onclick="AMCStaffFlow.closeModal()">${t('Cancel', 'रद्द करा')}</button><button type="submit" class="btn primary">${esc(submitLabel)}</button></div>
        </form>
      </section>
    </div>`;
    root.querySelector('#staffModForm').onsubmit = e => { e.preventDefault(); onSubmit(e.currentTarget); };
  }

  function closeModal() {
    if (nm11) {
      if (nm11.saving) return;
      if (nm11.receipt) { const id = nm11.receipt; n11Release(); ui.detailId = id; ui.staffPage = 'detailC'; window.AMCApp.render(); return; }
      if (nm11.dirty) { document.getElementById('n11discard').hidden = false; return; }
      n11Release();
      return;
    }
    document.querySelectorAll('#modalroot .proof-preview img').forEach(i => URL.revokeObjectURL(i.src));
    document.getElementById('modalroot').innerHTML = '';
  }

  function commit(en, mr) {
    audit(en, mr);
    save();
    closeModal();
    toast(t(en, mr));
    window.AMCApp.render();
  }

  /* Photo Evidence Pipeline (Canvas Compression + Gallery + Lightbox) */
  const proofStages = {
    before: ['Original complaint', 'मूळ तक्रार'],
    progress: ['Work in progress', 'काम सुरू आहे'],
    after: ['Resolution photo', 'निराकरणाचा फोटो'],
    reopen: ['Citizen follow-up', 'नागरिकाचा पुढील पुरावा']
  };
  const proofStatus = {
    submitted: ['Awaiting verification', 'पडताळणी बाकी'],
    verified: ['Officer verified', 'अधिकाऱ्यांनी पडताळले'],
    returned: ['Returned for correction', 'दुरुस्तीस परत']
  };
  let displayedProof = [];

  function proofFieldHtml(id) {
    return `<div class="field">
      <div class="upload-head"><label for="${id}">${t('Photo evidence (optional)', 'फोटो पुरावा (ऐच्छिक)')}</label><span id="${id}Count">0 / 3</span></div>
      <label class="upload-zone" for="${id}"><span><b>${t('Add photos', 'फोटो जोडा')}</b><small>${t('JPG, PNG, WebP · up to 3 photos, 10 MB each', '३ पर्यंत JPG, PNG किंवा WebP फोटो (प्रत्येकी १० MB)')}</small></span></label>
      <input class="upload-input" id="${id}" type="file" accept="image/jpeg,image/png,image/webp" multiple onchange="AMCStaffFlow.previewProof('${id}')">
      <div class="proof-preview" id="${id}preview"></div>
    </div>`;
  }

  function previewProof(id) {
    const el = document.getElementById(id), box = document.getElementById(id + 'preview'), cnt = document.getElementById(id + 'Count');
    if (!el || !box) return;
    box.querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));
    box.innerHTML = '';
    const files = [...el.files];
    if (files.length > 3 || files.some(f => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 10 * 1024 * 1024)) {
      el.value = '';
      if (cnt) cnt.textContent = '0 / 3';
      toast(t('Choose up to 3 supported images under 10 MB each.', '३ पर्यंत योग्य फोटो निवडा (प्रत्येकी १० MB पेक्षा कमी).'));
      return;
    }
    if (cnt) cnt.textContent = `${files.length} / 3`;
    files.forEach((f, idx) => {
      const cell = document.createElement('div');
      cell.className = 'upload-thumb';
      const img = document.createElement('img');
      img.src = URL.createObjectURL(f);
      img.alt = f.name;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'thumb-remove';
      rm.textContent = '×';
      rm.setAttribute('aria-label', t('Remove photo', 'फोटो काढा'));
      rm.onclick = () => {
        const dt = new DataTransfer();
        [...el.files].filter((_, j) => j !== idx).forEach(x => dt.items.add(x));
        el.files = dt.files;
        previewProof(id);
      };
      cell.append(img, rm);
      box.append(cell);
    });
  }

  async function readProof(id, stage) {
    const el = document.getElementById(id);
    if (!el) return [];
    const files = [...el.files];
    const result = [];
    for (const f of files) {
      const url = URL.createObjectURL(f);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const ratio = Math.min(1, 960 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * ratio));
        cv.height = Math.max(1, Math.round(img.height * ratio));
        let ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        let src = cv.toDataURL('image/jpeg', 0.65);
        if (src.length > 230000) {
          cv.width = Math.max(1, Math.round(cv.width * 0.6));
          cv.height = Math.max(1, Math.round(cv.height * 0.6));
          ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          src = cv.toDataURL('image/jpeg', 0.55);
        }
        result.push({ name: f.name, src, stage, actor: ui.role, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), status: stage === 'after' ? 'submitted' : null });
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    return result;
  }

  function proofGalleryHtml(x, linked = []) {
    displayedProof = [...(x?.photos || []), ...linked.flatMap(tk => (tk.photos || []).map(p => ({ ...p, task: tk.id })))];
    if (!displayedProof.length) return `<p class="muted">${t('No viewable photos yet. Photos uploaded during registration or work will appear here.', 'अद्याप फोटो पुरावे नाहीत.')}</p>`;
    return `<div class="proof-grid">${displayedProof.map((p, i) => `<article class="proof-card">
      <button type="button" class="proof-img" onclick="AMCStaffFlow.showProof(${i})"><img src="${esc(p.src)}" alt="${esc(p.name)}"></button>
      <div class="proof-meta">
        <span class="proof-stage">${esc(pair(proofStages[p.stage]) || p.stage)}</span>
        ${p.status ? `<span class="proof-note">${esc(pair(proofStatus[p.status]))}</span>` : ''}
        <span class="proof-note">${esc(roleName(p.actor))} · ${esc(p.time)}${p.task ? ` · ${esc(p.task)}` : ''}</span>
      </div>
    </article>`).join('')}</div>`;
  }

  function showProof(idx) {
    const p = displayedProof[idx];
    if (!p) return;
    showModal(pair(proofStages[p.stage]) || t('Photo evidence', 'फोटो पुरावा'),
      `<img class="proof-large" src="${esc(p.src)}" alt="${esc(p.name)}"><small class="muted">${esc(p.name)} · ${esc(roleName(p.actor))} · ${esc(p.time)}</small>`,
      t('Close', 'बंद करा'), () => closeModal());
  }

  function timelineHtml(x) {
    return `<div class="timeline">${(x.history || []).map(h => `<div class="tl-item"><span class="tl-dot"></span><div><b>${esc(t(h.en, h.mr))}</b><div class="muted">${esc(h.actor)} · ${esc(h.time)}</div></div></div>`).join('')}</div>`;
  }

  /* Master-Detail Workspace (Complaints, Appointments, Tasks) */
  function renderWorkspace(k) {
    const raw = k === 'c' ? SV().cView() : k === 'a' ? SV().aView() : SV().tView();
    const q = ui.filter.trim().toLowerCase();
    const list = raw.filter(x => (!ui.statusFilter || x.status === ui.statusFilter) && (!ui.deptFilter || x.dept === ui.deptFilter) && (!q || JSON.stringify(x).toLowerCase().includes(q)));
    if (!list.some(x => x.id === ui.detailId)) ui.detailId = list[0]?.id || '';
    const sel = list.find(x => x.id === ui.detailId);
    const tabs = k === 'c'
      ? [['', t('All', 'सर्व')], ['received', t('New', 'नवीन')], ['progress', t('Working', 'सुरू')], ['review', t('Review', 'पडताळणी')], ['resolved', t('Resolved', 'निराकरण')]]
      : k === 'a'
      ? [['', t('All', 'सर्व')], ['confirmed', t('Booked', 'निश्चित')], ['waiting', t('Waiting', 'प्रतीक्षा')], ['serving', t('In cabin', 'भेट सुरू')], ['completed', t('Completed', 'पूर्ण')]]
      : [['', t('All', 'सर्व')], ['pending', t('To do', 'बाकी')], ['progress', t('Doing', 'सुरू')], ['done', t('Review', 'पडताळणी')], ['verified', t('Verified', 'पडताळले')]];

    const title = k === 'c' ? t('Grievances', 'तक्रारी') : k === 'a' ? t('Appointments', 'भेटी') : t('Tasks', 'कामे');
    const createBtn = k === 'c' ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.newComplaintJourney()">+ ${t('New complaint', 'नवीन तक्रार')}</button>`
      : k === 'a' ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.newAppointmentModal()">+ ${t('Book appointment', 'भेट नोंदवा')}</button>`
      : `<button type="button" class="btn primary" onclick="AMCStaffFlow.newTaskModal()">+ ${t('Create task', 'काम तयार करा')}</button>`;

    const showDet = ui.staffPage.startsWith('detail');
    let detailHtml = `<section class="panel"><p class="muted">${t('Select a record to view details.', 'तपशील पाहण्यासाठी नोंद निवडा.')}</p></section>`;

    if (sel) {
      let actions = '';
      if (k === 'c') {
        if (['received', 'assigned', 'progress', 'reopened'].includes(sel.status)) {
          actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.assignComplaintModal('${esc(sel.id)}')">${t('Assign', 'सोपवा')}</button>`;
          actions += `<button type="button" class="btn" onclick="AMCStaffFlow.newTaskModal('${esc(sel.id)}')">${t('Create task', 'काम तयार करा')}</button>`;
          if (sel.status !== 'received') actions += `<button type="button" class="btn" onclick="AMCStaffFlow.submitReviewModal('${esc(sel.id)}')">${t('Submit for verification', 'पडताळणीस पाठवा')}</button>`;
          actions += `<button type="button" class="btn" onclick="AMCStaffFlow.addPhotoModal('${esc(sel.id)}','c')">${t('Add photo update', 'फोटो जोडा')}</button>`;
        }
        if (overdue(sel) && ['commissioner', 'grievance', 'ward', 'officer'].includes(ui.role)) {
          actions += `<button type="button" class="btn danger" onclick="AMCStaffFlow.escalateModal('${esc(sel.id)}')">${t('Escalate overdue', 'वरिष्ठांकडे पाठवा')}</button>`;
        }
        if (sel.status === 'review' && ['commissioner', 'grievance'].includes(ui.role)) {
          actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.resolveComplaint('${esc(sel.id)}')">${t('Verify & resolve', 'पडताळा व पूर्ण करा')}</button>`;
          actions += `<button type="button" class="btn" onclick="AMCStaffFlow.returnCorrectionModal('${esc(sel.id)}')">${t('Return for correction', 'दुरुस्तीस परत')}</button>`;
        }
      } else if (k === 'a') {
        if (sel.status === 'pending') actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.confirmAppt('${esc(sel.id)}')">${t('Confirm visit', 'भेट निश्चित करा')}</button>`;
        if (sel.status === 'confirmed' && sel.date === today()) actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.checkIn('${esc(sel.id)}')">${t('Check in & issue token', 'हजेरी व टोकन')}</button>`;
        if (['pending', 'confirmed'].includes(sel.status)) {
          actions += `<button type="button" class="btn" onclick="AMCStaffFlow.rescheduleApptModal('${esc(sel.id)}')">${t('Reschedule', 'वेळ बदला')}</button>`;
          actions += `<button type="button" class="btn danger" onclick="AMCStaffFlow.cancelApptModal('${esc(sel.id)}')">${t('Cancel', 'रद्द करा')}</button>`;
        }
        if (sel.status === 'waiting' && !SV().serving()) actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.callIntoCabin('${esc(sel.id)}')">${t('Call into cabin', 'केबिनमध्ये बोलवा')}</button>`;
        if (sel.status === 'serving') actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.finishApptModal('${esc(sel.id)}')">${t('Record outcome', 'निकाल नोंदवा')}</button>`;
      } else {
        const isAssignee = sel.assignee === ui.role && !['pa', 'commissioner'].includes(ui.role);
        if (isAssignee && sel.status === 'pending') actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.startTask('${esc(sel.id)}')">${t('Start work', 'काम सुरू करा')}</button>`;
        if (isAssignee && sel.status === 'progress') {
          actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.completeTaskModal('${esc(sel.id)}')">${t('Submit completion', 'पूर्ण काम पाठवा')}</button>`;
          actions += `<button type="button" class="btn" onclick="AMCStaffFlow.addPhotoModal('${esc(sel.id)}','t')">${t('Add progress photo', 'कामाचा फोटो जोडा')}</button>`;
        }
        if (sel.status === 'done' && ['officer', 'grievance', 'commissioner'].includes(ui.role)) actions += `<button type="button" class="btn primary" onclick="AMCStaffFlow.verifyTask('${esc(sel.id)}')">${t('Verify task', 'काम पडताळा')}</button>`;
      }

      const mainTitle = k === 'c' ? SV().cname(sel) : k === 'a' ? SV().aname(sel) : SV().tname(sel);
      const detTab = ui.detailTab || 'details';
      const relTasks = k === 'c' ? state.tasks.filter(tk => tk.link === sel.id) : k === 'a' ? state.tasks.filter(tk => tk.appointment === sel.id) : [];
      const linkedC = k === 't' && sel.link ? state.complaints.find(c => c.id === sel.link) : null;
      const tabBody = detTab === 'details'
        ? (k === 't'
          ? `<div class="task-detail-rows">
              <div><small>${t('Department', 'विभाग')}</small><b>${esc(deptName(sel.dept))}</b></div>
              <div><small>${t('Assigned to', 'कोणाकडे सोपवले')}</small><b>${esc(roleName(sel.assignee))}</b></div>
              <div><small>${t('Due date', 'अंतिम तारीख')}</small><b>${datefmt(sel.due)}</b></div>
              <div><small>${t('Linked complaint', 'संबंधित तक्रार')}</small><b>${esc(sel.link || '—')}</b></div>
              <div><small>${t('Instructions', 'सूचना')}</small><b>${esc(sel.note || '—')}</b></div>
              <div><small>${t('Completion remarks', 'पूर्णत्व शेरा')}</small><b>${esc(sel.result || '—')}</b></div>
              <div><small>${t('Evidence file', 'पुरावा फाइल')}</small><b>${esc(sel.evidence || '—')}</b></div>
              <div><small>${t('Linked meeting', 'संबंधित भेट')}</small><b>${esc(sel.appointment || '—')}</b></div>
            </div>`
          : `<div class="detail-grid">
              <div><small>${t('Citizen / Assignee', 'नागरिक / जबाबदार')}</small><b>${esc(sel.citizen || roleName(sel.assignee))}</b></div>
              <div><small>${t('Department / Time', 'विभाग / वेळ')}</small><b>${esc(k === 'a' ? `${datefmt(sel.date)} · ${sel.time}` : deptName(sel.dept))}</b></div>
              <div><small>${t('Location / Token', 'ठिकाण / टोकन')}</small><b>${esc(k === 'a' ? (sel.token || '—') : (sel.location || sel.link || '—'))}</b></div>
              <div><small>${t('Due / Priority', 'मुदत / प्राधान्य')}</small><b>${esc(sel.due ? datefmt(sel.due) : (sel.mobile || '—'))}</b></div>
            </div>`)
        : detTab === 'evidence'
        ? `${k === 'c' && ui.role === 'grievance' && sel.status === 'review' ? SV().comparePhotosHtml(sel) : ''}${proofGalleryHtml(sel, relTasks)}`
        : detTab === 'related'
        ? ((k === 't' && linkedC ? SV().rowHtml(linkedC, 'c') : relTasks.map(tk => SV().rowHtml(tk, 't')).join('')) || `<p class="muted">${t('No linked records.', 'संबंधित नोंदी नाहीत.')}</p>`)
        : timelineHtml(sel);

      const taskFocus = k === 't'
        ? `<div class="task-focus">
            <div><small>${t('Assigned to', 'सोपवले')}</small><strong>${esc(personName(sel.assignee))}</strong></div>
            <div style="text-align:right"><small>${t('Due date', 'अंतिम तारीख')}</small><b>${datefmt(sel.due)}</b></div>
          </div>${linkedC ? `<div class="task-loc">📍 <span><b>${esc(linkedC.location)}</b> · ${t('Ward', 'प्रभाग')} ${esc(linkedC.ward)}</span></div>` : ''}`
        : '';

      const tabItems = k === 't'
        ? [['details', t('Details', 'तपशील')], ['evidence', t('Evidence', 'पुरावे')], ...(linkedC ? [['related', t('Related', 'संबंधित')]] : []), ['activity', t('Activity', 'कार्यवाही')]]
        : [['details', t('Details', 'तपशील')], ...(k !== 'a' ? [['evidence', t('Evidence', 'पुरावे')]] : []), ['related', t('Related', 'संबंधित')], ['activity', t('Activity', 'कार्यवाही')]];

      detailHtml = `<section class="panel" style="display:grid;gap:14px;padding:0;overflow:hidden">
        <div style="padding:18px 18px 14px;display:grid;gap:12px;border-bottom:1px solid var(--line)">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
            <div>
              <small>${esc(sel.id)}</small>
              <h2 style="font:700 21px/1.25 var(--font-display)">${esc(mainTitle)}</h2>
              ${k === 't' ? `<small class="muted">${esc(deptName(sel.dept))} · ${esc(roleName(sel.assignee))}</small>` : ''}
            </div>
            ${badge(sel.status)}
          </div>
          ${taskFocus}
          ${actions ? `<div class="staff-actions detail-actions ${k === 't' ? 'task-detail-actions' : ''}">${actions}</div>` : ''}
        </div>
        <nav class="cabin-tabs">${tabItems.map(([tk, tl]) => `<button type="button" class="${detTab === tk ? 'on' : ''}" onclick="AMCStaffFlow.setDetailTab('${tk}')">${tl}</button>`).join('')}</nav>
        <div style="padding:0 18px 18px">${tabBody}</div>
      </section>`;
    }

    const wsTotal = list.length;
    if (wsIdx >= wsTotal) wsIdx = Math.max(0, wsTotal - 1);
    const wsPageSize = 8;
    const wsPages = Math.max(1, Math.ceil(wsTotal / wsPageSize));
    const wsPage = Math.min(wsPages - 1, Math.floor(wsIdx / wsPageSize));
    const wsShown = !wsTotal ? [] : wsMode === 'cards' ? [list[wsIdx]] : list.slice(wsPage * wsPageSize, (wsPage + 1) * wsPageSize);

    return SV().pageHead(title, '', createBtn) +
      `<div class="workspace ${showDet ? 'show-detail' : 'show-list'}">
        <section class="record-list">
          <div class="inbox-tabs">${tabs.map(([s, l]) => `<button type="button" class="inbox-tab ${ui.statusFilter === s ? 'active' : ''}" onclick="AMCStaffFlow.setFilter('${k}','${s}')">${l}</button>`).join('')}</div>
          <div class="toolbar"><input type="search" value="${esc(ui.filter)}" oninput="AMCStaffFlow.setSearch(this.value)" placeholder="${t('Search...', 'शोधा...')}"></div>
          <div style="padding:8px 10px;border-bottom:1px solid var(--line)">
            <div class="agenda-bar" style="margin-bottom:${(wsMode === 'cards' && wsTotal > 1) || (wsMode === 'list' && wsPages > 1) ? '8px' : '0'}">
              <span>${wsTotal} ${t('items', 'नोंदी')}</span>
              <div class="agenda-switch">
                <button type="button" aria-pressed="${wsMode === 'cards'}" onclick="AMCStaffFlow.setWsMode('cards')">${t('Cards', 'कार्ड')}</button>
                <button type="button" aria-pressed="${wsMode === 'list'}" onclick="AMCStaffFlow.setWsMode('list')">${t('List', 'यादी')}</button>
              </div>
            </div>
            ${wsMode === 'cards' && wsTotal > 1 ? `<div class="agenda-pager" style="margin-bottom:0">
              <button type="button" onclick="AMCStaffFlow.stepWs(-1)" ${wsIdx === 0 ? 'disabled' : ''} aria-label="Previous">‹</button>
              <span class="agenda-count">${wsIdx + 1} / ${wsTotal}</span>
              <button type="button" onclick="AMCStaffFlow.stepWs(1)" ${wsIdx >= wsTotal - 1 ? 'disabled' : ''} aria-label="Next">›</button>
            </div>` : wsMode === 'list' && wsPages > 1 ? `<div class="agenda-pager" style="margin-bottom:0">
              <button type="button" onclick="AMCStaffFlow.stepWs(${-wsPageSize})" ${wsPage === 0 ? 'disabled' : ''} aria-label="Previous">‹</button>
              <span class="agenda-count">${wsPage + 1} / ${wsPages}</span>
              <button type="button" onclick="AMCStaffFlow.stepWs(${wsPageSize})" ${wsPage >= wsPages - 1 ? 'disabled' : ''} aria-label="Next">›</button>
            </div>` : ''}
          </div>
          <div class="record-items">${wsShown.map(x => `<button type="button" class="record-row ${ui.detailId === x.id ? 'selected' : ''}" onclick="AMCStaffFlow.selectRecord('${k}','${esc(x.id)}')">
            <div class="record-row-top"><small>${esc(x.id)}</small>${badge(x.status)}</div>
            <b>${esc(k === 'c' ? SV().cname(x) : k === 'a' ? SV().aname(x) : SV().tname(x))}</b>
            <small>${esc(x.citizen || deptName(x.dept))}</small>
          </button>`).join('') || `<div style="padding:20px;text-align:center" class="muted">${t('No matching records.', 'नोंदी सापडल्या नाहीत.')}</div>`}</div>
        </section>
        <div class="record-detail-wrap">
          <button type="button" class="btn small adaptive-back" onclick="AMCStaffFlow.backToList('${k}')">‹ ${t('Back to list', 'यादीकडे परत')}</button>
          ${detailHtml}
        </div>
      </div>`;
  }

  /* Live Cabin & Queue */
  function renderQueue() {
    const cur = SV().serving(), q = SV().activeQueue(), booked = state.appointments.filter(a => a.date === today() && a.status === 'confirmed'), done = state.appointments.filter(a => a.date === today() && a.status === 'completed');
    const all = [...(cur ? [cur] : []), ...q, ...booked, ...done];
    const sel = all.find(x => x.id === ui.cabinId) || cur || q[0] || booked[0] || done[0];
    ui.cabinId = sel?.id || '';
    const linkedC = sel?.link ? state.complaints.find(c => c.id === sel.link) : null;
    const linkedTasks = sel ? state.tasks.filter(tk => tk.appointment === sel.id || (linkedC && tk.link === linkedC.id)) : [];
    const initials = sel ? sel.citizen.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : '—';
    const cabTab = ui.v4CabTab || 'brief';

    const cabBody = !sel ? '' : cabTab === 'brief'
      ? `<div style="display:grid;gap:12px">
          <div><small>${t('Purpose of visit', 'भेटीचे कारण')}</small><h3 style="font-size:18px;margin-top:3px">${esc(SV().aname(sel))}</h3>${linkedC ? `<p class="muted" style="margin-top:4px">${esc(SV().cname(linkedC))}</p>` : ''}</div>
          ${linkedC ? `<div class="detail-grid">
            <div><small>${t('Department', 'विभाग')}</small><b>${esc(deptName(linkedC.dept))}</b></div>
            <div><small>${t('Complaint ref', 'तक्रार क्रमांक')}</small><b>${esc(linkedC.id)}</b></div>
            <div><small>${t('Ward / locality', 'प्रभाग / परिसर')}</small><b>${esc(linkedC.ward)} · ${esc(linkedC.location)}</b></div>
            <div><small>${t('Target date', 'अपेक्षित तारीख')}</small><b>${datefmt(linkedC.due)}</b></div>
          </div>` : ''}
          ${sel.outcome ? `<div class="v-notice"><b>${t('Meeting outcome:', 'भेटीचा निकाल:')}</b> ${esc(sel.outcome)}</div>` : ''}
        </div>`
      : cabTab === 'evidence'
      ? (linkedC ? `${linkedC.attachment ? `<div class="list-row"><b>📄 ${esc(linkedC.attachment)}</b></div>` : ''}${proofGalleryHtml(linkedC, linkedTasks)}` : `<p class="muted">${t('No grievance linked yet. Use Register grievance to attach evidence.', 'अद्याप तक्रार जोडलेली नाही.')}</p>`)
      : cabTab === 'history'
      ? timelineHtml(sel)
      : (linkedTasks.map(tk => SV().rowHtml(tk, 't')).join('') || `<p class="muted">${t('No follow-up tasks yet.', 'पाठपुरावा कामे नाहीत.')}</p>`);

    const qTotal = all.length;
    if (qIdx >= qTotal) qIdx = Math.max(0, qTotal - 1);
    const qPageSize = 8;
    const qPages = Math.max(1, Math.ceil(qTotal / qPageSize));
    const qPage = Math.min(qPages - 1, Math.floor(qIdx / qPageSize));
    const qShown = !qTotal ? [] : qMode === 'cards' ? [all[qIdx]] : all.slice(qPage * qPageSize, (qPage + 1) * qPageSize);

    return SV().pageHead(t('Live cabin', 'थेट भेट कक्ष'), datefmt(today()), `<button type="button" class="btn small" onclick="AMCApp.goStaff('board')">🎟 ${t('Public token display', 'सार्वजनिक टोकन फलक')}</button>`) +
      `<div class="cabin-strip">
        <div><small>${t('Now serving', 'सध्या सुरू')}</small><strong>${esc(cur?.token || '—')}</strong></div>
        <div><small>${t('Waiting', 'प्रतीक्षेत')}</small><strong>${q.length}</strong></div>
        <div><small>${t('Not checked in', 'हजेरी बाकी')}</small><strong>${booked.length}</strong></div>
        <div><small>${t('Completed', 'पूर्ण')}</small><strong>${done.length}</strong></div>
      </div>
      <div class="cabin-layout ${ui.cabinDetail ? 'show-detail' : 'show-list'}">
        <section class="panel cabin-queue-wrap" style="padding:0;overflow:hidden">
          <div class="panel-head" style="padding:14px 16px;margin:0;border-bottom:1px solid var(--line)"><h2>${t('Visitor queue', 'अभ्यागत रांग')}</h2></div>
          <div style="padding:8px 12px;border-bottom:1px solid var(--line)">
            <div class="agenda-bar" style="margin-bottom:${(qMode === 'cards' && qTotal > 1) || (qMode === 'list' && qPages > 1) ? '8px' : '0'}">
              <span>${qTotal} ${t('items', 'नोंदी')}</span>
              <div class="agenda-switch">
                <button type="button" aria-pressed="${qMode === 'cards'}" onclick="AMCStaffFlow.setQueueMode('cards')">${t('Cards', 'कार्ड')}</button>
                <button type="button" aria-pressed="${qMode === 'list'}" onclick="AMCStaffFlow.setQueueMode('list')">${t('List', 'यादी')}</button>
              </div>
            </div>
            ${qMode === 'cards' && qTotal > 1 ? `<div class="agenda-pager" style="margin-bottom:0">
              <button type="button" onclick="AMCStaffFlow.stepQueue(-1)" ${qIdx === 0 ? 'disabled' : ''} aria-label="Previous">‹</button>
              <span class="agenda-count">${qIdx + 1} / ${qTotal}</span>
              <button type="button" onclick="AMCStaffFlow.stepQueue(1)" ${qIdx >= qTotal - 1 ? 'disabled' : ''} aria-label="Next">›</button>
            </div>` : qMode === 'list' && qPages > 1 ? `<div class="agenda-pager" style="margin-bottom:0">
              <button type="button" onclick="AMCStaffFlow.stepQueue(${-qPageSize})" ${qPage === 0 ? 'disabled' : ''} aria-label="Previous">‹</button>
              <span class="agenda-count">${qPage + 1} / ${qPages}</span>
              <button type="button" onclick="AMCStaffFlow.stepQueue(${qPageSize})" ${qPage >= qPages - 1 ? 'disabled' : ''} aria-label="Next">›</button>
            </div>` : ''}
          </div>
          ${qShown.map(x => `<button type="button" class="record-row ${x.id === ui.cabinId ? 'selected' : ''}" onclick="AMCStaffFlow.pickCabin('${esc(x.id)}')">
            <div class="record-row-top"><b>${esc(x.token || x.time)} · ${esc(x.citizen)}</b>${badge(x.status)}</div>
            <small>${esc(SV().aname(x))}</small>
          </button>`).join('') || `<div style="padding:20px" class="muted">${t('No appointments today.', 'आज भेटी नाहीत.')}</div>`}
        </section>
        <div class="cabin-detail-wrap">
          <button type="button" class="btn small adaptive-back" onclick="AMCStaffFlow.backCabin()">‹ ${t('Visitor queue', 'अभ्यागत रांग')}</button>
          ${sel ? `<section class="panel" style="padding:0;overflow:hidden">
            <div style="padding:18px;display:grid;gap:14px;background:linear-gradient(145deg,#0F1B33 0%,#192B50 100%);color:#fff">
              <div style="display:flex;align-items:center;gap:12px">
                <span class="cabin-avatar" style="background:var(--accent);color:#fff">${esc(initials)}</span>
                <div style="flex:1;min-width:0"><small style="color:#A5B4FC">${esc(sel.token || sel.time)} · ${esc(sel.id)}</small><h2 style="font:700 21px/1.2 var(--font-display);color:#fff">${esc(sel.citizen)}</h2><small style="color:#CBD5E1">${esc(sel.mobile)} · ${esc(sel.time)}</small></div>
                ${badge(sel.status)}
              </div>
              <div class="staff-actions">
                ${sel.status === 'waiting' && !cur ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.callIntoCabin('${esc(sel.id)}')">${t('Call citizen into cabin', 'केबिनमध्ये बोलवा')}</button>` : ''}
                ${sel.status === 'serving' ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.finishApptModal('${esc(sel.id)}')">✓ ${t('Record outcome & finish', 'निर्णय नोंदवा व पूर्ण करा')}</button>` : ''}
                ${sel.status === 'confirmed' && sel.date === today() ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.checkIn('${esc(sel.id)}')">${t('Check in & issue token', 'हजेरी व टोकन')}</button>` : ''}
                ${sel.status === 'confirmed' ? `<button type="button" class="btn" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.22)" onclick="AMCStaffFlow.rescheduleApptModal('${esc(sel.id)}')">${t('Reschedule', 'वेळ बदला')}</button>` : ''}
                ${['serving', 'completed'].includes(sel.status) ? `<button type="button" class="btn" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.22)" onclick="AMCStaffFlow.newTaskModal('${esc(linkedC?.id || '')}','${esc(sel.id)}')">${t('Assign follow-up task', 'पाठपुरावा काम सोपवा')}</button>` : ''}
                ${linkedC ? `<button type="button" class="btn" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.22)" onclick="AMCStaffFlow.openRecord('c','${esc(linkedC.id)}')">${t('Open complaint', 'तक्रार उघडा')}</button>` : `<button type="button" class="btn" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.22)" onclick="AMCStaffFlow.newComplaintJourney('${esc(sel.id)}')">${t('Register grievance', 'तक्रार नोंदवा')}</button>`}
                ${sel.status === 'completed' && q.length ? `<button type="button" class="btn primary" onclick="AMCStaffFlow.pickCabin('${esc(q[0].id)}')">${t('View next citizen', 'पुढील नागरिक पहा')} ›</button>` : ''}
              </div>
            </div>
            <nav class="cabin-tabs">
              ${[['brief', t('Brief', 'संक्षिप्त')], ['evidence', `${t('Evidence', 'पुरावे')} · ${(linkedC?.photos?.length || 0) + linkedTasks.reduce((n, tk) => n + (tk.photos?.length || 0), 0)}`], ['history', t('History', 'इतिहास')], ['tasks', t('Tasks', 'कामे')]].map(([k, l]) => `<button type="button" class="${cabTab === k ? 'on' : ''}" onclick="AMCStaffFlow.setCabTab('${k}')">${l}</button>`).join('')}
            </nav>
            <div style="padding:18px">${cabBody}</div>
          </section>` : `<section class="panel"><p class="muted">${t('Select a visitor.', 'नागरिक निवडा.')}</p></section>`}
        </div>
      </div>`;
  }

  function renderBoard() {
    const cur = SV().serving(), q = SV().activeQueue();
    return SV().pageHead(t('Public token display', 'सार्वजनिक टोकन फलक'), t('Token numbers only. Citizen details stay private.', 'फक्त टोकन क्रमांक.'), `<button type="button" class="btn" onclick="AMCApp.goStaff('queue')">‹ ${t('Back to queue', 'रांगेकडे परत')}</button>`) +
      `<section class="panel" style="text-align:center;padding:32px;border-top:5px solid var(--accent)"><small>${t('NOW SERVING', 'सध्या सुरू')}</small><div style="font-size:58px;font-weight:800;color:var(--accent);line-height:1.1;margin:8px 0">${esc(cur?.token || '—')}</div><h2>${t('Commissioner’s office', 'आयुक्त कार्यालय')}</h2></section>` +
      `<section class="panel"><div class="panel-head"><h2>${t('Next waiting tokens', 'पुढील टोकन')}</h2></div><div class="metric-rail">${q.slice(0, 6).map(a => `<div class="metric-card"><span>${t('Waiting', 'प्रतीक्षेत')}</span><strong>${esc(a.token)}</strong></div>`).join('') || `<p class="muted">${t('Queue is empty.', 'रांग रिकामी आहे.')}</p>`}</div></section>`;
  }

  let repQuery = '', repMode = 'cards', repIdx = 0;

  function repDeptData() {
    const cs = SV().cView();
    const max = Math.max(1, ...Object.keys(depts).map(d => cs.filter(c => c.dept === d).length));
    const q = repQuery.trim().toLowerCase();
    return Object.keys(depts)
      .map(d => {
        const arr = cs.filter(c => c.dept === d);
        const open = arr.filter(c => !['resolved', 'closed'].includes(c.status)).length;
        const late = arr.filter(overdue).length;
        return { d, label: deptName(d), all: arr.length, open, late, max };
      })
      .sort((a, b) => b.open - a.open || b.all - a.all)
      .filter(x => !q || x.label.toLowerCase().includes(q) || x.d.toLowerCase().includes(q));
  }

  function repDeptBodyHtml() {
    const items = repDeptData();
    const total = items.length;
    if (!total) return `<p class="muted" style="padding:14px 0;text-align:center">${t('No matching departments.', 'विभाग सापडले नाहीत.')}</p>`;
    const idx = ((repIdx % total) + total) % total;
    const shown = repMode === 'cards' ? [items[idx]] : items;
    const row = ({ d, label, all, open, late, max }) => `<button type="button" class="report-dept-row" onclick="AMCStaffFlow.reportDrill('${esc(d)}')">
      <span class="report-dept-ico">${d === 'water' ? '💧' : d === 'sanitation' ? '🗑' : d === 'roads' ? '🛣' : d === 'lights' ? '💡' : d === 'birth' ? '📄' : d === 'tax' ? '🏠' : '🏛'}</span>
      <div class="report-dept-main">
        <b>${esc(label)}</b>
        <div class="report-bar"><span style="width:${(open / max) * 100}%"></span><span style="width:${((all - open) / max) * 100}%"></span></div>
      </div>
      <span class="report-count"><b>${open}</b> / ${all}${late ? `<small>${late} ${t('late', 'उशीर')}</small>` : ''}</span>
    </button>`;
    return `<div class="agenda-bar" style="margin-top:10px">
        <span class="muted">${total} ${t('items', 'विभाग')}</span>
        <div class="agenda-switch">
          <button type="button" aria-pressed="${repMode === 'cards'}" onclick="AMCStaffFlow.setRepMode('cards')">${t('Cards', 'कार्ड')}</button>
          <button type="button" aria-pressed="${repMode === 'list'}" onclick="AMCStaffFlow.setRepMode('list')">${t('List', 'यादी')}</button>
        </div>
      </div>
      ${repMode === 'cards' && total > 1 ? `<div class="agenda-pager">
        <button type="button" aria-label="${t('Previous', 'मागील')}" onclick="AMCStaffFlow.stepRep(-1)">‹</button>
        <div class="agenda-progress"><span>${idx + 1} / ${total}</span><div class="agenda-track"><i style="width:${Math.round(((idx + 1) / total) * 100)}%"></i></div></div>
        <button type="button" aria-label="${t('Next', 'पुढील')}" onclick="AMCStaffFlow.stepRep(1)">›</button>
        <label class="report-jump"><span>${t('Go to', 'जा')}</span><input type="number" min="1" max="${total}" value="${idx + 1}" onchange="AMCStaffFlow.jumpRep(this.value)"></label>
      </div>` : ''}
      <div class="report-dept-list">${shown.map(row).join('')}</div>`;
  }

  function renderReports() {
    const cs = SV().cView(), ts = SV().tView();
    const total = cs.length, done = cs.filter(c => ['resolved', 'closed'].includes(c.status)).length;
    const active = total - done, late = cs.filter(overdue).length, rate = total ? Math.round((100 * done) / total) : 0;
    return SV().pageHead(t('Service performance', 'सेवा कामगिरी'), t('Live summary across all municipal departments.', 'सर्व विभागांचा आढावा.')) +
      `<div class="report-summary">
        <div><small>${t('Complaints', 'तक्रारी')}</small><strong>${total}</strong></div>
        <div><small>${t('Active', 'सुरू')}</small><strong>${active}</strong></div>
        <div class="report-late"><small>${t('Overdue', 'मुदत संपली')}</small><strong>${late}</strong></div>
        <div><small>${t('Resolution rate', 'निराकरण दर')}</small><strong>${total ? rate + '%' : '—'}</strong></div>
      </div>
      <div class="report-layout">
        <section class="panel">
          <div class="panel-head">
            <h2>${t('Department workload', 'विभागनिहाय कामे')}</h2>
            <div class="report-legend"><span><i></i>${t('Open', 'सुरू')}</span><span><i class="done"></i>${t('Resolved', 'निराकरण')}</span></div>
          </div>
          <div class="report-table-head"><span>${t('Department', 'विभाग')}</span><span>${t('Open / total', 'सुरू / एकूण')}</span></div>
          <input type="search" class="report-search" aria-label="${t('Search this section', 'या विभागात शोधा')}" placeholder="${t('Search this section', 'या विभागात शोधा')}" value="${esc(repQuery)}" oninput="AMCStaffFlow.setRepQuery(this.value)">
          <div id="repDeptBody">${repDeptBodyHtml()}</div>
        </section>
        <div class="staff-stack">
          <section class="panel">
            <div class="panel-head"><h2>${t('Resolution progress', 'निराकरण प्रगती')}</h2></div>
            <div class="report-ring" style="--pct:${rate}%"><span><strong>${total ? rate + '%' : '—'}</strong><small>${t('Resolved', 'निराकरण')}</small></span></div>
            <div class="report-legend center"><span><i></i>${active} ${t('Open', 'सुरू')}</span><span><i class="done"></i>${done} ${t('Resolved', 'निराकरण')}</span></div>
          </section>
          <section class="panel"><div class="panel-head"><h2>${t('Overdue complaints', 'मुदत संपलेल्या तक्रारी')}</h2></div>
            ${cs.filter(overdue).map(c => SV().rowHtml(c, 'c')).join('') || `<p class="muted">${t('No overdue complaints.', 'मुदतबाह्य तक्रारी नाहीत.')}</p>`}
          </section>
          <section class="panel"><div class="panel-head"><h2>${t('Task status', 'कामाची स्थिती')}</h2></div>
            ${['pending', 'progress', 'done', 'verified'].map(s => `<div class="list-row">${badge(s)}<b>${ts.filter(tk => tk.status === s).length}</b></div>`).join('')}
          </section>
        </div>
      </div>`;
  }

  function renderUpdates() {
    const ns = state.notifications.filter(n => n.target === ui.role || ui.role === 'admin');
    return SV().pageHead(t('Notifications', 'सूचना'), '', `<button type="button" class="btn small" onclick="AMCStaffFlow.markAllRead()">${t('Mark all read', 'सर्व वाचले')}</button>`) +
      `<section class="panel">${ns.map(n => `<div class="list-row"><span class="list-row-main"><strong>${n.read ? '' : '● '}${esc(t(n.en, n.mr))}</strong><small>${esc(n.time)}</small></span></div>`).join('') || `<p class="muted">${t('No notifications.', 'सूचना नाहीत.')}</p>`}</section>`;
  }

  function renderSettings() {
    const tab = settingTab || 'general';
    const tabs = [
      ['general', t('General', 'सामान्य')],
      ['departments', t('Departments', 'विभाग')],
      ['roles', t('Roles & SLA', 'भूमिका व मुदत')],
      ['demo', t('Demo data', 'नमुना माहिती')]
    ];
    const body = tab === 'general'
      ? `<div style="display:grid;gap:12px">
          <h2>${esc(t(state.settings.city, state.settings.cityMr))}</h2>
          <div class="detail-grid">
            <div><small>${t('Default SLA target', 'मूळ मुदत')}</small><b>${state.settings.sla} ${t('days', 'दिवस')}</b></div>
            <div><small>${t('Active wards', 'सक्रिय प्रभाग')}</small><b>${depts.length ? '14' : '—'}</b></div>
          </div>
          <div class="staff-actions"><button type="button" class="btn primary" onclick="AMCStaffFlow.editSettingsModal()">${t('Edit configuration', 'मांडणी बदला')}</button></div>
        </div>`
      : tab === 'departments'
      ? `<div style="display:grid;gap:10px">
          <h2>${t('Departments', 'विभाग')}</h2>
          ${depts.map(d => {
            const open = state.complaints.filter(c => c.dept === d.id && c.status !== 'resolved').length;
            return `<div class="list-row"><div><b>${esc(deptName(d.id))}</b><small>${esc(d.id.toUpperCase())}</small></div><span class="chip">${open} ${t('open', 'प्रलंबित')}</span></div>`;
          }).join('')}
        </div>`
      : tab === 'roles'
      ? `<div style="display:grid;gap:10px">
          <h2>${t('Roles & SLA', 'भूमिका व मुदत')}</h2>
          ${roles.map(r => `<div class="list-row"><div><b>${esc(roleName(r.id))}</b><small>${esc(personName(r.id))}</small></div><span class="chip">${esc(r.id)}</span></div>`).join('')}
        </div>`
      : `<div style="display:grid;gap:12px">
          <h2>${t('Demo data', 'नमुना माहिती')}</h2>
          <p class="muted">${t('Restore all complaints, appointments, tasks, and notifications back to the initial demonstration seed.', 'सर्व तक्रारी, भेटी, कामे आणि सूचना मूळ नमुना स्थितीवर परत आणा.')}</p>
          <div class="staff-actions"><button type="button" class="btn danger" onclick="AMCStaffFlow.resetDemo()">${t('Reset all demo data', 'सर्व नमुना माहिती रीसेट करा')}</button></div>
        </div>`;

    return SV().pageHead(t('Administration', 'प्रशासन'), t('Municipal settings & demo reset.', 'पालिका मांडणी व डेमो रीसेट.')) +
      `<div class="settings-layout">
        <nav class="panel settings-nav" aria-label="Settings sections">
          ${tabs.map(([id, label]) => `<button type="button" class="settings-tab ${tab === id ? 'active' : ''}" onclick="AMCStaffFlow.setSettingTab('${id}')">${esc(label)}</button>`).join('')}
        </nav>
        <section class="panel">${body}</section>
      </div>`;
  }

  function renderAudit() {
    return SV().pageHead(t('Activity log', 'कृती नोंद')) + `<section class="panel">${state.audit.map(h => `<div class="list-row"><span class="list-row-main"><strong>${esc(t(h.en, h.mr))}</strong><small>${esc(h.actor)} · ${esc(h.time)}</small></span></div>`).join('')}</section>`;
  }

  function renderProfile() {
    const p = state.profiles[ui.role] || {};
    return SV().pageHead(t('My profile', 'माझी माहिती')) + `<section class="panel" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px"><div style="display:flex;align-items:center;gap:14px"><span style="width:54px;height:54px;border-radius:27px;background:var(--accent-soft);color:var(--accent-deep);font-weight:800;display:grid;place-items:center">${roles[ui.role][4]}</span><div><h2>${esc(p.name || personName(ui.role))}</h2><p class="muted">${esc(roleName(ui.role))}</p></div></div><button type="button" class="btn primary" onclick="AMCStaffFlow.editProfileModal()">${t('Edit profile', 'माहिती बदला')}</button></section>`;
  }

  /* Staff Action Modals */
  function assignComplaintModal(id) {
    const c = state.complaints.find(x => x.id === id);
    if (!c) return;
    showModal(t('Assign / transfer complaint', 'तक्रार सोपवा / बदला'),
      `<div class="field"><label>${t('Department', 'विभाग')}</label><select name="dept">${Object.keys(depts).map(d => `<option value="${d}" ${c.dept === d ? 'selected' : ''}>${esc(deptName(d))}</option>`).join('')}</select></div>
       <div class="field"><label>${t('Priority', 'प्राधान्य')}</label><select name="priority"><option value="normal">${t('Normal', 'सामान्य')}</option><option value="high" ${c.priority === 'high' ? 'selected' : ''}>${t('High', 'उच्च')}</option></select></div>
       <div class="field"><label>${t('Remarks', 'शेरा')}</label><textarea name="note" required></textarea></div>`,
      t('Save assignment', 'जतन करा'), f => {
        c.dept = f.elements.dept.value;
        c.priority = f.elements.priority.value;
        c.status = 'assigned';
        c.history.push(hist(`Assigned to ${deptName(c.dept)}: ${f.elements.note.value}`, `${deptName(c.dept)} कडे सोपवले`, roleName(ui.role)));
        commit('Assignment saved', 'सोपवणी जतन केली');
      });
  }

  /* 5-Step Assisted "Raise a complaint" Flow (V10.2: Citizen -> Problem -> Details -> Photos -> Review) */
  let nm11 = null;
  const n11Localities = ['Jawahar Gate', 'Shivaji Nagar', 'Market Road', 'Rajkamal Chowk', 'Budhwara Road', 'Camp'];
  const n11AdminIssues = ['birth', 'tax', 'license', 'planning'];
  const n11Problems = {
    water: ['No water supply', 'पाणी येत नाही', 'Low pressure, leaks or interrupted supply', 'कमी दाब, गळती किंवा पाणीपुरवठा खंडित'],
    sanitation: ['Garbage not collected', 'कचरा उचलला नाही', 'Overflowing bins, litter or missed collection', 'कचरापेटी भरली, कचरा साचला'],
    roads: ['Damaged road or potholes', 'रस्त्यावर खड्डे', 'Damaged streets and footpaths', 'खराब रस्ते व पदपथ'],
    lights: ['Street light not working', 'पथदिवा बंद आहे', 'Broken or unlit street lights', 'बंद किंवा खराब पथदिवे'],
    birth: ['Birth or death certificate issue', 'जन्म किंवा मृत्यू दाखल्याची समस्या', 'Pending application, correction or certificate', 'प्रलंबित अर्ज, दुरुस्ती किंवा दाखला'],
    drainage: ['Blocked drain or sewage', 'गटार तुंबले आहे', 'Overflow or blocked drainage', 'सांडपाणी किंवा तुंबलेले गटार'],
    tax: ['Property tax issue', 'मालमत्ता कराची समस्या', 'Bill, payment or assessment', 'बिल, भरणा किंवा कर आकारणी'],
    license: ['Trade licence issue', 'व्यापार परवान्याची समस्या', 'Application or renewal', 'अर्ज किंवा नूतनीकरण'],
    health: ['Public health concern', 'सार्वजनिक आरोग्य समस्या', 'Mosquitoes or public health risks', 'डास किंवा आरोग्यविषयक समस्या'],
    planning: ['Building or planning issue', 'बांधकाम किंवा नगररचना समस्या', 'Building permissions or unsafe structures', 'बांधकाम परवानगी किंवा धोकादायक बांधकाम'],
    other: ['Something else', 'इतर समस्या', 'Tell us in your own words', 'आपल्या शब्दांत समस्या सांगा']
  };
  const n11Order = ['water', 'sanitation', 'roads', 'lights', 'birth', 'drainage', 'tax', 'license', 'health', 'planning', 'other'];
  const n11Icons = {
    water: '💧', sanitation: '🗑️', roads: '🛣️', lights: '💡', birth: '📄',
    drainage: '🚰', tax: '🏠', license: '🪪', health: '🏥', planning: '🏗️', other: '❓'
  };
  const n11Steps = () => ['citizen', 'issue', 'details', 'evidence', 'review'];
  const n11StepLabel = k => ({
    citizen: t('Citizen', 'नागरिक'),
    issue: t('Problem', 'समस्या'),
    details: t('Details', 'तपशील'),
    evidence: t('Photos', 'पुरावे'),
    review: t('Review', 'तपासणी')
  })[k];

  function n11Error(msg) {
    const el = document.getElementById('n11globalerror');
    if (el) { el.hidden = !msg; el.textContent = msg; }
  }

  function n11ClearField(el) {
    if (!el) return;
    el.removeAttribute('aria-invalid');
    const err = document.getElementById(el.id + 'Error');
    if (err) { err.hidden = true; err.textContent = ''; }
  }

  function n11Invalid(id, msg) {
    const el = document.getElementById(id), err = document.getElementById(id + 'Error');
    if (err) { err.hidden = false; err.textContent = msg; }
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); el.scrollIntoView({ block: 'nearest' }); }
    else n11Error(msg);
    return false;
  }

  function n11IssueListHtml() {
    const q = nm11.query.trim().toLowerCase();
    let arr = n11Order.filter(d => !q || [...n11Problems[d], deptName(d), d].join(' ').toLowerCase().includes(q));
    if (!q && !nm11.more) arr = arr.slice(0, 5);
    return arr.map(d => `<button type="button" class="n11issue ${nm11.cd === d ? 'chosen' : ''}" onclick="AMCStaffFlow.n11Choose('${d}')">
      <span class="n11serviceicon">${n11Icons[d] || '📋'}</span>
      <span><b>${esc(t(n11Problems[d][0], n11Problems[d][1]))}</b><small>${esc(t(n11Problems[d][2], n11Problems[d][3]))}</small></span>
      <span>${nm11.cd === d ? '✓' : '›'}</span>
    </button>`).join('') || `<div class="n11empty"><b>${t('No matching problem', 'समस्या सापडली नाही')}</b><button type="button" class="text-link" onclick="AMCStaffFlow.n11Choose('other')">${t('Describe another problem', 'इतर समस्या सांगा')} ›</button></div>`;
  }

  function n11PhotosHtml() {
    return nm11.photos.length
      ? `<div class="n11photogrid">${nm11.photos.map((p, i) => `<div><img src="${p.url}" alt="${esc(p.file.name)}"><button type="button" aria-label="${t('Remove photo', 'फोटो काढा')}" onclick="AMCStaffFlow.n11RemovePhoto(${i})">×</button></div>`).join('')}</div>`
      : `<div class="n11photoplace"><span style="font-size:28px">📷</span><b>${t('No photos yet', 'अद्याप फोटो नाहीत')}</b><small>${t('Add up to 3 photos', '३ पर्यंत फोटो जोडा')}</small></div>`;
  }

  function n11StepHtml(k) {
    const a = nm11, admin = n11AdminIssues.includes(a.cd);
    if (k === 'citizen') {
      return `<div class="n11title"><h2 tabindex="-1">${t('Who are you helping?', 'आपण कोणाला मदत करत आहात?')}</h2><p>${t('Register this complaint on behalf of a citizen.', 'नागरिकाच्या वतीने तक्रार नोंदवा.')}</p></div>
        <div class="n11field"><label for="n11cn">${t('Full name *', 'पूर्ण नाव *')}</label><input id="n11cn" type="text" maxlength="100" placeholder="${esc(t('Citizen name', 'नागरिकाचे नाव'))}" value="${esc(a.cn)}"><small class="n11error" id="n11cnError" hidden></small></div>
        <div class="n11field"><label for="n11cm">${t('Mobile number *', 'मोबाइल क्रमांक *')}</label><input id="n11cm" type="tel" maxlength="10" inputmode="numeric" placeholder="${esc(t('10-digit mobile number', '१० अंकी मोबाइल क्रमांक'))}" value="${esc(a.cm)}"><small class="n11error" id="n11cmError" hidden></small></div>`;
    }
    if (k === 'issue') {
      return `<div class="n11title"><h2 tabindex="-1">${t('What is the problem?', 'काय समस्या आहे?')}</h2></div>
        <button type="button" class="n11photoquick" onclick="document.getElementById('n11Gallery').click()">
          <span style="font-size:24px">📷</span>
          <span><b>${t('Start with a photo', 'फोटोने सुरुवात करा')}</b><small id="n11quickcount">${a.photos.length ? `${a.photos.length} ${t('attached', 'जोडले')}` : t('Optional · camera or gallery', 'ऐच्छिक · कॅमेरा किंवा गॅलरी')}</small></span>
          <span>+</span>
        </button>
        <div class="n11search"><span>🔍</span><input id="n11search" type="search" placeholder="${esc(t('Search water, garbage, certificate…', 'पाणी, कचरा, दाखला शोधा…'))}" value="${esc(a.query)}" oninput="AMCStaffFlow.n11Search(this.value)"><button id="n11clear" type="button" ${a.query ? '' : 'hidden'} onclick="document.getElementById('n11search').value='';AMCStaffFlow.n11Search('')">×</button></div>
        <div class="n11listlabel">${t('Common problems', 'सामान्य समस्या')}</div>
        <div id="n11issues">${n11IssueListHtml()}</div>
        <button type="button" id="n11more" class="n11more" ${a.query ? 'hidden' : ''} onclick="AMCStaffFlow.n11ToggleMore()">${a.more ? t('Show common problems', 'सामान्य समस्या पहा') : t('See all problems', 'सर्व समस्या पहा')} ›</button>`;
    }
    if (k === 'details') {
      const wards = Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${a.cw === String(i + 1) ? 'selected' : ''}>${t('Ward', 'प्रभाग')} ${i + 1}</option>`).join('');
      return `<div class="n11title"><h2 tabindex="-1">${admin ? t('Tell us about the request', 'अर्जाबद्दल माहिती द्या') : t('Where is the problem?', 'समस्या कुठे आहे?')}</h2></div>
        <div class="n11selected"><span class="n11serviceicon">${n11Icons[a.cd] || '📋'}</span><span><b>${esc(t(n11Problems[a.cd][0], n11Problems[a.cd][1]))}</b><small>${esc(deptName(a.cd))}</small></span><button type="button" class="text-link" onclick="AMCStaffFlow.n11Go('issue')">${t('Change', 'बदला')}</button></div>
        <div class="n11field"><label for="n11cw">${t('Ward *', 'प्रभाग *')}</label><select id="n11cw" ${ui.role === 'nagarsevak' ? 'disabled' : ''}>${wards}</select></div>
        <div class="n11field"><label for="n11cl">${admin ? t('Your locality *', 'आपला परिसर *') : t('Area or nearby landmark *', 'परिसर किंवा जवळची खूण *')}</label><div class="n11locrow"><input id="n11cl" type="text" maxlength="180" placeholder="${esc(t('e.g. Gadge Nagar, near school', 'उदा. गाडगे नगर, शाळेजवळ'))}" value="${esc(a.cl)}"><button type="button" class="n11mapbtn" onclick="AMCStaffFlow.n11OpenMap()">📍 ${t('Pick on map', 'नकाशावर निवडा')}</button></div><small class="n11error" id="n11clError" hidden></small></div>
        <details class="n11local"><summary>📍 ${t('Choose a known locality', 'परिसर निवडा')} <span>›</span></summary><div>${n11Localities.map((loc, i) => `<button type="button" onclick="AMCStaffFlow.n11PickLocality(${i})">${esc(loc)}</button>`).join('')}</div><small>${t('Demo localities; add the exact landmark above.', 'नमुना परिसर; वरील जागेत अचूक खूण लिहा.')}</small></details>
        <div class="n11field"><label for="n11cx">${t('Describe the problem *', 'समस्येचे वर्णन *')}</label><textarea id="n11cx" rows="3" maxlength="2000" placeholder="${esc(admin ? t('What is pending or needs correction?', 'काय प्रलंबित आहे किंवा दुरुस्ती हवी?') : t('What happened?', 'काय झाले?'))}">${esc(a.cx)}</textarea><small class="n11error" id="n11cxError" hidden></small><small class="n11chars" id="n11chars">${a.cx.length}/2000</small></div>
        <details class="n11extra" ${a.since ? 'open' : ''}><summary>${admin ? t('Application reference (optional)', 'अर्ज संदर्भ (ऐच्छिक)') : t('Add date (optional)', 'दिनांक जोडा (ऐच्छिक)')} <span>›</span></summary><div class="n11field"><label for="n11since">${admin ? t('Application reference', 'अर्ज संदर्भ क्रमांक') : t('Since when?', 'कधीपासून?')}</label><input id="n11since" type="${admin ? 'text' : 'date'}" value="${esc(a.since)}"></div></details>`;
    }
    if (k === 'evidence') {
      return `<div class="n11title"><h2 tabindex="-1">${t('Show us the problem', 'समस्येचा पुरावा जोडा')}</h2><p>${t('Photos help the team understand your complaint. You can skip this step.', 'फोटोमुळे टीमला समस्या समजते. हा टप्पा वगळू शकता.')}</p></div>
        <div class="n11photopanel">
          <div class="n11phototop"><b>${t('Photo evidence', 'फोटो पुरावे')}</b><span id="n11photocount">${a.photos.length}/3</span></div>
          <div id="n11photos">${n11PhotosHtml()}</div>
          <div class="n11photoactions">
            <button type="button" onclick="document.getElementById('n11Camera').click()">📷 <span>${t('Take photo', 'फोटो काढा')}</span></button>
            <button type="button" onclick="document.getElementById('n11Gallery').click()">🖼️ <span>${t('Gallery', 'गॅलरी')}</span></button>
          </div>
          <small>${t('JPG, PNG or WebP · 10 MB each', 'JPG, PNG किंवा WebP · प्रत्येकी १० MB')}</small>
        </div>
        <div class="n11doc">
          <div><span>📄</span><span><b>${t('Supporting PDF', 'पूरक PDF')}</b><small>${esc(a.pdf?.name || t('Optional · filename only in demo', 'ऐच्छिक · नमुन्यात फक्त नाव'))}</small></span></div>
          <button type="button" class="text-link" onclick="document.getElementById('n11Pdf').click()">${a.pdf ? t('Change', 'बदला') : t('Add', 'जोडा')}</button>
          ${a.pdf ? `<button type="button" class="text-link" onclick="AMCStaffFlow.n11ClearPdf()">${t('Remove', 'काढा')}</button>` : ''}
        </div>
        <div class="n11privacy">ℹ️ ${t('Avoid faces and sensitive personal documents in photos.', 'फोटोंमध्ये चेहरे व खाजगी कागदपत्रे टाळा.')}</div>`;
    }
    const initials = (a.cn.trim() || 'C').split(' ').map(x => x[0] || '').slice(0, 2).join('').toUpperCase();
    return `<div class="n11title"><h2 tabindex="-1">${t('Ready to send?', 'तक्रार पाठवायची आहे?')}</h2><p>${t('Check the information below.', 'खालील माहिती तपासा.')}</p></div>
      <article class="n11reviewcard">
        <div class="n11reviewtop"><span class="n11serviceicon">${n11Icons[a.cd] || '📋'}</span><span><small>${t('Complaint', 'तक्रार')}</small><h3>${esc(t(n11Problems[a.cd][0], n11Problems[a.cd][1]))}</h3></span><button type="button" class="text-link" onclick="AMCStaffFlow.n11Go('issue')">${t('Edit', 'बदला')}</button></div>
        <div class="n11reviewbody"><p>${esc(a.cx)}</p><div class="n11location">📍 <span>${esc(a.cl)} · ${t('Ward', 'प्रभाग')} ${esc(a.cw)}</span><button type="button" class="text-link" onclick="AMCStaffFlow.n11Go('details')">${t('Edit', 'बदला')}</button></div>${a.since ? `<div class="n11context">${esc(a.since)}</div>` : ''}</div>
        <div class="n11route">🏛 <div><small>${t('Will be sent to', 'तक्रार या विभागाला जाईल')}</small><b>${esc(deptName(a.cd))}</b></div></div>
      </article>
      <div class="n11reviewperson"><span class="n11initial">${esc(initials)}</span><span><small>${t('Reported by', 'तक्रारदार')}</small><b>${esc(a.cn)} · ${esc(a.cm)}</b></span><button type="button" class="text-link" onclick="AMCStaffFlow.n11Go('citizen')">${t('Edit', 'बदला')}</button></div>
      <div class="n11reviewevidence"><div><b>${t('Evidence', 'पुरावे')}</b><button type="button" class="text-link" onclick="AMCStaffFlow.n11Go('evidence')">${t('Edit', 'बदला')}</button></div>${a.photos.length ? `<div class="n11reviewphotos">${a.photos.map(p => `<img src="${p.url}" alt="${esc(p.file.name)}">`).join('')}</div>` : `<small>${t('No photos attached', 'फोटो जोडले नाहीत')}</small>`}${a.pdf ? `<small>${esc(a.pdf.name)}</small>` : ''}</div>
      <p class="n11reviewhint">${t('You will receive a reference number to track the complaint.', 'तक्रारीचा मागोवा घेण्यासाठी संदर्भ क्रमांक मिळेल.')}</p>`;
  }

  function n11Render(focus = true) {
    if (!nm11) return;
    const steps = n11Steps(), k = nm11.step, i = steps.indexOf(k);
    document.getElementById('n11steptext').textContent = `${t('Step', 'टप्पा')} ${i + 1} / ${steps.length}`;
    document.getElementById('n11progress').innerHTML = steps.map((s, j) => `<div class="${j <= i ? 'filled' : ''}"><i></i><span>${esc(n11StepLabel(s))}</span></div>`).join('');
    document.getElementById('n11content').innerHTML = n11StepHtml(k);
    document.getElementById('n11body').scrollTop = 0;
    document.getElementById('n11back').textContent = i ? t('Back', 'मागे') : t('Cancel', 'रद्द करा');
    const nextBtn = document.getElementById('n11next');
    nextBtn.hidden = k === 'issue';
    nextBtn.className = k === 'review' ? 'n11primary n11submit' : 'n11primary';
    nextBtn.innerHTML = k === 'review'
      ? `${t('Submit complaint', 'तक्रार पाठवा')} ✓`
      : k === 'evidence' && !nm11.photos.length && !nm11.pdf
        ? `${t('Continue / skip', 'पुढे जा / वगळा')} ›`
        : `${t('Continue', 'पुढे जा')} ›`;
    document.getElementById('n11foot').classList.toggle('n11only', k === 'issue');
    n11Error('');
    if (focus) document.querySelector('#n11content h2')?.focus({ preventScroll: true });
  }

  function n11Validate(k) {
    if (k === 'citizen') {
      if (!nm11.cn.trim()) return n11Invalid('n11cn', t('Enter the citizen’s name.', 'नागरिकाचे नाव टाका.'));
      if (!/^[0-9]{10}$/.test(nm11.cm.trim())) return n11Invalid('n11cm', t('Enter a 10-digit mobile number.', '१० अंकी मोबाइल क्रमांक टाका.'));
    }
    if (k === 'issue' && !nm11.cd) return false;
    if (k === 'details') {
      nm11.cl = stripEmojis(nm11.cl);
      const clEl = document.getElementById('n11cl');
      if (clEl && clEl.value !== nm11.cl) clEl.value = nm11.cl;
      if (!nm11.cl.trim()) return n11Invalid('n11cl', t('Enter a location or nearby landmark.', 'परिसर किंवा जवळची खूण टाका.'));
      if (!nm11.cx.trim()) return n11Invalid('n11cx', t('Describe the issue.', 'समस्येचे वर्णन करा.'));
    }
    return true;
  }

  async function n11EncodePhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const ratio = Math.min(1, 960 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * ratio));
      cv.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      return { name: file.name || 'photo.jpg', src: cv.toDataURL('image/jpeg', 0.65), stage: 'before', actor: ui.role, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), status: null };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function n11Submit() {
    const a = nm11;
    if (!a || a.saving || a.receipt) return;
    a.saving = true;
    const nextBtn = document.getElementById('n11next');
    nextBtn.disabled = true;
    nextBtn.textContent = t('Submitting…', 'पाठवत आहे…');
    try {
      const photos = await Promise.all(a.photos.map(p => n11EncodePhoto(p.file)));
      const id = `GRV-0${state.nextC++}`;
      const ward = ui.role === 'nagarsevak' ? '14' : a.cw;
      const cObj = {
        id, citizen: a.cn.trim(), mobile: a.cm.trim(), dept: a.cd || 'other', ward,
        location: a.cl.trim(), desc: a.cx.trim(), descMr: a.cx.trim(), source: ui.role,
        status: 'received', due: addDays(state.settings.sla || 3), priority: 'normal',
        attachment: a.pdf?.name || '', photos,
        history: [hist('Registered and routed to department', 'तक्रार नोंदवली व विभागाकडे पाठवली', roleName(ui.role))]
      };
      if (photos.length) cObj.history.push(hist(`${photos.length} photo(s) attached`, `${photos.length} फोटो जोडले`, roleName(ui.role)));
      state.complaints.unshift(cObj);
      const visit = a.appointmentId ? state.appointments.find(x => x.id === a.appointmentId) : null;
      if (visit) {
        visit.link = id;
        visit.history.push(hist(`Grievance registered: ${id}`, `तक्रार नोंदवली: ${id}`, roleName(ui.role)));
      }
      notify('officer', `${id} requires review.`, `${id} तपासणे आवश्यक आहे.`);
      if (a.cm.trim() === '9876501234') notify('citizen', `${id} registered. Track it in My complaints.`, `${id} नोंदवली.`);
      audit(`Complaint registered: ${id}`, `तक्रार नोंदवली: ${id}`);
      save();
      window.AMCApp.render();
      a.receipt = id;
      a.saving = false;
      document.getElementById('n11stepbar').hidden = true;
      document.getElementById('n11content').innerHTML = `<div class="n11receipt">
        <span class="n11success">✓</span>
        <h2 tabindex="-1">${t('Complaint registered', 'तक्रार नोंदवली')}</h2>
        <p>${t('Your complaint is now with the municipal team.', 'आपली तक्रार पालिका टीमकडे पाठवली आहे.')}</p>
        <div class="n11receiptref"><small>${t('Your reference number', 'आपला संदर्भ क्रमांक')}</small><strong>${esc(id)}</strong></div>
        <div class="n11route">🏛 <span><small>${t('Responsible department', 'संबंधित विभाग')}</small><b>${esc(deptName(cObj.dept))}</b></span></div>
      </div>`;
      document.getElementById('n11foot').innerHTML = `<button type="button" class="n11primary" onclick="AMCStaffFlow.n11TrackReceipt('${esc(id)}')">${t('Track complaint', 'तक्रारीची स्थिती पहा')} ›</button>`;
    } catch (err) {
      a.saving = false;
      nextBtn.disabled = false;
      nextBtn.innerHTML = `${t('Submit complaint', 'तक्रार पाठवा')} ✓`;
      n11Error(err.message || t('Unable to submit. Try again.', 'जतन करता आले नाही.'));
    }
  }

  function n11Release() {
    if (!nm11) return;
    nm11.photos.forEach(p => URL.revokeObjectURL(p.url));
    nm11 = null;
    document.body.classList.remove('n11locked');
    document.getElementById('modalroot').innerHTML = '';
  }

  function newComplaintJourney(appointmentId = '') {
    if (nm11) return;
    const visit = appointmentId ? state.appointments.find(a => a.id === appointmentId) : null;
    nm11 = {
      step: 'citizen', appointmentId,
      cn: visit?.citizen || '', cm: visit?.mobile || '',
      cd: '', cw: '14', cl: visit ? 'Shivaji Nagar' : '', cx: visit ? SV().aname(visit) : '',
      since: '', query: '', more: false, photos: [], pdf: null, dirty: false, saving: false, receipt: ''
    };
    document.body.classList.add('n11locked');
    document.getElementById('modalroot').innerHTML = `<div class="n11backdrop">
      <section class="n11dialog" role="dialog" aria-modal="true" aria-labelledby="n11heading">
        <header class="n11header">
          <div><small>${t('नागरिक मित्र · Amravati', 'नागरिक मित्र · अमरावती')}</small><h1 id="n11heading">${t('Raise a complaint', 'तक्रार नोंदवा')}</h1></div>
          <button type="button" class="n11close" aria-label="${t('Close', 'बंद करा')}" onclick="AMCStaffFlow.closeModal()">×</button>
        </header>
        <div class="n11stepbar" id="n11stepbar"><span id="n11steptext"></span><div id="n11progress"></div></div>
        <form id="n11form" class="n11form" novalidate>
          <main id="n11body" class="n11body"><div id="n11content"></div></main>
          <div id="n11globalerror" role="alert" class="n11globalerror" hidden></div>
          <footer class="n11foot" id="n11foot">
            <button type="button" class="n11secondary" id="n11back" onclick="AMCStaffFlow.n11Back()"></button>
            <button type="submit" class="n11primary" id="n11next"></button>
          </footer>
          <input id="n11Gallery" class="n11file" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onchange="AMCStaffFlow.n11AddFiles(this)">
          <input id="n11Camera" class="n11file" type="file" accept="image/*" capture="environment" hidden onchange="AMCStaffFlow.n11AddFiles(this)">
          <input id="n11Pdf" class="n11file" type="file" accept=".pdf" hidden onchange="AMCStaffFlow.n11SetPdf(this)">
        </form>
        <div id="n11discard" class="n11confirm" hidden>
          <div><h2>${t('Discard this complaint?', 'तक्रार रद्द करायची?')}</h2><p>${t('Your unsent information and photos will be lost.', 'न पाठवलेली माहिती व फोटो हटवले जातील.')}</p><button type="button" class="n11primary" onclick="document.getElementById('n11discard').hidden=true">${t('Keep editing', 'माहिती भरणे सुरू ठेवा')}</button><button type="button" class="n11secondary" onclick="AMCStaffFlow.n11Discard()">${t('Discard', 'रद्द करा')}</button></div>
        </div>
      </section>
    </div>`;
    const form = document.getElementById('n11form');
    form.onsubmit = e => {
      e.preventDefault();
      if (!nm11 || nm11.saving || nm11.step === 'issue') return;
      if (!n11Validate(nm11.step)) return;
      if (nm11.step === 'review') { n11Submit(); return; }
      const steps = n11Steps();
      nm11.step = steps[steps.indexOf(nm11.step) + 1];
      n11Render();
    };
    form.addEventListener('input', e => {
      if (!nm11) return;
      const el = e.target;
      const map = { n11cn: 'cn', n11cm: 'cm', n11cl: 'cl', n11cx: 'cx', n11since: 'since' };
      if (map[el.id]) {
        if (el.id === 'n11cl') {
          const raw = el.value;
          const clean = stripEmojis(raw);
          if (clean !== raw) {
            const pos = el.selectionStart || clean.length;
            el.value = clean;
            const nextPos = Math.max(0, pos - (raw.length - clean.length));
            if (el.setSelectionRange) el.setSelectionRange(nextPos, nextPos);
            toast(t('Emojis are only allowed in the description box.', 'इमोजी फक्त समस्येच्या वर्णनात वापरता येतात.'));
          }
          nm11.cl = clean;
        } else {
          nm11[map[el.id]] = el.value;
        }
        nm11.dirty = true;
        n11ClearField(el);
        if (el.id === 'n11cx') document.getElementById('n11chars').textContent = `${el.value.length}/2000`;
      }
    });
    form.addEventListener('change', e => {
      if (nm11 && e.target.id === 'n11cw') nm11.cw = e.target.value;
    });
    n11Render();
  }

  function newComplaintModal(appointmentId = '') { newComplaintJourney(appointmentId); }

  function newAppointmentModal() {
    showModal(t('Book appointment', 'भेट नोंदवा'),
      `<div class="field"><label>${t('Citizen name', 'नागरिकाचे नाव')}</label><input name="citizen" required></div>
       <div class="field"><label>${t('Mobile', 'मोबाइल')}</label><input name="mobile" required value="9876501234"></div>
       <div class="field"><label>${t('Purpose', 'भेटीचे कारण')}</label><textarea name="purpose" required></textarea></div>
       <div class="field"><label>${t('Date', 'दिनांक')}</label><input type="date" name="date" value="${today()}" required></div>
       <div class="field"><label>${t('Time', 'वेळ')}</label><select name="time"><option>10:30</option><option>11:30</option><option>14:00</option><option>15:00</option></select></div>`,
      t('Confirm booking', 'भेट निश्चित करा'), f => {
        const id = `APT-00${state.nextA++}`;
        state.appointments.unshift({ id, citizen: f.elements.citizen.value, mobile: f.elements.mobile.value, purpose: f.elements.purpose.value, purposeMr: f.elements.purpose.value, date: f.elements.date.value, time: f.elements.time.value, status: 'confirmed', token: null, source: ui.role, history: [hist('Appointment booked', 'भेट नोंदवली', roleName(ui.role))] });
        commit(`Appointment booked: ${id}`, `भेट नोंदवली: ${id}`);
      });
  }

  function newTaskModal(link = '', appointment = '') {
    const cLinked = link ? state.complaints.find(x => x.id === link) : null;
    const openCs = SV().cView().filter(c => !['closed', 'resolved', 'review'].includes(c.status));
    showModal(t('Create task', 'काम तयार करा'),
      `<div class="field"><label>${t('Task title', 'कामाचे नाव')}</label><input name="title" required></div>
       <div class="field"><label>${t('Department', 'विभाग')}</label><select name="dept">${Object.keys(depts).map(d => `<option value="${d}" ${cLinked?.dept === d ? 'selected' : ''}>${esc(deptName(d))}</option>`).join('')}</select></div>
       <div class="field"><label>${t('Assign to', 'कोणाकडे सोपवायचे')}</label><select name="assignee"><option value="officer">${esc(roleName('officer'))}</option><option value="field">${esc(roleName('field'))}</option></select></div>
       <div class="field"><label>${t('Due date', 'अंतिम तारीख')}</label><input type="date" name="due" value="${addDays(2)}" min="${today()}" required></div>
       <div class="field"><label>${t('Related complaint (optional)', 'संबंधित तक्रार (ऐच्छिक)')}</label><select name="link"><option value="">${t('Independent administrative task', 'स्वतंत्र प्रशासकीय काम')}</option>${openCs.map(c => `<option value="${esc(c.id)}" ${link === c.id ? 'selected' : ''}>${esc(c.id)} — ${esc(SV().cname(c))}</option>`).join('')}</select></div>
       <div class="field"><label>${t('Instructions (optional)', 'सूचना (ऐच्छिक)')}</label><textarea name="note" rows="2"></textarea></div>`,
      t('Assign task', 'काम सोपवा'), f => {
        const title = f.elements.title.value.trim();
        if (!title) return;
        const dept = f.elements.dept.value;
        const assignee = f.elements.assignee.value;
        const due = f.elements.due.value;
        const chosenLink = f.elements.link.value;
        const note = f.elements.note.value.trim();
        const id = `TSK-0${state.nextT++}`;
        state.tasks.unshift({ id, title, titleMr: title, dept, assignee, link: chosenLink, appointment, due, note, status: 'pending', history: [hist('Task assigned', 'काम सोपवले', roleName(ui.role))] });
        if (chosenLink) {
          const cObj = state.complaints.find(x => x.id === chosenLink);
          if (cObj) {
            cObj.status = 'progress';
            cObj.history.push(hist(`Linked task created: ${title}`, `संबंधित काम तयार: ${title}`, roleName(ui.role)));
          }
        }
        notify(assignee, `${id} assigned: ${title}`, `${id} काम सोपवले: ${title}`);
        ui.detailId = id;
        ui.staffPage = 'detailT';
        ui.detailTab = 'details';
        commit(`Task assigned: ${id}`, `काम सोपवले: ${id}`);
      });
  }

  function escalateModal(id) {
    const c = state.complaints.find(x => x.id === id);
    if (!c) return;
    showModal(t('Escalate overdue complaint', 'मुदतबाह्य तक्रार वरिष्ठांकडे पाठवा'), `<div class="field"><label>${t('Reason / action required', 'कारण / आवश्यक कृती')}</label><textarea name="reason" required></textarea></div>`, t('Escalate to Commissioner', 'आयुक्तांकडे पाठवा'), f => {
      c.priority = 'high';
      c.escalated = true;
      c.history.push(hist(`Escalated: ${f.elements.reason.value}`, `वरिष्ठांकडे पाठवले: ${f.elements.reason.value}`, roleName(ui.role)));
      notify('commissioner', `${id} escalated`, `${id} वरिष्ठांकडे पाठवली`);
      commit('Escalation recorded', 'वरिष्ठांकडे पाठवले');
    });
  }

  function returnCorrectionModal(id) {
    const c = state.complaints.find(x => x.id === id);
    if (!c) return;
    showModal(t('Return for correction', 'दुरुस्तीस परत पाठवा'), `<div class="field"><label>${t('Reason', 'कारण')}</label><textarea name="reason" required></textarea></div>`, t('Return', 'परत पाठवा'), f => {
      c.status = 'progress';
      (c.photos || []).filter(p => p.stage === 'after' && p.status === 'submitted').forEach(p => { p.status = 'returned'; });
      c.history.push(hist(`Returned: ${f.elements.reason.value}`, `दुरुस्तीस परत: ${f.elements.reason.value}`, roleName(ui.role)));
      commit('Returned to department', 'विभागाकडे परत पाठवले');
    });
  }

  function submitReviewModal(id) {
    const c = state.complaints.find(x => x.id === id);
    if (!c) return;
    if (state.tasks.some(tk => tk.link === id && tk.status !== 'verified')) {
      toast(t('Verify all linked tasks first.', 'संबंधित सर्व कामे प्रथम पडताळा.'));
      return;
    }
    showModal(t('Submit for verification', 'पडताळणीस पाठवा'),
      `<div class="field"><label>${t('Work completed / resolution details', 'पूर्ण काम / निराकरण तपशील')}</label><textarea name="rv" required></textarea></div>${proofFieldHtml('rp')}`,
      t('Send for verification', 'पडताळणीस पाठवा'), async f => {
        const photos = await readProof('rp', 'after');
        if (photos.length) c.photos = [...(c.photos || []), ...photos];
        c.status = 'review';
        c.history.push(hist(`Submitted for verification: ${f.elements.rv.value}`, `पडताळणीस पाठवले: ${f.elements.rv.value}`, roleName(ui.role)));
        notify('grievance', `${id} needs verification.`, `${id} पडताळणी बाकी.`);
        commit('Sent for verification', 'पडताळणीस पाठवले');
      });
  }

  function addPhotoModal(id, type) {
    const x = type === 'c' ? state.complaints.find(c => c.id === id) : state.tasks.find(tk => tk.id === id);
    if (!x) return;
    showModal(t('Add photo update', 'फोटो जोडा'),
      `${proofFieldHtml('ap')}<div class="field"><label>${t('Update note', 'माहिती')}</label><textarea name="pn"></textarea></div>`,
      t('Save photo update', 'फोटो जतन करा'), async f => {
        const photos = await readProof('ap', 'progress');
        if (!photos.length) { toast(t('Select a photo first.', 'प्रथम फोटो निवडा.')); return; }
        x.photos = [...(x.photos || []), ...photos];
        x.history.push(hist(`${photos.length} progress photo(s) added${f.elements.pn.value ? ': ' + f.elements.pn.value : ''}`, `${photos.length} फोटो जोडले`, roleName(ui.role)));
        commit('Photo update saved', 'फोटो जतन केला');
      });
  }

  function rescheduleApptModal(id) {
    const a = state.appointments.find(x => x.id === id);
    if (!a) return;
    const defDate = a.date && a.date >= today() ? a.date : addDays(1);
    const timeOpts = ['10:00', '10:30', '11:30', '14:00', '15:00'];
    showModal(t('Reschedule appointment', 'भेटीची वेळ बदला'), `<div class="field"><label>${t('New date', 'नवीन दिनांक')}</label><input type="date" name="date" min="${today()}" value="${esc(defDate)}" required></div><div class="field"><label>${t('New time', 'नवीन वेळ')}</label><select name="time">${timeOpts.map(tm => `<option value="${tm}" ${a.time === tm ? 'selected' : ''}>${tm}</option>`).join('')}</select></div><div class="field"><label>${t('Reason', 'कारण')}</label><textarea name="reason" required></textarea></div>`, t('Confirm new time', 'नवीन वेळ निश्चित करा'), f => {
      a.date = f.elements.date.value;
      a.time = f.elements.time.value;
      a.status = 'rescheduled';
      a.token = null;
      a.history.push(hist(`Rescheduled to ${a.date} ${a.time}`, `नवीन वेळ ${a.date} ${a.time}`, roleName(ui.role)));
      commit('Appointment rescheduled', 'भेटीची वेळ बदलली');
    });
  }

  function cancelApptModal(id) {
    const a = state.appointments.find(x => x.id === id);
    if (!a) return;
    showModal(t('Cancel appointment', 'भेट रद्द करा'), `<div class="field"><label>${t('Reason for cancellation', 'रद्द करण्याचे कारण')}</label><textarea name="reason" required></textarea></div>`, t('Confirm cancellation', 'रद्द करण्याची पुष्टी'), f => {
      a.status = 'cancelled';
      a.history.push(hist(`Cancelled: ${f.elements.reason.value}`, `रद्द: ${f.elements.reason.value}`, roleName(ui.role)));
      commit('Appointment cancelled', 'भेट रद्द केली');
    });
  }

  function editProfileModal() {
    const p = state.profiles[ui.role] || {};
    showModal(t('Edit profile', 'माहिती बदला'), `<div class="field"><label>${t('Display name', 'नाव')}</label><input name="name" value="${esc(p.name || personName(ui.role))}" required></div>`, t('Save profile', 'जतन करा'), f => {
      state.profiles[ui.role] = { name: f.elements.name.value };
      commit('Profile updated', 'माहिती जतन केली');
    });
  }

  function editSettingsModal() {
    showModal(t('Municipal configuration', 'पालिका मांडणी'), `<div class="field"><label>City (EN)</label><input name="city" value="${esc(state.settings.city)}" required></div><div class="field"><label>Default SLA (days)</label><input type="number" name="sla" min="1" max="90" value="${state.settings.sla}" required></div>`, t('Save configuration', 'जतन करा'), f => {
      state.settings.city = f.elements.city.value;
      state.settings.sla = Number(f.elements.sla.value);
      commit('Configuration saved', 'मांडणी जतन केली');
    });
  }

  function finishApptModal(id) {
    const a = state.appointments.find(x => x.id === id);
    if (!a) return;
    showModal(t('Record meeting outcome', 'भेटीचा निकाल नोंदवा'),
      `<div class="field"><label>${t('Decision / next steps', 'निर्णय / पुढील कार्यवाही')}</label><textarea name="out" required></textarea></div>
       <div class="field"><label>${t('Next action', 'पुढील कृती')}</label><select name="nextAction">
         <option value="none">${t('No additional task', 'अतिरिक्त काम नाही')}</option>
         <option value="task">${t('Create department follow-up task', 'विभागीय पाठपुरावा काम तयार करा')}</option>
         <option value="complaint">${t('Register new grievance', 'नवीन तक्रार नोंदवा')}</option>
       </select></div>`,
      t('Complete meeting', 'भेट पूर्ण करा'), f => {
        a.status = 'completed';
        a.outcome = f.elements.out.value;
        a.history.push(hist(`Completed: ${a.outcome}`, `पूर्ण: ${a.outcome}`, roleName(ui.role)));
        const nextAction = f.elements.nextAction.value;
        commit('Meeting completed', 'भेट पूर्ण झाली');
        if (nextAction === 'task') newTaskModal(a.link || '', id);
        if (nextAction === 'complaint') newComplaintJourney(id);
      });
  }

  function completeTaskModal(id) {
    const tk = state.tasks.find(x => x.id === id);
    if (!tk) return;
    showModal(t('Submit completed work', 'पूर्ण काम पाठवा'),
      `<div class="field"><label>${t('Completion notes', 'पूर्णत्व शेरा')}</label><textarea name="res" required></textarea></div>${proofFieldHtml('te')}`,
      t('Submit for verification', 'पडताळणीस पाठवा'), async f => {
        const photos = await readProof('te', 'after');
        if (photos.length) tk.photos = [...(tk.photos || []), ...photos];
        tk.status = 'done';
        tk.result = f.elements.res.value;
        tk.history.push(hist(`Submitted: ${tk.result}`, `पाठवले: ${tk.result}`, roleName(ui.role)));
        if (tk.link && photos.length) {
          const c = state.complaints.find(x => x.id === tk.link);
          if (c) c.history.push(hist(`${photos.length} resolution photo(s) submitted: ${tk.id}`, `${photos.length} निराकरण फोटो पाठवले: ${tk.id}`, roleName(ui.role)));
        }
        notify('officer', `${id} requires task verification.`, `${id} काम पडताळणी बाकी.`);
        commit('Task submitted for verification', 'काम पडताळणीस पाठवले');
      });
  }

  return {
    closeModal, renderWorkspace, renderQueue, renderBoard, renderReports, renderUpdates, renderSettings, renderAudit, renderProfile,
    assignComplaintModal, newComplaintModal, newComplaintJourney,
    n11Choose: d => { if (!nm11) return; nm11.cd = d; nm11.dirty = true; nm11.step = 'details'; n11Render(); },
    n11Go: k => { if (!nm11 || nm11.saving) return; nm11.step = k; n11Render(); },
    n11Back: () => { if (!nm11 || nm11.saving) return; const s = n11Steps(), i = s.indexOf(nm11.step); if (i > 0) { nm11.step = s[i - 1]; n11Render(); } else closeModal(); },
    n11Search: q => { if (!nm11) return; nm11.query = q; document.getElementById('n11issues').innerHTML = n11IssueListHtml(); document.getElementById('n11more').hidden = !!q.trim(); document.getElementById('n11clear').hidden = !q; },
    n11ToggleMore: () => { if (!nm11) return; nm11.more = !nm11.more; document.getElementById('n11more').innerHTML = (nm11.more ? t('Show common problems', 'सामान्य समस्या पहा') : t('See all problems', 'सर्व समस्या पहा')) + ' ›'; document.getElementById('n11issues').innerHTML = n11IssueListHtml(); },
    n11PickLocality: i => { if (!nm11 || !n11Localities[i]) return; nm11.cl = n11Localities[i]; const el = document.getElementById('n11cl'); el.value = nm11.cl; nm11.dirty = true; n11ClearField(el); el.closest('.n11field').nextElementSibling.open = false; },
    n11OpenMap: () => {
      if (!nm11 || !window.AMCMapPicker) return;
      window.AMCMapPicker.open({
        initialLocation: nm11.cl,
        initialWard: nm11.cw,
        onConfirm: res => {
          if (!nm11) return;
          nm11.cl = stripEmojis(res.location);
          const clEl = document.getElementById('n11cl');
          if (clEl) { clEl.value = nm11.cl; n11ClearField(clEl); }
          if (res.ward && ui.role !== 'nagarsevak') {
            nm11.cw = String(res.ward);
            const cwEl = document.getElementById('n11cw');
            if (cwEl) cwEl.value = nm11.cw;
          }
          nm11.dirty = true;
        }
      });
    },
    n11AddFiles: input => {
      if (!nm11 || nm11.saving) return;
      const files = [...input.files]; input.value = '';
      if (!files.length) return;
      if (files.some(f => !f.type.startsWith('image/') || f.size > 10 * 1024 * 1024) || nm11.photos.length + files.length > 3) {
        n11Error(t('Choose up to 3 images, under 10 MB each.', '३ पर्यंत १० MB पेक्षा लहान फोटो निवडा.')); return;
      }
      files.forEach(file => nm11.photos.push({ file, url: URL.createObjectURL(file) }));
      nm11.dirty = true; n11Error('');
      if (document.getElementById('n11photos')) document.getElementById('n11photos').innerHTML = n11PhotosHtml();
      if (document.getElementById('n11photocount')) document.getElementById('n11photocount').textContent = `${nm11.photos.length}/3`;
      if (document.getElementById('n11quickcount')) document.getElementById('n11quickcount').textContent = `${nm11.photos.length} ${t('attached', 'जोडले')}`;
      if (nm11.step === 'evidence') n11Render(false);
    },
    n11RemovePhoto: i => { if (!nm11 || nm11.saving) return; const p = nm11.photos.splice(i, 1)[0]; if (p) URL.revokeObjectURL(p.url); n11Render(false); },
    n11SetPdf: input => { const f = input.files[0]; input.value = ''; if (!f) return; nm11.pdf = f; nm11.dirty = true; n11Render(false); },
    n11ClearPdf: () => { if (!nm11) return; nm11.pdf = null; n11Render(false); },
    n11Discard: () => n11Release(),
    n11TrackReceipt: id => { n11Release(); ui.detailId = id; ui.staffPage = 'detailC'; ui.detailTab = 'details'; window.AMCApp.render(); },
    previewProof, showProof, submitReviewModal, addPhotoModal,
    newAppointmentModal, newTaskModal, finishApptModal, completeTaskModal,
    escalateModal, returnCorrectionModal, rescheduleApptModal, cancelApptModal, editProfileModal, editSettingsModal,
    openRecord: (k, id) => { ui.detailId = id; ui.staffPage = 'detail' + k.toUpperCase(); ui.detailTab = 'details'; window.AMCApp.render(); },
    selectRecord: (k, id) => { ui.detailId = id; ui.staffPage = 'detail' + k.toUpperCase(); ui.detailTab = 'details'; window.AMCApp.render(); },
    backToList: k => { ui.staffPage = k === 'c' ? 'complaints' : k === 'a' ? 'appointments' : 'tasks'; window.AMCApp.render(); },
    setDetailTab: tab => { ui.detailTab = tab; window.AMCApp.render(); },
    setFilter: (k, s) => { ui.statusFilter = s; wsIdx = 0; window.AMCApp.render(); },
    setWsMode: m => { wsMode = m; wsIdx = 0; window.AMCApp.render(); },
    stepWs: d => { wsIdx = Math.max(0, wsIdx + d); window.AMCApp.render(); },
    setQueueMode: m => { qMode = m; qIdx = 0; window.AMCApp.render(); },
    stepQueue: d => { qIdx = Math.max(0, qIdx + d); window.AMCApp.render(); },
    openSettingsTab: tab => { settingTab = tab || 'general'; ui.staffPage = 'settings'; window.AMCApp.render(); },
    setSettingTab: tab => { settingTab = tab || 'general'; window.AMCApp.render(); },
    setRepQuery: q => { repQuery = q; repIdx = 0; const el = document.getElementById('repDeptBody'); if (el) el.innerHTML = repDeptBodyHtml(); },
    setRepMode: m => { repMode = m; const el = document.getElementById('repDeptBody'); if (el) el.innerHTML = repDeptBodyHtml(); },
    stepRep: d => { repIdx += d; const el = document.getElementById('repDeptBody'); if (el) el.innerHTML = repDeptBodyHtml(); },
    jumpRep: v => { repIdx = Math.max(0, Math.floor(Number(v) || 1) - 1); const el = document.getElementById('repDeptBody'); if (el) el.innerHTML = repDeptBodyHtml(); },
    reportDrill: d => { ui.staffPage = 'complaints'; ui.deptFilter = d; ui.statusFilter = ''; wsIdx = 0; window.AMCApp.render(); },
    setSearch: s => { ui.filter = s; wsIdx = 0; window.AMCApp.render(); },
    pickCabin: id => { ui.cabinId = id; ui.cabinDetail = true; ui.v4CabTab = 'brief'; window.AMCApp.render(); },
    backCabin: () => { ui.cabinDetail = false; window.AMCApp.render(); },
    setCabTab: tab => { ui.v4CabTab = tab; window.AMCApp.render(); },
    confirmAppt: id => { const a = state.appointments.find(x => x.id === id); if (a) { a.status = 'confirmed'; a.history.push(hist('Confirmed', 'निश्चित', roleName(ui.role))); commit('Appointment confirmed', 'भेट निश्चित केली'); } },
    checkIn: id => { const a = state.appointments.find(x => x.id === id); if (a) { a.token = 'A-' + String(state.nextToken++).padStart(3, '0'); a.status = 'waiting'; a.history.push(hist(`Checked in · Token ${a.token}`, `हजेरी · टोकन ${a.token}`, roleName(ui.role))); commit(`Token issued: ${a.token}`, `टोकन दिले: ${a.token}`); } },
    callIntoCabin: id => { const a = state.appointments.find(x => x.id === id); if (a && !SV().serving()) { a.status = 'serving'; a.history.push(hist('Called into cabin', 'केबिनमध्ये बोलावले', roleName(ui.role))); commit(`Now serving ${a.token || a.citizen}`, `सध्या सुरू: ${a.token || a.citizen}`); } },
    submitReview: id => submitReviewModal(id),
    resolveComplaint: id => { const c = state.complaints.find(x => x.id === id); if (c) { c.status = 'resolved'; (c.photos || []).filter(p => p.stage === 'after' && p.status === 'submitted').forEach(p => { p.status = 'verified'; }); c.history.push(hist('Verified & resolved', 'पडताळले व निराकरण झाले', roleName(ui.role))); if (c.mobile === '9876501234') notify('citizen', `${id} resolved. Please confirm.`, `${id} निराकरण झाले.`); commit('Complaint resolved', 'तक्रार सुटली'); } },
    startTask: id => { const tk = state.tasks.find(x => x.id === id); if (tk) { tk.status = 'progress'; tk.history.push(hist('Work started', 'काम सुरू', roleName(ui.role))); commit('Work started', 'काम सुरू केले'); } },
    verifyTask: id => { const tk = state.tasks.find(x => x.id === id); if (tk) { tk.status = 'verified'; (tk.photos || []).filter(p => p.stage === 'after' && p.status === 'submitted').forEach(p => { p.status = 'verified'; }); tk.history.push(hist('Task verified', 'काम पडताळले', roleName(ui.role))); commit('Task verified', 'काम पडताळले'); } },
    markAllRead: () => { state.notifications.forEach(n => { if (n.target === ui.role) n.read = true; }); save(); window.AMCApp.render(); },
    resetDemo: () => { window.AMC.state = seedState(); save(); ui.staffPage = 'home'; toast(t('Demo data reset', 'नमुना माहिती रीसेट केली')); window.AMCApp.render(); }
  };
})();
