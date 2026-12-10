/* Shared Bilingual Data, Roles, Categories & LocalStorage State */
window.AMC = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const stamp = () => new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

  const roles = {
    citizen: ['Citizen', 'नागरिक', 'Rajesh Deshmukh', 'राजेश देशमुख', 'RD'],
    nagarsevak: ['Nagarsevak', 'नगरसेवक', 'Rohan Deshmukh', 'रोहन देशमुख', 'RD'],
    helpdesk: ['Helpdesk / Reception', 'मदत केंद्र / स्वागत कक्ष', 'Meera Jadhav', 'मीरा जाधव', 'MJ'],
    pa: ['Commissioner’s PA', 'आयुक्तांचे स्वीय सहाय्यक', 'Sneha Kulkarni', 'स्नेहा कुलकर्णी', 'SK'],
    commissioner: ['Commissioner / Chief Officer', 'आयुक्त / मुख्याधिकारी', 'Anil Joshi', 'अनिल जोशी', 'AJ'],
    officer: ['Department Officer', 'विभाग अधिकारी', 'Prakash Shinde', 'प्रकाश शिंदे', 'PS'],
    field: ['Field Employee', 'क्षेत्रीय कर्मचारी', 'Vikas More', 'विकास मोरे', 'VM'],
    grievance: ['Grievance Officer', 'तक्रार निवारण अधिकारी', 'Neha Pawar', 'नेहा पवार', 'NP'],
    ward: ['Ward Officer', 'प्रभाग अधिकारी', 'Sanjay Kale', 'संजय काळे', 'SK'],
    admin: ['Administrator', 'प्रशासक', 'Admin User', 'प्रशासक', 'AU']
  };

  const depts = {
    sanitation: ['Sanitation', 'स्वच्छता', '#16A34A', 'SAN'],
    drainage: ['Drainage & Sewer', 'गटार व जलनिस्सारण', '#0D9488', 'DRN'],
    health: ['Public Health', 'सार्वजनिक आरोग्य', '#E11D48', 'HLT'],
    roads: ['Roads & Civil', 'रस्ते व बांधकाम', '#D97706', 'RDS'],
    lights: ['Street Lights', 'पथदिवे', '#4338CA', 'LGT'],
    water: ['Water Supply', 'पाणीपुरवठा', '#2563EB', 'WTR'],
    parks: ['Parks & Trees', 'उद्यान व वृक्ष', '#65A30D', 'PRK'],
    stray: ['Stray Animals', 'भटके प्राणी', '#A16207', 'STR'],
    tax: ['Property Tax', 'मालमत्ता कर', '#9333EA', 'TAX'],
    planning: ['Town Planning', 'नगररचना व बांधकाम', '#475569', 'PLN'],
    birth: ['Birth & Death', 'जन्म व मृत्यू नोंदणी', '#BE185D', 'BND'],
    other: ['Other / General', 'इतर / सामान्य', '#0F1B33', 'OTH']
  };

  const categories = [
    { cid: 'C01', dept: 'sanitation', name: ['Garbage & Street Cleaning', 'कचरा व रस्ता सफाई'], code: 'D01', ontime: 11, off: 'Ajay Jadhav', role: ['Sanitary Inspector', 'स्वच्छता निरीक्षक'], bg: '#16A34A', dark: '#14532D', issues: [['Garbage not collected', 'कचरा उचलला नाही'], ['Overflowing bin', 'कचराकुंडी भरली'], ['Road not swept', 'रस्ता झाडला नाही']] },
    { cid: 'C02', dept: 'drainage', name: ['Drain & Sewer Nuisance', 'गटार व सांडपाणी'], code: 'D01', ontime: 9, off: 'Ajay Jadhav', role: ['Sanitary Inspector', 'स्वच्छता निरीक्षक'], bg: '#0D9488', dark: '#134E4A', issues: [['Blocked drain', 'गटार तुंबले'], ['Sewer overflow', 'सांडपाणी वाहत आहे'], ['Open manhole', 'उघडे चेंबर']] },
    { cid: 'C03', dept: 'health', name: ['Public Health & Mosquitoes', 'सार्वजनिक आरोग्य'], code: 'D01', ontime: 7, off: 'Dr. S. Kulkarni', role: ['Health Officer', 'आरोग्य अधिकारी'], bg: '#E11D48', dark: '#881337', issues: [['Fogging needed', 'धूरफवारणी हवी'], ['Stagnant water', 'साचलेले पाणी'], ['Unclean public toilet', 'सार्वजनिक शौचालय अस्वच्छ']] },
    { cid: 'C04', dept: 'roads', name: ['Roads & Potholes', 'रस्ते व खड्डे'], code: 'D03', ontime: 12, off: 'Vivek Deshmukh', role: ['Junior Engineer', 'कनिष्ठ अभियंता'], bg: '#D97706', dark: '#7C2D12', issues: [['Pothole on main road', 'मुख्य रस्त्यावर खड्डा'], ['Broken footpath', 'फूटपाथ तुटला'], ['Waterlogging', 'पाणी साचणे']] },
    { cid: 'C06', dept: 'lights', name: ['Streetlights & Poles', 'पथदिवे व खांब'], code: 'D03', ontime: 9, off: 'S. S. Tinkhede', role: ['Electrical Engineer', 'विद्युत अभियंता'], bg: '#4338CA', dark: '#1E1B4B', issues: [['Streetlight off', 'पथदिवा बंद'], ['Damaged pole', 'खांब झुकला/तुटला'], ['Sparking wire', 'तारेतून ठिणग्या']] },
    { cid: 'C10', dept: 'water', name: ['Water Supply (MJP)', 'पाणीपुरवठा'], code: 'S02', ontime: 12, off: 'R. Gawande', role: ['Water Engineer', 'पाणीपुरवठा अभियंता'], bg: '#2563EB', dark: '#1E3A8A', issues: [['No water supply', 'पाणी येत नाही'], ['Low pressure', 'कमी दाबाने पाणी'], ['Pipeline leakage', 'जलवाहिनी गळती']] },
    { cid: 'C07', dept: 'parks', name: ['Parks & Fallen Trees', 'उद्यान व झाडे'], code: 'D06', ontime: 10, off: 'M. Sawant', role: ['Garden Supt.', 'उद्यान अधीक्षक'], bg: '#65A30D', dark: '#3F6212', issues: [['Fallen tree branch', 'झाडाची फांदी पडली'], ['Park bench broken', 'उद्यान बाक तुटला'], ['Overgrown weeds', 'गवत वाढले']] },
    { cid: 'C09', dept: 'stray', name: ['Stray Dogs & Cattle', 'भटके कुत्रे व जनावरे'], code: 'D07', ontime: 10, off: 'P. Rathod', role: ['Vet Officer', 'पशुवैद्यकीय अधिकारी'], bg: '#A16207', dark: '#422006', issues: [['Stray dog menace', 'भटक्या कुत्र्यांचा त्रास'], ['Stray cattle on road', 'रस्त्यावर मोकाट जनावरे']] },
    { cid: 'C11', dept: 'tax', name: ['Property Tax & Assessment', 'मालमत्ता कर'], code: 'D09', ontime: 12, off: 'K. Jadhav', role: ['Tax Officer', 'कर अधिकारी'], bg: '#9333EA', dark: '#4C1D95', issues: [['Wrong bill area', 'बिलात चुकीचे क्षेत्रफळ'], ['Name transfer', 'नाव बदलणे'], ['Receipt not updated', 'पावती अद्ययावत नाही']] },
    { cid: 'C13', dept: 'planning', name: ['Unauthorized Construction', 'अनधिकृत बांधकाम'], code: 'D05', ontime: 11, off: 'A. Kale', role: ['Town Planner', 'नगररचनाकार'], bg: '#475569', dark: '#1E293B', issues: [['Encroachment on road', 'रस्त्यावर अतिक्रमण'], ['Unsafe building', 'धोकादायक इमारत']] },
    { cid: 'C16', dept: 'birth', name: ['Certificates & Records', 'दाखले व नोंदी'], code: 'D04', ontime: 9, off: 'D. Wankhede', role: ['Registrar', 'निबंधक'], bg: '#059669', dark: '#064E3B', issues: [['Birth certificate delay', 'जन्म दाखला विलंब'], ['Name correction', 'नावात दुरुस्ती']] }
  ];

  const statuses = {
    received: ['Received', 'प्राप्त'],
    assigned: ['Assigned', 'सोपवले'],
    progress: ['In progress', 'काम सुरू'],
    review: ['Awaiting verification', 'पडताळणी बाकी'],
    resolved: ['Resolved', 'निराकरण झाले'],
    closed: ['Closed', 'बंद'],
    reopened: ['Reopened', 'पुन्हा सुरू'],
    confirmed: ['Approved', 'मंजूर'],
    rescheduled: ['Rescheduled', 'वेळ बदलली'],
    waiting: ['Waiting', 'प्रतीक्षेत'],
    serving: ['In meeting', 'भेट सुरू'],
    completed: ['Completed', 'पूर्ण'],
    cancelled: ['Cancelled', 'रद्द'],
    pending: ['Pending', 'प्रलंबित'],
    done: ['Completed', 'पूर्ण'],
    verified: ['Verified', 'पडताळले']
  };

  const navs = {
    citizen: ['home', 'track', 'visits', 'services', 'profile'],
    nagarsevak: ['home', 'complaints', 'appointments', 'localmap', 'updates', 'profile'],
    helpdesk: ['home', 'complaints', 'queue', 'appointments', 'board', 'updates', 'profile'],
    pa: ['home', 'queue', 'appointments', 'tasks', 'complaints', 'updates', 'profile'],
    commissioner: ['home', 'queue', 'appointments', 'complaints', 'reports', 'tasks', 'localmap', 'updates', 'profile'],
    officer: ['home', 'complaints', 'tasks', 'reports', 'localmap', 'updates', 'profile'],
    field: ['home', 'tasks', 'complaints', 'localmap', 'updates', 'profile'],
    grievance: ['home', 'complaints', 'tasks', 'reports', 'updates', 'profile'],
    ward: ['home', 'complaints', 'tasks', 'localmap', 'reports', 'updates', 'profile'],
    admin: ['home', 'settings', 'reports', 'audit', 'updates', 'profile']
  };

  const navLabels = {
    home: ['Overview', 'मुखपृष्ठ'],
    complaints: ['Grievances', 'तक्रारी'],
    appointments: ['Appointments', 'भेटी'],
    queue: ['Cabin & live queue', 'भेट कक्ष व रांग'],
    board: ['Token display', 'टोकन फलक'],
    tasks: ['Tasks', 'कामे'],
    reports: ['Reports', 'अहवाल'],
    updates: ['Notifications', 'सूचना'],
    profile: ['My profile', 'माझी माहिती'],
    settings: ['Administration', 'प्रशासन'],
    audit: ['Activity log', 'कृती नोंद'],
    localmap: ['Local map', 'स्थानिक नकाशा']
  };

  const hist = (en, mr, actor = 'System') => ({ en, mr, actor, time: stamp() });

  function seedState() {
    return {
      nextC: 105,
      nextA: 25,
      nextT: 303,
      nextToken: 14,
      settings: { city: 'Amravati Municipal Corporation', cityMr: 'अमरावती महानगरपालिका', sla: 3 },
      profiles: {},
      complaints: [
        { id: 'GRV-1026-04812', citizen: 'Rajesh Deshmukh', mobile: '9876501234', dept: 'sanitation', ward: '14', location: 'Jawahar Gate', desc: 'Garbage bin overflowing near Jawahar Gate market', descMr: 'जवाहर गेट बाजाराजवळ कचराकुंडी भरली आहे', source: 'citizen', status: 'progress', due: addDays(1), priority: 'normal', officer: 'Ajay Jadhav', history: [hist('Complaint registered', 'तक्रार नोंदवली', 'Citizen'), hist('Assigned to Sanitation', 'स्वच्छता विभागाकडे सोपवले', 'Helpdesk'), hist('Team dispatched', 'पथक रवाना', 'Department Officer')] },
        { id: 'GRV-1026-04655', citizen: 'Rajesh Deshmukh', mobile: '9876501234', dept: 'roads', ward: '14', location: 'Budhwara Road', desc: 'Deep pothole near municipal school gate', descMr: 'नगरपालिका शाळेच्या गेटजवळ मोठा खड्डा', source: 'citizen', status: 'assigned', due: addDays(-1), priority: 'high', officer: 'Vivek Deshmukh', history: [hist('Complaint registered', 'तक्रार नोंदवली', 'Citizen'), hist('Assigned to Roads Engineer', 'रस्ते अभियंत्याकडे सोपवले', 'Department Officer')] },
        { id: 'CO-1310-012', citizen: 'Rajesh Deshmukh', mobile: '9876501234', dept: 'tax', ward: '14', location: 'Commissioner Office · Token 12', desc: 'Property tax bill shows wrong area', descMr: 'मालमत्ता कर बिलात चुकीचे क्षेत्रफळ', source: 'commissioner', status: 'review', due: addDays(2), priority: 'high', officer: 'K. Jadhav', history: [hist('Forwarded from Commissioner office', 'आयुक्त कार्यालयातून पाठवले', 'Commissioner'), hist('Measurement verified by Tax dept', 'कर विभागाकडून मोजमाप तपासले', 'Department Officer')] },
        { id: 'GRV-1026-03990', citizen: 'Rajesh Deshmukh', mobile: '9876501234', dept: 'lights', ward: '14', location: 'Rajkamal Chowk', desc: 'Streetlight pole #14 not working', descMr: 'राजकमल चौक खांब क्र. १४ पथदिवा बंद', source: 'nagarsevak', status: 'resolved', due: addDays(-2), priority: 'normal', officer: 'S. S. Tinkhede', history: [hist('Registered by Nagarsevak', 'नगरसेवकाने नोंदवले', 'Nagarsevak'), hist('Bulb & relay replaced', 'दिवा बदलला', 'Field Employee')] },
        { id: 'GRV-0103', citizen: 'Sunil Wankhede', mobile: '9876505678', dept: 'water', ward: '12', location: 'Shivaji Nagar', desc: 'Low water pressure in morning supply', descMr: 'सकाळच्या पाणीपुरवठ्याचा दाब कमी', source: 'helpdesk', status: 'received', due: addDays(-1), priority: 'high', officer: 'R. Gawande', history: [hist('Walk-in complaint registered', 'प्रत्यक्ष तक्रार नोंदवली', 'Helpdesk')] }
      ],
      appointments: [
        { id: 'APT-1012', citizen: 'Rajesh Deshmukh', mobile: '9876501234', purpose: 'Property tax bill area correction · Token 12', purposeMr: 'मालमत्ता कर बिल क्षेत्रफळ दुरुस्ती · टोकन १२', date: today(), time: '11:30', status: 'waiting', token: 'A-011', link: 'CO-1310-012', source: 'citizen', history: [hist('Appointment confirmed', 'भेट निश्चित केली', 'PA'), hist('Checked in at reception', 'स्वागत कक्षात हजेरी', 'Helpdesk')] },
        { id: 'APT-1011', citizen: 'Rajesh Deshmukh', mobile: '9876501234', purpose: 'Low water pressure in Prabhag 14', purposeMr: 'प्रभाग १४ मधील पाणीपुरवठा दाब समस्या', date: addDays(1), time: '10:00', status: 'confirmed', token: null, link: '', source: 'citizen', history: [hist('Appointment requested', 'भेटीची विनंती', 'Citizen'), hist('Confirmed by Commissioner PA', 'स्वीय सहाय्यकांकडून निश्चित', 'PA')] },
        { id: 'APT-1009', citizen: 'Sunil Wankhede', mobile: '9876505678', purpose: 'Sanitation inspection request', purposeMr: 'स्वच्छता पाहणी विनंती', date: today(), time: '11:00', status: 'waiting', token: 'A-012', link: 'GRV-0103', source: 'helpdesk', history: [hist('Checked in at reception', 'स्वागत कक्षात हजेरी', 'Helpdesk')] },
        { id: 'APT-1008', citizen: 'Rajesh Deshmukh', mobile: '9876501234', purpose: 'Road pothole repair follow-up', purposeMr: 'रस्ता खड्डे दुरुस्ती पाठपुरावा', date: addDays(-2), time: '14:00', status: 'completed', token: 'A-004', link: 'GRV-1026-04655', outcome: 'Ward contractor instructed to patch within 48 hours.', source: 'citizen', history: [hist('Meeting completed', 'भेट पूर्ण', 'Commissioner')] }
      ],
      tasks: [
        { id: 'TSK-0301', title: 'Inspect water supply line at Shivaji Nagar', titleMr: 'शिवाजी नगर पाणीपुरवठा वाहिनी तपासा', dept: 'water', assignee: 'field', link: 'GRV-0103', due: addDays(1), status: 'progress', note: 'Check main valve pressure', history: [hist('Assigned to field employee', 'क्षेत्रीय कर्मचाऱ्यास सोपवले', 'Department Officer')] },
        { id: 'TSK-0302', title: 'Prepare ward sanitation inspection plan', titleMr: 'प्रभाग स्वच्छता पाहणी आराखडा तयार करा', dept: 'sanitation', assignee: 'officer', link: 'GRV-1026-04812', due: addDays(2), status: 'pending', note: '', history: [hist('Administrative task created', 'प्रशासकीय काम तयार केले', 'Commissioner')] },
        { id: 'TSK-0303', title: 'Verify property tax area measurement', titleMr: 'मालमत्ता कर क्षेत्रफळ मोजमाप पडताळा', dept: 'tax', assignee: 'officer', link: 'CO-1310-012', appointment: 'APT-1012', due: addDays(1), status: 'done', result: 'Verified 1140 sq.ft vs 1450 sq.ft billed.', history: [hist('Submitted for verification', 'पडताळणीस पाठवले', 'Department Officer')] }
      ],
      notifications: [
        { target: 'citizen', en: 'Token A-011 is ready at Commissioner reception.', mr: 'आयुक्त स्वागत कक्षात टोकन A-011 तयार आहे.', time: stamp(), read: false },
        { target: 'commissioner', en: 'CO-1310-012 is awaiting your final verification.', mr: 'CO-1310-012 अंतिम पडताळणीसाठी प्रलंबित आहे.', time: stamp(), read: false },
        { target: 'officer', en: 'GRV-1026-04655 is overdue in Roads & Civil.', mr: 'GRV-1026-04655 रस्ते विभागात मुदतबाह्य आहे.', time: stamp(), read: false }
      ],
      audit: [
        hist('Demo workspace initialized', 'नमुना कार्यक्षेत्र सुरू झाले', 'System')
      ]
    };
  }

  const STORAGE_KEY = 'amc-split-demo-v1';
  let state;
  try { state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || seedState(); } catch { state = seedState(); }

  const ui = {
    role: 'citizen',
    lang: localStorage.getItem('amc-lang') || 'en',
    citizenTab: 'home',
    trackFilter: 'open',
    staffPage: 'home',
    filter: '',
    statusFilter: '',
    deptFilter: '',
    detailId: '',
    cabinId: '',
    cabinDetail: false,
    v4Day: today(),
    v4Search: '',
    v4CabTab: 'brief',
    updateFilter: 'all'
  };

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      toast(err?.name === 'QuotaExceededError'
        ? t('Browser storage is full. Remove some photos or reset demo data.', 'ब्राउझर साठवण भरली आहे. काही फोटो काढा किंवा नमुना रीसेट करा.')
        : t('Unable to save to browser storage.', 'ब्राउझरमध्ये माहिती जतन करता आली नाही.'));
    }
  }

  function reloadFromStorage() {
    try {
      const fresh = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (fresh && typeof fresh === 'object') {
        Object.assign(state, fresh);
        return true;
      }
    } catch { }
    return false;
  }

  const t = (en, mr) => (ui.lang === 'mr' ? mr : en);
  const pair = a => (a ? t(a[0], a[1]) : '');
  const roleName = r => t(roles[r][0], roles[r][1]);
  const personName = r => t(roles[r][2], roles[r][3]);
  const deptName = d => pair(depts[d]) || d;
  const datefmt = d => d ? new Date(d + 'T12:00:00').toLocaleDateString(ui.lang === 'mr' ? 'mr-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const overdue = x => x.due && x.due < today() && !['closed', 'resolved', 'verified', 'done'].includes(x.status);

  function notify(target, en, mr) { state.notifications.unshift({ target, en, mr, time: stamp(), read: false }); }
  function audit(en, mr) { state.audit.unshift(hist(en, mr, roles[ui.role][0])); }

  function toast(msg) {
    const root = document.getElementById('toastroot');
    if (!root) return;
    root.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`;
    clearTimeout(window.__amcToast);
    window.__amcToast = setTimeout(() => { root.innerHTML = ''; }, 3200);
  }

  function badge(s) {
    const cls = ['resolved', 'closed', 'confirmed', 'completed', 'done', 'verified'].includes(s) ? 'green'
      : ['received', 'waiting', 'pending', 'review'].includes(s) ? 'amber'
        : ['cancelled', 'reopened'].includes(s) ? 'red'
          : s === 'serving' ? 'purple' : 'blue';
    return `<span class="pill ${cls}">${esc(pair(statuses[s]) || s)}</span>`;
  }

  return {
    esc, today, addDays, stamp, hist,
    roles, depts, categories, statuses, navs, navLabels,
    get state() { return state; },
    set state(v) { state = v; },
    STORAGE_KEY,
    seedState, save, reloadFromStorage, ui, t, pair, roleName, personName, deptName, datefmt, overdue, notify, audit, toast, badge
  };
})();
