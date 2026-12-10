/* App Shell, Demo Role Switcher, Language Toggle & Router */
window.AMCApp = (() => {
  const { esc, t, pair, roles, roleName, navs, navLabels, state, ui, toast } = window.AMC;

  function renderHeader(unread) {
    return `<header class="civic-header">
      <span class="amc-logo" role="img" aria-label="Amravati Municipal Corporation logo"><img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSErmdmUubVeA7OHfEiBDWACILr5sYSZI8kgfjlvOrCLrTi2xwyXetsJyU&s=10" alt="Amravati Municipal Corporation" onerror="this.remove();this.parentNode.textContent='AMC'"></span>
      <span class="brand-text">
        <strong>${t('Amravati Municipal Corporation', 'अमरावती महानगरपालिका')}</strong>
        <small>${t('अमरावती महानगरपालिका', 'Amravati Municipal Corporation')} · <b>${t('Citizen Grievance', 'नागरिक तक्रार')}</b></small>
      </span>
      <div class="lang-toggle" role="group" aria-label="Language">
        <button type="button" aria-pressed="${ui.lang === 'en'}" onclick="AMCApp.setLang('en')">EN</button>
        <button type="button" aria-pressed="${ui.lang === 'mr'}" onclick="AMCApp.setLang('mr')">मरा</button>
      </div>
      <button type="button" class="icon-bell-btn" aria-label="${t('Notifications', 'सूचना')}" onclick="AMCApp.openBell()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg>
        ${unread ? `<span class="bell-dot">${unread}</span>` : ''}
      </button>
    </header>`;
  }

  function renderDemoBar() {
    return `<div class="demo-bar">
      <span class="demo-bar-left"><span class="demo-dot"></span><span>${t('AMC Demo · Role Switcher', 'डेमो · भूमिका निवडा')}</span></span>
      <label class="role-control">
        <span>${t('Role:', 'भूमिका:')}</span>
        <select class="role-switch" aria-label="Demo role switcher" onchange="AMCApp.switchRole(this.value)">
          ${Object.keys(roles).map(r => `<option value="${r}" ${r === ui.role ? 'selected' : ''}>${esc(roleName(r))}</option>`).join('')}
        </select>
      </label>
    </div>`;
  }

  const navIcons = {
    home: '<path d="M3 10 12 3l9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
    complaints: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
    appointments: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
    queue: '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M14 8v2m0 4v2"/>',
    board: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8m-4-3v3"/>',
    tasks: '<path d="M8 4h12v17H4V4h4"/><path d="M8 2h8v5H8zM8 12l2 2 4-4M8 18h8"/>',
    reports: '<path d="M4 3v18h17"/><path d="M8 17v-5m5 5V8m5 9V5"/>',
    updates: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17m10-10 2.1-2.1"/>',
    audit: '<path d="M6 3h8l4 4v14H6z"/><path d="M9 12h6m-6 4h4"/>',
    localmap: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'
  };
  const shortNav = p => ({
    home: ui.role === 'field' ? t('My work', 'माझी कामे') : t('Home', 'मुख्य'),
    queue: t('Live Queue', 'थेट रांग'),
    complaints: t('Complaints', 'तक्रारी'),
    appointments: t('Visits', 'भेटी'),
    tasks: t('Tasks', 'कामे'),
    reports: t('Reports', 'अहवाल'),
    profile: t('Profile', 'माहिती'),
    settings: t('Settings', 'सेटिंग्ज'),
    audit: t('Log', 'नोंद'),
    updates: t('Alerts', 'सूचना'),
    board: t('Board', 'फलक'),
    localmap: t('Map', 'नकाशा')
  }[p] || pair(navLabels[p]));
  const svgIcon = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${navIcons[p] || navIcons.complaints}</svg>`;

  function renderStaffShell() {
    const pages = navs[ui.role] || navs.commissioner;
    const active = { detailC: 'complaints', detailA: 'appointments', detailT: 'tasks' }[ui.staffPage] || ui.staffPage;
    const SF = window.AMCStaffFlow;
    const SV = window.AMCStaffViews;

    let content = '';
    if (ui.staffPage === 'home') content = SV.renderDashboard();
    else if (ui.staffPage === 'complaints' || ui.staffPage === 'detailC') content = SF.renderWorkspace('c');
    else if (ui.staffPage === 'appointments' || ui.staffPage === 'detailA') content = SF.renderWorkspace('a');
    else if (ui.staffPage === 'tasks' || ui.staffPage === 'detailT') content = SF.renderWorkspace('t');
    else if (ui.staffPage === 'queue') content = SF.renderQueue();
    else if (ui.staffPage === 'board') content = SF.renderBoard();
    else if (ui.staffPage === 'reports') content = SF.renderReports();
    else if (ui.staffPage === 'updates') content = SF.renderUpdates();
    else if (ui.staffPage === 'settings') content = SF.renderSettings();
    else if (ui.staffPage === 'audit') content = SF.renderAudit();
    else if (ui.staffPage === 'localmap') content = SV.renderLocalMap();
    else if (ui.staffPage === 'profile') content = SF.renderProfile();
    else content = SV.renderDashboard();

    const mobPages = (pages.includes('profile') ? pages.slice(0, 4).concat('profile') : pages.slice(0, 5)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);
    return `<div class="staff-shell">
      <aside class="staff-aside">
        <div class="staff-aside-label">${esc(roleName(ui.role))}</div>
        ${pages.map(p => `<button type="button" class="staff-nav-btn ${active === p ? 'active' : ''}" title="${esc(pair(navLabels[p]))}" onclick="AMCApp.goStaff('${p}')">${svgIcon(p)}<span>${esc(pair(navLabels[p]))}</span></button>`).join('')}
        <div class="staff-aside-foot">${t('Demo Workspace · Local Data', 'डेमो कार्यक्षेत्र')}</div>
      </aside>
      <main class="staff-main">${content}</main>
      <nav class="staff-bottom-nav" aria-label="Staff navigation">
        ${mobPages.map(p => `<button type="button" class="${active === p ? 'on' : ''}" onclick="AMCApp.goStaff('${p}')">${svgIcon(p)}<span>${esc(shortNav(p))}</span></button>`).join('')}
      </nav>
    </div>`;
  }

  function render() {
    const app = document.getElementById('app');
    const isCit = ui.role === 'citizen';
    document.body.classList.toggle('citizen-mode', isCit);
    document.documentElement.lang = ui.lang;
    const unread = state.notifications.filter(n => n.target === ui.role && !n.read).length;

    app.innerHTML = `<div class="app-shell">
      ${renderDemoBar()}
      ${renderHeader(unread)}
      ${isCit ? window.AMCCitizen.render() : renderStaffShell()}
    </div>`;
  }

  function switchRole(r) {
    ui.role = r;
    ui.filter = '';
    ui.statusFilter = '';
    ui.deptFilter = '';
    ui.detailId = '';
    ui.cabinId = '';
    ui.staffPage = 'home';
    ui.citizenTab = 'home';
    toast(`${t('Viewing as ', 'भूमिका: ')}${roleName(r)}`);
    render();
    window.scrollTo(0, 0);
  }

  function setLang(l) {
    ui.lang = l;
    localStorage.setItem('amc-lang', l);
    render();
  }

  function goStaff(p, status = '') {
    ui.staffPage = p;
    ui.statusFilter = status;
    ui.filter = '';
    render();
    window.scrollTo(0, 0);
  }

  function openBell() {
    if (ui.role === 'citizen') {
      ui.citizenTab = 'track';
      render();
    } else {
      goStaff('updates');
    }
  }

  return { render, switchRole, setLang, goStaff, openBell };
})();

document.addEventListener('DOMContentLoaded', () => window.AMCApp.render());
window.addEventListener('storage', e => {
  if (e.key === window.AMC.STORAGE_KEY && window.AMC.reloadFromStorage()) {
    window.AMCApp.render();
  }
});
