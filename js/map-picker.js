/* Shared Interactive Map Location Picker (Amravati) for Citizen & Staff New Complaint Forms */
window.AMCMapPicker = (() => {
  const { esc, t } = window.AMC;

  const MAP_W = 900;
  const MAP_H = 700;

  const LANDMARKS = [
    { name: 'Shegaon - Rahatgaon Rd · Shriram Nagar', mr: 'शेगाव - रहाटगाव रोड · श्रीराम नगर', ward: '6', x: 450, y: 340, lat: 20.9532, lng: 77.7681 },
    { name: 'Dr. Babasaheb Ambedkar Statue · Camp', mr: 'डॉ. बाबासाहेब आंबेडकर पुतळा · कॅम्प', ward: '5', x: 640, y: 155, lat: 20.9614, lng: 77.7752 },
    { name: 'ISKCON - Amravati · Kathora Rd', mr: 'इस्कॉन - अमरावती · कठोरा रोड', ward: '6', x: 645, y: 475, lat: 20.9478, lng: 77.7746 },
    { name: 'Gadge Nagar · Near School', mr: 'गाडगे नगर · शाळेजवळ', ward: '7', x: 310, y: 215, lat: 20.9585, lng: 77.7592 },
    { name: 'Kathora Naka · Ring Rd', mr: 'कठोरा नाका · रिंग रोड', ward: '4', x: 200, y: 135, lat: 20.9630, lng: 77.7524 },
    { name: 'Panchavati Chowk · Morshi Rd', mr: 'पंचवटी चौक · मोर्शी रोड', ward: '3', x: 560, y: 255, lat: 20.9562, lng: 77.7718 },
    { name: 'Irvin Chowk · Civil Hospital Rd', mr: 'इर्विन चौक · जिल्हा रुग्णालय रोड', ward: '10', x: 430, y: 455, lat: 20.9412, lng: 77.7664 },
    { name: 'Jawahar Gate · Budhwara', mr: 'जवाहर गेट · बुधवार पेठ', ward: '14', x: 350, y: 540, lat: 20.9316, lng: 77.7589 },
    { name: 'Ambadevi Temple · Rajkamal Chowk', mr: 'अंबादेवी मंदिर · राजकमल चौक', ward: '14', x: 255, y: 515, lat: 20.9301, lng: 77.7528 },
    { name: 'Rajapeth · Flyover Chowk', mr: 'राजापेठ · उड्डाणपूल चौक', ward: '11', x: 495, y: 575, lat: 20.9235, lng: 77.7675 },
    { name: 'Rukmini Nagar · Main Rd', mr: 'रुक्मिणी नगर · मुख्य रस्ता', ward: '8', x: 695, y: 315, lat: 20.9488, lng: 77.7798 },
    { name: 'Dastur Nagar · Chowk', mr: 'दस्तूर नगर · चौक', ward: '12', x: 675, y: 585, lat: 20.9250, lng: 77.7782 },
    { name: 'Sai Nagar · Badnera Rd', mr: 'साई नगर · बडनेरा रोड', ward: '16', x: 455, y: 650, lat: 20.9125, lng: 77.7634 },
    { name: 'Cotton Market · Station Rd', mr: 'कॉटन मार्केट · स्टेशन रोड', ward: '13', x: 215, y: 385, lat: 20.9384, lng: 77.7510 },
    { name: 'Camp Area · Collector Office Rd', mr: 'कॅम्प परिसर · जिल्हाधिकारी कार्यालय रोड', ward: '5', x: 525, y: 145, lat: 20.9602, lng: 77.7704 },
    { name: 'Prabhag 14 · Main Water Tank', mr: 'प्रभाग १४ · मुख्य पाण्याची टाकी', ward: '14', x: 300, y: 460, lat: 20.9344, lng: 77.7561 }
  ];

  function nearestLandmark(x, y) {
    let best = LANDMARKS[0];
    let minD = Infinity;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(lm.x - x, lm.y - y);
      if (d < minD) { minD = d; best = lm; }
    }
    return best;
  }

  function matchInitial(initialLocation, initialWard) {
    const q = String(initialLocation || '').toLowerCase();
    if (q) {
      const hit = LANDMARKS.find(l =>
        l.name.toLowerCase().includes(q) ||
        q.includes(l.name.split('·')[0].trim().toLowerCase())
      );
      if (hit) return hit;
    }
    if (initialWard) {
      const wHit = LANDMARKS.find(l => l.ward === String(initialWard));
      if (wHit) return wHit;
    }
    return LANDMARKS[0];
  }

  function mapSvgHtml() {
    const pois = LANDMARKS.map(l =>
      `<g class="nm-mappick-poi" transform="translate(${l.x},${l.y})">
        <circle r="7" fill="#fff" stroke="#64748B" stroke-width="2"></circle>
        <circle r="2.6" fill="#0F766E"></circle>
        <text x="11" y="4" font-size="12" font-weight="700" fill="#334155" stroke="#F8FAFC" stroke-width="3" paint-order="stroke">${esc(l.name.split('·')[0].trim())}</text>
      </g>`
    ).join('');

    return `<svg viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" aria-hidden="true">
      <rect width="${MAP_W}" height="${MAP_H}" fill="#EDF2F7"/>
      <!-- Parks & Green Zones -->
      <rect x="495" y="470" width="52" height="44" rx="6" fill="#BBF7D0" opacity="0.85"/>
      <rect x="235" y="245" width="44" height="36" rx="6" fill="#BBF7D0" opacity="0.8"/>
      <rect x="575" y="180" width="46" height="32" rx="6" fill="#BBF7D0" opacity="0.75"/>
      <!-- Minor Street Grid -->
      <g stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.92">
        <path d="M90 120 H820 M110 190 H810 M80 265 H830 M95 340 H820 M100 420 H830 M90 500 H820 M110 580 H810 M130 645 H790"/>
        <path d="M160 60 V660 M245 50 V660 M340 55 V660 M440 50 V660 M545 55 V660 M645 50 V660 M745 60 V660"/>
        <path d="M270 555 L410 475 M410 515 L550 435 M320 275 L485 190"/>
      </g>
      <!-- Shegaon / Ambadevi Nala Waterway -->
      <path d="M355 20 C360 130, 420 195, 455 275 C495 360, 580 410, 690 505 C740 550, 790 610, 845 680"
        fill="none" stroke="#93C5FD" stroke-width="10" stroke-linecap="round" opacity="0.8"/>
      <!-- Arterial Roads -->
      <g fill="none" stroke-linecap="round">
        <path d="M225 685 C295 555, 375 435, 455 340 C540 245, 625 145, 725 35" stroke="#CBD5E1" stroke-width="18"/>
        <path d="M225 685 C295 555, 375 435, 455 340 C540 245, 625 145, 725 35" stroke="#FFFFFF" stroke-width="13"/>
        <path d="M105 460 L785 280" stroke="#CBD5E1" stroke-width="14"/>
        <path d="M105 460 L785 280" stroke="#FFFFFF" stroke-width="9"/>
        <path d="M165 65 L765 645" stroke="#94A3B8" stroke-width="12" opacity="0.45"/>
        <path d="M165 65 L765 645" stroke="#FFFFFF" stroke-width="8"/>
        <path d="M190 675 L340 520 L485 575 L735 595" stroke="#E2E8F0" stroke-width="12"/>
        <path d="M190 675 L340 520 L485 575 L735 595" stroke="#FFFFFF" stroke-width="8"/>
      </g>
      <!-- Road Labels -->
      <text x="470" y="310" transform="rotate(-48 470 310)" font-size="11" font-weight="700" fill="#475569">Shegaon - Rahatgaon Rd</text>
      <text x="515" y="425" font-size="11" font-weight="700" fill="#475569">Shriram Nagar Rd</text>
      <text x="372" y="132" transform="rotate(64 372 132)" font-size="11" font-weight="700" fill="#2563EB">Shegaon Nala</text>
      <!-- Landmarks -->
      ${pois}
    </svg>`;
  }

  function close() {
    const host = document.getElementById('mappickerroot');
    if (host) host.innerHTML = '';
    document.removeEventListener('keydown', onEsc);
  }

  function onEsc(e) {
    if (e.key === 'Escape') close();
  }

  function open({ initialLocation = '', initialWard = '', onConfirm } = {}) {
    const host = document.getElementById('mappickerroot');
    if (!host) return;
    const startLm = matchInitial(initialLocation, initialWard);
    let pinX = startLm.x;
    let pinY = startLm.y;
    let zoom = 1.2;
    let searchQ = '';

    host.innerHTML = `
      <div class="nm-mappick-back" role="dialog" aria-modal="true" aria-label="${esc(t('Set complaint location', 'तक्रारीचे ठिकाण निवडा'))}">
        <div class="nm-mappick-sheet">
          <div class="nm-mappick-stage" id="nmMpStage">
            <div class="nm-mappick-world" id="nmMpWorld">${mapSvgHtml()}</div>
            <div class="nm-mappick-pin" aria-hidden="true">
              <div class="nm-mappick-pinhead"><span></span></div>
              <div class="nm-mappick-pinstem"></div>
              <div class="nm-mappick-pindot"></div>
            </div>
            <div class="nm-mappick-top">
              <button type="button" class="nm-mappick-circle" id="nmMpClose" aria-label="${esc(t('Back', 'मागे'))}">←</button>
              <span class="nm-mappick-chip">${t('Amravati Map', 'अमरावती नकाशा')}</span>
            </div>
            <div class="nm-mappick-zoom">
              <button type="button" id="nmMpZoomIn" aria-label="${esc(t('Zoom in', 'मोठे करा'))}">+</button>
              <button type="button" id="nmMpZoomOut" aria-label="${esc(t('Zoom out', 'लहान करा'))}">−</button>
              <button type="button" id="nmMpCenter" aria-label="${esc(t('Center map', 'मध्यभागी आणा'))}">⌖</button>
            </div>
          </div>
          <div class="nm-mappick-panel">
            <span class="nm-mappick-handle"></span>
            <h3>${t('Set complaint location', 'तक्रारीचे ठिकाण निवडा')}</h3>
            <p class="muted">${t('Drag the map to move the pin', 'पिन हलवण्यासाठी नकाशा ड्रॅग करा')}</p>
            <div class="nm-mappick-searchwrap">
              <span class="nm-mappick-sdot"></span>
              <input id="nmMpSearch" type="search" placeholder="${esc(t('Search area or landmark...', 'परिसर किंवा खूण शोधा...'))}" autocomplete="off">
              <span class="nm-mappick-sico">🔍</span>
            </div>
            <div class="nm-mappick-sugg" id="nmMpSugg" hidden></div>
            <div class="nm-mappick-picked" id="nmMpPicked"></div>
            <button type="button" class="btn primary nm-mappick-confirm" id="nmMpConfirm">${t('Confirm location', 'ठिकाण निश्चित करा')}</button>
          </div>
        </div>
      </div>`;

    const stage = document.getElementById('nmMpStage');
    const world = document.getElementById('nmMpWorld');
    const searchEl = document.getElementById('nmMpSearch');
    const suggEl = document.getElementById('nmMpSugg');
    const pickedEl = document.getElementById('nmMpPicked');

    let customLabel = '';

    function clampPin() {
      pinX = Math.max(40, Math.min(MAP_W - 40, pinX));
      pinY = Math.max(40, Math.min(MAP_H - 40, pinY));
    }

    function updatePosition() {
      clampPin();
      const sw = stage.clientWidth || 360;
      const sh = stage.clientHeight || 380;
      const tx = sw / 2 - pinX * zoom;
      const ty = sh / 2 - pinY * zoom;
      world.style.transform = `translate(${tx}px, ${ty}px) scale(${zoom})`;
      const lm = nearestLandmark(pinX, pinY);
      const label = customLabel || lm.name;
      pickedEl.innerHTML = `<span>📍 <b>${esc(label)}</b></span><small>${t('Ward', 'प्रभाग')} ${esc(lm.ward)}</small>`;
    }

    function renderSuggestions() {
      const q = searchQ.trim().toLowerCase();
      if (!q) { suggEl.hidden = true; suggEl.innerHTML = ''; return; }
      const hits = LANDMARKS.filter(l =>
        l.name.toLowerCase().includes(q) || l.mr.includes(searchQ.trim()) || (`ward ${l.ward}`).includes(q)
      ).slice(0, 5);
      if (!hits.length) {
        suggEl.hidden = false;
        suggEl.innerHTML = `<div class="nm-mappick-empty">${t('No matching landmark. Drag pin on map.', 'खूण सापडली नाही. नकाशावर पिन हलवा.')}</div>`;
        return;
      }
      suggEl.hidden = false;
      suggEl.innerHTML = hits.map(l =>
        `<button type="button" class="nm-mappick-suggitem" data-x="${l.x}" data-y="${l.y}" data-name="${esc(l.name)}">
          <b>${esc(l.name)}</b><small>${t('Ward', 'प्रभाग')} ${esc(l.ward)}</small>
        </button>`
      ).join('');
      suggEl.querySelectorAll('.nm-mappick-suggitem').forEach(btn => {
        btn.onclick = () => {
          pinX = Number(btn.dataset.x);
          pinY = Number(btn.dataset.y);
          customLabel = btn.dataset.name || '';
          searchEl.value = customLabel;
          suggEl.hidden = true;
          updatePosition();
        };
      });
    }

    let dragging = false;
    let moved = false;
    let startClientX = 0;
    let startClientY = 0;
    let startPinX = pinX;
    let startPinY = pinY;

    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      dragging = true;
      moved = false;
      startClientX = e.clientX;
      startClientY = e.clientY;
      startPinX = pinX;
      startPinY = pinY;
      stage.setPointerCapture?.(e.pointerId);
    });

    stage.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startClientX;
      const dy = e.clientY - startClientY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      pinX = startPinX - dx / zoom;
      pinY = startPinY - dy / zoom;
      customLabel = '';
      updatePosition();
    });

    const endDrag = e => {
      if (!dragging) return;
      dragging = false;
      if (!moved && !e.target.closest('button')) {
        const rect = stage.getBoundingClientRect();
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        pinX += dx / zoom;
        pinY += dy / zoom;
        customLabel = '';
        updatePosition();
      }
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    document.getElementById('nmMpClose').onclick = close;
    document.getElementById('nmMpZoomIn').onclick = () => { zoom = Math.min(2.2, +(zoom + 0.25).toFixed(2)); updatePosition(); };
    document.getElementById('nmMpZoomOut').onclick = () => { zoom = Math.max(0.75, +(zoom - 0.25).toFixed(2)); updatePosition(); };
    document.getElementById('nmMpCenter').onclick = () => {
      pinX = startLm.x; pinY = startLm.y; zoom = 1.2; customLabel = ''; updatePosition();
    };
    searchEl.oninput = e => { searchQ = e.target.value; renderSuggestions(); };

    document.getElementById('nmMpConfirm').onclick = () => {
      const lm = nearestLandmark(pinX, pinY);
      const location = customLabel || lm.name;
      close();
      onConfirm?.({
        location,
        ward: lm.ward,
        lat: +(lm.lat + (pinY - lm.y) * -0.00004).toFixed(5),
        lng: +(lm.lng + (pinX - lm.x) * 0.00004).toFixed(5)
      });
    };

    document.addEventListener('keydown', onEsc);
    requestAnimationFrame(updatePosition);
  }

  return { open, close };
})();
