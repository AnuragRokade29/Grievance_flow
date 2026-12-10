/* Citizen UI (Main.dc Design & Flows) + Citizen-Only Appointments Dialog */
window.AMCCitizen = (() => {
  const { esc, t, pair, deptName, datefmt, addDays, today, hist, categories, state, save, ui, toast, notify, badge } = window.AMC;
  let qText = '';
  let micOn = false;
  let visitDismissed = false;

  const myComplaints = () => state.complaints.filter(c => c.mobile === '9876501234');
  const myAppointments = () => state.appointments.filter(a => a.mobile === '9876501234');

  async function compressPhoto(file) {
    if (!file || !file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      throw new Error(t('Please choose an image under 10 MB.', 'कृपया १० MB पेक्षा लहान फोटो निवडा.'));
    }
    const url = URL.createObjectURL(file);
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
      return {
        name: file.name || 'camera-photo.jpg',
        src,
        stage: 'before',
        actor: 'citizen',
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        status: null
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function openReportSheet(catIdx = 0, preIssue = '') {
    const cat = categories[catIdx] || categories[0];
    const root = document.getElementById('modalroot');
    let selectedIssue = preIssue || pair(cat.issues[0]);
    let chosenCat = catIdx;
    let photos = [];
    let locVal = 'Prabhag 14 · Jawahar Gate';
    let wardVal = '14';
    let descVal = qText;
    let sendCorp = true;
    let postAnon = false;
    const emojiRe = /(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*|\p{Regional_Indicator}{2})/gu;
    const stripEmojis = s => String(s || '').replace(emojiRe, '');

    function draw() {
      const c = categories[chosenCat];
      root.innerHTML = `<div class="sheet-backdrop" onclick="if(event.target===this)AMCCitizen.closeSheet()">
        <section role="dialog" class="civic-sheet" aria-label="${esc(t('Report a problem', 'तक्रार नोंदवा'))}">
          <span style="width:40px;height:4px;border-radius:2px;background:#D1D5DB;align-self:center"></span>
          <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--accent-soft)">
            <span style="width:42px;height:42px;flex:none;border-radius:13px;background:${c.bg};color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center">${c.cid}</span>
            <span style="flex:1;min-width:0;display:flex;flex-direction:column">
              <span style="font:700 16px/1.2 var(--font-display);text-transform:uppercase">${esc(pair(c.name))}</span>
              <span class="muted">${esc(deptName(c.dept))} · ${esc(c.off)}</span>
            </span>
            <button type="button" onclick="AMCCitizen.closeSheet()" aria-label="${t('Close', 'बंद करा')}" style="width:38px;height:38px;border:0;border-radius:19px;background:#fff;font-weight:800">×</button>
          </div>
          <label class="card" style="display:grid;gap:6px">
            <span style="font-size:13px;font-weight:800">${t('Department / Category', 'विभाग / प्रकार')}</span>
            <select id="repCat" style="height:42px;padding:0 12px;border:1.5px solid var(--accent-border);border-radius:12px;background:var(--accent-soft);font-weight:700">
              ${categories.map((x, idx) => `<option value="${idx}" ${idx === chosenCat ? 'selected' : ''}>${esc(pair(x.name))}</option>`).join('')}
            </select>
          </label>
          <div class="card" style="display:grid;gap:8px">
            <span style="font-size:13.5px;font-weight:800">${t('What is wrong?', 'नेमकी समस्या काय आहे?')}</span>
            <div class="v-chips">
              ${c.issues.map(iss => {
        const lbl = pair(iss);
        return `<button type="button" class="rep-iss" aria-pressed="${selectedIssue === lbl}">${esc(lbl)}</button>`;
      }).join('')}
            </div>
          </div>
          <div class="card" style="display:grid;gap:8px">
            <span style="font-size:13.5px;font-weight:800">${t('Location & details', 'ठिकाण व तपशील')}</span>
            <div class="rep-loc-row">
              <input id="repLoc" type="text" value="${esc(locVal)}" placeholder="${t('Landmark / area', 'जवळची खूण / परिसर')}" style="height:44px;padding:0 12px;border:1.5px solid #CBD5E1;border-radius:12px">
              <button type="button" id="repMapBtn" class="btn small rep-map-btn">📍 ${t('Pick on map', 'नकाशावर निवडा')}</button>
            </div>
            <textarea id="repDesc" rows="2" placeholder="${t('Describe your problem...', 'तुमची समस्या थोडक्यात लिहा...')}" style="padding:10px 12px;border:1.5px solid var(--accent-border);border-radius:14px">${esc(descVal)}</textarea>
            <div class="rep-photo-box">
              <div class="rep-photo-head">
                <span style="font-size:12.5px;font-weight:700">${t('Photo / Camera (optional)', 'फोटो / कॅमेरा (ऐच्छिक)')}</span>
                <span style="display:flex;align-items:center;gap:8px">
                  <small id="repPhotoCount" class="muted">${photos.length} / 3</small>
                  <small class="muted">${t('Ward 14 · GPS locked', 'प्रभाग १४ · GPS')}</small>
                </span>
              </div>
              <div class="rep-photo-actions">
                <button type="button" id="repCamBtn" class="btn small">📷 ${t('Take photo', 'फोटो काढा')}</button>
                <button type="button" id="repFileBtn" class="btn small">🖼️ ${t('Upload photo', 'फोटो अपलोड करा')}</button>
              </div>
              <input id="repCamInput" type="file" accept="image/*" capture="environment" hidden>
              <input id="repFileInput" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>
              <div id="repPhotoPreview" class="proof-preview"></div>
            </div>
          </div>
          <div class="card" style="display:grid;gap:8px">
            <span style="font-size:13.5px;font-weight:800">${t('Goes to', 'कोणाकडे जाणार')}</span>
            <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:12px;background:var(--accent-soft)">
              <div><b>${esc(c.off)}</b><div class="muted">${esc(pair(c.role))}</div></div>
              <span class="pill blue">${t('Solves it', 'निराकरण')}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button type="button" id="repCorpBtn" class="btn small" style="${sendCorp ? 'background:var(--accent-soft);border-color:var(--accent);color:var(--accent-deep)' : ''}">${sendCorp ? '✓ ' : ''}${t('Send to Corporators', 'नगरसेवकांना पाठवा')}</button>
              <button type="button" id="repAnonBtn" class="btn small" style="${postAnon ? 'background:#0F1B33;color:#fff' : ''}">${postAnon ? '✓ ' : ''}${t('Post anonymously', 'निनावी नोंदवा')}</button>
            </div>
          </div>
          <button type="button" id="repSubmitBtn" class="v-primary">${t('Submit complaint', 'तक्रार नोंदवा')}</button>
        </section>
      </div>`;

      function renderPhotos() {
        const box = root.querySelector('#repPhotoPreview');
        const cnt = root.querySelector('#repPhotoCount');
        const camBtn = root.querySelector('#repCamBtn');
        const fileBtn = root.querySelector('#repFileBtn');
        if (cnt) cnt.textContent = `${photos.length} / 3`;
        if (camBtn) camBtn.disabled = photos.length >= 3;
        if (fileBtn) fileBtn.disabled = photos.length >= 3;
        if (!box) return;
        box.innerHTML = photos.map((p, idx) => `<div class="upload-thumb"><img src="${p.src}" alt="${esc(p.name)}"><button type="button" class="thumb-remove" data-rm="${idx}" aria-label="${t('Remove photo', 'फोटो काढा')}">×</button></div>`).join('');
        box.querySelectorAll('.thumb-remove').forEach(btn => {
          btn.onclick = () => {
            photos.splice(Number(btn.dataset.rm), 1);
            renderPhotos();
          };
        });
      }

      async function handleFiles(fileList) {
        const incoming = [...(fileList || [])];
        if (!incoming.length) return;
        const remaining = 3 - photos.length;
        if (remaining <= 0) {
          toast(t('Maximum 3 photos allowed.', 'जास्तीत जास्त ३ फोटो जोडता येतात.'));
          return;
        }
        if (incoming.length > remaining) {
          toast(t(`Only ${remaining} more photo(s) can be added (max 3).`, `कमाल ३ फोटो मर्यादेमुळे फक्त ${remaining} फोटो जोडले.`),);
        }
        for (const f of incoming.slice(0, remaining)) {
          try {
            photos.push(await compressPhoto(f));
          } catch (err) {
            toast(err.message || t('Unable to read photo.', 'फोटो वाचता आला नाही.'));
          }
        }
        renderPhotos();
      }

      const locInput = root.querySelector('#repLoc');
      const descInput = root.querySelector('#repDesc');
      locInput.oninput = e => {
        const raw = e.target.value;
        const clean = stripEmojis(raw);
        if (clean !== raw) {
          const pos = e.target.selectionStart || clean.length;
          e.target.value = clean;
          const nextPos = Math.max(0, pos - (raw.length - clean.length));
          if (e.target.setSelectionRange) e.target.setSelectionRange(nextPos, nextPos);
          toast(t('Emojis are only allowed in the description box.', 'इमोजी फक्त समस्येच्या वर्णनात वापरता येतात.'));
        }
        locVal = clean;
      };
      descInput.oninput = e => { descVal = e.target.value; };
      root.querySelector('#repMapBtn').onclick = () => {
        window.AMCMapPicker?.open({
          initialLocation: locVal,
          initialWard: wardVal,
          onConfirm: res => {
            locVal = stripEmojis(res.location);
            wardVal = res.ward || wardVal;
            locInput.value = locVal;
          }
        });
      };
      root.querySelector('#repCat').onchange = e => {
        chosenCat = Number(e.target.value);
        selectedIssue = pair(categories[chosenCat].issues[0]);
        draw();
      };
      root.querySelectorAll('.rep-iss').forEach(b => {
        b.onclick = () => { selectedIssue = b.textContent; draw(); };
      });
      const camInput = root.querySelector('#repCamInput');
      const fileInput = root.querySelector('#repFileInput');
      root.querySelector('#repCamBtn').onclick = () => camInput.click();
      root.querySelector('#repFileBtn').onclick = () => fileInput.click();
      camInput.onchange = async () => { await handleFiles(camInput.files); camInput.value = ''; };
      fileInput.onchange = async () => { await handleFiles(fileInput.files); fileInput.value = ''; };
      renderPhotos();
      root.querySelector('#repCorpBtn').onclick = () => { sendCorp = !sendCorp; draw(); };
      root.querySelector('#repAnonBtn').onclick = () => { postAnon = !postAnon; draw(); };
      root.querySelector('#repSubmitBtn').onclick = () => {
        const desc = root.querySelector('#repDesc').value.trim() || selectedIssue;
        const loc = stripEmojis(root.querySelector('#repLoc').value).trim() || 'Prabhag 14';
        const cObj = categories[chosenCat];
        const newId = `GRV-1026-0${state.nextC++}`;
        const history = [hist('Registered by you', 'तुम्ही नोंदवली', 'Citizen')];
        if (photos.length) history.push(hist(`${photos.length} photo(s) attached`, `${photos.length} फोटो जोडले`, 'Citizen'));
        state.complaints.unshift({
          id: newId,
          citizen: postAnon ? t('Anonymous citizen', 'निनावी नागरिक') : 'Rajesh Deshmukh',
          mobile: '9876501234',
          dept: cObj.dept,
          ward: wardVal,
          location: loc,
          desc: `${selectedIssue}: ${desc}`,
          descMr: `${selectedIssue}: ${desc}`,
          source: 'citizen',
          status: 'received',
          due: addDays(state.settings.sla || 3),
          priority: 'normal',
          officer: cObj.off,
          corp: sendCorp,
          reminders: 0,
          photos: [...photos],
          history
        });
        notify('officer', `${newId} registered in ${deptName(cObj.dept)}`, `${newId} नोंदवली.`);
        save();
        qText = '';
        showCelebration(newId, pair(cObj.name));
      };
    }
    draw();
  }

  function showCelebration(id, catLabel) {
    const root = document.getElementById('modalroot');
    root.innerHTML = `<div class="fx-overlay">
      <div class="fx-card" role="alertdialog" aria-live="assertive">
        <div style="width:76px;height:76px;border-radius:38px;background:#16A34A;color:#fff;font-size:36px;display:grid;place-items:center">✓</div>
        <h2 style="font:800 22px/1.15 var(--font-sans)">${t('Complaint registered!', 'तक्रार नोंदवली!')}</h2>
        <div class="muted">${t('Ticket:', 'क्रमांक:')} <b style="color:var(--ink)">${esc(id)}</b></div>
        <span class="pill blue">${esc(catLabel)}</span>
        <small class="muted">${t('Sent to department & ward officer', 'विभाग व प्रभाग अधिकाऱ्यांकडे पाठवली')}</small>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:6px">
          <button type="button" class="btn" onclick="AMCCitizen.closeSheet();AMCApp.render()">${t('Done', 'पूर्ण')}</button>
          <button type="button" class="btn primary" onclick="AMCCitizen.closeSheet();AMCCitizen.setTab('track');AMCCitizen.openDetailSheet('${esc(id)}')">${t('Track it', 'स्थिती पहा')}</button>
        </div>
      </div>
    </div>`;
  }

  function openDetailSheet(id) {
    const c = state.complaints.find(x => x.id === id);
    if (!c) return;
    const root = document.getElementById('modalroot');
    let showDetails = true;

    function draw() {
      const isLate = c.due < today() && !['resolved', 'closed'].includes(c.status);
      const stepIdx = { received: 0, assigned: 1, progress: 2, review: 3, resolved: 3, closed: 4, reopened: 1 }[c.status] ?? 0;
      const steps = [
        [t('Registered', 'नोंदवले'), t('Registered by you', 'तुम्ही नोंदवली')],
        [t('Assigned', 'सोपवले'), `${t('Officer:', 'अधिकारी:')} ${c.officer || 'Ward Officer'}`],
        [t('In progress', 'काम सुरू'), t('Field team working', 'काम सुरू आहे')],
        [t('Completed', 'पूर्ण'), `${t('Expected by', 'अपेक्षित:')} ${datefmt(c.due)}`],
        [t('Closed', 'बंद'), t('Confirmed by you', 'पुष्टी बाकी')]
      ];
      root.innerHTML = `<div class="sheet-backdrop" onclick="if(event.target===this)AMCCitizen.closeSheet()">
        <section role="dialog" class="civic-sheet" aria-label="${esc(c.id)}">
          <span style="width:40px;height:4px;border-radius:2px;background:#D1D5DB;align-self:center"></span>
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">
            <div><small>${esc(c.id)} · ${esc(deptName(c.dept))}</small><h2 style="font:800 18px/1.25 var(--font-sans)">${esc(t(c.desc, c.descMr || c.desc))}</h2><small>${esc(c.location)} · ${t('Prabhag', 'प्रभाग')} ${esc(c.ward)}</small></div>
            <button type="button" onclick="AMCCitizen.closeSheet()" style="width:36px;height:36px;flex:none;border:0;border-radius:18px;background:#fff;font-weight:800">×</button>
          </div>
          <div class="c-facts">
            <div class="c-fact"><strong style="color:${isLate ? '#DC2626' : 'var(--accent)'}">${isLate ? t('Overdue', 'मुदतबाह्य') : t(c.status, c.status)}</strong><small>${t('Status', 'स्थिती')}</small></div>
            <div class="c-fact"><strong>${datefmt(c.due)}</strong><small>${t('Expected by', 'अपेक्षित')}</small></div>
            <div class="c-fact"><strong>${c.reminders || 0}</strong><small>${t('Reminders sent', 'स्मरणपत्रे')}</small></div>
          </div>
          <div class="card" style="display:grid;gap:10px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15px">${t('Progress', 'प्रगती')}</strong>
              <button type="button" id="toggleDetBtn" class="btn small" style="background:#F1F3F6;border:0;color:var(--accent-deep)">${showDetails ? t('Hide details ▲', 'तपशील लपवा ▲') : t('Show details ▼', 'तपशील पहा ▼')}</button>
            </div>
            <div class="c-rail">
              ${steps.map(([lbl], k) => {
        const cls = k < stepIdx ? 'done' : k === stepIdx ? (isLate ? 'late' : 'cur') : '';
        return `<div class="c-step ${cls}"><span class="c-step-dot">${k < stepIdx ? '✓' : k + 1}</span><span>${lbl}</span></div>`;
      }).join('')}
            </div>
            ${showDetails ? `<div style="display:grid;gap:10px;border-top:1px solid var(--line);padding-top:10px">
              ${steps.map(([lbl, sub], k) => `<div style="display:flex;gap:10px;align-items:flex-start"><span class="c-step-dot" style="flex:none;background:${k < stepIdx ? '#16A34A' : k === stepIdx ? (isLate ? '#DC2626' : 'var(--accent)') : '#E5E7EB'};color:${k <= stepIdx ? '#fff' : '#64748B'}">${k < stepIdx ? '✓' : k + 1}</span><div><b style="font-size:13.5px">${lbl}</b><div class="muted">${esc(sub)}</div></div></div>`).join('')}
            </div>` : ''}
          </div>
          <div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div><strong style="font-size:14px">${esc(c.officer || 'Ward Officer')}</strong><div class="muted">${esc(deptName(c.dept))}</div></div>
            <a href="tel:1800123456" class="btn small" style="text-decoration:none">📞 ${t('Call', 'कॉल')}</a>
          </div>
          ${c.photos?.length ? `<div class="card" style="display:grid;gap:8px"><strong style="font-size:13.5px">${t('Attached photos', 'जोडलेले फोटो')} (${c.photos.length})</strong><div class="proof-preview">${c.photos.map(p => `<div class="upload-thumb"><img src="${p.src}" alt="${esc(p.name || 'Photo')}"></div>`).join('')}</div></div>` : ''}
          <div style="display:grid;grid-template-columns:${c.status === 'resolved' ? '1fr 1fr' : '1fr'};gap:8px">
            <button type="button" id="detRemindBtn" class="btn">${t('Send reminder', 'स्मरणपत्र पाठवा')}</button>
            ${c.status === 'resolved' ? `<button type="button" id="detCloseBtn" class="btn primary">${t('Confirm & close', 'मान्य व बंद करा')}</button>` : ''}
          </div>
        </section>
      </div>`;
      root.querySelector('#toggleDetBtn').onclick = () => { showDetails = !showDetails; draw(); };
      root.querySelector('#detRemindBtn').onclick = () => {
        c.reminders = (c.reminders || 0) + 1;
        c.history.push(hist('Reminder sent by citizen', 'नागरिकाने स्मरणपत्र पाठवले', 'Citizen'));
        save();
        toast(t('Reminder sent to officer', 'अधिकाऱ्यांना स्मरणपत्र पाठवले'));
        draw();
      };
      const closeBtn = root.querySelector('#detCloseBtn');
      if (closeBtn) closeBtn.onclick = () => { c.status = 'closed'; c.history.push(hist('Confirmed by citizen', 'नागरिकाने मान्य केले', 'Citizen')); save(); toast(t('Complaint closed', 'तक्रार बंद केली')); closeSheet(); window.AMCApp.render(); };
    }
    draw();
  }

  function openQrSheet() {
    const root = document.getElementById('modalroot');
    const samples = [
      { code: 'SL-14-0231', label: t('Streetlight Pole #14', 'पथदिवा खांब १४'), cat: 4 },
      { code: 'WT-14-0088', label: t('Water Valve #88', 'पाणी व्हॉल्व्ह ८८'), cat: 5 },
      { code: 'BN-14-0104', label: t('Garbage Point #104', 'कचरा बिंदू १०४'), cat: 0 }
    ];
    root.innerHTML = `<div class="sheet-backdrop" onclick="if(event.target===this)AMCCitizen.closeSheet()">
      <section role="dialog" class="civic-sheet" style="background:#0F1B33;color:#fff" aria-label="${t('Scan QR', 'QR स्कॅन करा')}">
        <span style="width:40px;height:4px;border-radius:2px;background:rgba(255,255,255,.3);align-self:center"></span>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div>
            <strong style="font:700 20px/1.2 var(--font-display)">${t('Scan municipal asset QR', 'पालिका मालमत्ता QR स्कॅन करा')}</strong>
            <div style="font-size:12px;color:#C9CCF7">${t('Point at a streetlight, bin or water valve tag', 'पथदिवा, कचराकुंडी किंवा नळ व्हॉल्व्ह टॅग स्कॅन करा')}</div>
          </div>
          <button type="button" onclick="AMCCitizen.closeSheet()" style="width:38px;height:38px;border:0;border-radius:19px;background:rgba(255,255,255,.14);color:#fff;font-weight:800">×</button>
        </div>
        <div style="position:relative;height:180px;border-radius:20px;background:#111827;overflow:hidden;display:grid;place-items:center">
          <div style="width:140px;height:140px;border:2px solid #25D366;border-radius:16px;position:relative">
            <span style="position:absolute;left:8px;right:8px;height:3px;background:#25D366;box-shadow:0 0 12px #25D366;animation:qrScan 2s ease-in-out infinite"></span>
          </div>
          <small style="position:absolute;bottom:10px;color:#C9CCF7">${t('Camera preview (demo)', 'कॅमेरा पूर्वावलोकन (डेमो)')}</small>
        </div>
        <div style="display:grid;gap:6px">
          <small style="color:#C9CCF7">${t('Tap a sample QR code to test:', 'तपासण्यासाठी नमुना QR निवडा:')}</small>
          <div class="v-chips">
            ${samples.map(s => `<button type="button" class="qr-sample" data-cat="${s.cat}" data-lbl="${esc(s.label)}" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)">${esc(s.code)} · ${esc(s.label)}</button>`).join('')}
          </div>
        </div>
      </section>
    </div>`;
    root.querySelectorAll('.qr-sample').forEach(b => {
      b.onclick = () => {
        closeSheet();
        openReportSheet(Number(b.dataset.cat), b.dataset.lbl);
      };
    });
  }

  function closeSheet() {
    document.getElementById('modalroot').innerHTML = '';
  }

  /* Citizen-Only Appointments Dialog */
  function openAppointments(linked = '', issue = '') {
    const dlg = document.createElement('dialog');
    dlg.className = 'visit-dialog';
    dlg.setAttribute('aria-labelledby', 'visit-title');
    document.body.append(dlg);
    dlg.addEventListener('close', () => { dlg.remove(); window.AMCApp.render(); });
    const close = () => dlg.close();

    const slots = ['10:00', '11:30', '14:00', '15:30'];
    const slotLabel = s => (Number(s.split(':')[0]) % 12 || 12) + s.slice(2) + (Number(s.slice(0, 2)) < 12 ? ' AM' : ' PM');
    let draft = null;
    let filter = 'all';
    let notice = '';

    function layout(title, content, back) {
      dlg.innerHTML = `<header><button type="button" class="v-icon" id="vback" aria-label="${t('Back', 'मागे')}">‹</button><span>${t('Amravati Municipal Corporation', 'अमरावती महानगरपालिका')}</span><button type="button" class="v-icon" id="vclose" aria-label="${t('Close', 'बंद करा')}">×</button></header><section class="v-body"><h1 tabindex="-1" id="visit-title">${title}</h1>${content}</section>`;
      dlg.querySelector('#vclose').onclick = close;
      dlg.querySelector('#vback').onclick = back || close;
      dlg.querySelector('h1').focus();
    }

    function stepper(status) {
      if (status === 'cancelled') return '';
      const order = ['pending', 'confirmed', 'waiting', 'completed'];
      const norm = status === 'serving' ? 'waiting' : status === 'rescheduled' ? 'confirmed' : status;
      const idx = Math.max(0, order.indexOf(norm));
      const labels = [t('Requested', 'विनंती'), status === 'rescheduled' ? t('Rescheduled', 'वेळ बदलली') : t('Approved', 'मंजूर'), t('At Office', 'कार्यालयात'), t('Completed', 'पूर्ण')];
      return `<div class="v-stepper">${labels.map((lb, k) => `<span class="${k < idx ? 'done' : k === idx ? (status === 'completed' ? 'done' : 'active') : ''}"><i></i>${lb}</span>`).join('')}</div>`;
    }

    function card(r) {
      const stage = {
        pending: t('Pending', 'प्रलंबित'),
        confirmed: t('Approved', 'मंजूर'),
        rescheduled: t('Rescheduled', 'वेळ बदलली'),
        waiting: t('Checked in', 'हजेरी'),
        serving: t('In meeting', 'भेट सुरू'),
        completed: t('Completed', 'पूर्ण'),
        cancelled: t('Cancelled', 'रद्द')
      }[r.status] || r.status;
      const canAct = ['pending', 'confirmed', 'rescheduled'].includes(r.status);
      const pass = ['confirmed', 'rescheduled', 'waiting', 'serving'].includes(r.status)
        ? `<div class="v-pass"><div><small>${t('Digital Visit Pass', 'डिजिटल भेट पास')}</small><strong>${esc(r.token || r.id)} · ${slotLabel(r.time)}</strong></div><small>${t('Show at reception', 'स्वागत कक्षात दाखवा')}</small></div>`
        : '';
      return `<article class="${r.status === 'serving' ? 'is-called' : ''}">
        <div class="v-card-top"><div><small>${esc(r.id)}${r.link ? ' · ' + esc(r.link) : ''}</small><strong>${t('Municipal Commissioner', 'महानगरपालिका आयुक्त')}</strong></div><b class="v-status" data-stage="${esc(r.status)}">${stage}</b></div>
        ${stepper(r.status)}${pass}
        <p style="margin:6px 0;color:#334155">${esc(t(r.purpose, r.purposeMr || r.purpose))}</p>
        <small>📅 ${datefmt(r.date)} · ${slotLabel(r.time)}</small>
        ${r.outcome ? `<div class="v-notice" style="margin:10px 0 0"><b>${t('Meeting outcome:', 'भेटीचा निकाल:')}</b> ${esc(r.outcome)}</div>` : ''}
        ${canAct ? `<div class="visit-actions"><button type="button" data-remind="${esc(r.id)}">🔔 ${t('Remind me', 'स्मरणपत्र')}${r.reminders ? ` (${r.reminders})` : ''}</button><button type="button" data-move="${esc(r.id)}">${t('Reschedule', 'वेळ बदला')}</button><button type="button" class="v-btn-danger" data-cancel="${esc(r.id)}">${t('Cancel visit', 'भेट रद्द करा')}</button></div>` : ''}
      </article>`;
    }

    function list() {
      const mine = myAppointments();
      const match = r => filter === 'all' ? true : filter === 'confirmed' ? ['confirmed', 'waiting', 'serving'].includes(r.status) : r.status === filter;
      const cards = mine.filter(match).map(card).join('');
      const fOpts = [
        ['all', t('All', 'सर्व'), mine.length],
        ['pending', t('Pending', 'प्रलंबित'), mine.filter(r => r.status === 'pending').length],
        ['confirmed', t('Approved', 'मंजूर'), mine.filter(r => ['confirmed', 'waiting', 'serving'].includes(r.status)).length],
        ['rescheduled', t('Rescheduled', 'वेळ बदलली'), mine.filter(r => r.status === 'rescheduled').length],
        ['completed', t('Completed', 'पूर्ण'), mine.filter(r => r.status === 'completed').length],
        ['cancelled', t('Cancelled', 'रद्द'), mine.filter(r => r.status === 'cancelled').length]
      ];
      const nextUp = mine
        .filter(r => r.date >= today() && ['confirmed', 'rescheduled'].includes(r.status))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
      const reminderHtml = nextUp
        ? `<div class="v-reminder-banner" role="status"><span>⏰</span><div><b>${nextUp.date === today() ? t('Today’s visit reminder', 'आजच्या भेटीचे स्मरणपत्र') : t('Upcoming visit reminder', 'आगामी भेटीचे स्मरणपत्र')}</b><small>${datefmt(nextUp.date)} · ${slotLabel(nextUp.time)} · ${t('Pass', 'पास')}: ${esc(nextUp.token || nextUp.id)} (${t('arrive 10 mins early', '१० मिनिटे आधी या')})</small></div></div>`
        : '';

      layout(t('My appointments', 'माझ्या भेटी'),
        `${notice ? `<p class="v-notice" role="status">${esc(notice)}</p>` : ''}
        ${reminderHtml}
        <button type="button" id="vnew" class="v-primary" style="margin-top:4px">+ ${t('Book a Commissioner visit', 'आयुक्तांच्या भेटीची विनंती करा')}</button>
        <div class="v-filters">${fOpts.map(([k, l, cnt]) => `<button type="button" data-filter="${k}" aria-pressed="${filter === k}"><span>${l}</span><b>${cnt}</b></button>`).join('')}</div>
        <div class="visit-cards">${cards || `<p class="v-empty">${t('No appointments in this status.', 'या स्थितीत कोणतीही भेट नाही.')}</p>`}</div>`);
      notice = '';
      dlg.querySelector('#vnew').onclick = () => { draft = { name: 'Rajesh Deshmukh', mobile: '9876501234', purpose: issue || '', date: addDays(1), time: '10:00', link: linked || '' }; details(); };
      dlg.querySelectorAll('[data-filter]').forEach(b => { b.onclick = () => { filter = b.dataset.filter; list(); }; });
      dlg.querySelectorAll('[data-remind]').forEach(b => {
        b.onclick = () => {
          const rec = state.appointments.find(x => x.id === b.dataset.remind);
          if (!rec) return;
          rec.reminders = (rec.reminders || 0) + 1;
          notify('citizen', `Reminder set for ${rec.id} on ${datefmt(rec.date)} at ${slotLabel(rec.time)}.`, `${rec.id} साठी ${datefmt(rec.date)} रोजी ${slotLabel(rec.time)} चे स्मरणपत्र सेट केले.`);
          save();
          toast(t('Reminder scheduled for your visit', 'भेटीसाठी स्मरणपत्र सेट केले'));
          list();
        };
      });
      dlg.querySelectorAll('[data-move]').forEach(b => { b.onclick = () => { const rec = state.appointments.find(x => x.id === b.dataset.move); if (rec) { draft = { ...rec }; schedule(); } }; });
      dlg.querySelectorAll('[data-cancel]').forEach(b => {
        b.onclick = () => {
          const rec = state.appointments.find(x => x.id === b.dataset.cancel);
          if (!rec) return;
          rec.status = 'cancelled';
          rec.history.push(hist('Cancelled by citizen', 'नागरिकाने रद्द केले', 'Citizen'));
          save();
          notice = t('Appointment cancelled.', 'भेट रद्द केली.');
          list();
        };
      });
    }

    function details() {
      const topics = [t('Property tax bill correction', 'मालमत्ता कर बिल दुरुस्ती'), t('Water supply / pressure issue', 'पाणीपुरवठा समस्या'), t('Pending grievance follow-up', 'प्रलंबित तक्रार पाठपुरावा')];
      layout(t('Meet the Commissioner', 'आयुक्तांची भेट'),
        `<p class="muted">${t('Step 1 of 2 · Visit details', 'टप्पा १ / २ · भेटीचा तपशील')}</p>
        <form id="vform1">
          <label>${t('Full name', 'पूर्ण नाव')}<input name="name" required value="${esc(draft.name)}"></label>
          <label>${t('Mobile number', 'मोबाइल क्रमांक')}<input name="mobile" type="tel" required value="${esc(draft.mobile)}"></label>
          <div class="v-full"><small>${t('Quick select topic', 'विषय निवडा')}</small><div class="v-chips">${topics.map(tp => `<button type="button" class="v-tp">${esc(tp)}</button>`).join('')}</div></div>
          <label>${t('Purpose of visit', 'भेटीचे कारण')}<textarea name="purpose" rows="2" required>${esc(draft.purpose)}</textarea></label>
          <div class="visit-error" hidden></div>
          <button type="submit" class="v-primary">${t('Choose date and time', 'दिनांक आणि वेळ निवडा')} →</button>
        </form>`, list);
      const f = dlg.querySelector('#vform1');
      dlg.querySelectorAll('.v-tp').forEach(b => { b.onclick = () => { f.elements.purpose.value = b.textContent; }; });
      f.onsubmit = e => {
        e.preventDefault();
        const name = f.elements.name.value.trim();
        const mobile = f.elements.mobile.value.replace(/\D/g, '');
        const purpose = f.elements.purpose.value.trim();
        if (!name || mobile.length !== 10 || !purpose) {
          const er = f.querySelector('.visit-error');
          er.hidden = false;
          er.textContent = t('Enter name, 10-digit mobile, and purpose.', 'नाव, १० अंकी मोबाइल आणि कारण भरा.');
          return;
        }
        Object.assign(draft, { citizen: name, name, mobile, purpose });
        schedule();
      };
    }

    function bookedSlotsFor(dateStr) {
      return new Set(
        state.appointments
          .filter(a => a.date === dateStr && a.status !== 'cancelled' && a.id !== draft?.id)
          .map(a => a.time)
      );
    }

    function schedule() {
      const qDates = Array.from({ length: 6 }, (_, k) => {
        const iso = addDays(k + 1);
        const d = new Date(iso + 'T12:00:00');
        return { iso, wd: d.toLocaleDateString(ui.lang === 'mr' ? 'mr-IN' : 'en-IN', { weekday: 'short' }), num: d.getDate() };
      });
      layout(t('Choose a visit time', 'भेटीची वेळ निवडा'),
        `<p class="muted">${t('Step 2 of 2 · Date and time', 'टप्पा २ / २ · दिनांक आणि वेळ')}</p>
        <div class="v-summary"><strong>${t('Municipal Commissioner', 'महानगरपालिका आयुक्त')}</strong><p>${esc(draft.name || draft.citizen)}</p></div>
        <form id="vform2">
          <div class="v-full"><span style="font-weight:700;font-size:13.5px;display:block;margin-bottom:6px">${t('Quick pick date', 'झटपट दिनांक निवडा')}</span><div class="v-dates">${qDates.map(qd => `<button type="button" data-qd="${qd.iso}" aria-pressed="${draft.date === qd.iso}"><span>${qd.wd}</span><b>${qd.num}</b></button>`).join('')}</div></div>
          <label>${t('Preferred date', 'पसंतीचा दिनांक')}<input type="date" name="date" min="${addDays(1)}" value="${esc(draft.date)}" required></label>
          <fieldset class="v-full"><legend>${t('Available time slots', 'उपलब्ध वेळा')}</legend><div class="v-slots-meta" id="vslotmeta"></div><div class="v-slots" id="vslots"></div></fieldset>
          <button type="submit" id="vsubmit" class="v-primary">${t('Submit appointment request', 'भेटीची विनंती पाठवा')}</button>
        </form>`, draft.id ? list : details);
      const f = dlg.querySelector('#vform2');
      const slotsEl = dlg.querySelector('#vslots');
      const metaEl = dlg.querySelector('#vslotmeta');
      const submitBtn = dlg.querySelector('#vsubmit');

      function renderSlots(dateStr) {
        const booked = bookedSlotsFor(dateStr);
        const available = slots.filter(s => !booked.has(s));
        if (!available.includes(draft.time)) draft.time = available[0] || '';
        metaEl.textContent = available.length
          ? `${available.length} ${t('of', 'पैकी')} ${slots.length} ${t('slots open (first come, first served)', 'वेळा उपलब्ध (प्रथम येणाऱ्यास प्राधान्य)')}`
          : t('No slots available on this date.', 'या तारखेला कोणतीही वेळ उपलब्ध नाही.');
        slotsEl.innerHTML = available.length
          ? available.map(s => `<label><input type="radio" name="slot" value="${s}" ${draft.time === s ? 'checked' : ''} required><span>${slotLabel(s)}</span></label>`).join('')
          : `<p class="v-slots-empty">${t('All time slots for this date are already booked. Please choose another date.', 'या तारखेच्या सर्व वेळा आधीच आरक्षित आहेत. कृपया दुसरी तारीख निवडा.')}</p>`;
        submitBtn.disabled = available.length === 0;
      }

      renderSlots(draft.date);
      dlg.querySelectorAll('[data-qd]').forEach(b => {
        b.onclick = () => {
          draft.date = b.dataset.qd;
          f.elements.date.value = draft.date;
          dlg.querySelectorAll('[data-qd]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.qd === draft.date)));
          renderSlots(draft.date);
        };
      });
      f.elements.date.onchange = () => {
        draft.date = f.elements.date.value;
        dlg.querySelectorAll('[data-qd]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.qd === draft.date)));
        renderSlots(draft.date);
      };
      f.onsubmit = e => {
        e.preventDefault();
        const date = f.elements.date.value;
        const time = f.elements.slot?.value;
        if (!time || bookedSlotsFor(date).has(time)) {
          renderSlots(date);
          return;
        }
        if (draft.id) {
          const rec = state.appointments.find(x => x.id === draft.id);
          if (rec) {
            rec.date = date;
            rec.time = time;
            rec.status = 'rescheduled';
            rec.history.push(hist('Rescheduled by citizen', 'नागरिकाने वेळ बदलली', 'Citizen'));
          }
          notice = t('Appointment rescheduled.', 'भेटीची वेळ बदलली.');
        } else {
          const newId = `APT-00${state.nextA++}`;
          const tok = 'A-' + String(state.nextToken++).padStart(3, '0');
          state.appointments.unshift({
            id: newId,
            citizen: draft.name,
            mobile: draft.mobile,
            purpose: draft.purpose,
            purposeMr: draft.purpose,
            date,
            time,
            status: 'confirmed',
            token: tok,
            link: draft.link || '',
            source: 'citizen',
            history: [hist('Instant booking confirmed', 'भेट त्वरित निश्चित केली', 'Citizen')]
          });
          notify('pa', `${newId} confirmed appointment booked for ${datefmt(date)} at ${slotLabel(time)}.`, `${newId} नवीन भेट निश्चित झाली (${datefmt(date)} · ${slotLabel(time)}).`);
          notice = t(`Booking confirmed! Your Digital Visit Pass (${tok}) is ready below.`, `भेट निश्चित झाली! तुमचा डिजिटल भेट पास (${tok}) खाली तयार आहे.`);
        }
        save();
        filter = 'all';
        list();
      };
    }

    dlg.showModal();
    if (linked) { draft = { name: 'Rajesh Deshmukh', mobile: '9876501234', purpose: issue || '', date: addDays(1), time: '10:00', link: linked }; details(); }
    else list();
  }

  function renderHome() {
    const mine = myComplaints();
    const openN = mine.filter(c => !['resolved', 'closed'].includes(c.status)).length;
    const resN = mine.filter(c => ['resolved', 'closed'].includes(c.status)).length;
    const overdueN = mine.filter(c => c.due < today() && !['resolved', 'closed'].includes(c.status)).length;

    return `<div class="civic-greet">
      <div style="display:flex;flex-direction:column"><span class="muted">${t('Namaskar,', 'नमस्कार,')}</span><span class="greet-name">Rajesh Deshmukh</span></div>
      <span class="ward-pill">📍 ${t('Prabhag 14 · Jawahar Gate-Budhwara', 'प्रभाग १४ · जवाहर गेट-बुधवारा')}</span>
    </div>
    <button type="button" class="v-entry" onclick="AMCCitizen.openAppointments()">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M7 3v4m10-4v4M3 11h18"></path></svg>
      <span>${t('Meet the Commissioner', 'आयुक्तांची भेट घ्या')}<small>${t('Book a visit or check your request', 'भेट नोंदवा किंवा अर्जाची स्थिती पहा')}</small></span>
      <b aria-hidden="true">›</b>
    </button>
    ${!visitDismissed ? `<section class="visit-alert">
      <div style="display:flex;align-items:center;gap:10px">
        <span style="width:38px;height:38px;flex:none;border-radius:19px;background:#6B21A8;color:#fff;display:grid;place-items:center">🔔</span>
        <span style="flex:1;min-width:0"><div style="font-size:11.5px;font-weight:800;color:#6B21A8">${t('Update from the Commissioner’s office', 'आयुक्त कार्यालयाकडून सूचना')}</div><div style="font-size:14px;font-weight:800">${t('Token 12 · your request was forwarded', 'टोकन १२ · आपली विनंती पुढे पाठवली')}</div></span>
        <button type="button" onclick="AMCCitizen.dismissVisit()" style="border:0;background:transparent;font-weight:800;font-size:16px">×</button>
      </div>
      <span style="font-size:12.5px;color:#374151">${t('Your property tax bill request was forwarded to the Tax department. Expected by Fri, 16 Oct.', 'मालमत्ता कर बिलाची विनंती कर विभागाकडे पाठवली आहे.')}</span>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><small class="muted">${t('Today, 11:32 am', 'आज, ११:३२')}</small><button type="button" onclick="AMCCitizen.setTab('track')" style="height:32px;padding:0 14px;border:0;border-radius:16px;background:#6B21A8;color:#fff;font-size:12px;font-weight:800">${t('Track it', 'स्थिती पहा')}</button></div>
    </section>` : ''}
    <section class="report-card">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:0 4px">
        <div><div style="font-size:15px;font-weight:800">${t('Report a problem', 'तक्रार नोंदवा')}</div><div class="muted" style="font-size:11px">${t('Type, speak or snap', 'लिहा, बोला किंवा फोटो काढा')}</div></div>
        <button type="button" onclick="AMCCitizen.openQrSheet()" style="height:36px;padding:0 12px 0 8px;border:0;border-radius:18px;background:#0F1B33;color:#fff;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800">📷 ${t('Scan QR', 'QR स्कॅन')}</button>
      </div>
      <div class="report-input-bar">
        <button type="button" onclick="AMCCitizen.openReportSheet(0)" aria-label="Photo" style="width:44px;height:44px;flex:none;border:0;border-radius:22px;background:var(--accent);color:#fff;font-size:18px">📷</button>
        <input id="quickReportInput" type="text" value="${esc(qText)}" placeholder="${t('e.g. no water since Monday', 'उदा. सोमवारपासून पाणी नाही')}" onkeydown="if(event.key==='Enter')AMCCitizen.openReportSheet(5, this.value)">
        <button type="button" onclick="AMCCitizen.toggleMic()" style="width:46px;height:46px;flex:none;border:0;border-radius:23px;background:${micOn ? '#DC2626' : '#0F1B33'};color:#fff;animation:${micOn ? 'micpulse 1.2s infinite' : 'none'}">🎤</button>
      </div>
    </section>
    <section class="civic-emerg">
      <span style="width:28px;height:28px;border-radius:14px;background:#DC2626;color:#fff;font-weight:800;display:grid;place-items:center">!</span>
      <span class="emerg-text"><b>${t('Emergency?', 'आणीबाणी?')}</b> ${t('Fire, live wire, collapse or flooding: call first, then report.', 'आग, विजेची तार किंवा पूर: प्रथम कॉल करा.')}</span>
      <span style="display:inline-flex;gap:6px;margin-left:auto"><a href="tel:112" style="height:30px;padding:0 10px;border-radius:15px;background:#DC2626;color:#fff;font-size:12px;font-weight:800;text-decoration:none;display:flex;align-items:center">112</a><a href="tel:101" style="height:30px;padding:0 10px;border-radius:15px;border:1px solid #FCA5A5;background:#fff;color:#B91C1C;font-size:12px;font-weight:800;text-decoration:none;display:flex;align-items:center">${t('Fire 101', 'अग्निशमन १०१')}</a></span>
    </section>
    <section class="civic-stats">
      <button type="button" onclick="AMCCitizen.setTab('track')"><span style="font-size:17px;font-weight:800;color:var(--accent)">${openN}</span><span style="font-size:11px;font-weight:700">${t('Open', 'सुरू')}</span><span style="font-size:10px;color:#DC2626;font-weight:700">${overdueN} ${t('overdue', 'मुदतबाह्य')}</span></button>
      <button type="button" onclick="AMCCitizen.setTab('track')"><span style="font-size:17px;font-weight:800;color:#16A34A">${resN}</span><span style="font-size:11px;font-weight:700">${t('Resolved', 'सुटलेले')}</span><span style="font-size:10px;color:#5F6675;font-weight:700">${t('yours', 'आपले')}</span></button>
      <button type="button"><span style="font-size:17px;font-weight:800;color:#0F1B33">88%</span><span style="font-size:11px;font-weight:700">${t('On time', 'वेळेवर')}</span><span style="font-size:10px;color:#5F6675;font-weight:700">${t('Prabhag 14', 'प्रभाग १४')}</span></button>
      <button type="button"><span style="font-size:17px;font-weight:800;color:#0F1B33">2.1 d</span><span style="font-size:11px;font-weight:700">${t('Avg fix', 'सरासरी वेळ')}</span><span style="font-size:10px;color:#16A34A;font-weight:700">▼ 0.4 d</span></button>
    </section>
    <div class="civic-cat-head" style="display:flex;justify-content:space-between;align-items:center;padding:0 4px"><h2 style="font-size:16px;font-weight:800">${t('What is the problem?', 'समस्या काय आहे?')}</h2><span class="muted">${t('Tap a card to report', 'तक्रार करण्यासाठी निवडा')}</span></div>
    <div class="complaint-categories">
      ${categories.map((c, idx) => `<div style="min-width:0;display:flex;flex-direction:column;gap:4px">
        <button type="button" class="cat-card-btn" onclick="AMCCitizen.openReportSheet(${idx})" style="background:linear-gradient(160deg,${c.bg} 0%,${c.dark} 100%);border-bottom:4px solid ${c.bg}">
          <span style="position:absolute;left:8px;top:8px;padding:2px 7px;border-radius:9px;background:rgba(255,255,255,.92);color:${c.dark};font-size:9px;font-weight:800">${t('Report', 'तक्रार')}</span>
          <span style="position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-direction:column;gap:5px">
            <span style="font:700 11.5px/1.2 var(--font-display);text-transform:uppercase">${esc(pair(c.name))}</span>
            <span style="display:flex;justify-content:space-between;font-size:10px;opacity:.85;border-top:1px solid rgba(255,255,255,.25);padding-top:4px"><span>${c.code}</span><span>${c.ontime} ${t('on time', 'वेळेवर')}</span></span>
          </span>
        </button>
        <div style="padding:0 2px"><div style="font-size:11px;font-weight:800;color:${c.dark};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(deptName(c.dept))}</div><div class="muted" style="font-size:10px">${c.cid} · ${esc(c.off)}</div></div>
      </div>`).join('')}
    </div>`;
  }

  function renderTrack() {
    const mine = myComplaints();
    const list = ui.trackFilter === 'all' ? mine : ui.trackFilter === 'done' ? mine.filter(c => ['resolved', 'closed'].includes(c.status)) : mine.filter(c => !['resolved', 'closed'].includes(c.status));
    return `<div style="display:flex;justify-content:space-between;align-items:baseline;padding:0 4px"><h1 style="font:700 22px/1.2 var(--font-display)">${t('My complaints', 'माझ्या तक्रारी')}</h1><small>${mine.length} ${t('total', 'एकूण')}</small></div>
      <div class="v-filters">${[['open', t('Open', 'सुरू')], ['done', t('Resolved', 'सुटलेल्या')], ['all', t('All', 'सर्व')]].map(([k, l]) => `<button type="button" aria-pressed="${ui.trackFilter === k}" onclick="AMCCitizen.setTrackFilter('${k}')">${l}</button>`).join('')}</div>
      ${list.map(c => `<div class="card" onclick="AMCCitizen.openDetailSheet('${esc(c.id)}')" style="display:grid;gap:8px;cursor:pointer">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div><small>${esc(c.id)} · ${esc(deptName(c.dept))}</small><div style="font-weight:800;font-size:15px">${esc(t(c.desc, c.descMr || c.desc))}</div><small>${esc(c.location)}</small></div>
          ${badge(c.status)}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding-top:8px">
          <small>${t('Officer:', 'अधिकारी:')} <b>${esc(c.officer || '—')}</b></small>
          <span class="btn small" style="background:var(--accent-soft);color:var(--accent-deep);border:0">${t('Track details', 'तपशील पहा')} ›</span>
        </div>
      </div>`).join('') || `<div class="v-empty">${t('No complaints in this view.', 'या विभागात तक्रारी नाहीत.')}</div>`}`;
  }

  function renderServices() {
    const groups = [
      { title: t('Pay bills & tax', 'कर व बिले भरा'), items: [[t('Property Tax', 'मालमत्ता कर'), '#4C1D95'], [t('Water Bill', 'पाणी बिल'), '#1E3A8A'], [t('Trade Fee', 'परवाना शुल्क'), '#7C2D12'], [t('Other Fees', 'इतर शुल्क'), '#334155']] },
      { title: t('Certificates', 'दाखले'), items: [[t('Birth Cert', 'जन्म दाखला'), '#BE185D'], [t('Death Cert', 'मृत्यू दाखला'), '#475569'], [t('Marriage', 'विवाह नोंदणी'), '#B45309'], [t('No Dues', 'थकबाकी नाही'), '#15803D']] }
    ];
    return `<div style="padding:0 4px"><h1 style="font:700 22px/1.2 var(--font-display)">${t('Municipal Services', 'महानगरपालिका सेवा')}</h1><p class="muted">${t('Pay bills, request certificates & track applications', 'बिले भरा, दाखले मिळवा आणि अर्ज तपासा')}</p></div>
      <section class="card" style="background:#0F1B33;color:#fff;display:grid;gap:8px">
        <div style="display:flex;justify-content:space-between"><strong>${t('Your pending dues', 'आपली थकबाकी')}</strong><span style="color:#C9CCF7">₹ 2,450</span></div>
        <div class="due-row"><span style="flex:1 1 140px"><b>${t('Property Tax · Q3', 'मालमत्ता कर')}</b><div style="font-size:11px;color:#C9CCF7">${t('Due 30 Oct', 'अंतिम तारीख ३० ऑक्टो')}</div></span><b>₹ 1,850</b><button type="button" class="btn small primary" onclick="AMC.toast('${t('Demo payment recorded', 'डेमो पेमेंट नोंदवले')}')">${t('Pay', 'भरा')}</button></div>
      </section>
      ${groups.map(g => `<section style="display:grid;gap:8px"><h2 style="font-size:15px;font-weight:800;padding:0 4px">${g.title}</h2><div class="serv-grid">${g.items.map(([lbl, clr]) => `<button type="button" class="card" onclick="AMC.toast('${esc(lbl)} — ${t('Demo service', 'डेमो सेवा')}')" style="display:grid;justify-items:center;gap:6px;padding:12px 6px"><span style="width:40px;height:40px;border-radius:14px;background:${clr};color:#fff;display:grid;place-items:center;font-weight:800">★</span><span style="font-size:11.5px;font-weight:700;text-align:center">${esc(lbl)}</span></button>`).join('')}</div></section>`).join('')}`;
  }

  function renderProfile() {
    return `<section class="card" style="display:flex;align-items:center;gap:12px"><span style="width:52px;height:52px;border-radius:26px;background:var(--accent-soft);color:var(--accent-deep);font-weight:800;display:grid;place-items:center">RD</span><div><div style="font:700 19px var(--font-display)">Rajesh Deshmukh</div><small>9876501234 · ${t('Prabhag 14', 'प्रभाग १४')}</small></div></section>
      <section class="card" style="display:grid;gap:10px"><strong>${t('App language', 'ॲप भाषा')}</strong><div style="display:flex;gap:8px"><button type="button" class="btn ${ui.lang === 'en' ? 'primary' : ''}" style="flex:1" onclick="AMCApp.setLang('en')">English</button><button type="button" class="btn ${ui.lang === 'mr' ? 'primary' : ''}" style="flex:1" onclick="AMCApp.setLang('mr')">मराठी</button></div></section>
      <section class="card" style="display:grid;gap:4px"><strong>${t('Saved addresses', 'जतन केलेले पत्ते')}</strong><small>🏠 ${t('Home: Jawahar Gate, Prabhag 14', 'घर: जवाहर गेट, प्रभाग १४')}</small><small>🏪 ${t('Shop: Rajkamal Chowk', 'दुकान: राजकमल चौक')}</small></section>`;
  }

  function render() {
    const body = ui.citizenTab === 'track' ? renderTrack() : ui.citizenTab === 'services' ? renderServices() : ui.citizenTab === 'profile' ? renderProfile() : renderHome();
    const cls = ui.citizenTab === 'home' ? 'civic-home' : 'civic-inner';
    const navItems = [
      ['home', t('Home', 'मुखपृष्ठ'), '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"></path>'],
      ['track', t('Track', 'स्थिती'), '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>'],
      ['visits', t('Appointments', 'भेटी'), '<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M7 3v4m10-4v4M3 11h18"></path>'],
      ['services', t('Services', 'सेवा'), '<rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect>'],
      ['profile', t('Profile', 'माहिती'), '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>']
    ];
    return `<main class="${cls}">${body}</main>
      <nav class="citizen-nav" aria-label="Main">${navItems.map(([k, lbl, svg]) => `<button type="button" aria-pressed="${ui.citizenTab === k}" onclick="${k === 'visits' ? 'AMCCitizen.openAppointments()' : `AMCCitizen.setTab('${k}')`}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg><span>${esc(lbl)}</span></button>`).join('')}</nav>`;
  }

  return {
    render,
    setTab: tab => { ui.citizenTab = tab; window.AMCApp.render(); },
    setTrackFilter: f => { ui.trackFilter = f; window.AMCApp.render(); },
    dismissVisit: () => { visitDismissed = true; window.AMCApp.render(); },
    toggleMic: () => { micOn = !micOn; if (micOn) qText = t('Water pipe leaking near Jawahar Gate', 'जवाहर गेट जवळ पाण्याची पाइप गळती'); window.AMCApp.render(); },
    openReportSheet,
    openDetailSheet,
    openQrSheet,
    closeSheet,
    openAppointments
  };
})();
