/* ========================================================================
   * 1. GLOBAL STATE, GLASS CUSTOMIZER & GOOGLE APPS SCRIPT RPC WRAPPER
   * ======================================================================== */
  const STATE = {
    activeTab: 'STUDENT',
    config: {},
    schools: [],
    teachers: [],
    students: [],
    blueprint: [],
    examStructure: [],
    studentListCache: {},
    currentStudent: null,
    studentPortalData: null,
    currentTeacher: null,
    authToken: '',
    currentAnswers: {},
    gradingSavedByStudent: {},
    gradingDirty: false,
    gradingLastStudentId: '',
    focusedItemNo: 1,
    preCheckState: { passed: false, summary: '', fileBase64: '', fileName: '', mimeType: '' },
    preCheckSlots: {
      TUTORING_STRAND__STUDENT: null,
      TUTORING_STRAND__TEACHER: null,
      PREPOST_EXAM__STUDENT: null,
      PREPOST_EXAM__TEACHER: null
    },
    companionPdf: { fileBase64: '', fileName: '' },
    companionPdfSlots: {
      TUTORING_STRAND__STUDENT: null,
      TUTORING_STRAND__TEACHER: null,
      PREPOST_EXAM__STUDENT: null,
      PREPOST_EXAM__TEACHER: null
    },
    parsedRosterPreview: [],
    rosterCache: [],
    stuMatFilter: 'ALL',
    instructorSubFilter: 'ALL',
    instMatCatFilter: 'ALL',
    acadSubFilter: 'ALL',
    acadCatFilter: 'ALL',
    committeeSubFilter: 'MINE',
    practiceBankItems: [],
    instructorPracticeCache: null,
    lastAnalyticsPayload: null,
    practiceMode: 'STEP',
    practiceStepIndex: 0,
    studentSubFilter: 'ALL',
    stuStrandFilter: 'ALL',
    stuIndicatorFilter: 'ALL',
    stuStatusFilter: 'ALL',
    stuBrowseLimit: 20,
    stuHideSummaryFirst: false,
    stuMaterialsExpanded: false,
    stuStreak: 0,
    practiceAttempts: {},
    practiceCardState: {},
    quizSession: null,
    cachedSubmissions: [],
    adminData: null,
    iocCurrentData: null,
    iocDraftScores: {},
    iocDraftComments: {},
    iocSubjectInitialized: false,
    adminIocCurrentData: null,
    adminRevSubject: 'ALL',
    adminRevDocTab: 'ALL',
    docxPreviewB64Cache: {},
    docxPreviewZoomPx: 19,
    docxPreviewMode: 'RICH',
    previewQueueIds: [],
    activePreviewSubId: '',
    covSelectedSubject: '61',
    covViewFilter: 'ALL',
    deepCoverageCache: {}
  };

  const GLASS_STORAGE_KEY = 'SRISAOWAPHAK69_GLASS_V2';
  const GLASS_FAV_KEY = 'SRISAOWAPHAK69_FAV_GLASS';
  const STAFF_CRED_KEY = 'SRISAOWAPHAK69_REMEMBER_STAFF';
  const ROLE_CRED_KEYS = {
    ADMIN: 'SRISAOWAPHAK69_CRED_ADMIN',
    ACADEMIC: 'SRISAOWAPHAK69_CRED_ACAD',
    INSTRUCTOR: 'SRISAOWAPHAK69_CRED_INST',
    COMMITTEE: 'SRISAOWAPHAK69_CRED_COMM'
  };
  const STUDENT_CRED_KEY = 'SRISAOWAPHAK69_REMEMBER_STU';
  const ACTIVE_SESSION_KEY = 'SRISAOWAPHAK69_ACTIVE_SESSION';

  const GLASS_DEFAULTS = {
    blur: 31,
    opacity: 0.90,
    saturation: 1.45,
    edge: 0.60,
    tint: '#eadbc7',
    theme: 'light',
    fontScale: 1.10,
    wallpaper: 'https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?auto=format&fit=crop&w=2000&q=80'
  };

  let glassState = { ...GLASS_DEFAULTS };

  const VIEW_META = {
    STUDENT: {
      title: '1. ห้องเรียนติว & ฝึกข้อสอบ O-NET นักเรียน ป.6',
      greeting: 'พื้นที่การเรียนรู้ร่วมกัน 8 โรงเรียน | กลุ่มโรงเรียนศรีเสาวภาค'
    },
    COMMITTEE: {
      title: '2. ส่งไฟล์ต้นฉบับเอกสารติวยกระดับ O-NET (.docx)',
      greeting: 'สำหรับคณะกรรมการจัดทำเอกสารทั้ง 15 สาระ'
    },
    INSTRUCTOR: {
      title: '3. พื้นที่ครูผู้สอนชั้น ป.6 (เอกสารติว & ติดตามพัฒนาการเด็ก)',
      greeting: 'สำหรับครูผู้สอนชั้น ป.6 ทั้ง 8 โรงเรียนในกลุ่มศรีเสาวภาค'
    },
    ACADEMIC: {
      title: '4. ตรวจกระดาษคำตอบ & วิเคราะห์ผล Pre / Post O-NET',
      greeting: 'สำหรับครูวิชาการประจำโรงเรียน (8 โรงเรียน)'
    },
    ADMIN: {
      title: '5. แดชบอร์ดบริหารกลางกลุ่มโรงเรียนศรีเสาวภาค',
      greeting: 'สำหรับผู้ดูแลระบบกลุ่มฯ (ครูเกียรติศักดิ์ กรุณา)'
    }
  };

  const ROLE_LABELS_TH = {
    SUPER_ADMIN: 'ผู้ดูแลกลุ่มฯ',
    SCHOOL_ACADEMIC: 'ครูวิชาการ',
    SUBJECT_TEACHER: 'ครูผู้สอน ป.6',
    COMMITTEE_TEACHER: 'คณะกรรมการจัดทำเอกสาร'
  };

  function parseTeacherRoles(rawRoleInput) {
    const tokens = Array.isArray(rawRoleInput)
      ? rawRoleInput.map(x => String(x || '').trim().toUpperCase())
      : String(rawRoleInput || '').split(/[,+|;/]+/).map(x => x.trim().toUpperCase());
    const order = ['SUPER_ADMIN', 'COMMITTEE_TEACHER', 'SUBJECT_TEACHER', 'SCHOOL_ACADEMIC'];
    return order.filter(r => tokens.includes(r));
  }

  function teacherHasRole(teacherOrRole, roleCode) {
    const raw = teacherOrRole && typeof teacherOrRole === 'object' ? teacherOrRole.role : teacherOrRole;
    return parseTeacherRoles(raw).includes(String(roleCode || '').trim().toUpperCase());
  }

  function formatTeacherRolesTh(teacherOrRole) {
    const raw = teacherOrRole && typeof teacherOrRole === 'object' ? teacherOrRole.role : teacherOrRole;
    const roles = parseTeacherRoles(raw);
    if (!roles.length) return String(raw || '');
    return roles.map(r => ROLE_LABELS_TH[r] || r).join(' + ');
  }

  const ROLE_UI_MAP = {
    COMMITTEE: {
      roleCode: 'COMMITTEE_TEACHER',
      regRolesName: 'regRoles_COMMITTEE',
      loginForm: 'commLoginForm', regForm: 'commRegForm',
      btnLogin: 'btnCommModeLogin', btnReg: 'btnCommModeReg',
      loginSubmitBtn: 'btnCommLoginSubmit', regSubmitBtn: 'btnCommRegSubmit',
      filterSchool: 'commFilterSchool', selectTeacher: 'commSelectTeacher',
      chipsWrap: 'commQuickChipsWrap', chipsBox: 'commQuickChips',
      emptyHint: 'commEmptyHint', passBox: 'commPassBox',
      loginPass: 'commLoginPass', chkRemember: 'chkRememberComm', clearBtn: 'btnClearSavedComm',
      regSchool: 'commRegSchool', regName: 'commRegName', regPass: 'commRegPass', regSubject: 'commRegSubject'
    },
    INSTRUCTOR: {
      roleCode: 'SUBJECT_TEACHER',
      regRolesName: 'regRoles_INSTRUCTOR',
      loginForm: 'instLoginForm', regForm: 'instRegForm',
      btnLogin: 'btnInstModeLogin', btnReg: 'btnInstModeReg',
      loginSubmitBtn: 'btnInstLoginSubmit', regSubmitBtn: 'btnInstRegSubmit',
      filterSchool: 'instFilterSchool', selectTeacher: 'instSelectTeacher',
      chipsWrap: 'instQuickChipsWrap', chipsBox: 'instQuickChips',
      emptyHint: 'instEmptyHint', passBox: 'instPassBox',
      loginPass: 'instLoginPass', chkRemember: 'chkRememberInst', clearBtn: 'btnClearSavedInst',
      regSchool: 'instRegSchool', regName: 'instRegName', regPass: 'instRegPass', regSubject: 'instRegSubject'
    },
    ACADEMIC: {
      roleCode: 'SCHOOL_ACADEMIC',
      regRolesName: 'regRoles_ACADEMIC',
      loginForm: 'acadLoginForm', regForm: 'acadRegForm',
      btnLogin: 'btnAcadModeLogin', btnReg: 'btnAcadModeReg',
      loginSubmitBtn: 'btnAcadLoginSubmit', regSubmitBtn: 'btnAcadRegSubmit',
      filterSchool: 'acadFilterSchool', selectTeacher: 'acadSelectTeacher',
      chipsWrap: 'acadQuickChipsWrap', chipsBox: 'acadQuickChips',
      emptyHint: 'acadEmptyHint', passBox: 'acadPassBox',
      loginPass: 'acadLoginPass', chkRemember: 'chkRememberAcad', clearBtn: 'btnClearSavedAcad',
      regSchool: 'acadRegSchool', regName: 'acadRegName', regPass: 'acadRegPass', regSubject: 'acadRegSubject'
    }
  };

  const SUBJECT_NAMES = {
    '61': 'ภาษาไทย',
    '64': 'คณิตศาสตร์',
    '65': 'วิทยาศาสตร์และเทคโนโลยี',
    '63': 'ภาษาอังกฤษ'
  };

  const THAI_MONTHS = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  function refreshIcons() {
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
      document.querySelectorAll('svg.lucide').forEach((svg) => {
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
      });
    }
  }

  function runGlassRevealAnimation(scopeEl) {
    if (typeof gsap === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targetRoot = scopeEl || document.getElementById('mainScrollContainer');
    if (!targetRoot) return;
    const panels = targetRoot.querySelectorAll('.gw-reveal');
    if (!panels.length) return;
    gsap.killTweensOf(panels);
    gsap.fromTo(
      panels,
      { y: 8, opacity: 0.72 },
      {
        y: 0,
        opacity: 1,
        duration: 0.22,
        stagger: 0.03,
        ease: 'power2.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity'
      }
    );
  }

  function clampFontScale(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return GLASS_DEFAULTS.fontScale;
    return Math.round(Math.min(1.45, Math.max(0.85, num)) * 100) / 100;
  }

  function loadSavedGlassSettings() {
    try {
      const raw = localStorage.getItem(GLASS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        glassState = { ...GLASS_DEFAULTS, ...parsed };
      }
    } catch (e) {}
    glassState.fontScale = clampFontScale(glassState.fontScale);
    syncGlassDom();
  }

  function saveGlassSettings() {
    try {
      localStorage.setItem(GLASS_STORAGE_KEY, JSON.stringify(glassState));
    } catch (e) {}
  }

  function syncGlassDom() {
    const shell = document.getElementById('appShell');
    if (!shell) return;
    const fScale = clampFontScale(glassState.fontScale);
    glassState.fontScale = fScale;
    document.documentElement.style.setProperty('--gw-font-scale', String(fScale));

    shell.setAttribute('data-theme', glassState.theme === 'dark' ? 'dark' : 'light');
    shell.style.setProperty('--gw-blur', `${glassState.blur}px`);
    shell.style.setProperty('--gw-opacity', String(glassState.opacity));
    shell.style.setProperty('--gw-saturation', String(glassState.saturation));
    shell.style.setProperty('--gw-edge', String(glassState.edge));
    shell.style.setProperty('--gw-tint', glassState.tint);

    const bg = document.getElementById('gwRoomBg');
    if (bg && glassState.wallpaper && bg.src !== glassState.wallpaper) {
      bg.style.opacity = '1';
      bg.src = glassState.wallpaper;
    }
    const sampleBg = document.getElementById('gwSampleBg');
    if (sampleBg && glassState.wallpaper && sampleBg.src !== glassState.wallpaper) {
      sampleBg.src = glassState.wallpaper;
    }

    const blurHint = document.getElementById('blurOpacityHint');
    if (blurHint) {
      blurHint.textContent = glassState.opacity >= 0.86
        ? `* ตอนนี้ความทึบแสงอยู่ที่ ${Math.round(glassState.opacity * 100)}% (เนื้อทึบ) หากลดความทึบแสงลงมาที่ 25%–70% จะเห็นความเบลอทะลุกระจกชัดขึ้นมากครับ`
        : '';
    }

    const favBtn = document.getElementById('btnPresetFav');
    if (favBtn) {
      let hasFav = false;
      try { hasFav = Boolean(localStorage.getItem(GLASS_FAV_KEY)); } catch (e) {}
      favBtn.textContent = hasFav ? '⭐ เรียกค่าที่ชอบ' : '⭐ สไตล์ที่ฉันชอบ';
    }

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const pctText = `${Math.round(fScale * 100)}%`;
    setVal('rngFontScale', fScale);
    setTxt('outFontScale', pctText);
    setTxt('lblFontTop', pctText);

    setVal('rngBlur', glassState.blur);
    setTxt('outBlur', `${Math.round(glassState.blur)} px`);
    setVal('rngOpacity', glassState.opacity);
    setTxt('outOpacity', `${Math.round(glassState.opacity * 100)}%`);
    setVal('rngSaturation', glassState.saturation);
    setTxt('outSaturation', `${Math.round(glassState.saturation * 100)}%`);
    setVal('rngEdge', glassState.edge);
    setTxt('outEdge', `${Math.round(glassState.edge * 100)}%`);
    setVal('inpTint', glassState.tint);
    setVal('selWallpaper', glassState.wallpaper);
  }

  function stepFontScale(delta) {
    glassState.fontScale = clampFontScale((glassState.fontScale || GLASS_DEFAULTS.fontScale) + Number(delta));
    syncGlassDom();
    saveGlassSettings();
  }

  function updateGlassSetting(key, rawValue) {
    if (key === 'tint' || key === 'wallpaper') {
      glassState[key] = String(rawValue);
    } else if (key === 'fontScale') {
      glassState.fontScale = clampFontScale(rawValue);
    } else {
      glassState[key] = Number(rawValue);
    }
    syncGlassDom();
    saveGlassSettings();
  }

  function applyGlassPreset(presetName) {
    if (presetName === 'clear') {
      glassState = { ...glassState, blur: 12, opacity: 0.42, saturation: 1.25, edge: 0.80 };
    } else if (presetName === 'frosted') {
      glassState = { ...glassState, blur: 24, opacity: 0.65, saturation: 1.35, edge: 0.65 };
    } else {
      glassState = {
        ...glassState,
        blur: GLASS_DEFAULTS.blur,
        opacity: GLASS_DEFAULTS.opacity,
        saturation: GLASS_DEFAULTS.saturation,
        edge: GLASS_DEFAULTS.edge,
        tint: GLASS_DEFAULTS.tint
      };
    }
    syncGlassDom();
    saveGlassSettings();
  }

  function saveMyFavoriteGlass() {
    try {
      localStorage.setItem(GLASS_FAV_KEY, JSON.stringify(glassState));
      localStorage.setItem(GLASS_STORAGE_KEY, JSON.stringify(glassState));
    } catch (e) {}
    syncGlassDom();
    const statusEl = document.getElementById('favSavedStatus');
    if (statusEl) {
      statusEl.textContent = '✓ บันทึกสไตล์ที่ชอบไว้ประจำเครื่องนี้เรียบร้อยแล้ว!';
      statusEl.classList.remove('hidden');
    }
    showToast('บันทึกสไตล์กระจกและขนาดตัวอักษรที่ชอบไว้ประจำเครื่องนี้เรียบร้อยแล้วครับ!', 'success');
  }

  function applyFavoriteGlass() {
    try {
      const raw = localStorage.getItem(GLASS_FAV_KEY);
      if (!raw) {
        saveMyFavoriteGlass();
        return;
      }
      const parsed = JSON.parse(raw);
      glassState = { ...GLASS_DEFAULTS, ...parsed };
      glassState.fontScale = clampFontScale(glassState.fontScale);
      syncGlassDom();
      saveGlassSettings();
      showToast('เรียกใช้สไตล์ที่บันทึกไว้ประจำเครื่องนี้แล้วครับ', 'info');
    } catch (e) {}
  }

  function resetDefaultGlass() {
    glassState = { ...GLASS_DEFAULTS };
    syncGlassDom();
    saveGlassSettings();
    const statusEl = document.getElementById('favSavedStatus');
    if (statusEl) statusEl.classList.add('hidden');
    showToast('รีเซ็ตกลับค่าเริ่มต้นของระบบเรียบร้อยแล้วครับ', 'info');
  }

  function toggleWorkspaceTheme() {
    glassState.theme = glassState.theme === 'dark' ? 'light' : 'dark';
    syncGlassDom();
    saveGlassSettings();
  }

  function toggleGlassPanel(forceState) {
    const panel = document.getElementById('gwMaterialPanel');
    const notif = document.getElementById('gwNotificationsPanel');
    if (notif) notif.classList.add('hidden');
    if (!panel) return;
    const nextOpen = typeof forceState === 'boolean' ? forceState : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !nextOpen);
  }

  function toggleNotificationsPanel(forceState) {
    const notif = document.getElementById('gwNotificationsPanel');
    const panel = document.getElementById('gwMaterialPanel');
    if (panel) panel.classList.add('hidden');
    if (!notif) return;
    const nextOpen = typeof forceState === 'boolean' ? forceState : notif.classList.contains('hidden');
    if (nextOpen) renderNotificationsPopover();
    notif.classList.toggle('hidden', !nextOpen);
  }

  function renderNotificationsPopover() {
    const box = document.getElementById('gwNotificationsList');
    if (!box) return;
    const examCe = normalizeIsoDateBEtoCE(STATE.config && STATE.config.EXAM_DATE_CE ? STATE.config.EXAM_DATE_CE : '2027-01-30');
    const daysLeft = Math.max(0, Math.ceil((new Date(examCe + 'T08:30:00') - new Date()) / 86400000));
    const subs = STATE.cachedSubmissions || [];
    const validSubs = subs.filter(s => s.reviewStatus !== 'ส่งแก้');
    const uniqueStrands = new Set(validSubs.map(s => `${s.subjectCode}_${s.strandNo}`)).size;
    const approvedStrands = new Set(subs.filter(s => s.reviewStatus === 'ผ่านพร้อมรวมเล่ม').map(s => `${s.subjectCode}_${s.strandNo}`)).size;
    const pendingTeachers = (STATE.teachers || []).filter(t => t.status !== 'APPROVED').length;
    const hasDrive = !!(STATE.config && STATE.config.DRIVE_ROOT_FOLDER_ID);

    const cards = [
      `<div class="gw-subcard py-2 px-3">
        <div class="font-bold">กำหนดสอบ O-NET ป.6 จริง (30 ม.ค. 2570)</div>
        <div class="gw-tabular" style="color: var(--gw-accent);">คงเหลือเวลาอีก ${daysLeft} วันก่อนวันสอบจริง</div>
      </div>`,
      `<div class="gw-subcard py-2 px-3">
        <div class="font-bold">ความคืบหน้าคลังเอกสารติว 15 สาระ</div>
        <div class="gw-tabular" style="color: var(--gw-muted);">ส่งเข้าแล้ว ${uniqueStrands}/15 สาระ | ผ่านพร้อมสอน ${approvedStrands} สาระ</div>
      </div>`
    ];
    if (STATE.currentTeacher && STATE.currentTeacher.role === 'SUPER_ADMIN' && pendingTeachers > 0) {
      cards.push(`<div class="gw-alert-warn py-2 px-3">
        <div class="font-bold">มีบัญชีครูรออนุมัติสิทธิ์ ${pendingTeachers} รายการ</div>
        <div>สามารถตรวจสอบและกดอนุมัติได้ที่แท็บ 5. ผู้ดูแลกลุ่มฯ</div>
      </div>`);
    }
    cards.push(`<div class="gw-subcard py-2 px-3">
      <div class="font-bold" style="color: var(--gw-accent);">${hasDrive ? '✓ เชื่อมต่อ Google Drive แล้ว' : 'สถานะ Google Drive'}</div>
      <div style="color: var(--gw-muted);">โฟลเดอร์รับงาน wkha@saraburi2.go.th (ครบ 4 วิชา)</div>
    </div>`);
    box.innerHTML = cards.join('');
  }

  let _modalConfirmHandler = null;
  function openCustomModal(opts) {
    const o = opts || {};
    const modal = document.getElementById('customActionModal');
    const titleEl = document.getElementById('customModalTitle');
    const subEl = document.getElementById('customModalSubtitle');
    const bodyEl = document.getElementById('customModalBody');
    const confirmBtn = document.getElementById('customModalConfirmBtn');
    const cancelBtn = document.getElementById('customModalCancelBtn');
    if (!modal || !titleEl || !bodyEl || !confirmBtn) return;

    titleEl.textContent = o.title || 'ยืนยันการดำเนินการ';
    if (subEl) {
      subEl.textContent = o.subtitle || '';
      subEl.classList.toggle('hidden', !o.subtitle);
    }
    bodyEl.innerHTML = o.bodyHtml || '';
    confirmBtn.textContent = o.confirmText || 'ยืนยัน';
    if (cancelBtn) {
      cancelBtn.textContent = o.cancelText || 'ยกเลิก';
      cancelBtn.classList.toggle('hidden', !!o.hideCancel);
    }
    confirmBtn.className = o.danger
      ? 'px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer'
      : 'gw-btn-primary text-xs';

    _modalConfirmHandler = typeof o.onConfirm === 'function' ? o.onConfirm : null;
    confirmBtn.disabled = false;
    if (cancelBtn) cancelBtn.disabled = false;
    confirmBtn.onclick = async () => {
      if (!_modalConfirmHandler) { closeCustomModal(); return; }
      if (confirmBtn.disabled) return;
      const prevTxt = confirmBtn.textContent;
      confirmBtn.disabled = true;
      if (cancelBtn) cancelBtn.disabled = true;
      confirmBtn.textContent = '⏳ กำลังดำเนินการ...';
      try {
        const keepOpen = await _modalConfirmHandler(modal);
        if (keepOpen !== false) closeCustomModal();
      } catch (err) {
        showToast('เกิดข้อผิดพลาด: ' + (err && err.message ? err.message : String(err)), 'error');
      } finally {
        confirmBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
        if (confirmBtn.textContent === '⏳ กำลังดำเนินการ...') confirmBtn.textContent = prevTxt;
      }
    };
    modal.classList.remove('hidden');
    refreshIcons();
    const firstInput = modal.querySelector('input, select, textarea');
    setTimeout(() => { if (firstInput) firstInput.focus(); else confirmBtn.focus(); }, 30);
  }

  function closeCustomModal() {
    const modal = document.getElementById('customActionModal');
    if (modal) modal.classList.add('hidden');
    _modalConfirmHandler = null;
  }

  function copyDeveloperPhone(phone) {
    const num = String(phone || '0861314054');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(num).then(
        () => showToast(`คัดลอกเบอร์ติดต่อ ${num} เรียบร้อยแล้ว`, 'success'),
        () => showToast(`เบอร์ติดต่อผู้พัฒนาระบบ: ${num}`, 'info')
      );
    } else {
      showToast(`เบอร์ติดต่อผู้พัฒนาระบบ: ${num}`, 'info');
    }
  }

  function openDeveloperAboutModal() {
    openCustomModal({
      title: 'ผู้พัฒนาระบบ / เกี่ยวกับระบบ',
      subtitle: 'โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET) ชั้น ป.6 ปีการศึกษา 2569',
      hideCancel: true,
      confirmText: 'ปิดหน้าต่าง',
      bodyHtml: `
        <div class="gw-subcard p-3.5 space-y-2.5">
          <div class="flex items-start gap-3">
            <span class="gw-profile-avatar shrink-0">
              <i data-lucide="user-check" class="w-5 h-5"></i>
            </span>
            <div class="space-y-0.5">
              <div class="text-sm font-bold" style="color: var(--gw-ink);">นายเกียรติศักดิ์ กรุณา</div>
              <div class="text-xs font-semibold" style="color: var(--gw-accent);">ผู้คิดค้น ออกแบบ และพัฒนาระบบ | โรงเรียนวัดคลองห้า</div>
              <div class="text-xs" style="color: var(--gw-muted);">กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 (8 โรงเรียน)</div>
            </div>
          </div>
          <div class="pt-2 border-t text-xs space-y-1 leading-relaxed" style="border-color: var(--gw-line); color: var(--gw-ink);">
            <div><span class="font-bold">ขอบข่ายระบบ:</span> พัฒนาขึ้นเพื่อเป็นระบบกลางร่วมกันของทั้ง 8 โรงเรียน สำหรับให้นักเรียน ป.6 ติวและฝึกทำข้อสอบออนไลน์ คณะกรรมการส่งตรวจต้นฉบับ (.docx) ครูผู้สอนติดตามคลังติว และครูวิชาการตรวจกระดาษคำตอบและวิเคราะห์ผล Pre / Post Test ครบ 4 วิชา 108 ตัวชี้วัด สทศ. 2569</div>
          </div>
        </div>
        <div class="gw-subcard p-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div class="text-xs font-bold" style="color: var(--gw-ink);">ช่องทางติดต่อแจ้งปัญหาการใช้งาน / รีเซ็ตรหัสผ่าน</div>
            <div class="text-sm font-bold mt-0.5 tabular-nums" style="color: var(--gw-accent);">โทร. 086-131-4054</div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="copyDeveloperPhone('0861314054')" class="gw-btn-soft text-xs inline-flex items-center gap-1.5">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>คัดลอกเบอร์</span>
            </button>
            <a href="tel:0861314054" class="gw-btn-primary text-xs inline-flex items-center gap-1.5 no-underline">
              <i data-lucide="phone" class="w-3.5 h-3.5"></i>
              <span>โทรออก</span>
            </a>
          </div>
        </div>
      `
    });
  }

  function getIndicatorDesc(code) {
    const row = (STATE.blueprint || []).find(r => String(r.indicatorCode || '').trim() === String(code || '').trim());
    return row ? String(row.indicatorDesc || '').trim() : '';
  }

  let _countdownTimer = null;
  let _countdownTargetIso = '2027-01-30';

  function addCalendarMonthsClamped(baseDate, monthsToAdd) {
    const d = new Date(baseDate.getTime());
    const origDay = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthsToAdd);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(origDay, maxDay));
    return d;
  }

  function computeDetailedCountdown(now, target) {
    if (!(now instanceof Date) || !(target instanceof Date) || now.getTime() >= target.getTime()) {
      return { months: 0, weeks: 0, days: 0, hours: 0, minutes: 0, seconds: 0, totalDays: 0 };
    }
    let months = 0;
    while (months < 120) {
      const nextAnchor = addCalendarMonthsClamped(now, months + 1);
      if (nextAnchor.getTime() <= target.getTime()) months++;
      else break;
    }
    const anchor = addCalendarMonthsClamped(now, months);
    const remSec = Math.max(0, Math.floor((target.getTime() - anchor.getTime()) / 1000));
    const remDaysTotal = Math.floor(remSec / 86400);
    const weeks = Math.floor(remDaysTotal / 7);
    const days = remDaysTotal % 7;
    const hours = Math.floor((remSec % 86400) / 3600);
    const minutes = Math.floor((remSec % 3600) / 60);
    const seconds = remSec % 60;
    const totalDays = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 86400000));
    return { months, weeks, days, hours, minutes, seconds, totalDays };
  }

  function renderCountdownTick() {
    const target = new Date(_countdownTargetIso + 'T08:30:00+07:00');
    const now = new Date();
    const cd = computeDetailedCountdown(now, target);
    const pad2 = (n) => String(n).padStart(2, '0');

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el && el.textContent !== val) el.textContent = val;
    };

    setTxt('cdMonths', pad2(cd.months));
    setTxt('cdWeeks', pad2(cd.weeks));
    setTxt('cdDays', pad2(cd.days));
    setTxt('cdHours', pad2(cd.hours));
    setTxt('cdMinutes', pad2(cd.minutes));

    const secEl = document.getElementById('cdSeconds');
    const secStr = pad2(cd.seconds);
    if (secEl && secEl.textContent !== secStr) {
      secEl.textContent = secStr;
      secEl.classList.remove('gw-sec-tick');
      void secEl.offsetWidth;
      secEl.classList.add('gw-sec-tick');
    }

    setTxt('heroDaysLeft', String(cd.totalDays));
    const badgeLbl = document.getElementById('gwCountdownLabel');
    if (badgeLbl) {
      badgeLbl.textContent = `อีก ${cd.totalDays} วัน (${pad2(cd.hours)}:${pad2(cd.minutes)}:${secStr}) | ครบ 4 วิชา 108 ตัวชี้วัด`;
    }
  }

  function updateExamCountdown(examDateIso) {
    _countdownTargetIso = normalizeIsoDateBEtoCE(examDateIso || '2027-01-30');
    renderCountdownTick();
    if (!_countdownTimer) {
      _countdownTimer = setInterval(renderCountdownTick, 1000);
    }
  }

  const DEFAULT_GAS_API_URL = 'https://script.google.com/macros/s/AKfycbwG-eaNeRsZ9wmCWvcGfKNpzxHgUFJPckdbfNL3b7MamTFjrWexwkCFYR_ApLfqGtQG/exec';
  const BOOTSTRAP_SWR_KEY = 'onet2569_bootstrap_swr_v1';

  async function callGasViaFetch_(fnName, payload, hasPayload) {
    const apiUrl = String(window.ONET_GAS_API_URL || DEFAULT_GAS_API_URL || '').trim();
    if (!apiUrl) {
      throw new Error('ยังไม่ได้กำหนดลิงก์เชื่อมต่อหลังบ้าน (ONET_GAS_API_URL)');
    }
    let resp;
    if (fnName === 'apiGetBootstrapData' && !hasPayload) {
      const sep = apiUrl.includes('?') ? '&' : '?';
      resp = await fetch(apiUrl + sep + 'apiAction=apiGetBootstrapData&_ts=' + Date.now(), {
        method: 'GET',
        mode: 'cors',
        redirect: 'follow',
        cache: 'no-store'
      });
    } else {
      resp = await fetch(apiUrl, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: fnName,
          payload: hasPayload ? payload : null,
          hasPayload: Boolean(hasPayload)
        })
      });
    }
    const rawText = await resp.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch (_) {
      throw new Error('ระบบหลังบ้านกำลังรอกดอัปเดตเวอร์ชัน (Deploy -> New version ใน Google Apps Script 1 ครั้ง)');
    }
    if (parsed && parsed.__rpcEnvelope === 1) {
      if (!parsed.ok) throw new Error(parsed.error || 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์');
      return parsed.result;
    }
    return parsed;
  }

  const GAS_READ_CACHE_TTL_MS = {
    apiGetSchoolAnalytics: 90000,
    apiGetGradingSheetInit: 90000,
    apiListStudentsBySchool: 120000,
    apiGetSubmissions: 60000,
    apiGetExamIocData: 60000,
    apiGetSuperAdminDashboard: 45000,
    apiListPracticeItems: 120000,
    apiGetStudentPortalData: 60000
  };
  const GAS_READ_CACHE_ = new Map();
  const GAS_INFLIGHT_ = new Map();

  function clearGasReadCache_(prefix = '') {
    if (!prefix) {
      GAS_READ_CACHE_.clear();
      return;
    }
    for (const k of GAS_READ_CACHE_.keys()) {
      if (k.startsWith(prefix)) GAS_READ_CACHE_.delete(k);
    }
  }

  function makeGasCacheKey_(fnName, payload) {
    if (!payload || typeof payload !== 'object') return fnName + '::';
    const clean = {};
    Object.keys(payload).sort().forEach(k => {
      if (k === 'authToken' || k === '_ts') return;
      clean[k] = payload[k];
    });
    return fnName + '::' + JSON.stringify(clean);
  }

  function callGas(fnName, payload) {
    const hasPayload = arguments.length >= 2 && payload !== undefined;
    const ttl = GAS_READ_CACHE_TTL_MS[fnName] || 0;
    const isReadCacheable = ttl > 0 && !(payload && payload._bypassCache);
    const cacheKey = isReadCacheable ? makeGasCacheKey_(fnName, payload) : '';

    /* Automatically clear read cache on any write/mutation API so data is never stale */
    if (!ttl && fnName !== 'apiGetBootstrapData' && !/^api(?:Get|List)/.test(fnName)) {
      GAS_READ_CACHE_.clear();
    }

    if (isReadCacheable) {
      const hit = GAS_READ_CACHE_.get(cacheKey);
      if (hit && (Date.now() - hit.ts) < ttl) {
        return Promise.resolve(hit.data);
      }
      if (GAS_INFLIGHT_.has(cacheKey)) {
        return GAS_INFLIGHT_.get(cacheKey);
      }
    }

    const execPromise = (typeof google !== 'undefined' && google.script && google.script.run)
      ? new Promise((resolve, reject) => {
          const runner = google.script.run
            .withSuccessHandler(res => resolve(res))
            .withFailureHandler(err => reject(err));
          if (!hasPayload) runner[fnName]();
          else runner[fnName](payload);
        })
      : callGasViaFetch_(fnName, payload, hasPayload);

    if (!isReadCacheable) return execPromise;

    const tracked = execPromise.then(res => {
      GAS_INFLIGHT_.delete(cacheKey);
      if (res && res.ok !== false) {
        GAS_READ_CACHE_.set(cacheKey, { ts: Date.now(), data: res });
      }
      return res;
    }).catch(err => {
      GAS_INFLIGHT_.delete(cacheKey);
      throw err;
    });
    GAS_INFLIGHT_.set(cacheKey, tracked);
    return tracked;
  }

  let _toastTimer = null;
  function showToast(msg, type = 'info') {
    const el = document.getElementById('statusToast');
    if (!el) return;
    el.className = 'gw-toast ';
    if (type === 'error') el.style.background = '#be123c', el.style.color = '#ffffff';
    else if (type === 'success') el.style.background = '#15803d', el.style.color = '#ffffff';
    else el.style.background = '', el.style.color = '';
    el.textContent = msg;
    el.classList.remove('hidden');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => el.classList.add('hidden'), 6000);
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function hasFiniteNumber(val) {
    if (val === null || val === undefined || val === '' || typeof val === 'boolean') return false;
    const n = Number(val);
    return Number.isFinite(n);
  }

  function fmtFixed(val, digits = 2, fallback = '-') {
    return hasFiniteNumber(val) ? Number(val).toFixed(digits) : fallback;
  }

  async function withButtonBusy(btnOrId, busyLabel, fn) {
    const btn = typeof btnOrId === 'string' ? document.getElementById(btnOrId) : btnOrId;
    if (!btn) return fn();
    if (btn.dataset.gwBusy === '1') return;
    const origHtml = btn.innerHTML;
    const origDisabled = btn.disabled;
    btn.dataset.gwBusy = '1';
    btn.disabled = true;
    btn.classList.add('gw-btn-busy');
    btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = `<span class="gw-spin-ring" aria-hidden="true"></span><span>${escHtml(busyLabel || 'กำลังดำเนินการ...')}</span>`;
    try {
      return await fn();
    } finally {
      btn.dataset.gwBusy = '';
      btn.disabled = origDisabled;
      btn.classList.remove('gw-btn-busy');
      btn.removeAttribute('aria-busy');
      btn.innerHTML = origHtml;
      refreshIcons();
    }
  }

  /* ========================================================================
   * 2. THAI DATE BE/CE AUTO-CONVERSION & TRUE THAI DISTRIBUTED JUSTIFICATION
   * ======================================================================== */
  function normalizeIsoDateBEtoCE(rawDate) {
    const s = String(rawDate ?? '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return s;
    let y = parseInt(m[1], 10);
    while (y >= 2400) y -= 543;
    return `${String(y).padStart(4, '0')}-${m[2]}-${m[3]}`;
  }

  function formatThaiDateFull(rawDate) {
    if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
      let y = rawDate.getFullYear();
      while (y >= 2400) y -= 543;
      return `${rawDate.getDate()} ${THAI_MONTHS[rawDate.getMonth()]} พ.ศ. ${y + 543}`;
    }
    const iso = normalizeIsoDateBEtoCE(rawDate);
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) {
      const parsed = rawDate ? new Date(String(rawDate)) : null;
      if (parsed && !isNaN(parsed.getTime())) {
        let py = parsed.getFullYear();
        while (py >= 2400) py -= 543;
        return `${parsed.getDate()} ${THAI_MONTHS[parsed.getMonth()]} พ.ศ. ${py + 543}`;
      }
      return String(rawDate ?? '');
    }
    const ceYear = parseInt(m[1], 10);
    const mIdx = parseInt(m[2], 10) - 1;
    const day = parseInt(m[3], 10);
    if (mIdx < 0 || mIdx > 11) return iso;
    return `${day} ${THAI_MONTHS[mIdx]} พ.ศ. ${ceYear + 543}`;
  }

  let _thaiWordSegmenter = null;
  let _thaiGraphemeSegmenter = null;

  function splitThaiOrthoClusters(word) {
    if (!_thaiGraphemeSegmenter && typeof Intl !== 'undefined' && Intl.Segmenter) {
      _thaiGraphemeSegmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });
    }
    if (!_thaiGraphemeSegmenter) return [word];
    const gs = Array.from(_thaiGraphemeSegmenter.segment(word)).map(x => x.segment);
    const out = [];
    for (let i = 0; i < gs.length; i++) {
      const c = gs[i];
      if (/^[\u0E40-\u0E44]$/.test(c) && i + 1 < gs.length) out.push(c + gs[++i]);
      else if (out.length > 0 && /^[\u0E30\u0E32\u0E33\u0E45\u0E46]$/.test(c)) out[out.length - 1] += c;
      else out.push(c);
    }
    return out;
  }

  function thaiDistributeHtml(rawText) {
    if (!rawText) return '';
    const text = escHtml(rawText)
      .replace(/([\u0E00-\u0E7F])([A-Za-z])/g, '$1 $2')
      .replace(/([A-Za-z])([\u0E00-\u0E7F])/g, '$1 $2')
      .replace(/[ \t]{2,}/g, ' ');
    if (!_thaiWordSegmenter && typeof Intl !== 'undefined' && Intl.Segmenter) {
      _thaiWordSegmenter = new Intl.Segmenter('th', { granularity: 'word' });
    }
    if (!_thaiWordSegmenter) return text;
    const tokens = Array.from(_thaiWordSegmenter.segment(text)).map(s => s.segment);
    const thaiRegex = /[\u0E00-\u0E7F]/;
    let html = '';
    for (let i = 0; i < tokens.length; i++) {
      const curr = tokens[i];
      const next = i + 1 < tokens.length ? tokens[i + 1] : '';
      if (/^\s+$/.test(curr)) html += ' ';
      else if (thaiRegex.test(curr)) {
        const clusters = splitThaiOrthoClusters(curr);
        html += '<span class="th-word">' + clusters.join('<span class="th-cj"> </span>') + '</span>';
        if (thaiRegex.test(next)) html += '<span class="th-wj"> </span>';
      } else html += curr;
    }
    return html;
  }

  /* ========================================================================
   * 3. CLIENT-SIDE .DOCX XML EXTRACTOR & VALIDATOR (JSZIP + NATIVE FALLBACK)
   * ======================================================================== */
  function validateDocxXmlContent(documentXml = '', stylesXml = '', expectedIndicators = [], options = {}) {
    const docCategory = String((options && options.docCategory) || 'TUTORING_STRAND').toUpperCase();
    const targetAudience = String((options && options.targetAudience) || 'COMBINED').toUpperCase();

    const extractFonts = (xmlStr) => {
      const list = [];
      const rx = /w:(?:ascii|hAnsi|cs)=["']([^"']+)["']/g;
      let match;
      while ((match = rx.exec(String(xmlStr || ''))) !== null) {
        const f = match[1].trim();
        if (f && !list.includes(f)) list.push(f);
      }
      return list;
    };

    const docFonts = extractFonts(documentXml);
    const styleFonts = extractFonts(stylesXml);
    const fontMatches = docFonts.length > 0 ? docFonts : styleFonts;
    const hasSarabunFont = fontMatches.some(f => f.toLowerCase() === 'th sarabunpsk');
    const otherFonts = fontMatches.filter(f => f.toLowerCase() !== 'th sarabunpsk');

    const plainText = String(documentXml || '')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:tab\s*\/>/g, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/[ \t]+/g, ' ')
      .trim();
    const compactText = plainText.replace(/\s+/g, '');

    const missingIndicators = [];
    const skipIndicatorCheck = docCategory === 'PREPOST_EXAM' && targetAudience === 'STUDENT';
    if (!skipIndicatorCheck) {
      for (const ind of expectedIndicators) {
        const compactInd = String(ind).replace(/\s+/g, '');
        if (compactInd && !compactText.includes(compactInd)) missingIndicators.push(ind);
      }
    }

    let hasAnswerLeak = false;
    const answerLeakSnippets = [];
    if (targetAudience === 'STUDENT') {
      const leakRegex = /เฉลย|ตารางคำตอบ|ตารางสรุปเฉลย|ผังเฉลย|แนวคำตอบ|คำตอบที่ถูก\s*[:คือ=]|(?:^|[\s:])ตอบ\s*ข้อ\s*[1-4๑-๔ก-ง](?![0-9๑-๙.])|ฉบับครู|ลับเฉพาะครู/g;
      let m;
      while ((m = leakRegex.exec(plainText)) !== null) {
        hasAnswerLeak = true;
        if (answerLeakSnippets.length < 3) {
          const start = Math.max(0, m.index - 15);
          const end = Math.min(plainText.length, m.index + m[0].length + 25);
          answerLeakSnippets.push(plainText.slice(start, end).replace(/\s+/g, ' ').trim());
        }
      }
    }

    const missingSections = [];
    if (docCategory === 'PREPOST_EXAM') {
      if (targetAudience === 'STUDENT') {
        if (!/ข้อสอบ|แบบทดสอบ|คำชี้แจง/.test(plainText)) {
          missingSections.push('หัวข้อแบบทดสอบ / คำชี้แจงสำหรับนักเรียน');
        }
        if (!/คำสั่ง|คำชี้แจง|จงเลือก|จงตอบ|ข้อ\s*[\d๑-๙]+/.test(plainText)) {
          missingSections.push('ตัวข้อสอบรายข้อสำหรับนักเรียน');
        }
      } else if (targetAudience === 'TEACHER') {
        if (!/ฉบับครู|สำหรับครู|ลับเฉพาะครู|คู่มือครู/.test(plainText)) {
          missingSections.push('ป้ายระบุฉบับครู (ลับเฉพาะครูผู้สอน)');
        }
        if (!/ผังข้อสอบ|ตารางสรุปเฉลย|ตารางเฉลย|ตารางวิเคราะห์/.test(plainText)) {
          missingSections.push('ตารางผังข้อสอบ / สรุปเฉลยรายข้อ');
        }
        if (!/เฉลย/.test(plainText)) {
          missingSections.push('ส่วนที่ 2: เฉลยและวิธีคิดละเอียดรายข้อ');
        }
        if (!/วิธีคิด|คำอธิบาย|เหตุผล|แนวคิด|เกณฑ์การให้คะแนน/.test(plainText)) {
          missingSections.push('คำอธิบายเหตุผล / วิธีคิดละเอียดรายข้อ');
        }
      } else {
        if (!/ข้อสอบ|แบบทดสอบ/.test(plainText)) missingSections.push('ส่วนที่ 1: ตัวข้อสอบคู่ขนาน Pre-Post');
        if (!/เฉลย/.test(plainText)) missingSections.push('ส่วนที่ 2: เฉลยและวิธีคิดละเอียด');
      }
    } else {
      if (targetAudience === 'STUDENT') {
        if (!/สรุปความรู้|สรุปเนื้อหา|ใบความรู้/.test(plainText)) {
          missingSections.push('1. สรุปความรู้รายตัวชี้วัด (พร้อมพื้นที่ใส่รูป/อินโฟกราฟิก)');
        }
        if (!/ข้อสอบ|แบบฝึก|ใบงาน/.test(plainText)) {
          missingSections.push('2. แบบฝึกย่อยรายตัวชี้วัด (2–5 ข้อ)');
        }
      } else if (targetAudience === 'TEACHER') {
        if (!/ฉบับครู|สำหรับครู|จุดเน้นการสอน|คู่มือครู|แนวการสอน|ติวต่อ/.test(plainText)) {
          missingSections.push('ป้ายระบุฉบับครูผู้สอน');
        }
        if (!/สรุปความรู้|สรุปเนื้อหา|ใบความรู้/.test(plainText)) {
          missingSections.push('1. สรุปความรู้รายตัวชี้วัด (พร้อมพื้นที่ใส่รูป/อินโฟกราฟิก)');
        }
        if (!/ข้อสอบ|แบบฝึก|ใบงาน/.test(plainText)) {
          missingSections.push('2. แบบฝึกย่อยรายตัวชี้วัด (2–5 ข้อ)');
        }
        if (!/เฉลย/.test(plainText)) {
          missingSections.push('เฉลยรายข้อใต้แบบฝึกย่อย');
        }
        if (!/วิธีคิด|คำอธิบาย|เหตุผล|แนวคิด/.test(plainText)) {
          missingSections.push('วิธีคิดและคำอธิบายอย่างละเอียดเพื่อให้ครูผู้สอนนำไปติวต่อ');
        }
      } else {
        if (!/สรุปความรู้|สรุปเนื้อหา/.test(plainText)) missingSections.push('1. สรุปความรู้รายตัวชี้วัด');
        if (!/ข้อสอบ|แบบฝึก/.test(plainText)) missingSections.push('2. แบบฝึกย่อยรายตัวชี้วัด');
        if (!/เฉลย/.test(plainText)) missingSections.push('เฉลยและวิธีคิดละเอียดรายข้อ');
      }
    }

    /* Anti-Shift Layout Guard checks (Page size A4, Floating Anchors, Floating TextBoxes) */
    const layoutWarnings = [];
    let isA4Page = true;
    const pgSzMatch = String(documentXml || '').match(/<w:pgSz[^>]*w:w=["'](\d+)["'][^>]*w:h=["'](\d+)["']/);
    if (pgSzMatch) {
      const w = parseInt(pgSzMatch[1], 10);
      const h = parseInt(pgSzMatch[2], 10);
      if (Math.abs(w - 11906) > 220 || Math.abs(h - 16838) > 250) {
        isA4Page = false;
        layoutWarnings.push('ขนาดหน้ากระดาษไม่ใช่ A4 มาตรฐาน (อาจตั้งเป็น Letter ทำให้ตัดหน้าเพี้ยน)');
      }
    }
    const floatingCount = (String(documentXml || '').match(/<wp:anchor\b/g) || []).length;
    if (floatingCount > 0) {
      layoutWarnings.push(`พบรูปภาพ/วัตถุแบบลอย (Floating) ${floatingCount} จุด เสี่ยงเคลื่อนเมื่อรวมเล่ม (แนะนำตั้งเป็น "บรรทัดเดียวกับข้อความ / In Line with Text" หรือวางในตาราง)`);
    }
    const textBoxCount = (String(documentXml || '').match(/<w:txbxContent\b/g) || []).length;
    if (textBoxCount > 0) {
      layoutWarnings.push(`พบกล่องข้อความลอย (TextBox) ${textBoxCount} จุด แนะนำใช้ตารางล็อกช่องแทนเพื่อไม่ให้ขยับ`);
    }

    const passed = hasSarabunFont && otherFonts.length === 0 && missingIndicators.length === 0 && missingSections.length === 0 && !hasAnswerLeak;
    return { passed, docCategory, targetAudience, hasSarabunFont, otherFonts, missingIndicators, missingSections, hasAnswerLeak, answerLeakSnippets, isA4Page, floatingCount, textBoxCount, layoutWarnings };
  }

  const REPORT_DOCX_SKELETON_B64 = [
    'UEsDBBQAAAAIAAlBb13UmUC5EAEAACIFAAAcAAAAd29yZC9fcmVscy9kb2N1bWVudC54bWwucmVs',
    'c7WUy07DMBBFfyXynjgJUAqq2w1C6haFD3DtyUPED9lTRP8ei7RNiiqLhbuca_veo9GMV5tvNWRf',
    '4HxvNCNlXpAMtDCy1y0jH_Xb3ZJs1qt3GDiGG77rrc_CE-0Z6RDtC6VedKC4z40FHU4a4xTHULqW',
    'Wi4-eQu0KooFdXMPcumZbSUjbitLktUHC__xNk3TC3g1Yq9A45UI6vEwgA-O3LWAjIx1HnwIvR5f',
    'pYzXe7UDF_o4EZylGMR9SojGGNQG5204SzGIh5QQoOUfhpMSQ3hMOguAGPo-n4ajEkNYpETogEtw',
    'E8BYl7H8p9vnV7H8Zcp8DG9hiv8tRzHag-e066Cx5rsB5utwlE4Q9OKzW_8AUEsDBBQAAAAIAAlB',
    'b12wLL33NwEAAIMCAAARAAAAZG9jUHJvcHMvY29yZS54bWylkl1vwiAUhv9Kw31LqR8xpMVkW7ya',
    'yZJptuyOwFHJCiXArP770apVM-92Ce_Dk_ectpwfdJ3swXnVmAqRLEcJGNFIZbYVWq8W6QwlPnAj',
    'ed0YqNARPJqzUlgqGgdvrrHgggKfRI_xVNgK7UKwFGMvdqC5zyJhYrhpnOYhHt0WWy6--RZwkedT',
    'rCFwyQPHnTC1gxGdlVIMSvvj6l4gBYYaNJjgMckIvrIBnPYPH_TJDalVOFp4iF7CgT54NYBt22bt',
    'qEdjf4I_l6_v_aipMt2mBCBWSkGFAx4ax9YmNVyDLPHNZbfAmvuwjJveKJBPxxvub9bhDvaq-0qM',
    '9MRwLM9Dn9wgk1iWnka7JB-j55fVArEiL6YpISkZr8iYkgmdjLNZkX911e4cV6k-l_iX9SJhffP7',
    'H4f9AlBLAwQUAAAACAAJQW9dH6OSluYAAADOAgAACwAAAF9yZWxzLy5yZWxzrZLPSgMxEIdfJcy9',
    'O9tWRKRpL1LoTaQ-QEhmd4PNHyZTrW9vKIpW6tpDj5n85ss3QxarQ9ipV-LiU9QwbVpQFG1yPvYa',
    'nrfryR2slosn2hmpiTL4XFRtiUXDIJLvEYsdKJjSpEyx3nSJg5F65B6zsS-mJ5y17S3yTwacMtXG',
    'aeCNm4Lavme6hJ26zlt6SHYfKMqZJ34lKtlwT6LhLbFD91luKhbwvM3scpu_J8VAYpwRgzYxTTLX',
    'bhZP5VuoujzWcjkmxoTm11wPHYSiIzeuZHIeM7q5ppHdF0nhnxUdM19KePIxlx9QSwMEFAAAAAgA',
    'CUFvXdJ3_LdtAAAAewAAABsAAAB3b3JkL19yZWxzL2hlYWRlcjEueG1sLnJlbHNNjEEOAiEMRa9C',
    'uneKLowxw8xuDmD0AA1WIA6FUGI8vixd_rz3_rx-824-3DQVcXCcLBgWX55JgoPHfTtcYF3mG-_U',
    'h6ExVTUjEXUQe69XRPWRM-lUKssgr9Iy9TFbwEr-TYHxZO0Z2_8H4PIDUEsDBBQAAAAIAAlBb13S',
    'd_y3bQAAAHsAAAAbAAAAd29yZC9fcmVscy9oZWFkZXIyLnhtbC5yZWxzTYxBDgIhDEWvQrp3ii6M',
    'McPMbg5g9AANViAOhVBiPL4sXf689_68fvNuPtw0FXFwnCwYFl-eSYKDx307XGBd5hvv1IehMVU1',
    'IxF1EHuvV0T1kTPpVCrLIK_SMvUxW8BK_k2B8WTtGdv_B-DyA1BLAwQUAAAACAAJQW9d-179skkC',
    'AACRCwAAEAAAAHdvcmQvaGVhZGVyMS54bWzdlt1yojAUx1-Fyb1GsHVdRu107Lbd2Rtn6j5ADAGy',
    'JR-TRNB9-g3IhyttB_DOGxKSc37nf3JO0MXDgSVOSpSmgi-BO54Ah3AsAsqjJfi9fR7NwcNqkflx',
    'oBxryrWfSbwEsTHSh1DjmDCkx4xiJbQIzRgLBkUYUkxgJlQAvYk7KWZSCUy0ttw14inSoMSxNk1I',
    'wu1mKBRDxr6qCDKk3vdyZOkSGbqjCTVHy57MKoxYgr3ifokY1YJyF_8kqBwqD9Ul7snlSeA9I9wU',
    'EaEiidUguI6pbNIYSrObcQVJv0oiZQmoS-DeXVeDJ4UyOzTALvKDkxNLTsq_JrqTDhXJEbVHFwn_',
    'x6yUMER5E3jQ0ZwdrnvfD-BdAmR0XXFelNjLhkavo_3k7zWLk16sssjnqenrxLzFSNY3EB-6wcq-',
    'y3l3EMdIGXJoGG5vyD38DudtkDcAZBP03DZq2hs1g7mqFqhjL1-ArKoWqWNTX5I-SG42jOS1Sd-G',
    'kaZt0nwYqdVOmTvDNOjX49UlgdbzjKP73TXbTCVGH5kVlP_oyuKxUfnwBzuZn6JkCRSNYgPgagHr',
    'zdOjnD8LbrQ1RhpT--3YvjpvSKHdnm_efgG7jvUHi_Ej1y1jmPO42CghwmKu_1Yiph4oV9b6cg3r',
    'YkgQj6otE4-2r3mcHQ1o9XpKoZQdJsHa1sKpZ9ujtCe4I5H9tpeWN5Iq5dqoLTmYvFl8LRG2iUpF',
    'NFEpAavN48uP3Lo2u6nkP6mzJtLqMeTGSv1JtoQHTaKwuOiw-I-9-gdQSwMEFAAAAAgACUFvXScA',
    '3pD2AQAAewgAABAAAAB3b3JkL2hlYWRlcjIueG1spZbbbqMwEIZfBfk-MZA2m0Wl1apVt6u9iZTs',
    'AzjGBKv4INtAuk-_hhjIhqoCcsPgw3zzDzMGHp5OLPdKojQVPAbB0gce4VgklB9j8Gf_utiAp8eH',
    'KsoS5dmtXEeVxDHIjJERhBpnhCG9ZBQroUVqllgwKNKUYgIroRIY-oHf3EklMNHacp8RL5EGDseG',
    'NCEJt4upUAwZO1RHyJB6L-TC0iUy9EBzaj4s21-3GBGDQvHIIRadoNolOgtypvVQY-KeXV4ELhjh',
    'pokIFcmtBsF1RmWfxlyaXcxaSPlVEiXLQVeC4O62GrwoVFnTA8fIT85OLD8r_5oY-CMqUiM6jzES',
    '_o_ZKmGI8j7wrEdz8XCD-2mA8Bogj7cV56cShexp9DbaL_7esTiZxHJFvkxN3yZmlyHZnUB8Ggdz',
    'fVfz7iDOkDLk1DOCyZB7-B1uhqBwBsgmGAZD1Goyag1rVQPQyF6-AllVA9LIpr4mfZLceh4pHJK-',
    'zSOthqTNPNKgnapgjWkyrcfbQwKt5wVHTztrtpkcRn8wK6j-6MrmslW1Uc68Cm60V0VIY2rfDPs3',
    'b4cUOhR8u_sN7DzWn0xmP7gebIY1j4utEiJt7vVfu7VEeQxWIXAzz_p6DuvG5Igf2yWTLfZvdZwD',
    'TWg7tLugkw1dFrBJCTZ_E4__AFBLAwQUAAAACAAJQW9dWHnbIpIAAADkAAAAEwAAAGRvY1Byb3Bz',
    'L2N1c3RvbS54bWydzkEKwjAQheGrlNnbVBcipWk34tpFdR_SaRtoZkImLfb2RgQP4PLxw8drupdf',
    'ig2jOCYNx7KCAsny4GjS8OhvhwsUkgwNZmFCDTsKdG1zjxwwJodSZIBEw5xSqJUSO6M3UuZMuYwc',
    'vUl5xknxODqLV7arR0rqVFVnZVdJ7A_hx8HXq7f0Lzmw_byTZ7-H7Kn2DVBLAwQUAAAACAAJQW9d',
    '4vyd2pMAAADmAAAAEAAAAGRvY1Byb3BzL2FwcC54bWydzkEKwjAQheGrhOxtqguR0rQbce2iug_J',
    'tA00MyETS3t7I4IHcPn44eO1_RYWsUJiT6jlsaqlALTkPE5aPobb4SIFZ4POLISg5Q4s-669J4qQ',
    'sgcWBUDWcs45NkqxnSEYrkrGUkZKweQy06RoHL2FK9lXAMzqVNdnBVsGdOAO8QfKr9is-V_Ukf38',
    '4-ewx-Kp7g1QSwMEFAAAAAgACUFvXZyJyZHOAQAArQYAABIAAAB3b3JkL2Zvb3Rub3Rlcy54bWzV',
    'lM1O4zAQx18l8r11UgFaRU05gEDcEN19AOM4jYXtsWwnoW-_k8RNuiyqCj1xib9mfvOfmdjr23et',
    'klY4L8EUJFumJBGGQynNriB_fj8sfpHEB2ZKpsCIguyFJ7ebdZdXAMFAED5BgvF5Z3lB6hBsTqnn',
    'tdDML7XkDjxUYclBU6gqyQXtwJV0lWbpMLMOuPAew90x0zJPIk7_TwMrDB5W4DQLuHQ7qpl7a-wC',
    '6ZYF-SqVDHtkpzcHDBSkcSaPiMUkqHfJR0FxOHi4c-KOLvfAGy1MGCJSJxRqAONraec0vkvDw_oA',
    'aU8l0WpFphZkV5f14N6xDocZeI78cnTSalR-mpilZ3SkR0we50j4N-ZBiWbSzIG_VZqj4mbXXwOs',
    'PgLs7rLmPDpo7EyTl9GezNvE6i_2F1ixycep-cvEbGtm8QZqnj_tDDj2qlARtizBqif9b02On5yk',
    'y8PeooUXljkWwBHckmVBFtlgaIfPs-sHbxnHCGjAqiDwdqe9sZJ9zqurafHS9CFZE4DQzZpO7uMn',
    'zrdhr_roLVMFeYhqXkQlHL6ZIjpG42o-jvsTbpI9HdBBM529Pk2XgwnSNMMrs_2YevoTMv80g1NV',
    'OFr4zV9QSwMEFAAAAAgACUFvXdJ3_LdtAAAAewAAAB0AAAB3b3JkL19yZWxzL2Zvb3Rub3Rlcy54',
    'bWwucmVsc02MQQ4CIQxFr0K6d4oujDHDzG4OYPQADVYgDoVQYjy-LF3-vPf-vH7zbj7cNBVxcJws',
    'GBZfnkmCg8d9O1xgXeYb79SHoTFVNSMRdRB7r1dE9ZEz6VQqyyCv0jL1MVvASv5NgfFk7Rnb_wfg',
    '8gNQSwMEFAAAAAgACUFvXT9Kjo3BAQAAkgYAABEAAAB3b3JkL2VuZG5vdGVzLnhtbM2U227jIBCG',
    'X8XiPsGOutXKitOLHla9q5rdB6AYx6jAIMD25u13fAjOtlWUNje9MaeZb_6ZMaxv_mqVtMJ5CaYg',
    '2TIliTAcSml2Bfnz-2Hxk9xs1l0uTGkgCJ-gvfF5Z3lB6hBsTqnntdDML7XkDjxUYclBU6gqyQXt',
    'wJV0lWbpMLMOuPAe4bfMtMyTCaff08AKg4cVOM0CLt2OauZeG7tAumVBvkglwx7Z6fUBAwVpnMkn',
    'xCIK6l3yUdA0HDzcOXFHlzvgjRYmDBGpEwo1gPG1tHMaX6XhYX2AtKeSaLUisQXZ1WU9uHOsw2EG',
    'niO_HJ20GpWfJmbpGR3pEdHjHAn_xzwo0UyaOfCXSnNU3OzH5wCrtwC7u6w5vxw0dqbJy2iP5jWy',
    'jPgUa2rycWr-MjHbmlm8gZrnjzsDjr0oVIQtS7DqSf9bk6MXJ-nysLdo4IVljgVwBLdkWZBFNtjZ',
    '4fPk-sFbxjEAGrAqCLzcaW-sZJ_y6iounps-ImsCELpZ0-g-fqb5NuxVH71lqiD3o5hnUQmH76OY',
    '_CZbEU-n7QiLouMBHRTT6PRRqhxMkKYZHpjt27TT75_1h_pPVGCe-80_UEsDBBQAAAAIAAlBb13S',
    'd_y3bQAAAHsAAAAcAAAAd29yZC9fcmVscy9lbmRub3Rlcy54bWwucmVsc02MQQ4CIQxFr0K6d4ou',
    'jDHDzG4OYPQADVYgDoVQYjy-LF3-vPf-vH7zbj7cNBVxcJwsGBZfnkmCg8d9O1xgXeYb79SHoTFV',
    'NSMRdRB7r1dE9ZEz6VQqyyCv0jL1MVvASv5NgfFk7Rnb_wfg8gNQSwMEFAAAAAgACUFvXWPtXtYd',
    'AQAAQwMAABIAAAB3b3JkL2ZvbnRUYWJsZS54bWyd0d1uwiAUB_BXIdwrtZmNaazeLEt2vz0AArVE',
    'Dqfh4NS3H622a-KN3RUQ8v_lfGz3V3DsxwSy6Cu-WmacGa9QW3-s-PfXx2LDGUXptXToTcVvhvh-',
    't72UNfpILKU9laAq3sTYlkKQagxIWmJrfPqsMYCM6RmOAmQ4nduFQmhltAfrbLyJPMsK_mDCKwrW',
    'tVXmHdUZjI99XgTjkoieGtvSoF1e0S4YdBtQGaLUMbi7B9L6kVm9PUFgVUDCOi5TM4-KeirFV1l_',
    'A_cHrOcB-RNQKHOdZ2wehkjJqWP1PKcYHasnzv-KmQCko25mKfkwV9FlZZSNpGYqmnlFrUfuBt2M',
    'QJWfR49BHlyS0tZZWhzrYXafXHew-zLY0AIXu19QSwMEFAAAAAgACUFvXdJ3_LdtAAAAewAAAB0A',
    'AAB3b3JkL19yZWxzL2ZvbnRUYWJsZS54bWwucmVsc02MQQ4CIQxFr0K6d4oujDHDzG4OYPQADVYg',
    'DoVQYjy-LF3-vPf-vH7zbj7cNBVxcJwsGBZfnkmCg8d9O1xgXeYb79SHoTFVNSMRdRB7r1dE9ZEz',
    '6VQqyyCv0jL1MVvASv5NgfFk7Rnb_wfg8gNQSwMEFAAAAAgACUFvXdRtP2z5BQAAyh8AABUAAAB3',
    'b3JkL3RoZW1lL3RoZW1lMS54bWztWU1v20YQ_SsE742-JcuIEtj6iJvYiRErKXIcUStyrSWX2F3a',
    '0a1ITr0UKJAWPTRAbz0URQM0QINe-mMMJGjTH9EhKUu70jKxE7sIUMuAzV2-mX2cmZ19pq7ffBwy',
    '54gISXnUcSvXyq5DIo-PaeR33AfDwWcbriMVRGNgPCIdd0ake_PGddhUAQmJg9aR3ISOGygVb5ZK',
    '0sNpkNd4TCK8N-EiBIVD4ZfGAo7Ra8hK1XK5WQqBRq4TQYhO700m1CPOMHXpLpz3Gf6KlEwnPCYO',
    'vGxF3SLDjqeV9I-cyS4TzhGwjovrjPnxkDxWrsNAKrzRccvZxy3duF5aGDFVYKvZDbLP3G5uMJ5W',
    'MzvhjxaG9Xqj3txa-K_m_tdx_Va_2W8u_GUA8Dx80orFZ6varc-xGii_tPjutXq1ioHX_NfW8FuN',
    '9MfA15b4-hp-MOguY6iB8svGGr6x3d7umf4bS3xzDd8qb_XqLQOfgQJGo-kautxo1rqnT7uATDjb',
    'scLbjfqgVZ3Dl6iSVl25faSKai2EQy4GCMiSC4pGjprFZAIe4rrA6EhQZ5f6ARZeDBGXOF2ulgfl',
    'Gv5Of-rZVZZR2CSgWedTnlybSvk40hM0Vh33Nnp1NcjrV69Onrw8efL7ydOnJ09-na-9brcDka_b',
    'vf3pm3-ef-n8_duPb599a8dLHf_ml6_e_PHnu9wrg9Z3L968fPH6-6__-vmZBb4lYKTDhzQk0rlL',
    'jp37PMQHtCxARuJ8FsMAqG6xFfkSIkhtLOi-Cgz03RkwsOC2iRnHhwLbhQ14Kzk0CB8EIlHUArwT',
    'hAZwj3O2zYX1me6ka-lRSCLfvrhIdNx9gCPb2t2VLPeTGOue2lx2A2LQ3GeYcvBJRJST3uNTQixm',
    'jyg14rpHPcElnyjnEXW2gVpDMqQjZTfaoSHmZWYjiPk2YrP30NnmzOa-R45MJO4NYDaXhBlhvAWJ',
    'gtDKGEKmI3dBBTaSBzPhGQGXCjPtE8ad_phIabO5J2YG3TvYZuxp32Oz0EQKRac25C5wriN7fNoN',
    'IIytnGkU6NjP5RRLFJx9rqwkuLlD0jHmAaLCdD-kRJ1vbz_ANmQvkPROImxbgnBzP87YBIjN-ZYI',
    'jRa7Jai1OrYT3yjtXUIYHMOYEOfB5zY8j7md9O0Au8oOscXmNpi1mo4jIlErpeLGklgqjZI9ID4v',
    '4LM3W2k8M4hCEEWe707NkunjURda65V5U6OVUpFuWjuJezKEM3ndD8Aoq3Qs7fU6E9F59xjaHH6A',
    'DTm3DTb2M8dmCIzYC2YIqDJs7RZNErtJup0ys8RqNzE37TINpRXRE9LovQpoRfs0Lk_7oMJ4_cPz',
    'S9M7F690iprJqr4pwq2qmi4XY_rpi5oeJNE-wXPkStNcaZr_o6Yp2s9XSuZKyVwpmf9MySzFS0l_',
    '0ZN5CQvf-kwoYwdqxsiuzGSPxL0_HuBkNsiMFi-Z4gAv58sZOF9Adu0Irr6gKjgIIMZllEjyRXw5',
    '9-5LJ-YStZNb6D7TXkm4x8f5bKVy-moTDUAt51F7nc6jUlP5bLO1fIe3cJ-NfKkTaGROz05CW8wk',
    'UbOQaNXORqJSvigWbQuLjcq7WJS0rOD55ED6TrxRzxlhxWFVjzvuBJgkcx-nSb6MhBfF1Hz6quUp',
    '2_ULS7hBQqs6k4RWjQEeI6vTF5zydtue8aqVRmvjslJeWu8ULDJHzjFuv1oDXXkQox_8Bwovwxh9',
    'yrRvAfOjjuupebA_pM_EQqoeyCCHZbfyGIRUEeEwGmLZ66lg0ZJbpdoqf7rk2uVPL3Kl1SSTyYR4',
    'qmBmOcR7uRPr3Y8EpwOeIOmDYHzsjFgi7gMGqtGqpAEcU6kW0RxToRX4MoorXSuv-Cyaxjcwy60K',
    'LA5gfsDovT2HZ9cLStqzZGxXn6xkC-PIH1zEOfx-o5XmWXCetAq72aUe-xqxmp1Yw9r22hvldx8Y',
    'H382aNQ27NRqdmpFx8gFSgRtuWZB3KqFCb2Ag2G1eEua4MxGa99489EhboAeytiEKZm_M3uMurx7',
    '-l3loilkpjf-BVBLAwQUAAAACAAJQW9doNBOGm8CAABSDAAAEgAAAHdvcmQvbnVtYmVyaW5nLnht',
    'bM2XS27bMBCGryJw71By5AeEKEHbIIWLvoCmB6Al2ibCF0hKis_QRXfttmfrSTqULPlRILBlBPDG',
    'tDgz3_wUOUP75u5Z8KCkxjIlUxRdhSigMlM5k8sUfX98GExRYB2ROeFK0hStqUV3tzdVIgsxpwbc',
    'ApEls6VUhsw5OFRRHFTRKKh0FKMA6NImlc5StHJOJxjbbEUFsVeCZUZZtXBXmRJYLRYso7hSJsfD',
    'MArrb9qojFoLOd4RWRLb4sT_NKWpBONCGUEcPJolFsQ8FXoAdE0cmzPO3BrY4bjFqBQVRiYbxKAT',
    '5EOSRtBmaCPMMXmbkHuVFYJKV2fEhnLQoKRdMb1dRl8aGFctpHxpEaXg2y2I4vP24N6QCoYt8Bj5',
    'eRMkeKP8ZWIUHrEjHtFFHCNhP2erRBAmt4l7vZqdlxuNTgMMDwF6ed7mvDeq0FsaO482k08dyxf9',
    'CazNJu8uzZ4n5tuKaIp8yyFz6wzJ3OdCBHtPsxxaF_JtJzEUupXxk013erNw1Lw1lDylKKwpouCO',
    'faQl5Y9rTQFUEg4K13PD8k_exr0NYe_LSw4ODAYfDV8dFCFUckl9Qu9RZ2shURMFrfFBdJPzgnPq',
    'Ot4jfe5Mf3__7OY_ZO0sp4uNu_5q_MBkDjY_naLJsNaxInJZt-jrceh98cYZ16xD6dFrSP9xqvQo',
    'jntoH76C9l9_TtU-jMY9tF9fxJEZTqc9tMcXcWZAag_to4s4M_F1n1odX8SZGYV9anVyGdonfWp1',
    'ehHax_FxtYr37r-NqqD-bC7Dg_tylh8sAihf4Gc_3Hl054brlrxj20bhvbD6WfrkeOffwO0_UEsD',
    'BBQAAAAIAAlBb13Ii2NfrQEAACgJAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbMVWy07DMBD8lShX',
    '1LjlgBBqy4HHETiUD3DtTWqIH7I3pf171klbKdCUQhtxibyenZ2xd6NkfLvSZbIEH5Q1k3SUDdME',
    'jLBSmWKSvs4eB9fp7XQ8WzsICaWaMEkXiO6GsSAWoHnIrANDSG695kihL5jj4p0XwC6HwysmrEEw',
    'OMBYI52O7yHnVYnJXbMfS09SpWO-M0WaPKxou7ETY3aQ8eagTak3fs35iTLXrsWI8WFGofIWI8aH',
    'GWFZXNA9tli018nizpVKcKREtjTySx8Gmx5kHso6JyyUC98ECA1HKXwlxviPzmyeKwHSikoTJbPz',
    'vAqUDfKRirRErESsr-2ZJtQrCafofFgvnbcCQqDh1mW2QzRXprmZF-7xiWuqzWI626VsjtuLj4Dr',
    'EsJ-Aw12kvx2EIT1MCBhBx7VHj0y-EJoYDHxnAcWVUCrj5OuU88pDnGaJMij5Kl0r502lZ6Dp_X-',
    'Zu_gXk3k1qKx2DVxO7hXE9STAx62aL-vHSDSquvF26A9t4IK8XkJXa3YwOc0gfTV7tCroeY56vXc',
    'C-AS_H4TDfbf-pdbfVb_-kw_AVBLAwQUAAAACAAJQW9d9B4F1moDAAB_DAAAEQAAAHdvcmQvZG9j',
    'dW1lbnQueG1spZfbUtswEIZfxeN7UOwEk2YITAu0MLQl09CLXmUUWY5VbEkjbRLSp-_KhzjFKeOE',
    'G8s67Le_VitZvrh6yTNvxY0VSo794LTne1wyFQu5GPs_nz6fDH3PApUxzZTkY3_DrX91ebEexYot',
    'cy7By9nofiGVofMM-9fBwFsHZ95aBwPfQ7i0o7VmYz8F0CNCLEt5Tu1pLphRViVwylROVJIIxsla',
    'mZiEvaBXvGmjGLcWlVxTuaK2xuVtmtJcYmeiTE4Bq2ZBcmqel_oE6ZqCmItMwAbZvajGqLG_NHJU',
    'IU62gpzJqBRUFbWF6eK3NLmpolN4JIZnqEFJmwrdTONYGnamNWT11iRWedYsQTB43xrcGLrGogF2',
    'kR-XRnlWKn-bGPQ6rIhDbC26SPjXZ60kp0I2jo8KzU5wg7PDAOFrgF68b3G-GLXUDU28j3Yvn7cs',
    't-cPYFWLvDs1-z4x05Tq7Q5kL91gVd453oCwlBrgLw0jOBhyRj6QYRsUHgHCCYZBG9U_GBURp6oF',
    '6pjLr0CoqkXqmNSvSXsmFx1HCtuk8-NI_TZpeByplU54kDwfgRLNHqN5Pz6YcE5yFfOs3xyGQcR4',
    'x-1R77VhtVkJa-bjOKKjnpoTbTliV89xYnYANoY4PYgS1mczcbYUaEptuks87DjD_VrjNjnGyF18',
    '5ireuFIXj4lxxTPn-jt_AW89WtFs7Cc0s9wnrstqynDNsIcmwPEKMcQrFlI4fqRQTFHJhDtmw6hX',
    'mggZY2MijIWvRc95WPX8ZrUHSKm4ERaMmC-hcEW2aspH9f5ZSbDOu2UCvwtPd96U4l1tKSfTB-eb',
    '2T2N6UdpW4MLBfM9U5xf2z2tYl_b3pFSTYxSSRmuP_WAflgF8E9jVLcxWxQZLQJbBeTk6a6IrIhF',
    'XS3DUoUCXBoU64Eh1YZbblbcv5zNpg-3X2-fHr_PPj3e_JrNnAmUhmVUCxWcQYlJOY25-cETbvCm',
    'zNEjbDQSY57QZQa-Z0Zu_5j7OCrF_s-gWOCd4eflcL2Yuhjg5SYIPrjrKhLwPRr2h-5dGYE3QZyA',
    'MmCogNroGzWOrPBeFgZRkVZGLFIcGQwGZcopAJU39Ywn0AwuVWKu9Qo3iVKwU10soahWeQgCMj5Z',
    'kOpH4IsRcZXGEwEM5fbLXCZN4Ei9c0jz73D5F1BLAwQUAAAACAAJQW9dk4gBcN0BAADyBQAAEQAA',
    'AHdvcmQvc2V0dGluZ3MueG1spZTbbtswDIZfxdB9YjtYt8GoW2zregA27CLZAzCSbAuRREGSneXt',
    'R8dxnG5AkTRXkk3x409S4u39H6OTTvqg0JYsn2cskZajULYu2e_V4-wzS0IEK0CjlSXbycDu7263',
    'RZAx0qGQEMCGYut4yZoYXZGmgTfSQJgbxT0GrOKco0mxqhSX6Ra9SBdZnu13ziOXIRDoG9gOAjvg',
    'zP80dNKSsUJvINKnr1MDftO6GdEdRLVWWsUdsbOPIwZL1npbHBCzo6DepRgEHZbRw58Td3B5QN4a',
    'aeM-YuqlJg1oQ6PclMZ7aWRsRkj3VhKd0ezYgvzDdT148LClZQKeI18MTkYPyt8m5tkZHekRR49z',
    'JLyOOSoxoOwU-F2lOSlufnMZYPEvwNXXNefJY-smmrqO9mI3R1b_ri9gHZp8mlq4TsyyAUcv0PDi',
    'pbboYa1JEbUsoaon_bVm_cQRKjgNu6_ANzXVwoq9W9qbGiXk0kmtCfbde_Th-PvJg6GLojjoE4uQ',
    'FbQ6rmC9jOiSbdGBLtmnRcb2ZtlJ-8WKX0I8SxA0HccTFegghzPD1Jl2y2EgjifzG0ZbC4ZSeTWg',
    'fqKQvan1F7SwD5mexozkIB_Rxh8wxYzNbPXcs9dKqPFz8BzH9d1fUEsDBBQAAAAIAAlBb10pyKrM',
    'jwQAADAfAAAPAAAAd29yZC9zdHlsZXMueG1s5VlZb9s4EP4rgt4THZZP1C1Sp0aC7bZG42KfaYmy',
    'iFKklqTipL9-SV12TCk-pBib3aeYM8PhfHMQn5gPn55ibDxCxhElU9O5tk0DEp8GiKyn5s_l_Gpk',
    'GlwAEgBMCZyaz5Cbnz5-2Ey4eMaQG7E_uV8TysAKS-3G8YyN0zcN6ZXwSexPzUiIZGJZ3I9gDPg1',
    'TSCRypCyGAi5ZGsrBuxXmlz5NE6AQCuEkXi2XNselG7YMV5oGCIf3lI_jSER2X6LQSw9UsIjlPDS',
    '2-YYbxvKgoRRH3IuMxHj3F8MEKncOJ7mKEY-o5yG4lqCKSLKXMntjp39ivHWQf80B27pQKU_oP4t',
    'DEGKBVdLtmDFslhlf-aUCG5sJoD7CE3N5Z3xAGSlUrJ4-MOUcp_XCKMbwjVjS_kjdMEoDbPf_Lc0',
    'fQR4avZcs5DM-L4MA7IuZSK6Wt6pA1YoQOVSWllFvNY-imR_lZ2SAB9lTkEooOyMka18YqSa0x3Y',
    'hcek8Ljrw9KylvWw3C2eE7k7kXDXDCSRcpip7oOp-U11BVaiIN8ppySrAAExLLEVRhnmv-dZH-Vx',
    'ZG70o4QalxfHLJWk5izBUthwnJHtyQ9N0YIhyuTklDbjcVEWGKM7FASQ5IYkQgH8K4LkJ4dBJhIr',
    'nOdW_rgnQRVk8ARUKHJebLM0nEGM_wS5NU2aTTEMRY3WsUe5fkWFoHHzfobW0SsOrJfBWBWI5pTX',
    'V3eJBNbzm0vzQIFM03dSV2gCn8TrDVBN4nZa-gN9WnLZzhycBOEOAnVb601ZKAynSyQ-xZSVtu6X',
    'ofe5bx59IbSE6DZCdC8M0a2pottFFXuNEHtvBtGZe7fDkQbRq4HodQDRa4TodQkRZQs049YrNW0J',
    'pd8IpX-BhmwZ_KAx-MEFWu3c4B8Eo2SthV6IO4x7lfvK-ufcYL8iLhaVZj9mpTW26kOxH8Mr6sOY',
    'gUSxYC0Av5CfmzWddPTKm_Ig6djNeBO1k5x7l84dM9qe1_cGNwq9kIwazpRO8gf5heHuX3DOSL_g',
    'nFa9-RmtMKKZ_FlL9gtlhxkfmvUpPpkJfZ_pFEJQvwV9qIn2aFLa1BOOvU_xT0WpswiF8nwG8YYo',
    'ZZNnfFyxacWh2kLX2YWCfj6zuBj0gdcWus46FPTzGcfFoI-1b9pToessRUE_n6FcDLrjjtpi10mO',
    'wn4-wbkc9kHri25Yi334DrCPW990o1rso38_dtdtfdWNa7GP3wH2_rF3nR9J8L709PLDRuoYRuSX',
    '_mVTaeqSUDwJVlRcPZseelarwVr3wWP3B71ZwaDSUqielPP3pcNMsx7pnFJBqIA_YAgZJL7-hBUW',
    'FgarTLqCfrjqRSYeIRM3GK2r03gqy8B9hhLRhmeX6JeyYZuBC6U91POqJ0r5rtuZTHv7PDR1_-6T',
    'tVctfqTqXyggFbT2q2fnacaueZqxu-inCvp-VksDQ1kY2-wc3U5Nie6s2d4yPV9I8Pq0wdzgvzhs',
    'BfbaWSthnzxqO07_Z5O2j3w_pYW-kznbLd17GLOvsjTf0ngF9bSoqhkk111qtLbhl7_4x38AUEsB',
    'AhQAFAAAAAgACUFvXdSZQLkQAQAAIgUAABwAAAAAAAAAAAAAAAAAAAAAAHdvcmQvX3JlbHMvZG9j',
    'dW1lbnQueG1sLnJlbHNQSwECFAAUAAAACAAJQW9dsCy99zcBAACDAgAAEQAAAAAAAAAAAAAAAABK',
    'AQAAZG9jUHJvcHMvY29yZS54bWxQSwECFAAUAAAACAAJQW9dH6OSluYAAADOAgAACwAAAAAAAAAA',
    'AAAAAACwAgAAX3JlbHMvLnJlbHNQSwECFAAUAAAACAAJQW9d0nf8t20AAAB7AAAAGwAAAAAAAAAA',
    'AAAAAAC_AwAAd29yZC9fcmVscy9oZWFkZXIxLnhtbC5yZWxzUEsBAhQAFAAAAAgACUFvXdJ3_Ldt',
    'AAAAewAAABsAAAAAAAAAAAAAAAAAZQQAAHdvcmQvX3JlbHMvaGVhZGVyMi54bWwucmVsc1BLAQIU',
    'ABQAAAAIAAlBb137Xv2ySQIAAJELAAAQAAAAAAAAAAAAAAAAAAsFAAB3b3JkL2hlYWRlcjEueG1s',
    'UEsBAhQAFAAAAAgACUFvXScA3pD2AQAAewgAABAAAAAAAAAAAAAAAAAAggcAAHdvcmQvaGVhZGVy',
    'Mi54bWxQSwECFAAUAAAACAAJQW9dWHnbIpIAAADkAAAAEwAAAAAAAAAAAAAAAACmCQAAZG9jUHJv',
    'cHMvY3VzdG9tLnhtbFBLAQIUABQAAAAIAAlBb13i_J3akwAAAOYAAAAQAAAAAAAAAAAAAAAAAGkK',
    'AABkb2NQcm9wcy9hcHAueG1sUEsBAhQAFAAAAAgACUFvXZyJyZHOAQAArQYAABIAAAAAAAAAAAAA',
    'AAAAKgsAAHdvcmQvZm9vdG5vdGVzLnhtbFBLAQIUABQAAAAIAAlBb13Sd_y3bQAAAHsAAAAdAAAA',
    'AAAAAAAAAAAAACgNAAB3b3JkL19yZWxzL2Zvb3Rub3Rlcy54bWwucmVsc1BLAQIUABQAAAAIAAlB',
    'b10_So6NwQEAAJIGAAARAAAAAAAAAAAAAAAAANANAAB3b3JkL2VuZG5vdGVzLnhtbFBLAQIUABQA',
    'AAAIAAlBb13Sd_y3bQAAAHsAAAAcAAAAAAAAAAAAAAAAAMAPAAB3b3JkL19yZWxzL2VuZG5vdGVz',
    'LnhtbC5yZWxzUEsBAhQAFAAAAAgACUFvXWPtXtYdAQAAQwMAABIAAAAAAAAAAAAAAAAAZxAAAHdv',
    'cmQvZm9udFRhYmxlLnhtbFBLAQIUABQAAAAIAAlBb13Sd_y3bQAAAHsAAAAdAAAAAAAAAAAAAAAA',
    'ALQRAAB3b3JkL19yZWxzL2ZvbnRUYWJsZS54bWwucmVsc1BLAQIUABQAAAAIAAlBb13UbT9s-QUA',
    'AMofAAAVAAAAAAAAAAAAAAAAAFwSAAB3b3JkL3RoZW1lL3RoZW1lMS54bWxQSwECFAAUAAAACAAJ',
    'QW9doNBOGm8CAABSDAAAEgAAAAAAAAAAAAAAAACIGAAAd29yZC9udW1iZXJpbmcueG1sUEsBAhQA',
    'FAAAAAgACUFvXciLY1-tAQAAKAkAABMAAAAAAAAAAAAAAAAAJxsAAFtDb250ZW50X1R5cGVzXS54',
    'bWxQSwECFAAUAAAACAAJQW9d9B4F1moDAAB_DAAAEQAAAAAAAAAAAAAAAAAFHQAAd29yZC9kb2N1',
    'bWVudC54bWxQSwECFAAUAAAACAAJQW9dk4gBcN0BAADyBQAAEQAAAAAAAAAAAAAAAACeIAAAd29y',
    'ZC9zZXR0aW5ncy54bWxQSwECFAAUAAAACAAJQW9dKciqzI8EAAAwHwAADwAAAAAAAAAAAAAAAACq',
    'IgAAd29yZC9zdHlsZXMueG1sUEsFBgAAAAAVABUAbQUAAGYnAAAAAA=='
  ].join('');

  function escapeDocxXmlText(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function buildOfficialReportDocumentXml(params) {
    const p = params || {};
    const schoolTitle = String(p.schoolTitle || 'กลุ่มโรงเรียนศรีเสาวภาค');
    const subjectName = String(p.subjectName || '');
    const subjectCode = String(p.subjectCode || '');
    const r = p.report || { preCount: 0, postCount: 0, preAvg: 0, postAvg: 0, avgGain: 0, indicatorBreakdown: [], allStudents: [] };
    const reporterName = String(p.reporterName || '..........................................................');
    const reportDateText = String(p.reportDateText || '');
    const indDescMap = p.indicatorDescriptions || {};

    function makeRun(text, opts) {
      const o = opts || {};
      const sz = o.sz || 32;
      const boldXml = o.bold ? '<w:b/><w:bCs/>' : '<w:b w:val="false"/><w:bCs w:val="false"/>';
      return `<w:r><w:rPr><w:rFonts w:ascii="TH SarabunPSK" w:cs="TH SarabunPSK" w:hAnsi="TH SarabunPSK"/>${boldXml}<w:noProof/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:cs/><w:lang w:val="th-TH" w:bidi="th-TH"/></w:rPr><w:t xml:space="preserve">${escapeDocxXmlText(text)}</w:t></w:r>`;
    }

    function makePara(text, opts) {
      const o = opts || {};
      const jc = o.align || 'left';
      const indentXml = o.indent ? `<w:ind w:firstLine="${o.indent}"/>` : '';
      const keepNextXml = o.keepNext ? '<w:keepNext/>' : '';
      const before = o.before !== undefined ? o.before : 0;
      const after = o.after !== undefined ? o.after : 80;
      const line = o.line || 260;
      return `<w:p><w:pPr>${keepNextXml}<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>${indentXml}<w:jc w:val="${jc}"/></w:pPr>${makeRun(text, { bold: o.bold, sz: o.sz || 32 })}</w:p>`;
    }

    function makeCell(widthDxa, text, opts) {
      const o = opts || {};
      const shdXml = o.isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="EFECE6"/>' : '';
      return `<w:tc><w:tcPr><w:tcW w:w="${widthDxa}" w:type="dxa"/>${shdXml}<w:tcMar><w:top w:w="90" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>${makePara(text, { align: o.align || 'left', bold: o.bold, sz: o.sz || 30, after: 40, line: 240 })}</w:tc>`;
    }

    function makeTable(colWidths, headers, rows, rowAligns) {
      const gridXml = colWidths.map(w => `<w:gridCol w:w="${w}"/>`).join('');
      const headerCells = headers.map((h, i) => makeCell(colWidths[i], h, { isHeader: true, bold: true, align: 'center', sz: 30 })).join('');
      const headerRowXml = `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${headerCells}</w:tr>`;
      const bodyRowsXml = rows.map(row => {
        const cells = row.map((val, i) => makeCell(colWidths[i], val, {
          isHeader: false,
          bold: false,
          align: (rowAligns && rowAligns[i]) || 'left',
          sz: 28
        })).join('');
        return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
      }).join('');
      return `<w:tbl><w:tblPr><w:tblW w:w="8306" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="333333"/><w:left w:val="single" w:sz="4" w:space="0" w:color="333333"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="333333"/><w:right w:val="single" w:sz="4" w:space="0" w:color="333333"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="333333"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="333333"/></w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${gridXml}</w:tblGrid>${headerRowXml}${bodyRowsXml}</w:tbl>`;
    }

    if (r && r.isCombined4) {
      const modeC = r.reportMode || 'PRE_ONLY';
      const isPostC = modeC === 'POST_ONLY';
      const isSingleC = modeC === 'PRE_ONLY' || isPostC;
      const roundTitleC = modeC === 'PRE_ONLY'
        ? 'รายงานผลการวิเคราะห์คะแนนรวม 4 รายวิชา ก่อนติว (Pre O-NET) ปีการศึกษา 2569'
        : (isPostC
          ? 'รายงานผลการวิเคราะห์คะแนนรวม 4 รายวิชา หลังติว (Post O-NET) ปีการศึกษา 2569'
          : 'รายงานผลการวิเคราะห์คะแนนรวม 4 รายวิชา เปรียบเทียบ Pre O-NET และ Post O-NET ปีการศึกษา 2569');
      const introC = `ตามที่${schoolTitle} กลุ่มโรงเรียนศรีเสาวภาค สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสระบุรี เขต 2 ได้ดำเนินการจัดสอบวัดผลสัมฤทธิ์ทางการเรียนระดับชั้นประถมศึกษาปีที่ 6 ครบทั้ง 4 รายวิชาหลัก (คณิตศาสตร์ ภาษาไทย วิทยาศาสตร์และเทคโนโลยี และภาษาอังกฤษ) ประจำปีการศึกษา 2569 เพื่อนำผลคะแนนรวมและคะแนนเฉลี่ยไปวางแผนยกระดับผลสัมฤทธิ์ O-NET นั้น สรุปผลการวิเคราะห์ได้ดังต่อไปนี้`;

      const ovAvgC = isPostC ? r.overallPostAvg : r.overallPreAvg;
      const ovSumC = isPostC ? r.overallPostSumAvg : r.overallPreSumAvg;

      const t1Headers = isSingleC
        ? ['ที่', 'รายวิชา', 'เข้าสอบ (คน)', 'คะแนนเฉลี่ย (/100)', 'สูงสุด / ต่ำสุด']
        : ['ที่', 'รายวิชา', 'เฉลี่ย Pre O-NET', 'เฉลี่ย Post O-NET', 'พัฒนาการ (Gain)'];
      const t1Widths = [660, 2990, 1400, 1656, 1600];
      const t1Rows = (r.subjectSummaries || []).map((s, idx) => {
        if (isSingleC) {
          const cnt = isPostC ? s.postCount : s.preCount;
          const avg = isPostC ? s.postAvg : s.preAvg;
          const mx = isPostC ? s.postMax : s.preMax;
          const mn = isPostC ? s.postMin : s.preMin;
          return [String(idx + 1), `${s.name} (${s.code})`, String(cnt), avg !== null ? fmtFixed(avg, 2) : '-', mx !== null ? `${fmtFixed(mx, 2)} / ${fmtFixed(mn, 2)}` : '-'];
        }
        return [
          String(idx + 1),
          `${s.name} (${s.code})`,
          s.preAvg !== null ? `${fmtFixed(s.preAvg, 2)} (${s.preCount} คน)` : '-',
          s.postAvg !== null ? `${fmtFixed(s.postAvg, 2)} (${s.postCount} คน)` : '-',
          s.avgGain !== null ? `${s.avgGain >= 0 ? '+' : ''}${fmtFixed(s.avgGain, 2)}` : '-'
        ];
      });
      const isRegOnlyC = r.cohortMode === 'REGULAR_ONLY';
      t1Rows.push(isSingleC
        ? ['-', isRegOnlyC ? `เฉลี่ยรวม 4 วิชา (เฉพาะนักเรียนปกติ ${r.regularCount} คน)` : `เฉลี่ยรวม 4 วิชา (รวมทั้งหมด ${r.allTotalCount || r.totalStudents || 0} คน)`, String(r.totalStudents || 0), ovAvgC !== null ? fmtFixed(ovAvgC, 2) : '-', `รวมเฉลี่ย ${ovSumC !== null ? fmtFixed(ovSumC, 2) : '-'}`]
        : ['-', isRegOnlyC ? `เฉลี่ยรวม 4 วิชา (เฉพาะนักเรียนปกติ ${r.regularCount} คน)` : `เฉลี่ยรวม 4 วิชา (รวมทั้งหมด ${r.allTotalCount || r.totalStudents || 0} คน)`, r.overallPreAvg !== null ? fmtFixed(r.overallPreAvg, 2) : '-', r.overallPostAvg !== null ? fmtFixed(r.overallPostAvg, 2) : '-', r.overallGain !== null ? `${r.overallGain >= 0 ? '+' : ''}${fmtFixed(r.overallGain, 2)}` : '-']
      );
      if (!isRegOnlyC && r.specialCount > 0 && r.regStats) {
        const regOvAvg = isPostC ? r.regStats.overallPostAvg : r.regStats.overallPreAvg;
        const regOvSum = isPostC ? r.regStats.overallPostSumAvg : r.regStats.overallPreSumAvg;
        t1Rows.push(isSingleC
          ? ['-', `เฉลี่ยรวม 4 วิชา (เฉพาะนักเรียนปกติ ${r.regularCount} คน — ไม่รวมพิเศษ ${r.specialCount} คน)`, String(r.regularCount), regOvAvg !== null ? fmtFixed(regOvAvg, 2) : '-', `รวมเฉลี่ย ${regOvSum !== null ? fmtFixed(regOvSum, 2) : '-'}`]
          : ['-', `เฉลี่ยรวม 4 วิชา (เฉพาะนักเรียนปกติ ${r.regularCount} คน)`, r.regStats.overallPreAvg !== null ? fmtFixed(r.regStats.overallPreAvg, 2) : '-', r.regStats.overallPostAvg !== null ? fmtFixed(r.regStats.overallPostAvg, 2) : '-', r.regStats.overallGain !== null ? `${r.regStats.overallGain >= 0 ? '+' : ''}${fmtFixed(r.regStats.overallGain, 2)}` : '-']
        );
      }

      const t2Headers = isSingleC
        ? ['เลขที่', 'ชื่อ - นามสกุลนักเรียน', 'คณิต (64)', 'ไทย (61)', 'วิทย์ (65)', 'อังกฤษ (63)', 'รวม (/400)', 'เฉลี่ย (/100)']
        : ['เลขที่', 'ชื่อ - นามสกุลนักเรียน', 'รวม Pre', 'เฉลี่ย Pre', 'รวม Post', 'เฉลี่ย Post', 'Gain'];
      const t2Widths = isSingleC
        ? [580, 2406, 840, 840, 840, 840, 980, 980]
        : [640, 2766, 980, 980, 980, 980, 980];
      const t2Aligns = isSingleC
        ? ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center']
        : ['center', 'left', 'center', 'center', 'center', 'center', 'center'];
      const t2Rows = (r.combinedStudents || []).map((st, idx) => {
        const seat = String(st.studentNo || (idx + 1));
        const stuNameTxt = `${String(st.studentName || st.studentId || '')}${st.isSpecial ? ' (พิเศษ)' : ''}`;
        if (isSingleC) {
          const m = isPostC ? st.post : st.pre;
          const sumV = isPostC ? st.postSum : st.preSum;
          const avgV = isPostC ? st.postAvg : st.preAvg;
          return [
            seat,
            stuNameTxt,
            hasFiniteNumber(m['64']) ? fmtFixed(m['64'], 2) : '-',
            hasFiniteNumber(m['61']) ? fmtFixed(m['61'], 2) : '-',
            hasFiniteNumber(m['65']) ? fmtFixed(m['65'], 2) : '-',
            hasFiniteNumber(m['63']) ? fmtFixed(m['63'], 2) : '-',
            sumV !== null ? fmtFixed(sumV, 2) : '-',
            avgV !== null ? fmtFixed(avgV, 2) : '-'
          ];
        }
        return [
          seat,
          stuNameTxt,
          st.preSum !== null ? fmtFixed(st.preSum, 2) : '-',
          st.preAvg !== null ? fmtFixed(st.preAvg, 2) : '-',
          st.postSum !== null ? fmtFixed(st.postSum, 2) : '-',
          st.postAvg !== null ? fmtFixed(st.postAvg, 2) : '-',
          st.avgGain !== null ? `${st.avgGain >= 0 ? '+' : ''}${fmtFixed(st.avgGain, 2)}` : '-'
        ];
      });
      if (t2Rows.length) {
        t2Rows.push(isSingleC
          ? ['-', isRegOnlyC ? `ค่าเฉลี่ยเฉพาะนักเรียนปกติ (${r.regularCount} คน)` : `ค่าเฉลี่ยรวมนักเรียนทั้งหมด (${r.allTotalCount || r.totalStudents} คน)`, ...(r.subjectSummaries || []).map(s => (isPostC ? s.postAvg : s.preAvg) !== null ? fmtFixed(isPostC ? s.postAvg : s.preAvg, 2) : '-'), ovSumC !== null ? fmtFixed(ovSumC, 2) : '-', ovAvgC !== null ? fmtFixed(ovAvgC, 2) : '-']
          : ['-', isRegOnlyC ? `ค่าเฉลี่ยเฉพาะนักเรียนปกติ (${r.regularCount} คน)` : `ค่าเฉลี่ยรวมนักเรียนทั้งหมด (${r.allTotalCount || r.totalStudents} คน)`, r.overallPreSumAvg !== null ? fmtFixed(r.overallPreSumAvg, 2) : '-', r.overallPreAvg !== null ? fmtFixed(r.overallPreAvg, 2) : '-', r.overallPostSumAvg !== null ? fmtFixed(r.overallPostSumAvg, 2) : '-', r.overallPostAvg !== null ? fmtFixed(r.overallPostAvg, 2) : '-', r.overallGain !== null ? `${r.overallGain >= 0 ? '+' : ''}${fmtFixed(r.overallGain, 2)}` : '-']
        );
        if (!isRegOnlyC && r.specialCount > 0 && r.regStats) {
          const regOvAvg = isPostC ? r.regStats.overallPostAvg : r.regStats.overallPreAvg;
          const regOvSum = isPostC ? r.regStats.overallPostSumAvg : r.regStats.overallPreSumAvg;
          t2Rows.push(isSingleC
            ? ['-', `ค่าเฉลี่ยเฉพาะนักเรียนปกติ (${r.regularCount} คน — ไม่รวมพิเศษ ${r.specialCount} คน)`, ...(r.regStats.subjectSummaries || []).map(s => (isPostC ? s.postAvg : s.preAvg) !== null ? fmtFixed(isPostC ? s.postAvg : s.preAvg, 2) : '-'), regOvSum !== null ? fmtFixed(regOvSum, 2) : '-', regOvAvg !== null ? fmtFixed(regOvAvg, 2) : '-']
            : ['-', `ค่าเฉลี่ยเฉพาะนักเรียนปกติ (${r.regularCount} คน)`, r.regStats.overallPreSumAvg !== null ? fmtFixed(r.regStats.overallPreSumAvg, 2) : '-', r.regStats.overallPreAvg !== null ? fmtFixed(r.regStats.overallPreAvg, 2) : '-', r.regStats.overallPostSumAvg !== null ? fmtFixed(r.regStats.overallPostSumAvg, 2) : '-', r.regStats.overallPostAvg !== null ? fmtFixed(r.regStats.overallPostAvg, 2) : '-', r.regStats.overallGain !== null ? `${r.regStats.overallGain >= 0 ? '+' : ''}${fmtFixed(r.regStats.overallGain, 2)}` : '-']
          );
        }
      }

      return [
        makePara(roundTitleC, { align: 'center', bold: true, sz: 38, after: 20 }),
        makePara('โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)', { align: 'center', bold: true, sz: 32, after: 20 }),
        makePara(`สรุปรวมทั้ง 4 รายวิชาหลัก | ${schoolTitle}`, { align: 'center', bold: true, sz: 34, after: 20 }),
        makePara(`ขอบข่ายข้อมูล: ${r.cohortLabel || 'รวมนักเรียนทั้งหมด'}`, { align: 'center', bold: false, sz: 30, after: 120 }),
        makePara(introC, { align: 'thaiDistribute', indent: 720, bold: false, sz: 32, after: 140 }),
        makePara('1. สรุปคะแนนเฉลี่ยจำแนกรายวิชาทั้ง 4 วิชา และคะแนนเฉลี่ยรวม', { align: 'left', bold: true, sz: 32, before: 120, after: 80, keepNext: true }),
        makeTable(t1Widths, t1Headers, t1Rows, ['center', 'left', 'center', 'center', 'center']),
        makePara('2. สรุปคะแนนรวม 4 วิชา และคะแนนเฉลี่ยรายบุคคล เรียงตามเลขที่', { align: 'left', bold: true, sz: 32, before: 180, after: 80, keepNext: true }),
        makeTable(t2Widths, t2Headers, t2Rows.length ? t2Rows : [t2Headers.map(() => '-')], t2Aligns),
        makePara('ลงชื่อ .......................................................... ผู้รายงานผล', { align: 'right', before: 320, after: 20 }),
        makePara(`(${reporterName})`, { align: 'right', before: 0, after: 20 }),
        makePara(`วันที่พิมพ์รายงาน: ${reportDateText}`, { align: 'right', before: 0, after: 40 })
      ].join('');
    }

    const introText = `ตามที่${schoolTitle} กลุ่มโรงเรียนศรีเสาวภาค สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสระบุรี เขต 2 ได้ดำเนินการจัดสอบวัดผลก่อนติว (Pre O-NET) และหลังติว (Post O-NET) รายวิชา${subjectName} (รหัสวิชา ${subjectCode}) ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569 เพื่อวิเคราะห์จุดควรพัฒนารายตัวชี้วัดตามผังการสร้างข้อสอบของสถาบันทดสอบทางการศึกษาแห่งชาติ (องค์การมหาชน) นั้น สรุปผลการวิเคราะห์ได้ดังต่อไปนี้`;

    const avgGainNum = hasFiniteNumber(r.avgGain) ? Number(r.avgGain) : 0;
    const gainPrefix = avgGainNum >= 0 ? '+' : '';
    const summaryRows = [[
      `${Number(r.preCount || 0)} คน`,
      fmtFixed(r.preAvg, 2, '0.00'),
      `${Number(r.postCount || 0)} คน`,
      fmtFixed(r.postAvg, 2, '0.00'),
      `${gainPrefix}${fmtFixed(avgGainNum, 2, '0.00')}`
    ]];

    const indList = (r.indicatorBreakdown || []).slice(0, 20);
    const indRows = indList.length
      ? indList.map((ind, idx) => {
          const desc = indDescMap[ind.indicatorCode] ? ` - ${indDescMap[ind.indicatorCode]}` : '';
          return [
            String(idx + 1),
            String(ind.indicatorCode || ''),
            `สาระที่ ${ind.strandNo}${desc}`,
            `${fmtFixed(ind.preMasteryPct, 2, '0.00')}%`,
            `${fmtFixed(ind.postMasteryPct, 2, '0.00')}%`,
            ind.isWeak ? 'ควรเร่งเสริมเข้ม (<50%)' : 'ผ่านเกณฑ์'
          ];
        })
      : [['-', '-', 'ยังไม่มีข้อมูลการตรวจกระดาษคำตอบ', '-', '-', '-']];

    const stuList = r.allStudents || [];
    const stuRows = stuList.length
      ? stuList.map((st, idx) => [
          String(idx + 1),
          String(st.studentName || st.studentId || ''),
          fmtFixed(st.preScore, 2, '-'),
          fmtFixed(st.postScore, 2, '-'),
          hasFiniteNumber(st.gain) ? ((Number(st.gain) >= 0 ? '+' : '') + fmtFixed(st.gain, 2, '0.00')) : '-'
        ])
      : [['-', 'ยังไม่มีข้อมูลคะแนนรายบุคคล', '-', '-', '-']];

    return [
      makePara('รายงานผลการวิเคราะห์คะแนนทดสอบคู่ขนาน Pre O-NET และ Post O-NET ปีการศึกษา 2569', { align: 'center', bold: true, sz: 38, after: 20 }),
      makePara('โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)', { align: 'center', bold: true, sz: 32, after: 20 }),
      makePara(`รายวิชา${subjectName} (รหัสวิชา ${subjectCode}) | ${schoolTitle}`, { align: 'center', bold: true, sz: 34, after: 140 }),
      makePara(introText, { align: 'thaiDistribute', indent: 720, bold: false, sz: 32, after: 140 }),
      makeTable(
        [1661, 1661, 1661, 1661, 1662],
        ['เข้าสอบ Pre (คน)', 'เฉลี่ย Pre O-NET', 'เข้าสอบ Post (คน)', 'เฉลี่ย Post O-NET', 'ค่าพัฒนาการ (Gain)'],
        summaryRows,
        ['center', 'center', 'center', 'center', 'center']
      ),
      makePara('1. ลำดับตัวชี้วัดที่ต้องเร่งยกระดับผลสัมฤทธิ์ (เรียงจากจุดอ่อนสูงสุด)', { align: 'left', bold: true, sz: 32, before: 180, after: 80, keepNext: true }),
      makeTable(
        [660, 1400, 2246, 1200, 1200, 1600],
        ['ลำดับ', 'รหัสตัวชี้วัด', 'สาระ / รายละเอียด', 'ก่อนติว (%)', 'หลังติว (%)', 'การแปลผล'],
        indRows,
        ['center', 'center', 'left', 'center', 'center', 'center']
      ),
      makePara('2. ตารางเปรียบเทียบคะแนนรายบุคคล (Pre O-NET vs Post O-NET)', { align: 'left', bold: true, sz: 32, before: 180, after: 80, keepNext: true }),
      makeTable(
        [830, 3496, 1326, 1326, 1328],
        ['ลำดับ', 'ชื่อ - นามสกุลนักเรียน', 'Pre O-NET', 'Post O-NET', 'พัฒนาการ'],
        stuRows,
        ['center', 'left', 'center', 'center', 'center']
      ),
      makePara('ลงชื่อ .......................................................... ผู้รายงานผล', { align: 'right', before: 320, after: 20 }),
      makePara(`(${reporterName})`, { align: 'right', before: 0, after: 20 }),
      makePara(`วันที่พิมพ์รายงาน: ${reportDateText}`, { align: 'right', before: 0, after: 40 })
    ].join('');
  }

  function isApprovedSubmissionStatus_(st) {
    return st === 'ผ่านพร้อมรวมเล่ม' || st === 'ผ่านเกณฑ์' || st === 'อนุมัติแล้ว';
  }

  function normalizeSubMetaClient_(s) {
    const out = Object.assign({}, s || {});
    out.docCategory = String(out.docCategory || '').trim().toUpperCase() || 'TUTORING_STRAND';
    out.targetAudience = String(out.targetAudience || '').trim().toUpperCase() || 'TEACHER';
    out.examRound = String(out.examRound || '').trim().toUpperCase();
    out._rawDocCategory = out.docCategory;
    if (out.docCategory !== 'MERGED_BOOK' && typeof classifyCommitteeDocxEdition === 'function') {
      const cls = classifyCommitteeDocxEdition(out.fileName || '', '', out);
      if (cls.categoryConfidence === 'HIGH') {
        out.docCategory = cls.docCategory;
        if (cls.docCategory === 'PREPOST_EXAM' && cls.examRound) {
          out.examRound = cls.examRound;
        } else if (cls.docCategory === 'TUTORING_STRAND') {
          out.examRound = '';
        }
      }
      if (cls.audienceConfidence === 'HIGH') {
        out.targetAudience = cls.targetAudience;
      }
      if (cls.detectedStrandNo && String(out.strandNo || '').trim() !== 'ทั้งวิชา') {
        out.strandNo = cls.detectedStrandNo;
      }
    } else {
      const rawStr = String(out.strandNo || '').trim();
      if (rawStr !== 'ทั้งวิชา') {
        const origName = String(out.fileName || '').replace(/^\[[^\]]+\]_?/, '');
        const fnM = /สาระ(?:ที่)?\s*([1-5])(?![0-9])/i.exec(origName);
        if (fnM && fnM[1] !== rawStr) {
          out.strandNo = fnM[1];
        }
      }
    }
    return out;
  }

  function formatSubmissionCardBadges_(raw) {
    const s = normalizeSubMetaClient_(raw);
    const catBadge = s.docCategory === 'MERGED_BOOK'
      ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold gw-badge-success">📚 ฉบับรวมเล่มสมบูรณ์</span>'
      : (s.docCategory === 'PREPOST_EXAM'
        ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold gw-badge-info">📝 ข้อสอบ Pre-Post${s.examRound ? ' (' + escHtml(s.examRound) + ')' : ''}</span>`
        : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold" style="background: var(--gw-input-bg); border: 1px solid var(--gw-line);">📄 เอกสารตามสาระฯ</span>');
    const audBadge = s.targetAudience === 'STUDENT'
      ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold gw-badge-info">📘 ฉบับนักเรียน</span>'
      : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold gw-badge-danger">📕 ฉบับครู (มีเฉลย)</span>';
    return `${catBadge} ${audBadge}`;
  }

  function buildSarabunRPr_(opts = {}) {
    const sz = Number(opts.sz || 32);
    const bold = opts.bold ? '<w:b/><w:bCs/>' : '';
    const italic = opts.italic ? '<w:i/><w:iCs/>' : '';
    const color = opts.color ? `<w:color w:val="${escapeDocxXmlText(opts.color)}"/>` : '';
    return `<w:rPr><w:rFonts w:ascii="TH SarabunPSK" w:hAnsi="TH SarabunPSK" w:cs="TH SarabunPSK"/>${bold}${italic}${color}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:noProof/><w:cs/><w:lang w:val="th-TH" w:bidi="th-TH"/></w:rPr>`;
  }

  function buildIndXml_(opts = {}) {
    const attrs = [];
    if (opts.left != null) attrs.push(`w:left="${opts.left}"`);
    if (opts.hanging != null) attrs.push(`w:hanging="${opts.hanging}"`);
    else if (opts.firstLine) attrs.push(`w:firstLine="${opts.firstLine}"`);
    return attrs.length ? `<w:ind ${attrs.join(' ')}/>` : '';
  }

  function buildSarabunPara_(text, opts = {}) {
    const jc = opts.jc || 'thaiDistribute';
    const before = opts.before != null ? opts.before : 40;
    const after = opts.after != null ? opts.after : 80;
    const indXml = buildIndXml_(opts);
    const keepNext = opts.keepNext ? '<w:keepNext/>' : '';
    const rPr = buildSarabunRPr_(opts);
    return `<w:p><w:pPr><w:spacing w:before="${before}" w:after="${after}" w:line="276" w:lineRule="auto"/>${indXml}${keepNext}<w:jc w:val="${jc}"/></w:pPr><w:r>${rPr}<w:t xml:space="preserve">${escapeDocxXmlText(text)}</w:t></w:r></w:p>`;
  }

  function buildMixedRunsPara_(runs = [], opts = {}) {
    const jc = opts.jc || 'thaiDistribute';
    const before = opts.before != null ? opts.before : 40;
    const after = opts.after != null ? opts.after : 80;
    const indXml = buildIndXml_(opts);
    const keepNext = opts.keepNext ? '<w:keepNext/>' : '';
    const runsXml = runs.map((r) => `<w:r>${buildSarabunRPr_(r)}<w:t xml:space="preserve">${escapeDocxXmlText(r.text || '')}</w:t></w:r>`).join('');
    return `<w:p><w:pPr><w:spacing w:before="${before}" w:after="${after}" w:line="276" w:lineRule="auto"/>${indXml}${keepNext}<w:jc w:val="${jc}"/></w:pPr>${runsXml}</w:p>`;
  }

  function buildFixedTable_(rows = [], colWidths = [], opts = {}) {
    const totalWidth = colWidths.reduce((s, w) => s + w, 0) || 8306;
    const borderColor = escapeDocxXmlText(opts.borderColor || '94A3B8');
    const borderSz = Number(opts.borderSz != null ? opts.borderSz : 6);
    const tblBorders = opts.borderNone
      ? '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>'
      : `<w:tblBorders><w:top w:val="single" w:sz="${borderSz}" w:space="0" w:color="${borderColor}"/><w:left w:val="single" w:sz="${borderSz}" w:space="0" w:color="${borderColor}"/><w:bottom w:val="single" w:sz="${borderSz}" w:space="0" w:color="${borderColor}"/><w:right w:val="single" w:sz="${borderSz}" w:space="0" w:color="${borderColor}"/><w:insideH w:val="single" w:sz="${Math.max(4, borderSz - 2)}" w:space="0" w:color="${borderColor}"/><w:insideV w:val="single" w:sz="${Math.max(4, borderSz - 2)}" w:space="0" w:color="${borderColor}"/></w:tblBorders>`;
    const pad = opts.cellPad || {};
    const padTop = pad.top != null ? pad.top : 90;
    const padBottom = pad.bottom != null ? pad.bottom : 90;
    const padLeft = pad.left != null ? pad.left : 120;
    const padRight = pad.right != null ? pad.right : 120;
    const tblIndXml = opts.tblInd != null ? `<w:tblInd w:w="${opts.tblInd}" w:type="dxa"/>` : '';
    const tblGrid = `<w:tblGrid>${colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
    const trsXml = rows.map((row) => {
      const splitXml = (opts.allowRowSplit || row.allowRowSplit) ? '' : '<w:cantSplit/>';
      const trPr = `<w:trPr>${row.isHeader ? '<w:tblHeader/>' : ''}${splitXml}</w:trPr>`;
      const cellsXml = row.cells.map((cell, cIdx) => {
        const w = colWidths[cIdx] || Math.floor(totalWidth / Math.max(1, colWidths.length));
        const shd = cell.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${escapeDocxXmlText(cell.fill)}"/>` : '';
        const vAlign = cell.vAlign ? `<w:vAlign w:val="${escapeDocxXmlText(cell.vAlign)}"/>` : '';
        const parasXml = Array.isArray(cell.paras)
          ? cell.paras.join('')
          : buildSarabunPara_(cell.text != null ? String(cell.text) : '', {
              sz: cell.sz || 30,
              bold: !!cell.bold,
              italic: !!cell.italic,
              color: cell.color || '',
              jc: cell.jc || 'left',
              before: cell.before != null ? cell.before : 30,
              after: cell.after != null ? cell.after : 30
            });
        return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${shd}${vAlign}</w:tcPr>${parasXml}</w:tc>`;
      }).join('');
      return `<w:tr>${trPr}${cellsXml}</w:tr>`;
    }).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="${totalWidth}" w:type="dxa"/>${tblIndXml}${tblBorders}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="${padTop}" w:type="dxa"/><w:left w:w="${padLeft}" w:type="dxa"/><w:bottom w:w="${padBottom}" w:type="dxa"/><w:right w:w="${padRight}" w:type="dxa"/></w:tblCellMar></w:tblPr>${tblGrid}${trsXml}</w:tbl>`;
  }

  function buildLockedImageFrameBox_(captionText) {
    return buildFixedTable_(
      [{
        cells: [{
          fill: 'F8FAFC',
          paras: [
            buildSarabunPara_(captionText || '[กรอบวางรูปภาพ / แผนภาพ / ตารางประกอบ (ล็อกตำแหน่งคงที่ 8306 DXA)]', { sz: 28, bold: true, color: '334155', jc: 'center', before: 140, after: 40 }),
            buildSarabunPara_('คำแนะนำสำหรับผู้จัดทำ: คลิกในช่องนี้แล้วแทรกรูปภาพแบบ In Line with Text (จัดแนวในบรรทัดเดียวกับข้อความ) ภาพจะไม่เคลื่อนหรือเด้งข้ามหน้าเวลาแปลงเป็น PDF หรือรวมเล่มอัตโนมัติ', { sz: 26, italic: true, color: '64748B', jc: 'center', before: 20, after: 140 })
          ]
        }]
      }],
      [8306],
      { borderColor: '94A3B8', borderSz: 6 }
    );
  }

  function roundScore(val) {
    return Math.round((Number(val) + Number.EPSILON) * 1000) / 1000;
  }

  function normalizeThaiDigits(raw) {
    const thaiDigits = '๐๑๒๓๔๕๖๗๘๙';
    return String(raw === undefined || raw === null ? '' : raw).replace(/[๐-๙]/g, (ch) => {
      const idx = thaiDigits.indexOf(ch);
      return idx !== -1 ? String(idx) : ch;
    });
  }

  function normalizeNumericAnswer(raw) {
    const s = normalizeThaiDigits(raw).trim().replace(/,/g, '');
    if (!s) return null;
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    const num = Number(s);
    return Number.isFinite(num) ? num : null;
  }

  function normalizeOrderSequence(raw) {
    const s = normalizeThaiDigits(raw).trim();
    if (!s) return '';
    const tokens = s.match(/[0-9A-Za-zก-ฮ]+/g);
    if (!tokens) return '';
    if (tokens.length === 1 && /^\d{2,}$/.test(tokens[0])) {
      return tokens[0].split('').join('-');
    }
    return tokens.map(t => t.toUpperCase()).join('-');
  }

  function normalizeComplexMc(raw) {
    const s = normalizeThaiDigits(raw).trim();
    if (!s) return '';
    return s
      .split(/[|,;/]+/)
      .map(part => {
        const p = part.trim().toUpperCase();
        if (p === 'ใช่' || p === 'Y' || p === 'YES' || p === 'T' || p === 'TRUE' || p === '1' || p === 'ถูก') return 'Y';
        if (p === 'ไม่ใช่' || p === 'N' || p === 'NO' || p === 'F' || p === 'FALSE' || p === '2' || p === '0' || p === 'ผิด') return 'N';
        return p;
      })
      .filter(Boolean)
      .join('|');
  }

  function validateExamKeyByType(itemType, rawVal, subjectCode) {
    const v = normalizeThaiDigits(rawVal).trim();
    if (!v) return { ok: false, reason: 'ค่าว่าง' };
    const t = String(itemType || '').toUpperCase().trim();
    const sub = String(subjectCode || '').trim();

    if (t === 'MC4') {
      if (!/^[1-4]$/.test(v)) return { ok: false, reason: 'ต้องเป็นตัวเลข 1, 2, 3 หรือ 4 เท่านั้น' };
      return { ok: true, normalized: v };
    }
    if (t === 'NUMERIC') {
      const num = normalizeNumericAnswer(v);
      if (num === null) return { ok: false, reason: 'ต้องเป็นตัวเลขที่ถูกต้อง (เช่น 45 หรือ 125)' };
      if (sub === '64') {
        if (!Number.isInteger(num) || num < 0 || num > 999) {
          return { ok: false, reason: 'คณิตศาสตร์ ป.6 (สทศ. ข้อ 12–15) ต้องเป็นจำนวนเต็มตั้งแต่ 0 ถึง 999 เท่านั้น' };
        }
        return { ok: true, normalized: String(num) };
      }
      return { ok: true, normalized: v };
    }
    if (t === 'ESSAY') {
      const essayStr = v.replace(/^RUBRIC_/i, '').trim();
      const num = normalizeNumericAnswer(essayStr);
      if (num === null || num < 0) return { ok: false, reason: 'ต้องเป็นตัวเลขคะแนนเต็มที่ไม่ติดลบ (เช่น 15)' };
      return { ok: true, normalized: String(num) };
    }
    if (t === 'ORDER') {
      const chunks = v.split('|').map(c => c.trim());
      if (chunks.length === 1) {
        const seq = normalizeOrderSequence(chunks[0]);
        if (!seq || seq.indexOf('-') === -1) return { ok: false, reason: 'ต้องระบุลำดับคั่นด้วยขีด เช่น 3-1-4-2' };
        return { ok: true, normalized: seq };
      }
      if (chunks.length === 2) {
        const s1 = normalizeOrderSequence(chunks[0]);
        const s2 = normalizeOrderSequence(chunks[1]);
        if (!s1 || s1.indexOf('-') === -1 || !s2 || s2.indexOf('-') === -1) {
          return { ok: false, reason: 'ข้อเรียงลำดับ 2 ข้อย่อยต้องระบุลำดับให้ครบทั้ง 21.1 และ 21.2' };
        }
        return { ok: true, normalized: `${s1}|${s2}` };
      }
      return { ok: false, reason: 'รูปแบบข้อเรียงลำดับรองรับ 1 ชุด หรือ 2 ข้อย่อยคั่นด้วย | เท่านั้น' };
    }
    if (t === 'COMPLEX_MC') {
      const parts = normalizeComplexMc(v).split('|').filter(Boolean);
      if (parts.length !== 3 || !parts.every(p => p === 'Y' || p === 'N')) {
        return { ok: false, reason: 'ต้องระบุคำตอบครบ 3 ข้อความย่อยเป็น ใช่ หรือ ไม่ใช่ คั่นด้วย | เช่น ใช่|ไม่ใช่|ใช่' };
      }
      return { ok: true, normalized: parts.map(p => (p === 'Y' ? 'ใช่' : 'ไม่ใช่')).join('|') };
    }
    return { ok: true, normalized: v };
  }

  function decodeDocxXmlEntities_(str) {
    return String(str || '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  function extractPlainTextFromDocxXml(xml) {
    if (!xml) return '';
    const raw = String(xml)
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:br\b[^>]*\/?>/gi, ' ')
      .replace(/<w:tab\b[^>]*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/[ \t]+/g, ' ')
      .trim();
    return decodeDocxXmlEntities_(raw);
  }

  const NIETS_2569_EXAM_ITEMS = {
    '61': [
      ...[
        { n: 1, ind: 'ท 1.1 ป.6/2' }, { n: 2, ind: 'ท 1.1 ป.6/2' },
        { n: 3, ind: 'ท 1.1 ป.6/4' }, { n: 4, ind: 'ท 1.1 ป.6/4' },
        { n: 5, ind: 'ท 1.1 ป.6/5' }, { n: 6, ind: 'ท 1.1 ป.6/7' }
      ].map((x) => ({ itemNo: x.n, strandNo: '1', strandName: 'การอ่าน', standardCode: 'ท 1.1', indicatorCode: x.ind, itemType: 'MC4', weight: 4, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–20 ข้อละ 4 คะแนน รวม 80 คะแนน)' })),
      ...[
        { n: 7, ind: 'ท 2.1 ป.6/2' }, { n: 8, ind: 'ท 2.1 ป.6/6' }
      ].map((x) => ({ itemNo: x.n, strandNo: '2', strandName: 'การเขียน', standardCode: 'ท 2.1', indicatorCode: x.ind, itemType: 'MC4', weight: 4, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–20 ข้อละ 4 คะแนน รวม 80 คะแนน)' })),
      ...[
        { n: 9, ind: 'ท 3.1 ป.6/2' }, { n: 10, ind: 'ท 3.1 ป.6/2' }, { n: 11, ind: 'ท 3.1 ป.6/3' }
      ].map((x) => ({ itemNo: x.n, strandNo: '3', strandName: 'การฟัง การดู และการพูด', standardCode: 'ท 3.1', indicatorCode: x.ind, itemType: 'MC4', weight: 4, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–20 ข้อละ 4 คะแนน รวม 80 คะแนน)' })),
      ...[
        { n: 12, ind: 'ท 4.1 ป.6/1' }, { n: 13, ind: 'ท 4.1 ป.6/2' }, { n: 14, ind: 'ท 4.1 ป.6/3' },
        { n: 15, ind: 'ท 4.1 ป.6/4' }, { n: 16, ind: 'ท 4.1 ป.6/5' }, { n: 17, ind: 'ท 4.1 ป.6/6' }
      ].map((x) => ({ itemNo: x.n, strandNo: '4', strandName: 'หลักการใช้ภาษาไทย', standardCode: 'ท 4.1', indicatorCode: x.ind, itemType: 'MC4', weight: 4, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–20 ข้อละ 4 คะแนน รวม 80 คะแนน)' })),
      ...[
        { n: 18, ind: 'ท 5.1 ป.5/2' }, { n: 19, ind: 'ท 5.1 ป.6/1' }, { n: 20, ind: 'ท 5.1 ป.6/3' }
      ].map((x) => ({ itemNo: x.n, strandNo: '5', strandName: 'วรรณคดีและวรรณกรรม', standardCode: 'ท 5.1', indicatorCode: x.ind, itemType: 'MC4', weight: 4, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–20 ข้อละ 4 คะแนน รวม 80 คะแนน)' })),
      { itemNo: 21, strandNo: '2', strandName: 'การเขียน', standardCode: 'ท 2.1', indicatorCode: 'ท 2.1 ป.6/8', itemType: 'ORDER', weight: 5, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบอัตนัยประยุกต์ (ข้อ 21 เรียงลำดับคำ 5 คะแนน และข้อ 22 เขียนสรุปใจความ 15 คะแนน รวม 20 คะแนน)' },
      { itemNo: 22, strandNo: '2', strandName: 'การเขียน', standardCode: 'ท 2.1', indicatorCode: 'ท 2.1 ป.6/5', itemType: 'ESSAY', weight: 15, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบอัตนัยประยุกต์ (ข้อ 21 เรียงลำดับคำ 5 คะแนน และข้อ 22 เขียนสรุปใจความ 15 คะแนน รวม 20 คะแนน)' }
    ],
    '64': [
      ...[
        { n: 1, std: 'ค 1.1', ind: 'ค 1.1 ป.4/10' }, { n: 2, std: 'ค 1.1', ind: 'ค 1.1 ป.5/8' },
        { n: 3, std: 'ค 1.1', ind: 'ค 1.1 ป.6/1' }, { n: 4, std: 'ค 1.1', ind: 'ค 1.1 ป.6/11' },
        { n: 5, std: 'ค 1.2', ind: 'ค 1.2 ป.6/1' }
      ].map((x) => ({ itemNo: x.n, strandNo: '1', strandName: 'จำนวนและพีชคณิต', standardCode: x.std, indicatorCode: x.ind, itemType: 'MC4', weight: 6.5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–11 ข้อละ 6.5 คะแนน รวม 71.5 คะแนน)' })),
      ...[
        { n: 6, std: 'ค 2.1', ind: 'ค 2.1 ป.4/1' }, { n: 7, std: 'ค 2.1', ind: 'ค 2.1 ป.5/1' },
        { n: 8, std: 'ค 2.1', ind: 'ค 2.1 ป.5/2' }, { n: 9, std: 'ค 2.1', ind: 'ค 2.1 ป.6/2' },
        { n: 10, std: 'ค 2.2', ind: 'ค 2.2 ป.5/2' }
      ].map((x) => ({ itemNo: x.n, strandNo: '2', strandName: 'การวัดและเรขาคณิต', standardCode: x.std, indicatorCode: x.ind, itemType: 'MC4', weight: 6.5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–11 ข้อละ 6.5 คะแนน รวม 71.5 คะแนน)' })),
      { itemNo: 11, strandNo: '3', strandName: 'สถิติและความน่าจะเป็น', standardCode: 'ค 3.1', indicatorCode: 'ค 3.1 ป.5/1', itemType: 'MC4', weight: 6.5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–11 ข้อละ 6.5 คะแนน รวม 71.5 คะแนน)' },
      { itemNo: 12, strandNo: '1', strandName: 'จำนวนและพีชคณิต', standardCode: 'ค 1.1', indicatorCode: 'ค 1.1 ป.6/11', itemType: 'NUMERIC', weight: 7.125, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบระบายคำตอบที่เป็นตัวเลข (ข้อ 12–15 ข้อละ 7.125 คะแนน รวม 28.5 คะแนน)' },
      { itemNo: 13, strandNo: '1', strandName: 'จำนวนและพีชคณิต', standardCode: 'ค 1.1', indicatorCode: 'ค 1.1 ป.6/12', itemType: 'NUMERIC', weight: 7.125, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบระบายคำตอบที่เป็นตัวเลข (ข้อ 12–15 ข้อละ 7.125 คะแนน รวม 28.5 คะแนน)' },
      { itemNo: 14, strandNo: '2', strandName: 'การวัดและเรขาคณิต', standardCode: 'ค 2.1', indicatorCode: 'ค 2.1 ป.6/3', itemType: 'NUMERIC', weight: 7.125, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบระบายคำตอบที่เป็นตัวเลข (ข้อ 12–15 ข้อละ 7.125 คะแนน รวม 28.5 คะแนน)' },
      { itemNo: 15, strandNo: '3', strandName: 'สถิติและความน่าจะเป็น', standardCode: 'ค 3.1', indicatorCode: 'ค 3.1 ป.6/1', itemType: 'NUMERIC', weight: 7.125, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบระบายคำตอบที่เป็นตัวเลข (ข้อ 12–15 ข้อละ 7.125 คะแนน รวม 28.5 คะแนน)' }
    ],
    '65': [
      ...[
        { n: 1, std: 'ว 1.1', ind: 'ว 1.1 ป.5/3' }, { n: 2, std: 'ว 1.2', ind: 'ว 1.2 ป.4/1' }, { n: 3, std: 'ว 1.3', ind: 'ว 1.3 ป.5/1' }
      ].map((x) => ({ itemNo: x.n, strandNo: '1', strandName: 'วิทยาศาสตร์ชีวภาพ', standardCode: x.std, indicatorCode: x.ind, itemType: 'MC4', weight: 5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–18 ข้อละ 5 คะแนน รวม 90 คะแนน)' })),
      ...[
        { n: 4, std: 'ว 2.1', ind: 'ว 2.1 ป.4/1' }, { n: 5, std: 'ว 2.1', ind: 'ว 2.1 ป.5/1' }, { n: 6, std: 'ว 2.1', ind: 'ว 2.1 ป.6/1' },
        { n: 7, std: 'ว 2.2', ind: 'ว 2.2 ป.4/1' }, { n: 8, std: 'ว 2.2', ind: 'ว 2.2 ป.5/1' }, { n: 9, std: 'ว 2.2', ind: 'ว 2.2 ป.6/1' },
        { n: 10, std: 'ว 2.3', ind: 'ว 2.3 ป.5/1' }, { n: 11, std: 'ว 2.3', ind: 'ว 2.3 ป.6/1' }
      ].map((x) => ({ itemNo: x.n, strandNo: '2', strandName: 'วิทยาศาสตร์กายภาพ', standardCode: x.std, indicatorCode: x.ind, itemType: 'MC4', weight: 5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–18 ข้อละ 5 คะแนน รวม 90 คะแนน)' })),
      ...[
        { n: 12, std: 'ว 3.1', ind: 'ว 3.1 ป.5/2' }, { n: 13, std: 'ว 3.1', ind: 'ว 3.1 ป.6/1' },
        { n: 14, std: 'ว 3.2', ind: 'ว 3.2 ป.5/1' }, { n: 15, std: 'ว 3.2', ind: 'ว 3.2 ป.6/1' }, { n: 16, std: 'ว 3.2', ind: 'ว 3.2 ป.6/4' }
      ].map((x) => ({ itemNo: x.n, strandNo: '3', strandName: 'วิทยาศาสตร์โลก และอวกาศ', standardCode: x.std, indicatorCode: x.ind, itemType: 'MC4', weight: 5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–18 ข้อละ 5 คะแนน รวม 90 คะแนน)' })),
      ...[
        { n: 17, std: 'ว 4.2', ind: 'ว 4.2 ป.5/1' }, { n: 18, std: 'ว 4.2', ind: 'ว 4.2 ป.6/1' }
      ].map((x) => ({ itemNo: x.n, strandNo: '4', strandName: 'เทคโนโลยี', standardCode: x.std, indicatorCode: x.ind, itemType: 'MC4', weight: 5, sectionNo: 1, sectionTitle: 'ตอนที่ 1 แบบปรนัย 4 ตัวเลือก (ข้อ 1–18 ข้อละ 5 คะแนน รวม 90 คะแนน)' })),
      { itemNo: 19, strandNo: '1', strandName: 'วิทยาศาสตร์ชีวภาพ', standardCode: 'ว 1.2', indicatorCode: 'ว 1.2 ป.6/4', itemType: 'COMPLEX_MC', weight: 5, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบเลือกตอบเชิงซ้อน (ข้อ 19–20 ข้อละ 5 คะแนน รวม 10 คะแนน | ถูก 3 ข้อได้ 5 คะแนน, ถูก 2 ข้อได้ 2.5 คะแนน)' },
      { itemNo: 20, strandNo: '2', strandName: 'วิทยาศาสตร์กายภาพ', standardCode: 'ว 2.1', indicatorCode: 'ว 2.1 ป.5/3', itemType: 'COMPLEX_MC', weight: 5, sectionNo: 2, sectionTitle: 'ตอนที่ 2 แบบเลือกตอบเชิงซ้อน (ข้อ 19–20 ข้อละ 5 คะแนน รวม 10 คะแนน | ถูก 3 ข้อได้ 5 คะแนน, ถูก 2 ข้อได้ 2.5 คะแนน)' }
    ],
    '63': [
      ...[1, 2, 3, 4, 5, 6].map((n) => ({ itemNo: n, strandNo: '1', strandName: 'ภาษาเพื่อการสื่อสาร', standardCode: 'ต 1.1', indicatorCode: n <= 3 ? 'ต 1.1 ป.6/3' : 'ต 1.1 ป.6/4', itemType: 'MC4', weight: 3.125, sectionNo: 1, sectionTitle: 'ตอนที่ 1 ข้อสอบภาษาอังกฤษแบบปรนัย 4 ตัวเลือก (ข้อ 1–32 ข้อละ 3.125 คะแนน รวม 100 คะแนน)' })),
      ...[
        { n: 7, ind: 'ต 1.2 ป.6/1' }, { n: 8, ind: 'ต 1.2 ป.6/1' },
        { n: 9, ind: 'ต 1.2 ป.6/2' }, { n: 10, ind: 'ต 1.2 ป.6/2' },
        { n: 11, ind: 'ต 1.2 ป.6/3' }, { n: 12, ind: 'ต 1.2 ป.6/3' },
        { n: 13, ind: 'ต 1.2 ป.6/4' }, { n: 14, ind: 'ต 1.2 ป.6/4' },
        { n: 15, ind: 'ต 1.2 ป.6/5' }, { n: 16, ind: 'ต 1.2 ป.6/5' }
      ].map((x) => ({ itemNo: x.n, strandNo: '1', strandName: 'ภาษาเพื่อการสื่อสาร', standardCode: 'ต 1.2', indicatorCode: x.ind, itemType: 'MC4', weight: 3.125, sectionNo: 1, sectionTitle: 'ตอนที่ 1 ข้อสอบภาษาอังกฤษแบบปรนัย 4 ตัวเลือก (ข้อ 1–32 ข้อละ 3.125 คะแนน รวม 100 คะแนน)' })),
      ...[
        { n: 17, ind: 'ต 1.3 ป.6/1' }, { n: 18, ind: 'ต 1.3 ป.6/1' },
        { n: 19, ind: 'ต 1.3 ป.6/2' }, { n: 20, ind: 'ต 1.3 ป.6/2' },
        { n: 21, ind: 'ต 1.3 ป.6/3' }, { n: 22, ind: 'ต 1.3 ป.6/3' }
      ].map((x) => ({ itemNo: x.n, strandNo: '1', strandName: 'ภาษาเพื่อการสื่อสาร', standardCode: 'ต 1.3', indicatorCode: x.ind, itemType: 'MC4', weight: 3.125, sectionNo: 1, sectionTitle: 'ตอนที่ 1 ข้อสอบภาษาอังกฤษแบบปรนัย 4 ตัวเลือก (ข้อ 1–32 ข้อละ 3.125 คะแนน รวม 100 คะแนน)', pairGroup: (x.n === 18 || x.n === 19) ? 'Items 18–19' : '' })),
      ...[23, 24].map((n) => ({ itemNo: n, strandNo: '2', strandName: 'ภาษาและวัฒนธรรม', standardCode: 'ต 2.1', indicatorCode: 'ต 2.1 ป.6/2', itemType: 'MC4', weight: 3.125, sectionNo: 1, sectionTitle: 'ตอนที่ 1 ข้อสอบภาษาอังกฤษแบบปรนัย 4 ตัวเลือก (ข้อ 1–32 ข้อละ 3.125 คะแนน รวม 100 คะแนน)' })),
      ...[25, 26, 27, 28].map((n) => ({ itemNo: n, strandNo: '2', strandName: 'ภาษาและวัฒนธรรม', standardCode: 'ต 2.2', indicatorCode: n <= 26 ? 'ต 2.2 ป.6/1' : 'ต 2.2 ป.6/2', itemType: 'MC4', weight: 3.125, sectionNo: 1, sectionTitle: 'ตอนที่ 1 ข้อสอบภาษาอังกฤษแบบปรนัย 4 ตัวเลือก (ข้อ 1–32 ข้อละ 3.125 คะแนน รวม 100 คะแนน)' })),
      ...[29, 30, 31, 32].map((n) => ({ itemNo: n, strandNo: '4', strandName: 'ภาษากับความสัมพันธ์กับชุมชนและโลก', standardCode: 'ต 4.1', indicatorCode: 'ต 4.1 ป.6/1', itemType: 'MC4', weight: 3.125, sectionNo: 1, sectionTitle: 'ตอนที่ 1 ข้อสอบภาษาอังกฤษแบบปรนัย 4 ตัวเลือก (ข้อ 1–32 ข้อละ 3.125 คะแนน รวม 100 คะแนน)', pairGroup: n <= 30 ? 'Items 29–30' : 'Items 31–32' }))
    ]
  };

  function formatExamItemTypeLabel_(itemType) {
    const t = String(itemType || 'MC4').toUpperCase();
    if (t === 'NUMERIC') return 'ระบายคำตอบตัวเลข (000–999)';
    if (t === 'COMPLEX_MC') return 'เลือกตอบเชิงซ้อน (ใช่/ไม่ใช่ 3 ข้อย่อย)';
    if (t === 'ORDER') return 'เรียงลำดับคำตอบ (2 ข้อย่อย: 21.1 + 21.2)';
    if (t === 'ESSAY') return 'เขียนสรุปใจความไม่เกิน 3 บรรทัด';
    return 'ปรนัย 4 ตัวเลือก';
  }

  function getExamBlueprintItemsForScope(params = {}) {
    const subjectCode = String(params.subjectCode || '61');
    const strandNo = String(params.strandNo || '1');
    const subStandard = String(params.subStandard || 'ครบทั้งสาระ').trim();
    const examScope = String(params.examScope || 'WHOLE_SUBJECT').toUpperCase();
    const baseList = NIETS_2569_EXAM_ITEMS[subjectCode] || NIETS_2569_EXAM_ITEMS['61'];

    const customMap = new Map();
    if (Array.isArray(params.examItems)) {
      params.examItems.forEach((it) => {
        if (String(it.subjectCode || subjectCode) === subjectCode && it.itemNo != null) {
          customMap.set(Number(it.itemNo), it);
        }
      });
    }

    const merged = baseList.map((b) => {
      const custom = customMap.get(Number(b.itemNo));
      return {
        ...b,
        strandNo: custom && custom.strandNo ? String(custom.strandNo) : b.strandNo,
        standardCode: (custom && custom.standardCode) || b.standardCode,
        indicatorCode: (custom && custom.indicatorCode) || b.indicatorCode,
        itemType: (custom && custom.itemType) || b.itemType,
        weight: (custom && custom.weight != null) ? Number(custom.weight) : b.weight
      };
    });

    if (examScope !== 'BY_STRAND' || !strandNo || strandNo === 'ALL') return merged;

    let filtered = merged.filter((it) => String(it.strandNo) === strandNo);
    if (subStandard && !/ครบทั้งสาระ|ALL|ทั้งสาระ/i.test(subStandard)) {
      const normSub = subStandard.replace(/\s+/g, '');
      let bySub = filtered.filter((it) => {
        const ind = String(it.indicatorCode || '').replace(/\s+/g, '');
        const std = String(it.standardCode || '').replace(/\s+/g, '');
        return ind === normSub || std === normSub || ind.indexOf(normSub) === 0;
      });
      if (bySub.length === 0) {
        const stdM = /^([ก-ฮ]\s*\d+\.\d+)/.exec(subStandard);
        if (stdM) {
          const stdPrefix = stdM[1].replace(/\s+/g, '');
          bySub = filtered.filter((it) => String(it.standardCode || '').replace(/\s+/g, '') === stdPrefix);
        }
      }
      if (bySub.length > 0) filtered = bySub;
    }
    return filtered.length ? filtered : merged;
  }

  function formatLockedRangeSummary_(items = []) {
    if (!items.length) return '-';
    const sorted = items.map((x) => Number(x.itemNo)).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
    const ranges = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === prev + 1) {
        prev = sorted[i];
      } else {
        ranges.push(start === prev ? `ข้อ ${start}` : `ข้อ ${start}–${prev}`);
        start = sorted[i];
        prev = sorted[i];
      }
    }
    ranges.push(start === prev ? `ข้อ ${start}` : `ข้อ ${start}–${prev}`);
    return ranges.join(', ');
  }

  function buildExamTemplateItemBlocks_(item, isTeacher, subjectCode) {
    const out = [];
    const itemNo = item.itemNo;
    const weight = Number(item.weight || 0);
    const indTag = isTeacher ? `[${item.indicatorCode || item.standardCode || 'O-NET'}] ` : '';
    const pairNote = item.pairGroup ? ` (ข้อสอบกลุ่มเดียวกัน: ${item.pairGroup} — อ่านบทความ/สถานการณ์ร่วมกัน)` : '';

    if (item.itemType === 'COMPLEX_MC') {
      out.push(
        buildSarabunPara_(`ข้อ ${itemNo}. ${indTag}[พิมพ์โจทย์สถานการณ์/ข้อมูลทดลอง — รูปแบบเลือกตอบเชิงซ้อน (${weight} คะแนน)]`, { sz: 32, bold: true, jc: 'left', before: 80, after: 30, keepNext: true }),
        buildSarabunPara_('คำสั่ง: พิจารณาข้อความต่อไปนี้แล้วทำเครื่องหมาย ✓ ลงในช่อง "ใช่" หรือ "ไม่ใช่" ของแต่ละข้อย่อย (ตอบถูกครบทั้ง 3 ข้อได้ 5 คะแนน | ถูก 2 ข้อได้ 2.5 คะแนน)', { sz: 28, italic: true, color: '334155', jc: 'left', before: 10, after: 30 }),
        buildFixedTable_(
          [
            {
              isHeader: true,
              cells: [
                { text: `ข้อความย่อย (ข้อ ${itemNo}.1 – ${itemNo}.3)`, sz: 30, bold: true, fill: isTeacher ? 'FEF2F2' : 'F1F5F9', color: isTeacher ? '991B1B' : '0F172A', jc: 'center' },
                { text: 'ใช่', sz: 30, bold: true, fill: isTeacher ? 'FEF2F2' : 'F1F5F9', color: isTeacher ? '991B1B' : '0F172A', jc: 'center' },
                { text: 'ไม่ใช่', sz: 30, bold: true, fill: isTeacher ? 'FEF2F2' : 'F1F5F9', color: isTeacher ? '991B1B' : '0F172A', jc: 'center' }
              ]
            },
            { cells: [{ text: `${itemNo}.1 ................................................................................................`, sz: 30 }, { text: '[  ]', sz: 30, jc: 'center' }, { text: '[  ]', sz: 30, jc: 'center' }] },
            { cells: [{ text: `${itemNo}.2 ................................................................................................`, sz: 30 }, { text: '[  ]', sz: 30, jc: 'center' }, { text: '[  ]', sz: 30, jc: 'center' }] },
            { cells: [{ text: `${itemNo}.3 ................................................................................................`, sz: 30 }, { text: '[  ]', sz: 30, jc: 'center' }, { text: '[  ]', sz: 30, jc: 'center' }] }
          ],
          [5306, 1500, 1500],
          { borderColor: isTeacher ? 'DC2626' : '64748B', borderSz: 6 }
        )
      );
      if (isTeacher) {
        out.push(buildSarabunPara_(`เฉลย ข้อ ${itemNo}: ตอบ ใช่|ไม่ใช่|ใช่ | เกณฑ์ สทศ.: ถูก 3/3 = 5 คะแนน, ถูก 2/3 = 2.5 คะแนน, 0–1/3 = 0 คะแนน | เหตุผล: [อธิบายทีละข้อย่อย ${itemNo}.1–${itemNo}.3]`, { sz: 30, color: '991B1B', firstLine: 720, before: 20, after: 80 }));
      }
      return out;
    }

    if (item.itemType === 'NUMERIC') {
      out.push(
        buildSarabunPara_(`ข้อ ${itemNo}. ${indTag}[พิมพ์โจทย์คณิตศาสตร์แบบอัตนัยระบายตัวเลข (${weight} คะแนน)]`, { sz: 32, bold: true, jc: 'left', before: 80, after: 30, keepNext: true }),
        buildFixedTable_(
          [{ cells: [{ text: `ช่องเขียน/ระบายคำตอบสำหรับข้อที่ ${itemNo}: [     ] [     ] [     ]  (คำตอบต้องเป็นจำนวนเต็มไม่เกิน 3 หลัก ตั้งแต่ 000–999 เท่านั้น: หลักร้อย-หลักสิบ-หลักหน่วย)`, sz: 28, fill: 'FAFAFA' }] }],
          [8306],
          { borderColor: '94A3B8', borderSz: 4 }
        )
      );
      if (isTeacher) {
        out.push(buildSarabunPara_(`เฉลย ข้อ ${itemNo}: ตอบ 125 (จำนวนเต็ม 0–999) | วิธีคิดและขั้นตอนการคำนวณ: [แสดงวิธีทำละเอียดเพื่อตรวจสอบความสมเหตุสมผล 0–999]`, { sz: 30, color: '991B1B', firstLine: 720, before: 20, after: 80 }));
      }
      return out;
    }

    if (item.itemType === 'ORDER') {
      out.push(
        buildSarabunPara_(`ข้อ ${itemNo}. ${indTag}[โจทย์อัตนัยประยุกต์: การแต่งประโยค/เรียงลำดับคำตามผัง สทศ. (${weight} คะแนน)]`, { sz: 32, bold: true, jc: 'left', before: 80, after: 30, keepNext: true }),
        buildLockedImageFrameBox_(`[กรอบวางภาพประกอบข้อ ${itemNo}.1 (ภาพที่ 1 สำหรับเรียงลำดับ 10 คำ) — วางรูปแบบ In Line with Text]`),
        buildSarabunPara_(`ข้อ ${itemNo}.1 จงเรียงหมายเลขคำต่อไปนี้ให้เป็นประโยคที่ถูกต้องสมบูรณ์ (2 คะแนน — กำหนดให้ 10 คำ หมายเลข 1–10):`, { sz: 30, bold: true, jc: 'left', before: 40, after: 20 }),
        buildSarabunPara_('คำที่กำหนด: (1) ........ (2) ........ (3) ........ (4) ........ (5) ........ (6) ........ (7) ........ (8) ........ (9) ........ (10) ........', { sz: 30, jc: 'left', before: 10, after: 20 }),
        buildSarabunPara_(`ลำดับคำตอบข้อ ${itemNo}.1: ........ - ........ - ........ - ........ - ........ - ........ - ........ - ........ - ........ - ........`, { sz: 30, jc: 'left', before: 10, after: 50 }),
        buildLockedImageFrameBox_(`[กรอบวางภาพประกอบข้อ ${itemNo}.2 (ภาพที่ 2 สำหรับเรียงลำดับ 13 คำ) — วางรูปแบบ In Line with Text]`),
        buildSarabunPara_(`ข้อ ${itemNo}.2 จงเรียงหมายเลขคำต่อไปนี้ให้เป็นประโยคที่ถูกต้องสมบูรณ์ (3 คะแนน — กำหนดให้ 13 คำ หมายเลข 1–13):`, { sz: 30, bold: true, jc: 'left', before: 40, after: 20 }),
        buildSarabunPara_('คำที่กำหนด: (1) ...... (2) ...... (3) ...... (4) ...... (5) ...... (6) ...... (7) ...... (8) ...... (9) ...... (10) ...... (11) ...... (12) ...... (13) ......', { sz: 30, jc: 'left', before: 10, after: 20 }),
        buildSarabunPara_(`ลำดับคำตอบข้อ ${itemNo}.2: ..... - ..... - ..... - ..... - ..... - ..... - ..... - ..... - ..... - ..... - ..... - ..... - .....`, { sz: 30, jc: 'left', before: 10, after: 40 })
      );
      if (isTeacher) {
        out.push(buildSarabunPara_(`เฉลย ข้อ ${itemNo}: ตอบ 1-2-3-4-5-6-7-8-9-10|1-2-3-4-5-6-7-8-9-10-11-12-13 (คั่น 21.1 และ 21.2 ด้วยเครื่องหมาย |) | วิธีคิด: [ระบุประโยคเต็มที่ถูกต้องและเหตุผลทางไวยากรณ์]`, { sz: 30, color: '991B1B', firstLine: 720, before: 20, after: 80 }));
      }
      return out;
    }

    if (item.itemType === 'ESSAY') {
      out.push(
        buildSarabunPara_(`ข้อ ${itemNo}. ${indTag}[โจทย์อัตนัย: เขียนเล่าเรื่อง/สรุปใจความสำคัญ (${weight} คะแนน — ความยาวไม่เกิน 3 บรรทัดตามเกณฑ์ สทศ.)]`, { sz: 32, bold: true, jc: 'left', before: 80, after: 30, keepNext: true }),
        buildLockedImageFrameBox_(`[กรอบวางบทอ่านหรือภาพประกอบข้อ ${itemNo} — วางรูปแบบ In Line with Text]`),
        buildSarabunPara_('คำสั่ง: อ่านเรื่องหรือดูภาพที่กำหนด แล้วเขียนสรุปใจความสำคัญด้วยภาษาไทยที่ถูกต้อง ความยาวไม่เกิน 3 บรรทัด:', { sz: 30, italic: true, jc: 'left', before: 30, after: 20 }),
        buildFixedTable_(
          [{
            cells: [{
              fill: 'FAFAFA',
              paras: [
                buildSarabunPara_('บรรทัดที่ 1: ...................................................................................................................................................', { sz: 30, jc: 'left', before: 40, after: 40 }),
                buildSarabunPara_('บรรทัดที่ 2: ...................................................................................................................................................', { sz: 30, jc: 'left', before: 40, after: 40 }),
                buildSarabunPara_('บรรทัดที่ 3: ...................................................................................................................................................', { sz: 30, jc: 'left', before: 40, after: 40 })
              ]
            }]
          }],
          [8306],
          { borderColor: '94A3B8', borderSz: 4 }
        )
      );
      if (isTeacher) {
        out.push(buildSarabunPara_(`เฉลย ข้อ ${itemNo}: คะแนนเต็ม 15 | แนวคำตอบและเกณฑ์การให้คะแนนรูบริก สทศ.: (1) สาระสำคัญ/ใจความครบถ้วน (6 คะแนน) (2) การใช้ภาษาและสะกดคำถูกต้อง (5 คะแนน) (3) เรียบเรียงกระชับไม่เกิน 3 บรรทัด (4 คะแนน)`, { sz: 30, color: '991B1B', firstLine: 720, before: 20, after: 80 }));
      }
      return out;
    }

    const mathAscNote = String(subjectCode) === '64'
      ? ' (หมายเหตุ สทศ.: หากตัวเลือก 1–4 เป็นจำนวน/ค่าตัวเลข กรุณาเรียงลำดับจากน้อยไปมาก หรือมากไปน้อย)'
      : '';
    out.push(
      buildSarabunPara_(`ข้อ ${itemNo}. ${indTag}[พิมพ์โจทย์ข้อ ${itemNo} — ล็อกเลขข้อตามผัง สทศ. ห้ามเปลี่ยนเลขข้อ${pairNote}]`, { sz: 32, bold: true, jc: 'left', before: 60, after: 20 }),
      buildSarabunPara_(`    1. ........................................    2. ........................................${mathAscNote}`, { sz: 30, jc: 'left', before: 10, after: 10 }),
      buildSarabunPara_('    3. ........................................    4. ........................................', { sz: 30, jc: 'left', before: 10, after: isTeacher ? 20 : 60 })
    );
    if (isTeacher) {
      out.push(buildSarabunPara_(`เฉลย ข้อ ${itemNo}: ตอบ 1 | วิธีคิดและเหตุผล: [อธิบายวิธีคิดและเหตุผลของตัวลวง 2, 3, 4]`, { sz: 30, color: '991B1B', firstLine: 720, before: 10, after: 60 }));
    }
    return out;
  }

  function buildManuscriptTemplateDocumentXml(params = {}) {
    const subjectCode = String(params.subjectCode || '61');
    const rawSubjectName = String(params.subjectName || `รายวิชา (${subjectCode})`);
    const cleanSubName = rawSubjectName.replace(/\s*\((?:รหัส(?:วิชา)?\s*)?\d+\)\s*$/i, '').trim() || rawSubjectName;
    const subjectDisplay = `${cleanSubName} (รหัสวิชา ${subjectCode})`;
    const strandNo = String(params.strandNo || '1');
    const rawStrandName = String(params.strandName || `สาระที่ ${strandNo}`);
    const strandDisplay = /^สาระที่/.test(rawStrandName.trim()) ? rawStrandName.trim() : `สาระที่ ${strandNo} ${rawStrandName.trim()}`;
    const subStandard = String(params.subStandard || 'ครบทั้งสาระ');
    const expectedIndicators = Array.isArray(params.expectedIndicators) && params.expectedIndicators.length
      ? params.expectedIndicators
      : ['ระบุรหัสตัวชี้วัดตามผัง O-NET 2569'];
    const indicatorDetails = Array.isArray(params.indicatorDetails) ? params.indicatorDetails : [];
    const indDescMap = {};
    indicatorDetails.forEach((d) => {
      if (d && d.indicatorCode) indDescMap[String(d.indicatorCode)] = String(d.indicatorDesc || '');
    });
    const docCategory = String(params.docCategory || 'TUTORING_STRAND').toUpperCase();
    const targetAudience = String(params.targetAudience || 'STUDENT').toUpperCase();
    const examRound = String(params.examRound || 'PRE').toUpperCase();
    const examScope = String(params.examScope || 'WHOLE_SUBJECT').toUpperCase();

    const isTeacher = targetAudience === 'TEACHER';
    const isExam = docCategory === 'PREPOST_EXAM';
    const roundLabel = examRound === 'POST'
      ? 'Post-Test (ชุดทดสอบหลังติว คู่ขนาน O-NET)'
      : (examRound === 'PRE' ? 'Pre-Test (ชุดทดสอบก่อนติว คู่ขนาน O-NET)' : 'คู่ขนาน Pre & Post O-NET');
    const scopeLabel = examScope === 'BY_STRAND' ? `เฉพาะ${strandDisplay} (${subStandard})` : 'ครบชุดทั้งรายวิชา (ตาม Test Blueprint ปี พ.ศ. 2569)';
    const indListText = expectedIndicators.join(' | ');
    const bannerFill = isTeacher ? 'FEF2F2' : 'ECFDF5';
    const bannerBorder = isTeacher ? '991B1B' : '1B4332';
    const bannerColor = isTeacher ? '991B1B' : '1B4332';
    const blocks = [];

    if (isExam && !isTeacher) {
      const examItems = getExamBlueprintItemsForScope({ subjectCode, strandNo, subStandard, examScope, examItems: params.examItems });
      const lockedRangeText = formatLockedRangeSummary_(examItems);
      const totalPts = roundScore(examItems.reduce((s, it) => s + Number(it.weight || 0), 0));

      blocks.push(
        buildFixedTable_([{ cells: [{ fill: bannerFill, paras: [
          buildSarabunPara_('โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)', { sz: 34, bold: true, color: bannerColor, jc: 'center', before: 40, after: 16 }),
          buildSarabunPara_('ฉบับที่ 1: แบบทดสอบคู่ขนาน Pre-Post O-NET — ฉบับนักเรียน (ล็อกเลขข้อตามผัง สทศ. 2569)', { sz: 32, bold: true, color: '0F172A', jc: 'center', before: 0, after: 40 })
        ] }] }], [8306], { borderColor: bannerBorder, borderSz: 8 }),
        buildSarabunPara_('', { sz: 16, before: 20, after: 20 }),
        buildFixedTable_([
          { cells: [{ text: `รายวิชา: ${subjectDisplay}`, sz: 30, bold: true, fill: 'F8FAFC' }, { text: `ชุดข้อสอบ: ${roundLabel}`, sz: 30, bold: true, fill: 'F8FAFC' }] },
          { cells: [{ text: `ขอบเขตและช่วงข้อที่รับผิดชอบ: ${lockedRangeText}`, sz: 30, bold: true, color: '1B4332' }, { text: `จำนวน ${examItems.length} ข้อ (${scopeLabel}) | คะแนนรวม ${totalPts} คะแนน`, sz: 28 }] },
          { cells: [{ text: 'ชื่อ-สกุลนักเรียน: ....................................................', sz: 30 }, { text: 'โรงเรียน: ........................................ เลขที่: ........', sz: 30 }] }
        ], [4153, 4153], { borderColor: '94A3B8', borderSz: 6 }),
        buildSarabunPara_('คำชี้แจงสำหรับคณะกรรมการและนักเรียน', { sz: 34, bold: true, color: '1B4332', jc: 'left', before: 120, after: 40, keepNext: true }),
        buildSarabunPara_(`1. แบบทดสอบชุดนี้ล็อกหมายเลขข้อ ${lockedRangeText} ตามผัง สทศ. ปีการศึกษา 2569 เพื่อนำไปรวมเล่มอัตโนมัติ (กรุณาคงหมายเลขข้อตามแม่แบบนี้)`, { sz: 30, firstLine: 720, before: 20, after: 30 }),
        buildSarabunPara_('2. ให้นักเรียนอ่านคำสั่งแต่ละตอนให้รอบคอบ แล้วเลือกคำตอบหรือเขียนคำตอบลงในกระดาษคำตอบ (ห้ามมีรหัสตัวชี้วัดหรือคำตอบปรากฏในไฟล์นักเรียนชุดนี้)', { sz: 30, firstLine: 720, before: 10, after: 80 }),
        buildLockedImageFrameBox_('[พื้นที่สำหรับใส่ภาพ/แผนภูมิ/บทอ่านประกอบโจทย์แบบล็อกตำแหน่ง — กรุณาวางรูปแบบ In Line with Text]')
      );

      let lastSecNo = -1;
      examItems.forEach((it) => {
        if (it.sectionNo !== lastSecNo) {
          lastSecNo = it.sectionNo;
          blocks.push(buildSarabunPara_(it.sectionTitle || `ตอนที่ ${it.sectionNo}`, { sz: 34, bold: true, color: '1B4332', jc: 'left', before: 100, after: 40, keepNext: true }));
        }
        blocks.push(...buildExamTemplateItemBlocks_(it, false, subjectCode));
      });
    } else if (isExam && isTeacher) {
      const examItems = getExamBlueprintItemsForScope({ subjectCode, strandNo, subStandard, examScope, examItems: params.examItems });
      const lockedRangeText = formatLockedRangeSummary_(examItems);
      const totalPts = roundScore(examItems.reduce((s, it) => s + Number(it.weight || 0), 0));
      const examUniqueInds = Array.from(new Set(examItems.map((it) => it.indicatorCode).filter(Boolean)));
      const effectiveIndText = examUniqueInds.length ? examUniqueInds.join(' | ') : indListText;

      const rangeRows = [{ isHeader: true, cells: [
        { text: 'ช่วงเลขข้อ (ล็อก)', sz: 28, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' },
        { text: 'สาระ / มาตรฐาน', sz: 28, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' },
        { text: 'รูปแบบข้อสอบ สทศ.', sz: 28, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' },
        { text: 'ข้อกำหนดพิเศษในการออกข้อสอบ', sz: 28, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' }
      ] }];
      const groupsMap = new Map();
      examItems.forEach((it) => {
        const gKey = `${it.standardCode}::${it.itemType}`;
        if (!groupsMap.has(gKey)) groupsMap.set(gKey, { standardCode: it.standardCode, strandName: it.strandName, itemType: it.itemType, items: [] });
        groupsMap.get(gKey).items.push(it);
      });
      Array.from(groupsMap.values()).forEach((g) => {
        let special = 'เรียงลำดับความยากง่ายตามเกณฑ์ O-NET';
        if (g.itemType === 'COMPLEX_MC') special = 'เลือกตอบเชิงซ้อน ใช่/ไม่ใช่ 3 ข้อย่อย (3/3=5, 2/3=2.5 คะแนน)';
        else if (g.itemType === 'NUMERIC') special = 'ระบายตัวเลขจำนวนเต็ม 000–999 (หลักร้อย-สิบ-หน่วย) เท่านั้น';
        else if (g.itemType === 'ORDER') special = 'แยก 21.1 (10 คำ+ภาพ, 2 คะแนน) และ 21.2 (13 คำ+ภาพ, 3 คะแนน)';
        else if (g.itemType === 'ESSAY') special = 'เขียนสรุปใจความไม่เกิน 3 บรรทัด (15 คะแนน)';
        else if (subjectCode === '64') special = 'ตัวเลือกที่เป็นตัวเลขควรเรียงจากน้อยไปมากหรือมากไปน้อย';
        rangeRows.push({ cells: [
          { text: formatLockedRangeSummary_(g.items), sz: 28, bold: true, jc: 'center' },
          { text: `${g.standardCode} (${g.strandName})`, sz: 26, jc: 'left' },
          { text: formatExamItemTypeLabel_(g.itemType), sz: 26, jc: 'center' },
          { text: special, sz: 26, jc: 'left' }
        ] });
      });

      const bpRows = [{ isHeader: true, cells: [
        { text: 'ข้อที่', sz: 30, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' },
        { text: 'รหัสตัวชี้วัด (O-NET 2569)', sz: 30, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' },
        { text: 'รูปแบบ / คะแนน', sz: 30, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' },
        { text: 'เฉลยคำตอบ', sz: 30, bold: true, fill: 'FEF2F2', color: '991B1B', jc: 'center' }
      ] }];
      examItems.forEach((it) => {
        let sampleKey = '1';
        if (it.itemType === 'NUMERIC') sampleKey = '125';
        else if (it.itemType === 'COMPLEX_MC') sampleKey = 'ใช่|ไม่ใช่|ใช่';
        else if (it.itemType === 'ORDER') sampleKey = '1-2-3-4-5-6-7-8-9-10|1-2-3-4-5-6-7-8-9-10-11-12-13';
        else if (it.itemType === 'ESSAY') sampleKey = '15';
        bpRows.push({ cells: [
          { text: `ข้อ ${it.itemNo}`, sz: 28, bold: true, jc: 'center' },
          { text: it.indicatorCode || effectiveIndText, sz: 28, jc: 'left' },
          { text: `${formatExamItemTypeLabel_(it.itemType)} (${it.weight})`, sz: 26, jc: 'center' },
          { text: sampleKey, sz: 28, bold: true, color: '991B1B', jc: 'center' }
        ] });
      });

      blocks.push(
        buildFixedTable_([{ cells: [{ fill: bannerFill, paras: [
          buildSarabunPara_('[ลับเฉพาะครู — ฉบับที่ 2: ฉบับครูผู้สอน] แบบทดสอบคู่ขนาน Pre-Post O-NET ปีการศึกษา 2569', { sz: 36, bold: true, color: bannerColor, jc: 'center', before: 40, after: 20 }),
          buildSarabunPara_('ประกอบด้วย ผังข้อสอบ ตัวข้อสอบ รหัสตัวชี้วัด ตารางสรุปเฉลย และวิธีคิดละเอียด (ใช้ตรวจ IOC และดูดเฉลยอัตโนมัติ)', { sz: 28, bold: true, color: '0F172A', jc: 'center', before: 0, after: 40 })
        ] }] }], [8306], { borderColor: bannerBorder, borderSz: 8 }),
        buildSarabunPara_('', { sz: 16, before: 20, after: 20 }),
        buildFixedTable_([
          { cells: [{ text: `รายวิชา: ${subjectDisplay}`, sz: 30, bold: true, fill: 'F8FAFC' }, { text: `ชุดข้อสอบ: ${roundLabel} | ขอบเขต: ${scopeLabel}`, sz: 30, bold: true, fill: 'F8FAFC' }] },
          { cells: [{ text: `ช่วงข้อสอบที่ล็อก (${examItems.length} ข้อ / ${totalPts} คะแนน):`, sz: 30, bold: true }, { text: `${lockedRangeText} | ตัวชี้วัดที่รับผิดชอบ: ${indListText}`, sz: 28 }] }
        ], [3100, 5206], { borderColor: '94A3B8', borderSz: 6 }),
        buildSarabunPara_('ตารางสรุปช่วงเลขข้อสอบตามผัง สทศ. (Locked Item Numbers — ห้ามรันเลขข้อเริ่ม 1 ใหม่เอง)', { sz: 32, bold: true, color: '991B1B', jc: 'left', before: 120, after: 40, keepNext: true }),
        buildFixedTable_(rangeRows, [1100, 1600, 2000, 3606], { borderColor: 'DC2626', borderSz: 6 }),
        buildSarabunPara_('ส่วนที่ 1: ผังข้อสอบและตารางสรุปเฉลย (ระบบสามารถดูดเฉลยจากตารางนี้เข้าหน้าจัดการเฉลยอัตโนมัติ)', { sz: 34, bold: true, color: '991B1B', jc: 'left', before: 140, after: 60, keepNext: true }),
        buildFixedTable_(bpRows, [950, 2556, 2600, 2200], { borderColor: 'DC2626', borderSz: 6 }),
        buildSarabunPara_('ส่วนที่ 2: ตัวข้อสอบ เฉลย และวิธีคิดละเอียดรายข้อ (สำหรับครูผู้สอน และตรวจ IOC 2 หน้าจอคู่ขนาน)', { sz: 34, bold: true, color: '991B1B', jc: 'left', before: 160, after: 60, keepNext: true }),
        buildLockedImageFrameBox_('[พื้นที่สำหรับภาพประกอบข้อสอบ/กราฟเฉลย (ล็อกตำแหน่ง 8306 DXA) — วางรูปแบบ In Line with Text]')
      );

      let lastSecNo = -1;
      examItems.forEach((it) => {
        if (it.sectionNo !== lastSecNo) {
          lastSecNo = it.sectionNo;
          blocks.push(buildSarabunPara_(it.sectionTitle || `ตอนที่ ${it.sectionNo}`, { sz: 32, bold: true, color: '991B1B', jc: 'left', before: 100, after: 30, keepNext: true }));
        }
        blocks.push(...buildExamTemplateItemBlocks_(it, true, subjectCode));
      });
    } else if (!isExam && !isTeacher) {
      const indicatorModules = [];
      expectedIndicators.forEach((ind, idx) => {
        const indNo = idx + 1;
        const desc = indDescMap[ind] ? ` — ${indDescMap[ind]}` : '';
        if (idx > 0) {
          indicatorModules.push(buildSarabunPara_('', { sz: 20, before: 100, after: 40 }));
        }
        indicatorModules.push(
          buildFixedTable_([{ cells: [{ fill: 'ECFDF5', paras: [
            buildSarabunPara_(`ตัวชี้วัดที่ ${indNo}: ${ind}${desc}`, { sz: 32, bold: true, color: '1B4332', jc: 'left', before: 30, after: 30, keepNext: true })
          ] }] }], [8306], { borderColor: '1B4332', borderSz: 6 }),
          buildSarabunPara_(`1. สรุปความรู้ตัวชี้วัดที่ ${indNo} (${ind})`, { sz: 32, bold: true, color: '1B4332', jc: 'left', before: 100, after: 30, keepNext: true }),
          buildFixedTable_([{ cells: [{ fill: 'FFFFFF', paras: [
            buildSarabunPara_(`[พื้นที่ใส่สรุปความรู้ รูปภาพ แผนผัง หรืออินโฟกราฟิก — ตัวชี้วัดที่ ${indNo} (${ind})]`, { sz: 30, bold: true, color: '1B4332', jc: 'left', before: 40, after: 20 }),
            buildSarabunPara_('• พิมพ์สรุปเนื้อหาสำคัญ สูตร หรือเทคนิคจำง่ายของตัวชี้วัดนี้: ....................................................................................', { sz: 30, jc: 'left', before: 10, after: 20 }),
            buildSarabunPara_('• แทรกรูปภาพประกอบหรืออินโฟกราฟิกในกรอบนี้ได้เลย (ตั้งค่ารูปภาพเป็น In Line with Text เพื่อล็อกหน้า A4 ไม่ให้เคลื่อน)', { sz: 28, italic: true, color: '64748B', jc: 'left', before: 10, after: 140 })
          ] }] }], [8306], { borderColor: '94A3B8', borderSz: 6, allowRowSplit: true }),
          buildSarabunPara_(`2. แบบฝึกย่อยตัวชี้วัดที่ ${indNo} (${ind}) (จำนวน 2–5 ข้อ)`, { sz: 32, bold: true, color: '1B4332', jc: 'left', before: 100, after: 20, keepNext: true }),
          buildSarabunPara_('คำสั่ง: เลือกตัวเลือกที่ถูกต้องที่สุดเพียงข้อเดียว (ครูผู้จัดทำใส่ข้อสอบ 2–5 ข้อต่อตัวชี้วัด หากใช้ไม่ถึง 5 ข้อ ลบข้อที่เกินออกได้)', { sz: 28, italic: true, color: '475569', jc: 'left', before: 0, after: 30 })
        );
        for (let k = 1; k <= 5; k++) {
          indicatorModules.push(
            buildSarabunPara_(`ข้อ ${k}. [พิมพ์โจทย์ข้อที่ ${k} ของตัวชี้วัดที่ ${indNo} (${ind})]`, { sz: 32, bold: true, jc: 'left', before: 50, after: 16, keepNext: true }),
            buildSarabunPara_('    1) ..................................................    2) ..................................................', { sz: 30, jc: 'left', before: 8, after: 8 }),
            buildSarabunPara_('    3) ..................................................    4) ..................................................', { sz: 30, jc: 'left', before: 8, after: 36 })
          );
        }
      });

      blocks.push(
        buildFixedTable_([{ cells: [{ fill: bannerFill, paras: [
          buildSarabunPara_('โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)', { sz: 34, bold: true, color: bannerColor, jc: 'center', before: 40, after: 20 }),
          buildSarabunPara_('ฉบับที่ 3: เอกสารยกระดับตามสาระและตัวชี้วัด — ฉบับนักเรียน (สรุปความรู้และแบบฝึกย่อยรายตัวชี้วัด)', { sz: 30, bold: true, color: '0F172A', jc: 'center', before: 0, after: 40 })
        ] }] }], [8306], { borderColor: bannerBorder, borderSz: 8 }),
        buildSarabunPara_('', { sz: 16, before: 20, after: 20 }),
        buildFixedTable_([
          { cells: [{ text: `รายวิชา: ${subjectDisplay}`, sz: 30, bold: true, fill: 'F8FAFC' }, { text: `${strandDisplay} | ขอบเขต: ${subStandard}`, sz: 30, bold: true, fill: 'F8FAFC' }] },
          { cells: [{ text: `ตัวชี้วัดในเอกสารชุดนี้ (${expectedIndicators.length} ตัวชี้วัด):`, sz: 30, bold: true }, { text: indListText, sz: 28 }] },
          { cells: [{ text: 'ชื่อ-สกุลนักเรียน: ................................................', sz: 30 }, { text: 'โรงเรียน: ........................................ เลขที่: ........', sz: 30 }] }
        ], [3000, 5306], { borderColor: '94A3B8', borderSz: 6 }),
        buildSarabunPara_('คำชี้แจง: เอกสารชุดนี้จัดเรียงเนื้อหาแยกเป็นรายตัวชี้วัด ในแต่ละตัวชี้วัดประกอบด้วย (1) สรุปความรู้ รูปภาพ หรืออินโฟกราฟิก และ (2) แบบฝึกย่อย 2–5 ข้อ ให้นักเรียนศึกษาสรุปความรู้แล้วฝึกทำแบบฝึกย่อยของตัวชี้วัดนั้นด้วยตนเอง (ไม่มีคำตอบแสดงไว้)', { sz: 30, firstLine: 720, before: 80, after: 80 }),
        ...indicatorModules
      );
    } else {
      const teacherModules = [];
      expectedIndicators.forEach((ind, idx) => {
        const indNo = idx + 1;
        const desc = indDescMap[ind] ? ` — ${indDescMap[ind]}` : '';
        if (idx > 0) {
          teacherModules.push(buildSarabunPara_('', { sz: 20, before: 100, after: 40 }));
        }
        teacherModules.push(
          buildFixedTable_([{ cells: [{ fill: 'FEF2F2', paras: [
            buildSarabunPara_(`ตัวชี้วัดที่ ${indNo}: ${ind}${desc} (ฉบับครูผู้สอน)`, { sz: 32, bold: true, color: '991B1B', jc: 'left', before: 30, after: 30, keepNext: true })
          ] }] }], [8306], { borderColor: '991B1B', borderSz: 6 }),
          buildSarabunPara_(`1. สรุปความรู้ตัวชี้วัดที่ ${indNo} (${ind})`, { sz: 32, bold: true, color: '991B1B', jc: 'left', before: 100, after: 30, keepNext: true }),
          buildFixedTable_([{ cells: [{ fill: 'FFFFFF', paras: [
            buildSarabunPara_(`[พื้นที่ใส่สรุปความรู้ รูปภาพ แผนผัง หรืออินโฟกราฟิก — ตัวชี้วัดที่ ${indNo} (${ind}) ให้ตรงกับฉบับนักเรียน]`, { sz: 30, bold: true, color: '991B1B', jc: 'left', before: 40, after: 20 }),
            buildSarabunPara_('• พิมพ์สรุปเนื้อหาสำคัญ สูตร หรือเทคนิคจำง่ายของตัวชี้วัดนี้: ....................................................................................', { sz: 30, jc: 'left', before: 10, after: 20 }),
            buildSarabunPara_('• แทรกรูปภาพประกอบหรืออินโฟกราฟิกในกรอบนี้ได้เลย (ตั้งค่ารูปภาพเป็น In Line with Text เพื่อล็อกหน้า A4 ไม่ให้เคลื่อน)', { sz: 28, italic: true, color: '64748B', jc: 'left', before: 10, after: 20 }),
            buildSarabunPara_('• จุดเน้นการสอนเพิ่มเติมสำหรับครูผู้สอนนำไปติวต่อ (จุดที่นักเรียนมักเข้าใจผิด / เทคนิคตัดตัวลวง): ....................................................', { sz: 28, color: '991B1B', jc: 'left', before: 10, after: 120 })
          ] }] }], [8306], { borderColor: 'DC2626', borderSz: 6, allowRowSplit: true }),
          buildSarabunPara_(`2. แบบฝึกย่อยตัวชี้วัดที่ ${indNo} (${ind}) (จำนวน 2–5 ข้อ พร้อมตัวเลือกและเฉลยละเอียดรายข้อ)`, { sz: 32, bold: true, color: '991B1B', jc: 'left', before: 100, after: 20, keepNext: true }),
          buildSarabunPara_('คำแนะนำ: ใส่ข้อสอบ 2–5 ข้อ พร้อมตัวเลือกให้ตรงกับฉบับนักเรียน และเขียนเฉลยข้อนั้น ๆ อย่างละเอียดเพื่อให้ครูผู้สอนนำไปติวต่อได้ทันที (หากใช้ไม่ถึง 5 ข้อ ลบข้อที่เกินออกได้)', { sz: 28, italic: true, color: '991B1B', jc: 'left', before: 0, after: 30 })
        );
        for (let k = 1; k <= 5; k++) {
          teacherModules.push(
            buildSarabunPara_(`ข้อ ${k}. [${ind}] [พิมพ์โจทย์ข้อที่ ${k} ของตัวชี้วัดที่ ${indNo} (${ind}) ให้ตรงกับฉบับนักเรียน]`, { sz: 32, bold: true, jc: 'left', before: 50, after: 16, keepNext: true }),
            buildSarabunPara_('    1) ..................................................    2) ..................................................', { sz: 30, jc: 'left', before: 8, after: 8 }),
            buildSarabunPara_('    3) ..................................................    4) ..................................................', { sz: 30, jc: 'left', before: 8, after: 16 }),
            buildSarabunPara_(`เฉลยข้อที่ ${k}: ตอบตัวเลือก 1`, { sz: 30, bold: true, color: '991B1B', jc: 'left', firstLine: 360, before: 8, after: 6, keepNext: true }),
            buildSarabunPara_('วิธีคิดและคำอธิบายอย่างละเอียด (เพื่อให้ครูผู้สอนนำไปติวต่อได้): ....................................................................................', { sz: 30, color: '7F1D1D', jc: 'left', firstLine: 360, before: 4, after: 44 })
          );
        }
      });

      blocks.push(
        buildFixedTable_([{ cells: [{ fill: bannerFill, paras: [
          buildSarabunPara_('[ฉบับที่ 4: ฉบับครูผู้สอน — สรุปความรู้และแบบฝึกย่อยพร้อมเฉลยละเอียดรายข้อ]', { sz: 32, bold: true, color: bannerColor, jc: 'center', before: 40, after: 20 }),
          buildSarabunPara_('โครงการยกระดับผลสัมฤทธิ์ O-NET ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569 (สำหรับครูผู้สอนนำไปติวต่อ และระบบดึงเข้าคลังฝึกออนไลน์อัตโนมัติ)', { sz: 28, bold: true, color: '0F172A', jc: 'center', before: 0, after: 40 })
        ] }] }], [8306], { borderColor: bannerBorder, borderSz: 8 }),
        buildSarabunPara_('', { sz: 16, before: 20, after: 20 }),
        buildFixedTable_([
          { cells: [{ text: `รายวิชา: ${subjectDisplay}`, sz: 30, bold: true, fill: 'F8FAFC' }, { text: `${strandDisplay} | ขอบเขต: ${subStandard}`, sz: 30, bold: true, fill: 'F8FAFC' }] },
          { cells: [{ text: `ตัวชี้วัดที่รับผิดชอบ (${expectedIndicators.length} ตัวชี้วัด):`, sz: 30, bold: true }, { text: indListText, sz: 28 }] },
          { cells: [{ text: 'โครงสร้างคู่ขนานฉบับนักเรียน:', sz: 28, bold: true, fill: 'FEF2F2', color: '991B1B' }, { text: 'วนทีละตัวชี้วัด (1. สรุปความรู้/รูปภาพ/อินโฟกราฟิก + 2. แบบฝึกย่อย 2–5 ข้อ พร้อมตัวเลือกและเฉลยละเอียดใต้ข้อนั้น ๆ)', sz: 26, fill: 'FEF2F2' }] }
        ], [3000, 5306], { borderColor: '94A3B8', borderSz: 6 }),
        buildSarabunPara_('แนวทางสำหรับครูผู้จัดทำและครูผู้สอน: เอกสารฉบับครูชุดนี้จัดเรียงโครงสร้างตรงกับฉบับนักเรียนทุกตัวชี้วัด เพื่อให้ครูผู้สอนใช้เปิดติวควบคู่กับเอกสารนักเรียนได้ทันทีข้อต่อข้อ และเมื่ออัปโหลดส่งเข้าระบบ ระบบจะดึงสรุปความรู้ โจทย์ ตัวเลือก และเฉลยละเอียดเข้าคลังฝึกออนไลน์ให้นักเรียนอัตโนมัติ', { sz: 30, firstLine: 720, before: 80, after: 80 }),
        ...teacherModules
      );
    }

    return [
      '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<w:document xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" ',
      'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ',
      'xmlns:o="urn:schemas-microsoft-com:office:office" ',
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
      'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ',
      'xmlns:v="urn:schemas-microsoft-com:vml" ',
      'xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" ',
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ',
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ',
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ',
      'xmlns:w10="urn:schemas-microsoft-com:office:word" ',
      'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ',
      'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" ',
      'xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup" ',
      'xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk" ',
      'xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml" ',
      'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" mc:Ignorable="w14 wp14">',
      '<w:body>',
      blocks.join(''),
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2160" w:right="1440" w:bottom="1440" w:left="2160" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>',
      '</w:body></w:document>'
    ].join('');
  }

  function buildMergedBookFrontMatterXml(params = {}) {
    const subjectName = String(params.subjectName || 'รายวิชา O-NET ป.6');
    const docCategoryLabel = String(params.docCategoryLabel || 'เอกสารยกระดับผลสัมฤทธิ์ตามสาระและตัวชี้วัด');
    const editionLabel = String(params.editionLabel || 'ฉบับนักเรียน');
    const isTeacher = /ครู/.test(editionLabel) || String(params.targetAudience || '').toUpperCase() === 'TEACHER';
    const docTitle = String(params.docTitle || `รวมเล่ม${docCategoryLabel} — ${subjectName} (${editionLabel})`);
    const schoolClusterName = String(params.schoolClusterName || 'กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 (8 โรงเรียน)');
    const academicYearBE = String(params.academicYearBE || '2569');
    const generatedDateThai = String(params.generatedDateThai || formatThaiDateFull(new Date()));
    const chapters = Array.isArray(params.chapters) ? params.chapters : [];
    const blueprintChecklist = Array.isArray(params.blueprintChecklist) ? params.blueprintChecklist : [];

    const accentColor = isTeacher ? '991B1B' : '1B4332';
    const softFill = isTeacher ? 'FEF2F2' : 'ECFDF5';
    const coverFill = isTeacher ? 'FFF5F5' : 'F0FDF4';

    let coverageRowText = `${chapters.length} ชุดเอกสาร (จัดเรียงลำดับตามสาระและตัวชี้วัดอัตโนมัติ)`;
    let tocTableXml = '';
    let tocTitle = 'สารบัญเอกสารรวมเล่มอัตโนมัติ';

    if (blueprintChecklist.length > 0) {
      const coveredCount = blueprintChecklist.filter(x => x.covered).length;
      const totalCount = blueprintChecklist.length;
      const pct = totalCount > 0 ? Math.round((coveredCount * 100) / totalCount) : 0;
      coverageRowText = `บรรจุเนื้อหาพร้อมติวแล้ว ${coveredCount} จาก ${totalCount} ตัวชี้วัด (${pct}%) — เรียงตามผัง สทศ. ปีการศึกษา ${academicYearBE}`;
      tocTitle = `สารบัญและผังตรวจสอบตัวชี้วัดประจำเล่ม (${coveredCount}/${totalCount} ตัวชี้วัด)`;

      const bpRows = [
        {
          isHeader: true,
          cells: [
            { text: 'ลำดับ', sz: 28, bold: true, fill: softFill, color: accentColor, jc: 'center' },
            { text: 'สาระ / ตัวชี้วัด', sz: 28, bold: true, fill: softFill, color: accentColor, jc: 'center' },
            { text: 'คำอธิบายตัวชี้วัดตามผัง O-NET 2569', sz: 28, bold: true, fill: softFill, color: accentColor, jc: 'center' },
            { text: 'สถานะในเล่ม / ผู้จัดทำ', sz: 28, bold: true, fill: softFill, color: accentColor, jc: 'center' }
          ]
        }
      ];
      blueprintChecklist.forEach((item, idx) => {
        const statusText = item.covered
          ? `✓ พร้อมติว — ${item.authorLabel || 'คณะกรรมการ'}`
          : '⏳ รอต้นฉบับเพิ่มเติม';
        bpRows.push({
          cells: [
            { text: `${item.bpIndex || (idx + 1)}`, sz: 26, jc: 'center', bold: !!item.covered },
            { text: `สาระที่ ${item.strandNo}\n${item.indicatorCode}`, sz: 26, bold: true, color: item.covered ? accentColor : '64748B', jc: 'left' },
            { text: String(item.indicatorDesc || '-'), sz: 26, color: item.covered ? '0F172A' : '64748B', jc: 'left' },
            { text: statusText, sz: 26, bold: !!item.covered, fill: item.covered ? softFill : 'F8FAFC', color: item.covered ? accentColor : '64748B', jc: 'left' }
          ]
        });
      });
      tocTableXml = buildFixedTable_(bpRows, [700, 1750, 3556, 2300], { borderColor: accentColor, borderSz: 6 });
    } else {
      const tocRows = [{ isHeader: true, cells: [
        { text: 'ลำดับ', sz: 30, bold: true, fill: softFill, color: accentColor, jc: 'center' },
        { text: 'สาระ / ชุดเอกสาร', sz: 30, bold: true, fill: softFill, color: accentColor, jc: 'center' },
        { text: 'ขอบเขตตัวชี้วัด', sz: 30, bold: true, fill: softFill, color: accentColor, jc: 'center' },
        { text: 'ผู้จัดทำ / โรงเรียน', sz: 30, bold: true, fill: softFill, color: accentColor, jc: 'center' }
      ] }];
      chapters.forEach((ch, idx) => {
        const rawSub = String(ch.scopeSummary || ch.subStandard || ch.fileName || '-');
        const cleanSub = /^ALL$/i.test(rawSub.trim()) ? 'ครบทั้งสาระ' : rawSub;
        tocRows.push({ cells: [
          { text: `${idx + 1}`, sz: 30, jc: 'center' },
          { text: String(ch.strandLabel || `สาระที่ ${ch.strandNo || (idx + 1)}`), sz: 30, jc: 'left' },
          { text: cleanSub, sz: 28, jc: 'left' },
          { text: String(ch.authorSchool || '-'), sz: 28, jc: 'left' }
        ] });
      });
      tocTableXml = buildFixedTable_(tocRows, [900, 2200, 2906, 2300], { borderColor: accentColor, borderSz: 6 });
    }

    return [
      buildSarabunPara_('', { sz: 32, before: 200, after: 200 }),
      buildFixedTable_([{ cells: [{ fill: coverFill, paras: [
        buildSarabunPara_('โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)', { sz: 34, bold: true, color: accentColor, jc: 'center', before: 140, after: 24 }),
        buildSarabunPara_(`ชั้นประถมศึกษาปีที่ 6 — ${schoolClusterName}`, { sz: 32, bold: true, color: '334155', jc: 'center', before: 0, after: 80 }),
        buildSarabunPara_(docTitle, { sz: 42, bold: true, color: '0F172A', jc: 'center', before: 80, after: 80 }),
        buildSarabunPara_(`${docCategoryLabel} | ${editionLabel} | ปีการศึกษา ${academicYearBE}`, { sz: 32, bold: true, color: accentColor, jc: 'center', before: 20, after: 140 })
      ] }] }], [8306], { borderColor: accentColor, borderSz: 10 }),
      buildSarabunPara_('', { sz: 24, before: 140, after: 140 }),
      buildFixedTable_([
        { cells: [{ text: 'กลุ่มรายวิชา', sz: 30, bold: true, fill: 'F8FAFC' }, { text: subjectName, sz: 30, bold: true }] },
        { cells: [{ text: 'ความครบถ้วนของเล่มนี้', sz: 30, bold: true, fill: 'F8FAFC' }, { text: coverageRowText, sz: 30, bold: true, color: accentColor }] },
        { cells: [{ text: 'วันที่จัดทำรูปเล่ม', sz: 30, bold: true, fill: 'F8FAFC' }, { text: generatedDateThai, sz: 30 }] }
      ], [2800, 5506], { borderColor: '94A3B8', borderSz: 6 }),
      '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
      buildSarabunPara_(tocTitle, { sz: 36, bold: true, color: accentColor, jc: 'center', before: 60, after: 80, keepNext: true }),
      tocTableXml,
      '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
    ].join('');
  }

  function sanitizeXmlAttrVal_(val) {
    return String(val || '').replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  function convertFloatingAnchorsToInline_(bodyXml = '') {
    const MAX_EMU_W = 5274310;
    return String(bodyXml || '').replace(/<w:p\b[\s\S]*?<\/w:p>/gi, (pXml) => {
      if (!/<wp:anchor\b/i.test(pXml)) return pXml;
      return pXml.replace(/<wp:anchor\b[^>]*>([\s\S]*?)<\/wp:anchor>/gi, (fullAnchor, inner) => {
        const graphicM = /<a:graphic\b[\s\S]*?<\/a:graphic>/i.exec(inner);
        if (!graphicM) return fullAnchor;
        let extentXml = '<wp:extent cx="3600000" cy="2400000"/>';
        const extM = /<wp:extent\b([^>]*?)\/?\s*>/i.exec(inner);
        if (extM) {
          const cxM = /\bcx\s*=\s*"(\d+)"/i.exec(extM[1]);
          const cyM = /\bcy\s*=\s*"(\d+)"/i.exec(extM[1]);
          let cx = cxM ? Number(cxM[1]) : 3600000;
          let cy = cyM ? Number(cyM[1]) : 2400000;
          if (cx > MAX_EMU_W && cx > 0) {
            cy = Math.round(cy * (MAX_EMU_W / cx));
            cx = MAX_EMU_W;
          }
          extentXml = `<wp:extent cx="${cx}" cy="${cy}"/>`;
        }
        const docPrM = /<wp:docPr\b[^>]*?(?:\/>|>[\s\S]*?<\/wp:docPr>)/i.exec(inner);
        const docPrXml = docPrM ? docPrM[0] : '<wp:docPr id="1" name="Picture"/>';
        const cNvM = /<wp:cNvGraphicFramePr\b[^>]*?(?:\/>|>[\s\S]*?<\/wp:cNvGraphicFramePr>)/i.exec(inner);
        const cNvXml = cNvM ? cNvM[0] : '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>';
        return `<wp:inline distT="0" distB="0" distL="0" distR="0">${extentXml}<wp:effectExtent l="0" t="0" r="0" b="0"/>${docPrXml}${cNvXml}${graphicM[0]}</wp:inline>`;
      });
    });
  }

  function sanitizeAndRemapDocxBodyForMerge(documentXml = '', relsXml = '', partIndex = 1, startRId = 20) {
    let nextRId = Number(startRId || 20);
    const idMap = {};
    const mediaToCopy = [];
    const newRelationships = [];

    if (relsXml) {
      const relTagRegex = /<Relationship\b([^>]*?)\/?\s*>/gi;
      let m;
      while ((m = relTagRegex.exec(relsXml)) !== null) {
        const attrs = m[1];
        const idM = /\bId\s*=\s*"([^"]+)"/i.exec(attrs);
        const typeM = /\bType\s*=\s*"([^"]+)"/i.exec(attrs);
        const targetM = /\bTarget\s*=\s*"([^"]+)"/i.exec(attrs);
        const modeM = /\bTargetMode\s*=\s*"([^"]+)"/i.exec(attrs);
        if (!idM || !typeM || !targetM) continue;

        const oldId = idM[1];
        const relType = typeM[1];
        const target = targetM[1];
        const targetMode = modeM ? modeM[1] : '';

        if (relType.endsWith('/image') && targetMode.toLowerCase() !== 'external') {
          const cleanTarget = target.replace(/^\/+/, '').replace(/^(\.\.\/)+/, '');
          const baseName = sanitizeXmlAttrVal_(cleanTarget.split('/').pop() || 'img.png');
          const newRId = `rId${nextRId++}`;
          const newTarget = `media/part${partIndex}_${baseName}`;
          const oldZipPath = cleanTarget.startsWith('word/') ? cleanTarget : `word/${cleanTarget}`;
          const newZipPath = `word/${newTarget}`;
          idMap[oldId] = newRId;
          mediaToCopy.push({ oldTarget: cleanTarget, oldZipPath, newZipPath, newTarget, rId: newRId, type: relType });
          newRelationships.push({ rId: newRId, type: relType, target: newTarget, targetMode: '' });
        } else if (relType.endsWith('/hyperlink') && targetMode.toLowerCase() === 'external') {
          const newRId = `rId${nextRId++}`;
          idMap[oldId] = newRId;
          newRelationships.push({ rId: newRId, type: relType, target, targetMode: 'External' });
        }
      }
    }

    const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(String(documentXml || ''));
    let bodyXml = bodyMatch ? bodyMatch[1] : String(documentXml || '');

    bodyXml = bodyXml
      .replace(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/gi, '')
      .replace(/<w:sectPr\b[^>]*\/>/gi, '')
      .replace(/<w:headerReference\b[^>]*\/>/gi, '')
      .replace(/<w:footerReference\b[^>]*\/>/gi, '')
      .replace(/<w:footnoteReference\b[^>]*\/>/gi, '')
      .replace(/<w:endnoteReference\b[^>]*\/>/gi, '')
      .replace(/<w:commentReference\b[^>]*\/>/gi, '')
      .replace(/<w:commentRangeStart\b[^>]*\/>/gi, '')
      .replace(/<w:commentRangeEnd\b[^>]*\/>/gi, '')
      .replace(/<w:altChunk\b[^>]*\/>/gi, '');

    bodyXml = bodyXml.replace(/<w:hyperlink\b([^>]*)>([\s\S]*?)<\/w:hyperlink>/gi, (full, attrs, inner) => {
      const ridM = /\br:id\s*=\s*"([^"]+)"/i.exec(attrs);
      if (ridM && idMap[ridM[1]]) return full;
      return inner;
    });

    bodyXml = bodyXml.replace(/\s(r:(?:embed|link|id))\s*=\s*"([^"]+)"/gi, (full, attrName, oldId) => {
      return idMap[oldId] ? ` ${attrName}="${idMap[oldId]}"` : '';
    });

    bodyXml = convertFloatingAnchorsToInline_(bodyXml);
    bodyXml = bodyXml
      .replace(/\s+w:eastAsia\s*=\s*"[^"]*"/gi, '')
      .replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/gi, (fullRPr, inner) => {
        let next = inner;
        if (!/<w:noProof\b/i.test(next)) next += '<w:noProof/>';
        if (!/<w:cs\b/i.test(next)) next += '<w:cs/>';
        return `<w:rPr>${next}</w:rPr>`;
      });
    bodyXml = bodyXml.replace(/(<w:p\b[\s\S]*?<\/w:p>)/gi, (pXml) => {
      if (!/<w:drawing\b/i.test(pXml) || !/<w:t(?:\s[^>]*)?>[\s\S]*?\S[\s\S]*?<\/w:t>/i.test(pXml)) return pXml;
      return pXml.replace(/(<w:r(?:\s[^>]*)?>\s*(?:<w:rPr>[\s\S]*?<\/w:rPr>\s*)?)(<w:drawing\b[\s\S]*?<\/w:drawing>)(\s*<\/w:r>)/gi, '$1<w:br/>$2<w:br/>$3');
    });

    let shapeSeq = 0;
    bodyXml = bodyXml
      .replace(/(<w:bookmark(?:Start|End)\b[^>]*?\bw:id\s*=\s*")(\d+)(")/gi, (_, p1, idNum, p3) => `${p1}${Number(partIndex) * 10000 + Number(idNum)}${p3}`)
      .replace(/(<wp:docPr\b[^>]*?\bid\s*=\s*")(\d+)(")/gi, (_, p1, _idNum, p3) => {
        shapeSeq += 1;
        return `${p1}${Number(partIndex) * 10000 + shapeSeq}${p3}`;
      });

    return { bodyXml: bodyXml.trim(), mediaToCopy, newRelationships, nextRId };
  }

  /* ---- v11: Canonical Smart Key Extractor, Smart Exam Assembler & Official IOC Helpers (1:1 synced with core_logic.js) ---- */
  function extractWordTopLevelBlocks_(bodyXml = '') {
    const s = String(bodyXml || '');
    const blocks = [];
    const openRe = /<(w:p|w:tbl)(?=[\s>\/])/gi;
    let idx = 0;

    while (idx < s.length) {
      openRe.lastIndex = idx;
      const m = openRe.exec(s);
      if (!m) break;

      const startIdx = m.index;
      const tagName = m[1];
      const tagRe = new RegExp(`<(?:(\\/))?${tagName}(?=[\\s>\\/])[^>]*>`, 'gi');
      tagRe.lastIndex = startIdx;

      let depth = 0;
      let endIdx = -1;
      let tm;
      while ((tm = tagRe.exec(s)) !== null) {
        const fullTag = tm[0];
        const isClosing = !!tm[1];
        const isSelfClosing = !isClosing && /\/\s*>$/.test(fullTag);
        if (isSelfClosing) {
          if (depth === 0) {
            endIdx = tm.index + fullTag.length;
            break;
          }
          continue;
        }
        depth += isClosing ? -1 : 1;
        if (depth === 0) {
          endIdx = tm.index + fullTag.length;
          break;
        }
      }

      if (endIdx === -1) break;
      const blockXml = s.slice(startIdx, endIdx);
      blocks.push({
        tag: tagName.toLowerCase(),
        xml: blockXml,
        text: extractPlainTextFromDocxXml(blockXml)
      });
      idx = endIdx;
    }

    return blocks;
  }

  function isPlaceholderOrChromeBlock_(block, options = {}) {
    const txt = String(block && block.text || '').replace(/\s+/g, ' ').trim();
    const hasMedia = /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(String(block && block.xml || ''));
    if (hasMedia) return false;
    if (!txt) return true;

    if (/แบบทดสอบคู่ขนาน Pre-Post O-NET|ฉบับนักเรียน\s*\(|ฉบับครูผู้สอน|\[ลับเฉพาะครู|^ประกอบด้วย\s*ผังข้อสอบ|^ช่วงข้อสอบที่ล็อก/i.test(txt)) return true;
    if (/^รายวิชา:.*ชุดข้อสอบ:|^ขอบเขตและช่วงข้อที่รับผิดชอบ:|^ชื่อ-สกุล:\s*\.+/i.test(txt)) return true;
    if (/^คำชี้แจงสำหรับคณะกรรมการและนักเรียน/.test(txt)) return true;
    if (/^1\.\s*แบบทดสอบชุดนี้ล็อกหมายเลขข้อ|^2\.\s*ให้นักเรียนอ่านคำสั่งแต่ละตอน/.test(txt)) return true;
    if (/คำแนะนำสำหรับผู้จัดทำ:\s*คลิกในช่องนี้|\[กรอบวาง.*In Line with Text|\[พื้นที่สำหรับภาพประกอบข้อสอบ/i.test(txt)) return true;
    if (/^ตารางสรุปช่วงเลขข้อสอบตามผัง สทศ\.|^ส่วนที่ 1:\s*ผังข้อสอบและตารางสรุปเฉลย|^ส่วนที่ 2:\s*ตัวข้อสอบ เฉลย/.test(txt)) return true;
    if (/^ตอนที่\s*[1-9๑-๙]+\s*(?:ข้อสอบ|แบบปรนัย|แบบระบาย|แบบเลือกตอบ|แบบอัตนัย|ข้อสอบภาษาอังกฤษ)/.test(txt)) return true;

    if (block.tag === 'w:tbl') {
      if (/ช่วงเลขข้อ\s*\(ล็อก\)|ผังข้อสอบ|รหัสตัวชี้วัด\s*\(O-NET\s*2569\)|เฉลยคำตอบ/.test(txt)) return true;
    }
    return false;
  }

  function extractAnswerKeysFromTeacherDocxXml(documentXml = '', subjectCode = '61') {
    const sub = String(subjectCode || '61');
    const bpItems = NIETS_2569_EXAM_ITEMS[sub] || NIETS_2569_EXAM_ITEMS['61'];
    const itemTypeMap = new Map();
    bpItems.forEach((it) => itemTypeMap.set(Number(it.itemNo), it.itemType));

    const keys = {};
    const warnings = [];
    const subOrderParts = {};

    function tryStoreKey(itemNo, rawCandidate) {
      const num = Number(itemNo);
      const iType = itemTypeMap.get(num);
      if (!iType) return;
      const cleaned = normalizeThaiDigits(rawCandidate)
        .replace(/\[.*?\]/g, '')
        .replace(/\(.*?\)/g, '')
        .trim();
      if (!cleaned || /\.\.\.|ระบุคำตอบ/.test(cleaned)) return;

      const firstToken = cleaned.split(/\s+/)[0].replace(new RegExp('^ข้อ\\s*', 'i'), '');
      const cand = iType === 'COMPLEX_MC' || iType === 'ORDER' ? firstToken : (normalizeNumericAnswer(firstToken) !== null ? firstToken : firstToken);
      const chk = validateExamKeyByType(iType, cand, sub);
      if (chk.ok) {
        keys[num] = chk.normalized;
      }
    }

    /* 1. Parse summary blueprint table rows (e.g. "ข้อ 12 | ค 1.1 ป.6/12 | ... | 125") */
    const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/gi;
    let trM;
    while ((trM = trRegex.exec(String(documentXml || ''))) !== null) {
      const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/gi;
      const cellsText = [];
      let tcM;
      while ((tcM = tcRegex.exec(trM[0])) !== null) {
        cellsText.push(extractPlainTextFromDocxXml(tcM[0]).replace(/\s+/g, ' ').trim());
      }
      if (cellsText.length >= 2) {
        const firstCell = normalizeThaiDigits(cellsText[0]);
        const itemMatch = /^\s*(?:ข้อ\s*)?(\d{1,2})\s*$/.exec(firstCell);
        if (itemMatch) {
          const rawAns = cellsText[cellsText.length - 1];
          tryStoreKey(Number(itemMatch[1]), rawAns);
        }
      }
    }

    /* 2. Parse inline teacher solution paragraphs (takes precedence or fills missing) */
    const plainLines = normalizeThaiDigits(extractPlainTextFromDocxXml(documentXml)).split(/\r?\n/);
    plainLines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      /* Match "ข้อ 21.1 ... ตอบ/เฉลย ..." or "เฉลย ข้อ 21.1: ..." */
      const subOrderM = /(?:เฉลย\s*)?ข้อ\s*21\.([12])\s*[:=\-]?\s*(?:เฉลย|ตอบ(?:ข้อ)?|ลำดับคำตอบ)?\s*[:=\-]?\s*([0-9]+(?:[-,\s]+[0-9]+)+)/i.exec(trimmed);
      if (subOrderM) {
        const subIdx = subOrderM[1];
        const seq = normalizeOrderSequence(subOrderM[2]);
        if (seq && seq.indexOf('-') !== -1) {
          subOrderParts[subIdx] = seq;
        }
      }

      const ansM = /เฉลย\s*ข้อ\s*(\d{1,2})\s*[:=\-]?\s*(?:ตอบ(?:ข้อ)?|คะแนนเต็ม)?\s*[:=\-]?\s*([^\s|]+(?:\|(?:ใช่|ไม่ใช่|Y|N|[0-9-]+))*)/i.exec(trimmed);
      if (ansM) {
        tryStoreKey(Number(ansM[1]), ansM[2]);
      }
    });

    if (subOrderParts['1'] && subOrderParts['2']) {
      tryStoreKey(21, `${subOrderParts['1']}|${subOrderParts['2']}`);
    }

    const count = Object.keys(keys).length;
    if (count === 0) {
      warnings.push('ไม่พบเฉลยที่ตรงรูปแบบในไฟล์ฉบับครู (กรุณาตรวจสอบตารางสรุปเฉลย หรือบรรทัด "เฉลย ข้อ X: ตอบ ...")');
    }
    return { keys, count, warnings };
  }

  function buildNietsExamBookletFrontMatterXml(params = {}) {
    const subjectCode = String(params.subjectCode || '61');
    const subjectName = String(params.subjectName || SUBJECT_NAMES[subjectCode] || `รายวิชา (${subjectCode})`);
    const examRound = String(params.examRound || 'PRE').toUpperCase();
    const editionLabel = String(params.editionLabel || 'ฉบับนักเรียน');
    const isTeacher = /ครู/.test(editionLabel) || String(params.targetAudience || '').toUpperCase() === 'TEACHER';
    const examCodeNo = examRound === 'POST' ? '200' : '100';
    const roundTitle = examRound === 'POST' ? 'Post O-NET (หลังติว)' : 'Pre O-NET (ก่อนติว)';
    const bpItems = NIETS_2569_EXAM_ITEMS[subjectCode] || [];
    const totalItems = Number(params.totalItems || bpItems.length || 20);
    const schoolClusterName = String(params.schoolClusterName || 'กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 (8 โรงเรียน)');
    const generatedDateThai = String(params.generatedDateThai || formatThaiDateFull(new Date()));
    const chapters = Array.isArray(params.chapters) ? params.chapters : [];
    const examChecklist = Array.isArray(params.examChecklist) ? params.examChecklist : [];

    const borderCol = isTeacher ? '991B1B' : '1E293B';
    const fillCol = isTeacher ? 'FEF2F2' : 'F8FAFC';
    const accentCol = isTeacher ? '991B1B' : '1B4332';
    const softHdrFill = isTeacher ? 'FEF2F2' : 'ECFDF5';

    let itemSummaryText = `${totalItems} ข้อ | คะแนนเต็ม 100 คะแนน`;
    let missingNotePara = '';
    if (examChecklist.length > 0) {
      const authoredCount = examChecklist.filter((x) => x.authored).length;
      const missingNos = examChecklist.filter((x) => !x.authored).map((x) => x.itemNo);
      if (authoredCount > 0 && missingNos.length > 0) {
        itemSummaryText = `บรรจุข้อสอบจริงแล้ว ${authoredCount} จาก ${totalItems} ข้อ (รอต้นฉบับข้อ ${missingNos.join(', ')}) | คะแนนเต็มตามผัง 100 คะแนน`;
        missingNotePara = buildSarabunPara_(
          `หมายเหตุสถานะชุดข้อสอบ: ขณะนี้มีข้อสอบที่พิมพ์เนื้อหาสมบูรณ์แล้ว ${authoredCount}/${totalItems} ข้อ (ยังรอต้นฉบับเพิ่มเติมในข้อที่ ${missingNos.join(', ')})`,
          { sz: 28, bold: true, color: 'B45309', jc: 'left', before: 40, after: 40 }
        );
      } else if (authoredCount === totalItems) {
        itemSummaryText = `${totalItems} ข้อ (ครบ 100% ตามผัง สทศ.) | คะแนนเต็ม 100 คะแนน`;
      }
    }

    const secMap = new Map();
    bpItems.forEach((it) => {
      const sNo = Number(it.sectionNo || 1);
      if (!secMap.has(sNo)) {
        secMap.set(sNo, { sectionNo: sNo, itemType: it.itemType, items: [], totalPts: 0 });
      }
      const g = secMap.get(sNo);
      g.items.push(it);
      g.totalPts = roundScore(g.totalPts + Number(it.weight || 0));
    });

    let page2TablesXml = '';
    if (!isTeacher && secMap.size > 0) {
      const structRows = [{
        isHeader: true,
        cells: [
          { text: 'ตอนที่', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
          { text: 'รูปแบบข้อสอบตามผัง สทศ. 2569', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
          { text: 'ช่วงข้อสอบ (จำนวนข้อ)', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
          { text: 'คะแนนรวม', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' }
        ]
      }];
      Array.from(secMap.values()).forEach((sec) => {
        structRows.push({
          cells: [
            { text: `ตอนที่ ${sec.sectionNo}`, sz: 28, bold: true, jc: 'center' },
            { text: formatExamItemTypeLabel_(sec.itemType), sz: 28, jc: 'left' },
            { text: `${formatLockedRangeSummary_(sec.items)} (รวม ${sec.items.length} ข้อ)`, sz: 28, jc: 'center' },
            { text: `${sec.totalPts} คะแนน`, sz: 28, bold: true, jc: 'center' }
          ]
        });
      });
      structRows.push({
        cells: [
          { text: 'รวมทั้งฉบับ', sz: 28, bold: true, fill: 'F8FAFC', jc: 'center' },
          { text: 'แบบทดสอบวัดผลสัมฤทธิ์ตามมาตรฐาน สทศ. (สอบกระดาษ)', sz: 28, bold: true, fill: 'F8FAFC', jc: 'left' },
          { text: `ข้อ 1–${totalItems} (${totalItems} ข้อ)`, sz: 28, bold: true, fill: 'F8FAFC', jc: 'center' },
          { text: '100 คะแนน', sz: 28, bold: true, fill: 'F8FAFC', color: accentCol, jc: 'center' }
        ]
      });
      page2TablesXml = buildFixedTable_(structRows, [1100, 3306, 2300, 1600], { borderColor: borderCol, borderSz: 6 }) + missingNotePara;
    } else {
      const tocRows = [{
        isHeader: true,
        cells: [
          { text: 'ลำดับ', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
          { text: 'สาระการเรียนรู้', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
          { text: 'ช่วงข้อสอบที่จัดทำจริง', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
          { text: 'ผู้จัดทำ / โรงเรียน', sz: 28, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' }
        ]
      }];
      chapters.forEach((ch, idx) => {
        const rawSub = String(ch.scopeSummary || ch.subStandard || ch.fileName || '-');
        const cleanSub = /^ALL$/i.test(rawSub.trim()) ? 'ครบทั้งสาระ' : rawSub;
        tocRows.push({
          cells: [
            { text: `${idx + 1}`, sz: 28, jc: 'center' },
            { text: String(ch.strandLabel || `สาระที่ ${ch.strandNo || (idx + 1)}`), sz: 28, jc: 'left' },
            { text: cleanSub, sz: 26, jc: 'left' },
            { text: String(ch.authorSchool || '-'), sz: 26, jc: 'left' }
          ]
        });
      });
      page2TablesXml = buildFixedTable_(tocRows, [900, 2200, 2906, 2300], { borderColor: borderCol, borderSz: 6 }) + missingNotePara;

      if (examChecklist.length > 0) {
        const chkRows = [{
          isHeader: true,
          cells: [
            { text: 'ข้อที่', sz: 26, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
            { text: 'สาระ / ตัวชี้วัด', sz: 26, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
            { text: 'รูปแบบข้อสอบ', sz: 26, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' },
            { text: 'สถานะในเล่ม / ผู้จัดทำต้นฉบับ', sz: 26, bold: true, fill: softHdrFill, color: accentCol, jc: 'center' }
          ]
        }];
        examChecklist.forEach((chk) => {
          chkRows.push({
            cells: [
              { text: `ข้อ ${chk.itemNo}`, sz: 26, bold: true, jc: 'center' },
              { text: `สาระที่ ${chk.strandNo} (${chk.indicatorCode})`, sz: 26, jc: 'left' },
              { text: formatExamItemTypeLabel_(chk.itemType), sz: 24, jc: 'left' },
              {
                text: chk.authored ? `✓ พร้อมสอบ — ${chk.authorLabel || 'คณะกรรมการ'}` : '⏳ รอต้นฉบับข้อสอบ',
                sz: 26, bold: !!chk.authored, fill: chk.authored ? softHdrFill : 'F8FAFC', color: chk.authored ? accentCol : 'B45309', jc: 'left'
              }
            ]
          });
        });
        page2TablesXml += buildSarabunPara_('ตารางตรวจสอบความครบถ้วนรายข้อตามผัง สทศ. 2569', { sz: 32, bold: true, color: accentCol, jc: 'left', before: 120, after: 40, keepNext: true }) +
          buildFixedTable_(chkRows, [950, 2350, 2306, 2700], { borderColor: borderCol, borderSz: 6 });
      }
    }

    const page2Title = isTeacher
      ? 'คำชี้แจงในการทำแบบทดสอบ และผังตรวจสอบต้นฉบับชุดข้อสอบ'
      : 'คำชี้แจงในการทำแบบทดสอบ และโครงสร้างข้อสอบประจำวิชา';

    return [
      buildFixedTable_(
        [{
          cells: [{
            fill: fillCol,
            paras: [
              buildSarabunPara_('การทดสอบระดับกลุ่มโรงเรียนศรีเสาวภาค คู่ขนาน O-NET ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569', { sz: 36, bold: true, color: '0F172A', jc: 'center', before: 120, after: 40 }),
              buildSarabunPara_(schoolClusterName, { sz: 32, bold: true, color: '334155', jc: 'center', before: 0, after: 60 }),
              buildSarabunPara_(`รหัสวิชา ${subjectCode}  รายวิชา ${subjectName}`, { sz: 46, bold: true, color: accentCol, jc: 'center', before: 60, after: 40 }),
              buildSarabunPara_(`[  รหัสชุดข้อสอบ ${examCodeNo}  |  ${roundTitle}  |  ${editionLabel}  ]`, { sz: 36, bold: true, color: isTeacher ? '991B1B' : '0F172A', jc: 'center', before: 20, after: 120 })
            ]
          }]
        }],
        [8306],
        { borderColor: borderCol, borderSz: 12 }
      ),
      buildSarabunPara_('', { sz: 24, before: 120, after: 120 }),
      buildFixedTable_(
        [
          { cells: [{ text: 'ระดับชั้นที่ทดสอบ', sz: 30, bold: true, fill: 'F8FAFC' }, { text: 'ประถมศึกษาปีที่ 6 (ตามโครงสร้างข้อสอบ สทศ. ปีการศึกษา 2569)', sz: 30 }] },
          { cells: [{ text: 'จำนวนข้อสอบทั้งฉบับ', sz: 30, bold: true, fill: 'F8FAFC' }, { text: itemSummaryText, sz: 30, bold: true }] },
          { cells: [{ text: 'วันที่จัดทำรูปเล่ม', sz: 30, bold: true, fill: 'F8FAFC' }, { text: generatedDateThai, sz: 30 }] }
        ],
        [2800, 5506],
        { borderColor: '94A3B8', borderSz: 6 }
      ),
      buildSarabunPara_('', { sz: 20, before: 100, after: 100 }),
      buildFixedTable_(
        [{
          cells: [{
            fill: 'FEFCE8',
            paras: [
              buildSarabunPara_('คำเตือนสำคัญในการสอบ', { sz: 34, bold: true, color: '854D0E', jc: 'center', before: 80, after: 20 }),
              buildSarabunPara_('1. ห้ามเปิดข้อสอบจนกว่ากรรมการคุมสอบจะอนุญาต', { sz: 32, bold: true, color: '0F172A', jc: 'center', before: 20, after: 20 }),
              buildSarabunPara_('2. ห้ามนำข้อสอบออกจากห้องสอบโดยเด็ดขาด', { sz: 32, bold: true, color: '0F172A', jc: 'center', before: 10, after: 80 })
            ]
          }]
        }],
        [8306],
        { borderColor: 'CA8A04', borderSz: 8 }
      ),
      '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
      buildSarabunPara_(page2Title, { sz: 38, bold: true, color: accentCol, jc: 'center', before: 60, after: 60, keepNext: true }),
      buildSarabunPara_('1. แบบทดสอบฉบับนี้จัดเรียงข้อสอบตามลำดับผังการสร้างข้อสอบ (Test Blueprint) ของสถาบันทดสอบทางการศึกษาแห่งชาติ (สทศ.) ครบทุกสาระการเรียนรู้', { sz: 30, firstLine: 720, before: 16, after: 30 }),
      buildSarabunPara_('2. ให้นักเรียนตรวจนับจำนวนหน้าและหมายเลขข้อให้ครบถ้วนตั้งแต่ข้อที่ 1 ถึงข้อสุดท้าย ก่อนลงมือทำข้อสอบ และระบายคำตอบลงในกระดาษคำตอบอย่างรอบคอบ', { sz: 30, firstLine: 720, before: 10, after: 60 }),
      page2TablesXml,
      '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
    ].join('');
  }

  function stripRegexesAcrossWT_(pXml, regexList = []) {
    if (!pXml || !regexList.length) return pXml;
    const wtRe = /<w:t(\s[^>]*)?>([\s\S]*?)<\/w:t>/gi;
    const nodes = [];
    let fullDecoded = '';
    let m;
    while ((m = wtRe.exec(pXml)) !== null) {
      const dec = decodeDocxXmlEntities_(m[2]);
      nodes.push({
        fullMatchStart: m.index,
        fullMatchEnd: m.index + m[0].length,
        attrs: m[1] || '',
        decoded: dec,
        charStart: fullDecoded.length,
        charEnd: fullDecoded.length + dec.length
      });
      fullDecoded += dec;
    }
    if (!nodes.length || !fullDecoded) return pXml;

    const keep = new Uint8Array(fullDecoded.length);
    keep.fill(1);
    let changed = false;

    regexList.forEach((rx) => {
      const flags = rx.flags.includes('g') ? rx.flags : rx.flags + 'g';
      const localRx = new RegExp(rx.source, flags);
      let rm;
      while ((rm = localRx.exec(fullDecoded)) !== null) {
        if (!rm[0]) {
          localRx.lastIndex += 1;
          continue;
        }
        for (let k = rm.index; k < rm.index + rm[0].length; k++) {
          keep[k] = 0;
          changed = true;
        }
      }
    });

    if (!changed) return pXml;

    let outXml = '';
    let cursor = 0;
    nodes.forEach((nd) => {
      outXml += pXml.slice(cursor, nd.fullMatchStart);
      let nextStr = '';
      for (let i = nd.charStart; i < nd.charEnd; i++) {
        if (keep[i]) nextStr += fullDecoded[i];
      }
      const spaceAttr = /\bxml:space\s*=/.test(nd.attrs) ? nd.attrs : `${nd.attrs} xml:space="preserve"`;
      outXml += `<w:t${spaceAttr}>${escapeDocxXmlText(nextStr)}</w:t>`;
      cursor = nd.fullMatchEnd;
    });
    outXml += pXml.slice(cursor);
    return outXml;
  }

  function extractLargeDiagramRunsFromPara_(pXml) {
    const s = String(pXml || '');
    if (!/<w:drawing\b|<w:pict\b/i.test(s)) {
      return { textParaXml: s, diagramParasXml: [] };
    }
    const diagramParasXml = [];
    const cleanedPara = s.replace(/<w:r(?:\s[^>]*)?>(?:(?!<\/w:r>)[\s\S])*?(?:<mc:AlternateContent\b[\s\S]*?<\/mc:AlternateContent>|<w:drawing\b[\s\S]*?<\/w:drawing>|<w:pict\b[\s\S]*?<\/w:pict>)(?:(?!<\/w:r>)[\s\S])*?<\/w:r>/gi, (runXml) => {
      const extM = /<wp:extent\b[^>]*?\bcx\s*=\s*"(\d+)"[^>]*?\bcy\s*=\s*"(\d+)"/i.exec(runXml) ||
                   /<wp:extent\b[^>]*?\bcy\s*=\s*"(\d+)"[^>]*?\bcx\s*=\s*"(\d+)"/i.exec(runXml);
      if (extM && Math.max(Number(extM[1]), Number(extM[2])) < 1050000) {
        return runXml;
      }
      if (/<w:t(?:\s[^>]*)?>[\s\S]*?\S[\s\S]*?<\/w:t>/i.test(runXml)) {
        return runXml;
      }
      const cleanRun = runXml.replace(/<w:br\b[^>]*\/?>/gi, '');
      diagramParasXml.push(`<w:p><w:pPr><w:spacing w:before="40" w:after="40"/><w:keepNext/><w:jc w:val="center"/></w:pPr>${cleanRun}</w:p>`);
      return '';
    });
    return { textParaXml: cleanedPara, diagramParasXml };
  }

  function buildStandardNumericAnswerBox_(itemNo) {
    return buildFixedTable_(
      [{
        cells: [{
          fill: 'F8FAFC',
          text: `ช่องเขียน/ระบายคำตอบข้อที่ ${itemNo}:    [       ]  [       ]  [       ]    (คำตอบเป็นจำนวนเต็ม 000–999 : หลักร้อย-หลักสิบ-หลักหน่วย)`,
          sz: 28, bold: true, color: '1E293B', jc: 'left', before: 24, after: 24
        }]
      }],
      [8306],
      { borderColor: '94A3B8', borderSz: 4, cellPad: { top: 50, bottom: 50, left: 140, right: 120 } }
    );
  }

  function formatAlignedMc4ChoicesXml_(choicesMap, isTeacher = false) {
    const c1 = String(choicesMap['1'] || '').trim();
    const c2 = String(choicesMap['2'] || '').trim();
    const c3 = String(choicesMap['3'] || '').trim();
    const c4 = String(choicesMap['4'] || '').trim();
    const maxLen = Math.max(c1.length, c2.length, c3.length, c4.length);

    if (maxLen <= 34) {
      return [
        buildFixedTable_(
          [
            {
              cells: [
                { text: `1. ${c1}`, sz: 32, jc: 'left', before: 12, after: 12 },
                { text: `2. ${c2}`, sz: 32, jc: 'left', before: 12, after: 12 }
              ]
            },
            {
              cells: [
                { text: `3. ${c3}`, sz: 32, jc: 'left', before: 12, after: isTeacher ? 16 : 36 },
                { text: `4. ${c4}`, sz: 32, jc: 'left', before: 12, after: isTeacher ? 16 : 36 }
              ]
            }
          ],
          [4153, 4153],
          { borderNone: true, cellPad: { top: 16, bottom: 16, left: 360, right: 80 } }
        )
      ];
    }

    return [
      buildSarabunPara_(`1. ${c1}`, { sz: 32, jc: 'left', left: 680, hanging: 320, before: 12, after: 12 }),
      buildSarabunPara_(`2. ${c2}`, { sz: 32, jc: 'left', left: 680, hanging: 320, before: 12, after: 12 }),
      buildSarabunPara_(`3. ${c3}`, { sz: 32, jc: 'left', left: 680, hanging: 320, before: 12, after: 12 }),
      buildSarabunPara_(`4. ${c4}`, { sz: 32, jc: 'left', left: 680, hanging: 320, before: 12, after: isTeacher ? 20 : 50 })
    ];
  }

  function normalizeMathOrMediaChoiceParaXml_(pXml, isLastChoice = false, stripAnswerColors = false) {
    let out = stripRegexesAcrossWT_(pXml, [/\s*\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi]);
    if (stripAnswerColors) {
      out = out
        .replace(/<w:color\b[^>]*\/>/gi, '')
        .replace(/<w:highlight\b[^>]*\/>/gi, '');
    }
    let replacedLabel = false;
    out = out.replace(/<w:t(\s[^>]*)?>([\s\S]*?)<\/w:t>/gi, (full, attrs, inner) => {
      if (replacedLabel) return full;
      const dec = decodeDocxXmlEntities_(inner);
      if (!dec.trim()) return `<w:t${attrs || ''}></w:t>`;
      replacedLabel = true;
      const map = { 'ก': '1', 'ข': '2', 'ค': '3', 'ง': '4', 'A': '1', 'B': '2', 'C': '3', 'D': '4', 'a': '1', 'b': '2', 'c': '3', 'd': '4' };
      const nextDec = dec.replace(/^\s*(?:([กขคงA-Da-d])[\.\)]\s*|\(([1-4])\)\s*|([1-4])[\.\)]\s*)/, (_, thLet, pNum, dNum) => {
        const n = thLet ? map[thLet] : (pNum || dNum);
        return `${n}. `;
      });
      const spaceAttr = /\bxml:space\s*=/.test(attrs || '') ? (attrs || '') : `${attrs || ''} xml:space="preserve"`;
      return `<w:t${spaceAttr}>${escapeDocxXmlText(nextDec)}</w:t>`;
    });

    const afterSpacing = isLastChoice ? 48 : 16;
    const cleanPPr = `<w:pPr><w:spacing w:before="14" w:after="${afterSpacing}" w:line="276" w:lineRule="auto"/><w:ind w:left="360"/><w:jc w:val="left"/></w:pPr>`;
    if (/<w:pPr\b[\s\S]*?<\/w:pPr>/i.test(out)) {
      out = out.replace(/<w:pPr\b[\s\S]*?<\/w:pPr>/i, cleanPPr);
    } else {
      out = out.replace(/^<w:p(\s[^>]*)?>/i, `<w:p$1>${cleanPPr}`);
    }
    return out;
  }

  function isExamBlockBoilerplateOnly_(txt) {
    const s = normalizeThaiDigits(String(txt || '')).replace(/\s+/g, ' ').trim();
    if (!s) return true;
    const withoutHint = s
      .replace(/\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi, '')
      .replace(/\[\s*[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*\]/gi, '')
      .replace(/^\s*ข้อ\s*\d{1,2}(?:\.\d{1,2})?\s*[\.\):]?\s*/i, '')
      .trim();
    if (!withoutHint) return true;
    if (isUneditedPlaceholderText_(withoutHint)) return true;
    if (/^\[(?:โจทย์อัตนัย|พิมพ์โจทย์|กรอบวาง|พื้นที่สำหรับ)[^\]]*\]$/i.test(withoutHint)) return true;
    if (/^ช่องเขียน\/ระบายคำตอบสำหรับข้อที่\s*\d+/i.test(s)) return true;
    if (/^คำสั่ง\s*:\s*(?:พิจารณาข้อความต่อไปนี้แล้วทำเครื่องหมาย|อ่านเรื่องหรือดูภาพที่กำหนด)/i.test(s)) return true;
    if (/^จงเรียงหมายเลขคำต่อไปนี้ให้เป็นประโยคที่ถูกต้องสมบูรณ์/i.test(withoutHint)) return true;
    if (/^(?:คำที่กำหนด|ลำดับคำตอบข้อ|บรรทัดที่\s*[123])\s*:/i.test(s) && /\.{4,}/.test(s)) return true;
    if (/ข้อความย่อย\s*\(ข้อ\s*\d+\.1/.test(s) && /\.{5,}/.test(s)) return true;
    if (/^[1-4กขคง][\.\)]\s*\.+(?:\s+[1-4กขคง][\.\)]\s*\.+)*$/i.test(withoutHint)) return true;
    if (/^เฉลย\s*ข้อ\s*\d+/i.test(s) && /\[อธิบาย|\[ระบุประโยคเต็ม|\[แสดงวิธีทำละเอียด|แนวคำตอบและเกณฑ์การให้คะแนนรูบริก\s*สทศ\./i.test(s)) {
      return true;
    }
    return false;
  }

  function cleanAndScoreExamItemCandidate_(rawBlocks = [], itemNo = 1, bpItem = null, targetAudience = 'STUDENT') {
    const isStudent = String(targetAudience || 'STUDENT').toUpperCase() === 'STUDENT';
    const itemType = String((bpItem && bpItem.itemType) || 'MC4').toUpperCase();

    let mediaCount = 0;
    let authoredChars = 0;

    rawBlocks.forEach((blk) => {
      const xml = String(blk.xml || '');
      mediaCount += (xml.match(/<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/gi) || []).length;
      if (/<m:oMath\b/i.test(xml)) authoredChars += 25;

      const normTxt = normalizeThaiDigits(String(blk.text || '')).replace(/\s+/g, ' ').trim();
      if (!isExamBlockBoilerplateOnly_(normTxt)) {
        const stripped = normTxt
          .replace(/^\s*ข้อ\s*\d{1,2}(?:\.\d{1,2})?\s*[\.\):]?\s*/i, '')
          .replace(/\[\s*[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*\]/gi, '')
          .replace(/\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi, '')
          .replace(/\s+/g, '');
        authoredChars += stripped.length;
      }
    });

    const hasRealContent = mediaCount > 0 || authoredChars >= 6;
    const contentScore = (mediaCount * 350) + authoredChars;
    if (!hasRealContent) {
      return { hasRealContent: false, contentScore: 0, blocks: [] };
    }

    const stripPatterns = [
      /\s*\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi,
      /\s*\[พิมพ์โจทย์[^\]]*\]/gi,
      /\s*\[(?:โจทย์อัตนัย|กรอบวาง|พื้นที่สำหรับ)[^\]]*\]/gi
    ];
    if (isStudent) {
      stripPatterns.push(
        /\s*\[\s*[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*\]/gi,
        /\s*\(\s*(?:มาตรฐาน\s*)?[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*\)/gi
      );
    }

    const working = [];
    let inTeacherSolution = false;
    rawBlocks.forEach((blk) => {
      const xml = String(blk.xml || '');
      const txt = normalizeThaiDigits(String(blk.text || '')).replace(/\s+/g, ' ').trim();
      const blkHasMedia = /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(xml);
      if (isStudent) {
        if (/^(?:เฉลย(?:\s|[:=\-]|ข้อ|ตอบ|$)|วิธีคิด|วิธีทำ|แนวคิด|คำอธิบายเฉลย|สรุปคำตอบ)/i.test(txt)) {
          inTeacherSolution = true;
          return;
        }
        if (inTeacherSolution) return;
      }
      if (!blkHasMedia && !/<m:oMath\b/i.test(xml) && !txt) return;
      working.push({
        tag: blk.tag,
        xml: blk.tag === 'w:p' ? stripRegexesAcrossWT_(xml, stripPatterns) : xml,
        rawText: txt,
        origHasNumPr: blk.tag === 'w:p' && /<w:numPr\b/i.test(xml)
      });
    });

    const formattedOut = [];
    let idx = 0;

    if (working.length > 0 && working[0].tag === 'w:p') {
      const firstDiagSplit = extractLargeDiagramRunsFromPara_(working[0].xml);
      const firstHasMathOrInlineImg = /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(firstDiagSplit.textParaXml);
      const stemPlain = extractPlainTextFromDocxXml(firstDiagSplit.textParaXml).replace(/\s+/g, ' ').trim();
      const origAfterMatch = /^\s*ข้อ\s*[0-9๐-๙]{1,2}\s*[\.\):]?\s*(?:[0-9๐-๙]{1,2}\s*[\.\)]\s*)?/i.exec(stemPlain);
      let afterNoText = origAfterMatch ? stemPlain.slice(origAfterMatch[0].length).trim() : stemPlain;
      afterNoText = afterNoText
        .replace(/(^|\])\s*\[\s*(?![ทควต]\s*\d+\.\d+)([^\[\]]{4,})\s*\]\s*$/, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim();

      if (!firstHasMathOrInlineImg) {
        if (!afterNoText && firstDiagSplit.diagramParasXml.length === 0 && working.length > 1) {
          const b1 = working[1];
          const b1Txt = extractPlainTextFromDocxXml(b1.xml).replace(/\s+/g, ' ').trim();
          const b1HasMediaOrMath = /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(b1.xml);
          const b1IsAnsBox = /ช่องเขียน\/ระบายคำตอบ|\[\s*\]\s*\[\s*\]|ข้อความย่อย|บรรทัดที่\s*1/.test(b1Txt);
          const b1CellCount = b1.tag === 'w:tbl' ? (b1.xml.match(/<w:tc\b/gi) || []).length : 0;

          if (b1.tag === 'w:tbl' && b1CellCount === 1 && !b1HasMediaOrMath && !b1IsAnsBox && b1Txt) {
            afterNoText = b1Txt
              .replace(/\s*\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi, '')
              .replace(isStudent ? /\s*[\[\(]\s*(?:มาตรฐาน\s*)?[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*[\]\)]/gi : /$^/, '')
              .trim();
            idx = 2;
          } else if (b1.tag === 'w:p' && !b1HasMediaOrMath && b1Txt && splitChoicesFromParagraphLine_(b1Txt).length === 0 && !/^ข้อ\s*\d+/.test(normalizeThaiDigits(b1Txt))) {
            afterNoText = b1Txt;
            idx = 2;
          } else {
            idx = 1;
          }
        } else {
          idx = 1;
        }

        const stemRuns = [{ text: `ข้อ ${itemNo}.`, sz: 32, bold: true }];
        if (afterNoText) stemRuns.push({ text: `  ${afterNoText}`, sz: 32, bold: false });
        formattedOut.push(buildMixedRunsPara_(stemRuns, {
          jc: 'left',
          before: 100,
          after: firstDiagSplit.diagramParasXml.length ? 20 : 28,
          keepNext: true
        }));
        formattedOut.push(...firstDiagSplit.diagramParasXml);
      } else {
        let preservedP = firstDiagSplit.textParaXml;
        const cleanStemPPr = '<w:pPr><w:spacing w:before="100" w:after="28" w:line="276" w:lineRule="auto"/><w:keepNext/><w:jc w:val="left"/></w:pPr>';
        if (/<w:pPr\b[\s\S]*?<\/w:pPr>/i.test(preservedP)) {
          preservedP = preservedP.replace(/<w:pPr\b[\s\S]*?<\/w:pPr>/i, cleanStemPPr);
        } else {
          preservedP = preservedP.replace(/^<w:p(\s[^>]*)?>/i, `<w:p$1>${cleanStemPPr}`);
        }
        formattedOut.push(preservedP, ...firstDiagSplit.diagramParasXml);
        idx = 1;
      }
    }

    let hasNumericBox = false;
    while (idx < working.length) {
      const cur = working[idx];

      if (itemType === 'MC4' && cur.tag === 'w:p') {
        const curPlain = extractPlainTextFromDocxXml(cur.xml).replace(/\s+/g, ' ').trim();
        const parsedFirst = splitChoicesFromParagraphLine_(curPlain);
        const looksMathChoice = /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(cur.xml) &&
          /^\s*(?:[1-4กขคงA-Da-d][\.\)]|\([1-4]\))/.test(normalizeThaiDigits(curPlain));

        if (parsedFirst.length > 0 || looksMathChoice) {
          const choiceBlocks = [];
          let j = idx;
          while (j < working.length && working[j].tag === 'w:p') {
            const jPlain = extractPlainTextFromDocxXml(working[j].xml).replace(/\s+/g, ' ').trim();
            if (/^เฉลย\s*ข้อ/i.test(normalizeThaiDigits(jPlain))) break;
            const jParsed = splitChoicesFromParagraphLine_(jPlain);
            const jMathChoice = /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(working[j].xml) &&
              /^\s*(?:[1-4กขคงA-Da-d][\.\)]|\([1-4]\))/.test(normalizeThaiDigits(jPlain));
            if (jParsed.length > 0 || jMathChoice) {
              choiceBlocks.push({ block: working[j], parsed: jParsed, hasRichXml: /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(working[j].xml) });
              j++;
            } else {
              break;
            }
          }

          const anyRichXml = choiceBlocks.some((x) => x.hasRichXml);
          if (!anyRichXml) {
            const choicesMap = {};
            choiceBlocks.forEach((cb) => {
              cb.parsed.forEach((ch) => {
                choicesMap[ch.key] = ch.text.replace(/\s+/g, ' ').trim();
              });
            });
            if (choicesMap['1'] && choicesMap['2'] && choicesMap['3'] && choicesMap['4']) {
              formattedOut.push(...formatAlignedMc4ChoicesXml_(choicesMap, !isStudent));
              idx = j;
              continue;
            }
          }

          choiceBlocks.forEach((cb, cIdx) => {
            formattedOut.push(normalizeMathOrMediaChoiceParaXml_(cb.block.xml, cIdx === choiceBlocks.length - 1 && isStudent, isStudent));
          });
          idx = j;
          continue;
        }

        if (
          cur.origHasNumPr &&
          idx + 3 < working.length &&
          [0, 1, 2, 3].every((k) => {
            const w = working[idx + k];
            if (!w || w.tag !== 'w:p' || !w.origHasNumPr) return false;
            const t = normalizeThaiDigits(extractPlainTextFromDocxXml(w.xml)).replace(/\s+/g, ' ').trim();
            return Boolean(t) && !/^(?:เฉลย|วิธีคิด|วิธีทำ|ข้อ\s*\d+)/i.test(t);
          })
        ) {
          const numPrBlocks = [working[idx], working[idx + 1], working[idx + 2], working[idx + 3]];
          const anyRichNumPr = numPrBlocks.some((w) => /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(w.xml));
          if (!anyRichNumPr) {
            const choicesMap = {};
            numPrBlocks.forEach((w, k) => {
              choicesMap[String(k + 1)] = extractPlainTextFromDocxXml(w.xml).replace(/\s+/g, ' ').trim();
            });
            if (choicesMap['1'] && choicesMap['2'] && choicesMap['3'] && choicesMap['4']) {
              formattedOut.push(...formatAlignedMc4ChoicesXml_(choicesMap, !isStudent));
              idx += 4;
              continue;
            }
          } else {
            numPrBlocks.forEach((w, k) => {
              const withNumXml = w.xml.replace(/<w:t(\s[^>]*)?>/i, `<w:t xml:space="preserve">${k + 1}. `);
              formattedOut.push(normalizeMathOrMediaChoiceParaXml_(withNumXml, k === 3 && isStudent, isStudent));
            });
            idx += 4;
            continue;
          }
        }
      }

      if (cur.tag === 'w:tbl') {
        const tblPlain = normalizeThaiDigits(extractPlainTextFromDocxXml(cur.xml)).replace(/\s+/g, ' ').trim();
        if (itemType === 'NUMERIC' && (/ช่องเขียน\/ระบายคำตอบ/.test(tblPlain) || /\[\s*\]\s*\[\s*\]/.test(tblPlain))) {
          hasNumericBox = true;
          formattedOut.push(buildStandardNumericAnswerBox_(itemNo));
          idx++;
          continue;
        }
        formattedOut.push(cur.xml);
        idx++;
        continue;
      }

      const diagSplit = extractLargeDiagramRunsFromPara_(cur.xml);
      const remPlain = extractPlainTextFromDocxXml(diagSplit.textParaXml).replace(/\s+/g, ' ').trim();
      const remHasRich = /<m:oMath\b|<w:drawing\b|<w:pict\b/i.test(diagSplit.textParaXml);

      if (diagSplit.diagramParasXml.length > 0) {
        formattedOut.push(...diagSplit.diagramParasXml);
      }
      if (remHasRich) {
        formattedOut.push(diagSplit.textParaXml);
      } else if (remPlain) {
        const isTeacherAns = /^เฉลย\s*ข้อ/i.test(normalizeThaiDigits(remPlain));
        formattedOut.push(buildSarabunPara_(remPlain, {
          sz: isTeacherAns ? 30 : 32,
          bold: isTeacherAns,
          color: isTeacherAns ? '991B1B' : '',
          jc: 'left',
          firstLine: isTeacherAns ? 360 : 0,
          before: 16,
          after: isTeacherAns ? 50 : 24,
          keepNext: !isTeacherAns
        }));
      }
      idx++;
    }

    if (itemType === 'NUMERIC' && !hasNumericBox) {
      formattedOut.push(buildStandardNumericAnswerBox_(itemNo));
    }

    return { hasRealContent: true, contentScore, blocks: formattedOut };
  }

  function findAnswerCompletionIndexInRawItem_(rawBlocks = [], bpItem = null) {
    const iType = String((bpItem && bpItem.itemType) || 'MC4').toUpperCase();
    let completionIdx = -1;
    let inSol = false;
    let consecutiveNumPr = 0;
    rawBlocks.forEach((blk, idx) => {
      const xml = String(blk.xml || '');
      const txt = normalizeThaiDigits(String(blk.text || '')).replace(/\s+/g, ' ').trim();
      const hasMedia = /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(xml);
      if (/^(?:เฉลย(?:\s|[:=\-]|ข้อ|ตอบ|$)|วิธีคิด|วิธีทำ|แนวคิด|คำอธิบายเฉลย)/i.test(txt)) {
        inSol = true;
        completionIdx = idx;
        return;
      }
      if (inSol && !hasMedia && !/^(?:อ่าน|พิจารณา|ใช้ข้อมูลต่อไปนี้)/.test(txt)) {
        completionIdx = idx;
        return;
      }
      if (iType === 'MC4' && blk.tag === 'w:p') {
        const parsed = splitChoicesFromParagraphLine_(txt);
        if (parsed.some((p) => p.key === '4') || /(?:^|\s)(?:4[\.\)]|\(4\)|ง[\.\)]|[Dd][\.\)])/.test(txt)) {
          completionIdx = idx;
          consecutiveNumPr = 0;
        } else if (idx > 0 && /<w:numPr\b/i.test(xml) && txt && !/^ข้อ\s*\d+/i.test(txt)) {
          consecutiveNumPr += 1;
          if (consecutiveNumPr >= 4) completionIdx = idx;
        } else {
          consecutiveNumPr = 0;
        }
      } else if (iType === 'NUMERIC' && blk.tag === 'w:tbl') {
        if (/ช่องเขียน\/ระบายคำตอบ|\[\s*\]\s*\[\s*\]/.test(txt)) completionIdx = idx;
      } else if (iType === 'COMPLEX_MC' && blk.tag === 'w:tbl') {
        if (/ใช่/.test(txt) && /ไม่ใช่/.test(txt)) completionIdx = idx;
      } else if (iType === 'ESSAY' && blk.tag === 'w:tbl') {
        if (/บรรทัดที่\s*3/.test(txt)) completionIdx = idx;
      }
    });
    return completionIdx;
  }

  function detachTrailingStimulusForNextItem_(prevCandidate, bpByNo) {
    if (!prevCandidate || !prevCandidate.rawBlocks || prevCandidate.rawBlocks.length < 2) return [];
    const bpItem = bpByNo.get(prevCandidate.itemNo) || null;
    const doneIdx = findAnswerCompletionIndexInRawItem_(prevCandidate.rawBlocks, bpItem);
    if (doneIdx < 0 || doneIdx >= prevCandidate.rawBlocks.length - 1) return [];

    const trailing = prevCandidate.rawBlocks.slice(doneIdx + 1);
    const hasStimulusOrMedia = trailing.some((b) => {
      const xml = String(b.xml || '');
      const txt = normalizeThaiDigits(String(b.text || '')).trim();
      return /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(xml) ||
        /(?:อ่าน|พิจารณา|จากแผนภูมิ|จากกราฟ|จากตาราง|จากภาพ|แผนภูมิ|กราฟแสดง)/i.test(txt);
    });
    if (!hasStimulusOrMedia) return [];

    prevCandidate.rawBlocks = prevCandidate.rawBlocks.slice(0, doneIdx + 1);
    return trailing;
  }

  function assembleSmartExamBodyXml(partEntries = [], params = {}) {
    const subjectCode = String(params.subjectCode || '61');
    const targetAudience = String(params.targetAudience || 'STUDENT').toUpperCase();
    const isTeacher = targetAudience === 'TEACHER';
    const bpItems = NIETS_2569_EXAM_ITEMS[subjectCode] || [];
    const bpByNo = new Map();
    const sectionByItem = new Map();
    bpItems.forEach((it) => {
      const no = Number(it.itemNo);
      bpByNo.set(no, it);
      sectionByItem.set(no, { no: it.sectionNo, title: it.sectionTitle });
    });

    const rawCandidatesByNo = new Map();
    let encounterSeq = 0;

    partEntries.forEach((part) => {
      const authorLabel = part.authorSchool ||
        `${part.teacherName || 'คณะกรรมการ'}${part.schoolId ? ' (' + getSchoolShortName(part.schoolId) + ')' : ''}`;
      const blocks = extractWordTopLevelBlocks_(part.bodyXml || '');
      let currentCand = null;
      let pendingLeading = [];

      blocks.forEach((blk) => {
        if (isPlaceholderOrChromeBlock_(blk, { targetAudience })) return;
        const cleanTxt = normalizeThaiDigits(blk.text || '').trim();
        const blkHasMedia = /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(blk.xml || '');
        if (!isTeacher && !blkHasMedia && /^เฉลย\s*ข้อ\s*\d+/i.test(cleanTxt)) return;

        const itemM = blk.tag === 'w:p'
          ? /^\s*ข้อ\s*(\d{1,2})(?:\.(\d{1,2}))?(?:\s*[.\):]|(?=\s+\[|\s+จง|\s+ข้อ|\s|$))/.exec(cleanTxt)
          : null;

        if (itemM) {
          const parentNo = Number(itemM[1]);
          const subNo = itemM[2] ? Number(itemM[2]) : null;
          if (subNo && currentCand && currentCand.itemNo === parentNo) {
            currentCand.rawBlocks.push(blk);
            return;
          }

          const detachedFromPrev = detachTrailingStimulusForNextItem_(currentCand, bpByNo);
          const allLeading = pendingLeading.concat(detachedFromPrev);
          pendingLeading = [];

          const groupIntroBlocks = [];
          const postHeaderStimulus = [];
          allLeading.forEach((lb) => {
            const lbTxt = normalizeThaiDigits(String(lb.text || '')).trim();
            if (/(?:ข้อ\s*\d+\s*[–\-]\s*\d+|items?\s*\d+\s*[–\-]\s*\d+)/i.test(lbTxt)) {
              groupIntroBlocks.push(lb.xml);
            } else {
              postHeaderStimulus.push(lb);
            }
          });

          currentCand = {
            itemNo: parentNo,
            seq: ++encounterSeq,
            authorLabel,
            isCompanionRescue: Boolean(part.isCompanionRescue),
            groupIntroBlocks,
            rawBlocks: [blk, ...postHeaderStimulus]
          };
          if (!rawCandidatesByNo.has(parentNo)) rawCandidatesByNo.set(parentNo, []);
          rawCandidatesByNo.get(parentNo).push(currentCand);
        } else if (currentCand) {
          currentCand.rawBlocks.push(blk);
        } else {
          pendingLeading.push(blk);
        }
      });
    });

    if (rawCandidatesByNo.size === 0) {
      const fallbackXml = partEntries.map((p, idx) => {
        const divider = idx > 0 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
        return divider + String(p.bodyXml || '');
      }).join('');
      return {
        usedFallback: true,
        itemCount: 0,
        authoredCount: 0,
        sortedItemNos: [],
        authoredItemNos: [],
        missingItemNos: bpItems.map((x) => Number(x.itemNo)),
        examChecklist: [],
        bodyXml: fallbackXml
      };
    }

    const bestAuthoredByNo = new Map();
    const firstTemplateFallbackByNo = new Map();
    const rescuedItemNos = [];

    Array.from(rawCandidatesByNo.entries()).forEach(([itemNo, cands]) => {
      const bpItem = bpByNo.get(itemNo) || null;
      let bestPrimary = null;
      let bestCompanion = null;
      cands.forEach((cand) => {
        if (!firstTemplateFallbackByNo.has(itemNo) && !cand.isCompanionRescue) {
          firstTemplateFallbackByNo.set(itemNo, cand);
        } else if (!firstTemplateFallbackByNo.has(itemNo)) {
          firstTemplateFallbackByNo.set(itemNo, cand);
        }
        const scored = cleanAndScoreExamItemCandidate_(cand.rawBlocks, itemNo, bpItem, targetAudience);
        if (scored.hasRealContent) {
          const entry = {
            itemNo,
            seq: cand.seq,
            authorLabel: cand.authorLabel,
            isRescuedFromCompanion: Boolean(cand.isCompanionRescue),
            contentScore: scored.contentScore,
            blocks: cand.groupIntroBlocks.concat(scored.blocks)
          };
          if (!cand.isCompanionRescue) {
            if (!bestPrimary || entry.contentScore > bestPrimary.contentScore) bestPrimary = entry;
          } else {
            if (!bestCompanion || entry.contentScore > bestCompanion.contentScore) bestCompanion = entry;
          }
        }
      });
      if (bestPrimary) {
        bestAuthoredByNo.set(itemNo, bestPrimary);
      } else if (bestCompanion) {
        bestAuthoredByNo.set(itemNo, bestCompanion);
        rescuedItemNos.push(Number(itemNo));
      }
    });
    rescuedItemNos.sort((a, b) => a - b);

    const authoredItemNos = Array.from(bestAuthoredByNo.keys()).sort((a, b) => a - b);
    const examChecklist = bpItems.map((bp) => {
      const no = Number(bp.itemNo);
      const hit = bestAuthoredByNo.get(no);
      return {
        itemNo: no,
        strandNo: bp.strandNo,
        indicatorCode: bp.indicatorCode,
        itemType: bp.itemType,
        authored: Boolean(hit),
        authorLabel: hit ? hit.authorLabel : ''
      };
    });
    const missingAuthoredNos = bpItems.map((bp) => Number(bp.itemNo)).filter((no) => !bestAuthoredByNo.has(no));

    if (params.onlyExtractMeta) {
      return {
        usedFallback: false,
        itemCount: authoredItemNos.length,
        authoredCount: authoredItemNos.length,
        sortedItemNos: authoredItemNos,
        authoredItemNos,
        missingItemNos: missingAuthoredNos,
        examChecklist,
        bodyXml: ''
      };
    }

    if (authoredItemNos.length === 0) {
      const templateNos = Array.from(firstTemplateFallbackByNo.keys()).sort((a, b) => a - b);
      const outTemplateParts = [];
      let lastSecNo = -1;
      templateNos.forEach((no) => {
        const sec = sectionByItem.get(no);
        if (sec && sec.no !== lastSecNo) {
          lastSecNo = sec.no;
          outTemplateParts.push(buildSarabunPara_(sec.title, {
            sz: 34, bold: true, color: isTeacher ? '991B1B' : '1B4332', jc: 'left', before: outTemplateParts.length ? 160 : 40, after: 60, keepNext: true
          }));
        }
        const cand = firstTemplateFallbackByNo.get(no);
        outTemplateParts.push(...cand.groupIntroBlocks, ...cand.rawBlocks.map((b) => b.xml));
      });
      return {
        usedFallback: false,
        itemCount: templateNos.length,
        authoredCount: 0,
        sortedItemNos: templateNos,
        authoredItemNos: [],
        missingItemNos: missingAuthoredNos,
        examChecklist,
        bodyXml: outTemplateParts.join('')
      };
    }

    const allTargetNos = bpItems.length > 0 ? bpItems.map((b) => Number(b.itemNo)) : authoredItemNos;
    const outParts = [];
    let lastSecNo = -1;

    allTargetNos.forEach((no) => {
      const sec = sectionByItem.get(no);
      if (sec && sec.no !== lastSecNo) {
        lastSecNo = sec.no;
        outParts.push(buildSarabunPara_(sec.title, {
          sz: 34, bold: true, color: isTeacher ? '991B1B' : '1B4332', jc: 'left', before: outParts.length ? 160 : 40, after: 50, keepNext: true
        }));
      }

      const authored = bestAuthoredByNo.get(no);
      if (authored) {
        outParts.push(...authored.blocks);
      } else {
        const bp = bpByNo.get(no);
        const missScope = bp
          ? (isTeacher ? `สาระที่ ${bp.strandNo} — ตัวชี้วัด ${bp.indicatorCode}` : `สาระที่ ${bp.strandNo}`)
          : 'ตามผังข้อสอบ';
        outParts.push(
          buildFixedTable_(
            [{
              cells: [{
                fill: 'FFFBEB',
                text: `ข้อ ${no}.   [ อยู่ระหว่างรอต้นฉบับข้อสอบจากคณะกรรมการ (${missScope}) ]`,
                sz: 28, italic: true, color: '92400E', jc: 'left', before: 16, after: 16
              }]
            }],
            [8306],
            { borderColor: 'FCD34D', borderSz: 4, cellPad: { top: 36, bottom: 36, left: 120, right: 120 } }
          )
        );
      }
    });

    return {
      usedFallback: false,
      itemCount: authoredItemNos.length,
      authoredCount: authoredItemNos.length,
      sortedItemNos: authoredItemNos,
      authoredItemNos,
      rescuedItemNos,
      missingItemNos: missingAuthoredNos,
      examChecklist,
      bodyXml: outParts.join('')
    };
  }

  function normIndCodeKey_(rawCode) {
    const c = extractIndicatorCodeFromText_(rawCode) || normalizeThaiDigits(String(rawCode || ''));
    return c.replace(/\s+/g, '').toUpperCase();
  }

  function extractAllIndicatorCodesFromText_(txt) {
    const norm = normalizeThaiDigits(String(txt || '')).replace(/\s+/g, ' ');
    const re = /([ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+)/gi;
    const seen = new Set();
    const list = [];
    let m;
    while ((m = re.exec(norm)) !== null) {
      const clean = m[1]
        .replace(/^([ทควต])\s*(\d)/i, '$1 $2')
        .replace(/\s*ป\.\s*/i, ' ป.')
        .replace(/\s+/g, ' ')
        .trim();
      const k = clean.replace(/\s+/g, '').toUpperCase();
      if (!seen.has(k)) {
        seen.add(k);
        list.push(clean);
      }
    }
    return list;
  }

  function inferPartScopeFromXml_(part = {}, subjectCode = '61', sourceCategory = 'TUTORING_STRAND', blueprintRows = []) {
    const sub = String(subjectCode || '61');
    const cat = String(sourceCategory || 'TUTORING_STRAND').toUpperCase();
    const docXml = String(part.documentXml || part.bodyXml || '');
    const origName = String(part.fileName || '').replace(/^\[[^\]]+\]_?/, '');
    const rawSubStd = String(part.subStandard || '').trim();

    let strandNo = String(part.strandNo || '1').trim();
    const fnStrandM = /สาระ(?:ที่)?\s*([1-5])(?![0-9])/i.exec(normalizeThaiDigits(origName));
    if (fnStrandM && strandNo !== 'ทั้งวิชา') {
      strandNo = fnStrandM[1];
    }

    if (cat === 'PREPOST_EXAM') {
      const bpItems = NIETS_2569_EXAM_ITEMS[sub] || [];
      const bpByNo = new Map();
      bpItems.forEach((it) => bpByNo.set(Number(it.itemNo), it));

      const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(docXml);
      const metaRes = assembleSmartExamBodyXml(
        [{
          strandNo,
          subStandard: rawSubStd,
          fileName: part.fileName || '',
          teacherName: part.teacherName || '',
          schoolId: part.schoolId || '',
          bodyXml: convertFloatingAnchorsToInline_(bodyMatch ? bodyMatch[1] : docXml)
        }],
        { subjectCode: sub, targetAudience: 'TEACHER', onlyExtractMeta: true }
      );
      const authoredNos = (metaRes.authoredItemNos || []).filter((no) => bpByNo.has(no));

      if (authoredNos.length > 0) {
        const strandsFound = Array.from(new Set(authoredNos.map((n) => String(bpByNo.get(n).strandNo))));
        if (strandsFound.length === 1) {
          strandNo = strandsFound[0];
        } else if (strandsFound.length > 1 && authoredNos.length >= Math.max(8, Math.floor(bpItems.length * 0.7))) {
          strandNo = 'ทั้งวิชา';
        }
        const stdsFound = Array.from(new Set(authoredNos.map((n) => bpByNo.get(n).standardCode).filter(Boolean)));
        const authoredIndicators = Array.from(new Set(authoredNos.map((n) => bpByNo.get(n).indicatorCode).filter(Boolean)));
        const rangeSummary = formatLockedRangeSummary_(authoredNos.map((n) => ({ itemNo: n })));
        const scopeSummary = `${rangeSummary}${stdsFound.length ? ' (' + stdsFound.join(', ') + ')' : ''}`;
        return { strandNo, scopeSummary, authoredItemNos: authoredNos, authoredIndicators, hasRealContent: true };
      }

      const plainExamCheck = extractPlainTextFromDocxXml(docXml).replace(/\s+/g, ' ').trim();
      const hasFreeformExam = Boolean(metaRes.usedFallback && plainExamCheck.length >= 80 && !/พิมพ์โจทย์ข้อ|ล็อกเลขข้อตามผัง/.test(plainExamCheck));
      const fallbackScope = (!rawSubStd || /^ALL$/i.test(rawSubStd)) ? 'ยังไม่พบข้อสอบที่พิมพ์เนื้อหาแล้ว' : rawSubStd;
      return { strandNo, scopeSummary: fallbackScope, authoredItemNos: [], authoredIndicators: [], hasRealContent: hasFreeformExam };
    }

    const bpMap = new Map();
    (blueprintRows || []).forEach((r) => {
      if (r && r.indicatorCode) bpMap.set(normIndCodeKey_(r.indicatorCode), r);
    });

    const fnIndHint = extractIndicatorCodeFromText_(origName);
    const smartSingle = assembleSmartTutoringBodyXml(
      [{
        strandNo,
        subStandard: (!rawSubStd || /^ALL$/i.test(rawSubStd)) ? (fnIndHint || rawSubStd) : rawSubStd,
        fileName: part.fileName || '',
        teacherName: part.teacherName || '',
        schoolId: part.schoolId || '',
        bodyXml: (() => {
          const bm = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(docXml);
          return convertFloatingAnchorsToInline_(bm ? bm[1] : docXml);
        })()
      }],
      { subjectCode: sub, blueprintRows, onlyExtractMeta: true }
    );

    if (smartSingle.coveredIndicators && smartSingle.coveredIndicators.length > 0) {
      const strandsFound = Array.from(new Set(
        smartSingle.coveredIndicators
          .map((ic) => bpMap.get(normIndCodeKey_(ic)))
          .filter(Boolean)
          .map((r) => String(r.strandNo))
      ));
      if (strandsFound.length === 1) {
        strandNo = strandsFound[0];
      }
      const inds = smartSingle.coveredIndicators;
      const scopeSummary = inds.length <= 4
        ? inds.join(', ')
        : `${inds.slice(0, 3).join(', ')} และอีก ${inds.length - 3} ตัวชี้วัด`;
      return { strandNo, scopeSummary, coveredIndicators: inds, hasRealContent: true };
    }

    const fallbackScope = (!rawSubStd || /^ALL$/i.test(rawSubStd)) ? 'ครบทั้งสาระ' : rawSubStd;
    return { strandNo, scopeSummary: fallbackScope, coveredIndicators: [], hasRealContent: Boolean(smartSingle.hasRealContent) };
  }

  function classifyCommitteeDocxEdition(fileName = '', documentXml = '', fallbackMeta = {}) {
    const fb = fallbackMeta || {};
    const strippedStamp = String(fileName || '').replace(/^\[[^\]]+\]_?/, '');
    const origName = normalizeThaiDigits(strippedStamp.replace(/^SCH0[1-8]_?/i, '').trim());
    const plain = normalizeThaiDigits(extractPlainTextFromDocxXml(documentXml || ''));
    const topText = plain.slice(0, 1800);
    const topBanner = plain.slice(0, 650);
    const hasXml = plain.trim().length > 0;

    let detectedSubjectCode = '';
    const subCombined = origName + ' ' + topBanner;
    if (/ภาษาไทย|ท\s*1\.1|ท\s*2\.1/.test(subCombined)) detectedSubjectCode = '61';
    else if (/คณิตศาสตร์|ค\s*1\.1|ค\s*2\.1|ค\s*3\.1/.test(subCombined)) detectedSubjectCode = '64';
    else if (/วิทยาศาสตร์|ว\s*1\.1|ว\s*2\.1|ว\s*3\.1|ว\s*4\.2/.test(subCombined)) detectedSubjectCode = '65';
    else if (/ภาษาอังกฤษ|ต\s*1\.1|ต\s*1\.2/.test(subCombined)) detectedSubjectCode = '63';
    if (!detectedSubjectCode && hasXml) {
      const indMatches = extractAllIndicatorCodesFromText_(plain);
      if (indMatches.length > 0) {
        const ch = indMatches[0].charAt(0);
        if (ch === 'ท') detectedSubjectCode = '61';
        else if (ch === 'ค') detectedSubjectCode = '64';
        else if (ch === 'ว') detectedSubjectCode = '65';
        else if (ch === 'ต') detectedSubjectCode = '63';
      }
    }
    if (!detectedSubjectCode) {
      const rawFnNorm = normalizeThaiDigits(String(fileName || ''));
      if (/ภาษาไทย/.test(rawFnNorm)) detectedSubjectCode = '61';
      else if (/คณิตศาสตร์/.test(rawFnNorm)) detectedSubjectCode = '64';
      else if (/วิทยาศาสตร์/.test(rawFnNorm)) detectedSubjectCode = '65';
      else if (/ภาษาอังกฤษ/.test(rawFnNorm)) detectedSubjectCode = '63';
    }

    const combinedHead = origName + ' ' + topText;
    const hasExamSignals =
      /ฉบับ(?:ที่)?\s*0?[12](?![0-9])|ข้อสอบคู่ขนาน|แบบทดสอบคู่ขนาน|ข้อสอบ[\s_\-]*(?:PRE|POST)|Pre[\s_\-]*Test|Post[\s_\-]*Test|Pre[\s_\-]*O-?NET|Post[\s_\-]*O-?NET|รหัสชุดข้อสอบ|ล็อกเลขข้อตามผัง\s*สทศ\.|ส่วนที่\s*1\s*:\s*ผังข้อสอบและตารางสรุปเฉลย|ช่องเขียน\/ระบายคำตอบ/i.test(combinedHead) ||
      (!/สรุปความรู้|เอกสารยกระดับ/i.test(combinedHead) && /(?:ตอนที่\s*1\s*แบบปรนัย\s*4\s*ตัวเลือก\s*\(ข้อ|ตอนที่\s*2\s*แบบ(?:ระบายคำตอบ|เลือกตอบเชิงซ้อน|อัตนัยประยุกต์))/i.test(plain));

    const hasTutorSignals =
      /ฉบับ(?:ที่)?\s*0?[34](?![0-9])|เอกสารยกระดับ|เฉลยเอกสาร|สรุปความรู้(?:ประจำ)?ตัวชี้วัด|แบบฝึกย่อย(?:ประจำ)?ตัวชี้วัด|พื้นที่ใส่สรุปความรู้/i.test(combinedHead);

    let docCategory = String(fb.docCategory || 'TUTORING_STRAND').toUpperCase();
    if (docCategory !== 'PREPOST_EXAM' && docCategory !== 'TUTORING_STRAND') docCategory = 'TUTORING_STRAND';
    let categoryConfidence = 'LOW';

    if (hasExamSignals && !hasTutorSignals) {
      docCategory = 'PREPOST_EXAM';
      categoryConfidence = 'HIGH';
    } else if (hasTutorSignals && !hasExamSignals) {
      docCategory = 'TUTORING_STRAND';
      categoryConfidence = 'HIGH';
    } else if (hasExamSignals && hasTutorSignals) {
      if (/ฉบับ(?:ที่)?\s*0?[12](?![0-9])/.test(origName + ' ' + topBanner) || /แบบทดสอบคู่ขนาน Pre-Post/i.test(topBanner)) {
        docCategory = 'PREPOST_EXAM';
        categoryConfidence = 'HIGH';
      } else if (/ฉบับ(?:ที่)?\s*0?[34](?![0-9])|เอกสารยกระดับ|เฉลยเอกสาร/.test(origName + ' ' + topBanner)) {
        docCategory = 'TUTORING_STRAND';
        categoryConfidence = 'HIGH';
      }
    }

    const bannerCleanForStu = topBanner.replace(/คำชี้แจงสำหรับคณะกรรมการและนักเรียน/g, '');
    const audienceHead = origName + ' ' + bannerCleanForStu;
    const claimsTeacher =
      /ฉบับ(?:ที่)?\s*0?[24](?![0-9])|ฉบับครู|มีเฉลย|ลับเฉพาะครู|สำหรับครูผู้สอน/i.test(audienceHead) ||
      /(?:^|[\s_\-\]])เฉลย/i.test(origName);
    const claimsStudent = !claimsTeacher && /ฉบับ(?:ที่)?\s*0?[13](?![0-9])|ฉบับนักเรียน|(?:^|[\s_\-\(])นักเรียน(?=$|[\s_\-\.\)])/i.test(audienceHead);

    const hasAnswerKeyContent = hasXml && /\[ลับเฉพาะครู|ส่วนที่\s*1\s*:\s*ผังข้อสอบและตารางสรุปเฉลย|ส่วนที่\s*3\s*:\s*ตารางสรุปเฉลย|วิธีคิดและคำอธิบายอย่างละเอียด|(?:^|\n)\s*เฉลย(?:ละเอียด|แบบฝึก|และแนวคิด|\s*ข้อ(?:ที่)?\s*\d+|(?=\s|[:=\-\(]|$))|(?:^|\n)\s*ข้อ(?:ที่)?\s*\d+[\.\)\s]+ตอบ\s*(?:ข้อ\s*)?[1-4กขคง\d]|(?:^|\n)\s*คำตอบที่ถูก(?:ต้อง)?(?:\s*ข้อ(?:ที่)?\s*\d+)?\s*[:=\-]\s*(?:ตอบ|ข้อ|คะแนนเต็ม|[1-4กขคง]|ใช่|ไม่ใช่|\d)/i.test(plain);

    let targetAudience = String(fb.targetAudience || 'STUDENT').toUpperCase();
    if (targetAudience !== 'TEACHER' && targetAudience !== 'STUDENT') targetAudience = 'STUDENT';
    let audienceConfidence = 'LOW';
    let trueAnswerLeak = false;

    if (claimsTeacher) {
      targetAudience = 'TEACHER';
      audienceConfidence = 'HIGH';
      trueAnswerLeak = false;
    } else if (claimsStudent) {
      targetAudience = 'STUDENT';
      audienceConfidence = 'HIGH';
      trueAnswerLeak = hasAnswerKeyContent;
    } else if (hasXml) {
      targetAudience = hasAnswerKeyContent ? 'TEACHER' : 'STUDENT';
      audienceConfidence = 'HIGH';
      trueAnswerLeak = false;
    }

    const editionNo = docCategory === 'PREPOST_EXAM'
      ? (targetAudience === 'STUDENT' ? 1 : 2)
      : (targetAudience === 'STUDENT' ? 3 : 4);
    const slotKey = `${docCategory}__${targetAudience}`;
    const editionTitles = {
      1: 'ฉบับที่ 1: ข้อสอบ Pre/Post — ฉบับนักเรียน',
      2: 'ฉบับที่ 2: ข้อสอบ Pre/Post — ฉบับครู (มีเฉลย)',
      3: 'ฉบับที่ 3: เอกสารยกระดับฯ — ฉบับนักเรียน',
      4: 'ฉบับที่ 4: เอกสารยกระดับฯ — ฉบับครู (มีเฉลย)'
    };
    const editionTitle = editionTitles[editionNo];

    let examRound = '';
    if (docCategory === 'PREPOST_EXAM') {
      const roundSrc = (origName + ' ' + topText).replace(/Pre[\s\/\-_]*Post/gi, ' ');
      if (/(?:^|[^a-zA-Z])POST(?:[^a-zA-Z]|$)|หลังติว|รหัสชุดข้อสอบ\s*200/i.test(roundSrc)) {
        examRound = 'POST';
      } else if (/(?:^|[^a-zA-Z])PRE(?:[^a-zA-Z]|$)|ก่อนติว|รหัสชุดข้อสอบ\s*100/i.test(roundSrc)) {
        examRound = 'PRE';
      } else {
        const fbRound = String(fb.examRound || 'PRE').toUpperCase();
        examRound = (fbRound === 'POST' || fbRound === 'PRE_POST') ? fbRound : 'PRE';
      }
    }

    let detectedStrandNo = '';
    const strandHead = origName + ' ' + topBanner;
    const stM = /สาระ(?:ที่)?\s*([1-5])(?![0-9])/.exec(strandHead);
    if (stM) {
      detectedStrandNo = stM[1];
    } else if (hasXml) {
      const effSub = detectedSubjectCode || String(fb.subjectCode || '64');
      const bpRows = Array.isArray(fb.blueprintRows) ? fb.blueprintRows : [];
      const inf = inferPartScopeFromXml_(
        { fileName: origName, strandNo: fb.strandNo || '', subStandard: fb.subStandard || '', bodyXml: documentXml },
        effSub,
        docCategory,
        bpRows
      );
      if (inf && inf.strandNo && ((docCategory === 'PREPOST_EXAM' && inf.authoredItemNos && inf.authoredItemNos.length > 0) || (docCategory === 'TUTORING_STRAND' && inf.coveredIndicators && inf.coveredIndicators.length > 0))) {
        detectedStrandNo = String(inf.strandNo);
      }
    }
    if (!detectedStrandNo) {
      const bracketStrandM = /สาระ(?:ที่)?\s*([1-5])(?![0-9])/.exec(normalizeThaiDigits(String(fileName || '')));
      if (bracketStrandM) detectedStrandNo = bracketStrandM[1];
    }

    return {
      origName,
      docCategory,
      categoryConfidence,
      targetAudience,
      audienceConfidence,
      editionNo,
      slotKey,
      editionTitle,
      examRound,
      detectedSubjectCode,
      detectedStrandNo,
      hasAnswerKeyContent,
      trueAnswerLeak
    };
  }

  function isTutoringTopFileChromeBlock_(blk) {
    const txt = normalizeThaiDigits(String((blk && blk.text) || '')).replace(/\s+/g, ' ').trim();
    const xml = String((blk && blk.xml) || '');
    const hasMedia = /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(xml);
    if (hasMedia) return false;
    if (!txt) return true;

    if (blk.tag === 'w:tbl') {
      if (/โครงการยกระดับผลสัมฤทธิ์|ฉบับที่\s*[34]\s*:|เอกสารยกระดับตามสาระและตัวชี้วัด/i.test(txt)) return true;
      if (/รายวิชา\s*:/.test(txt) && (/ตัวชี้วัดในเอกสารชุดนี้|ตัวชี้วัดที่รับผิดชอบ|ตัวชี้วัดที่มุ่งพัฒนา|ชื่อ-สกุลนักเรียน|โครงสร้างคู่ขนานฉบับนักเรียน|แนวทางแบ่งงานกรณีมีครูหลายท่าน/.test(txt))) return true;
      if (/^พื้นที่ให้นักเรียนฝึก(?:ทดเลข|แสดงวิธีทำ)/i.test(txt) && isUneditedPlaceholderText_(txt)) return true;
    }

    if (/^คำชี้แจง\s*:\s*(?:เอกสารชุดนี้จัดเรียงเนื้อหาแยกเป็นรายตัวชี้วัด|ให้นักเรียนศึกษาสรุปหลักการสำคัญ)/i.test(txt)) return true;
    if (/^แนวทางสำหรับครูผู้จัดทำและครูผู้สอน\s*:/i.test(txt)) return true;
    if (/^ส่วนที่\s*3\s*[:\-]?\s*ตารางสรุปเฉลย/i.test(txt)) return false;
    return false;
  }

  function cleanSummaryFrameTableXml_(tblXml) {
    const raw = String(tblXml || '');
    // Guard: if table contains nested <w:tbl> elements, never apply flat <w:tc> regex
    // (which would match from outer <w:tc> to inner </w:tc> and produce invalid OOXML).
    const tblOpenCount = (raw.match(/<w:tbl(?=[\s>])/gi) || []).length;
    if (tblOpenCount > 1) return raw;

    const hasMedia = /<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(raw);
    return raw.replace(/<w:tc\b([^>]*)>([\s\S]*?)<\/w:tc>/gi, (fullTc, tcAttrs, tcInner) => {
      if (/<w:tbl(?=[\s>])/i.test(tcInner)) return fullTc;
      const blocks = extractWordTopLevelBlocks_(tcInner);
      if (blocks.length <= 1) return fullTc;

      const kept = blocks.filter((blk) => {
        if (blk.tag !== 'w:p') return true;
        const pXml = blk.xml;
        if (/<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/i.test(pXml)) return true;
        const pTxt = normalizeThaiDigits(extractPlainTextFromDocxXml(pXml)).replace(/\s+/g, ' ').trim();
        if (!pTxt) return false;
        if (/^\[พื้นที่(?:ใส่สรุปความรู้|สำหรับครูใส่สรุปความรู้|วางแผนภาพ)/i.test(pTxt)) return false;
        if (/^•?\s*แทรกรูปภาพ(?:ประกอบ|หรืออินโฟกราฟิก)/i.test(pTxt)) return false;
        if (/^คำแนะนำสำหรับผู้จัดทำ\s*:/i.test(pTxt)) return false;
        if (/^•?\s*(?:พิมพ์สรุปเนื้อหาสำคัญ|จุดเน้นการสอนเพิ่มเติม|สรุปหลักการสำคัญ)/i.test(pTxt) && isUneditedPlaceholderText_(pTxt)) return false;
        return true;
      }).map((blk) => blk.xml);

      if (kept.length === 0) {
        return hasMedia ? fullTc : `<w:tc${tcAttrs}>${blocks[0].xml}</w:tc>`;
      }
      const tcPrM = /<w:tcPr\b[\s\S]*?<\/w:tcPr>|<w:tcPr\b[^>]*\/>/i.exec(tcInner);
      const tcPrXml = tcPrM ? tcPrM[0] : '';
      return `<w:tc${tcAttrs}>${tcPrXml}${kept.join('')}</w:tc>`;
    });
  }

  function cleanAndScoreTutoringModule_(rawBlocks = [], targetAudience = 'STUDENT', canonicalIndCode = '') {
    const isStudent = String(targetAudience || 'STUDENT').toUpperCase() === 'STUDENT';
    const cleanedBlocks = [];
    let mediaCount = 0;
    let authoredChars = 0;
    let skippingPlaceholderQuestion = false;

    rawBlocks.forEach((blk, idx) => {
      const xml = String(blk.xml || '');
      const normTxt = normalizeThaiDigits(String(blk.text || '')).replace(/\s+/g, ' ').trim();
      const blkMedia = (xml.match(/<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/gi) || []).length;

      if (idx === 0 && /^(?:หน่วยย่อย|ตัวชี้วัด)(?:ที่\s*\d{1,3})?\s*[:\-—]/i.test(normTxt) && blkMedia === 0 && normTxt.length <= 240) {
        return;
      }

      const qStartM = blk.tag === 'w:p' ? /^ข้อ(?:ที่)?\s*(\d{1,3})\s*[\.\):]?\s*(.*)$/i.exec(normTxt) : null;
      if (qStartM) {
        const restStem = qStartM[2].replace(/^\[[^\]]+\]\s*/, '').trim();
        if (blkMedia === 0 && (!restStem || isUneditedPlaceholderText_(restStem))) {
          skippingPlaceholderQuestion = true;
          return;
        }
        skippingPlaceholderQuestion = false;
      } else if (skippingPlaceholderQuestion) {
        if (blkMedia === 0) {
          if (!normTxt || isUneditedPlaceholderText_(normTxt)) return;
          if (/^[1-4กขคง][\.\)]\s*\.+/i.test(normTxt)) return;
          if (/^(?:เฉลย|คำตอบ)(?:\s*ข้อ(?:ที่)?\s*\d+)?\s*[:=\-]?\s*(?:ตอบ(?:ตัวเลือก|ข้อ)?\s*)?1\s*$/i.test(normTxt)) return;
          if (/^(?:วิธีคิด|คำอธิบาย).*?:\s*\.+$/i.test(normTxt)) return;
        }
        skippingPlaceholderQuestion = false;
      }

      if (isStudent && blkMedia === 0 && /^(?:เฉลย(?:ข้อ(?:ที่)?)?\s*\d*\s*[:=\-]|วิธีคิดและคำอธิบายอย่างละเอียด)/i.test(normTxt)) {
        return;
      }

      if (blkMedia === 0 && /ครูผู้จัดทำ(?:สามารถ)?ใส่ข้อสอบ\s*2[–\-]5\s*ข้อ|หากใช้ไม่ถึง\s*5\s*ข้อ\s*ลบข้อที่เกินออกได้|^คำแนะนำ\s*:\s*ใส่ข้อสอบ\s*2[–\-]5\s*ข้อ/i.test(normTxt)) {
        return;
      }

      if (blk.tag === 'w:tbl' && blkMedia === 0) {
        const lines = normalizeThaiDigits(String(blk.text || '')).split('\n').map(l => l.trim()).filter(Boolean);
        const realLines = lines.filter(l => !isTutoringBoilerplateLine_(l));
        if (realLines.length === 0) return;
      }

      let finalXml = xml;
      if (blk.tag === 'w:tbl') {
        finalXml = cleanSummaryFrameTableXml_(finalXml);
      } else if (blk.tag === 'w:p' && canonicalIndCode) {
        if (/^1\s*[\.\)]\s*สรุป(?:ความรู้|เนื้อหา)ตัวชี้วัดที่\s*\d+/i.test(normTxt)) {
          finalXml = buildSarabunPara_(`1. สรุปความรู้ประจำตัวชี้วัด (${canonicalIndCode})`, {
            sz: 32, bold: true, color: isStudent ? '1B4332' : '991B1B', jc: 'left', before: 90, after: 30, keepNext: true
          });
        } else if (/^2\s*[\.\)]\s*แบบฝึก(?:ย่อย|ทักษะ)ตัวชี้วัดที่\s*\d+/i.test(normTxt)) {
          const suffix = isStudent ? '' : ' (พร้อมเฉลยและวิธีคิดละเอียดรายข้อ)';
          finalXml = buildSarabunPara_(`2. แบบฝึกย่อยประจำตัวชี้วัด (${canonicalIndCode})${suffix}`, {
            sz: 32, bold: true, color: isStudent ? '1B4332' : '991B1B', jc: 'left', before: 100, after: 24, keepNext: true
          });
        }
      }

      mediaCount += blkMedia;
      if (!/^1\s*[\.\)]\s*สรุป|^2\s*[\.\)]\s*แบบฝึก|^คำสั่ง\s*:/i.test(normTxt) && !isTutoringBoilerplateLine_(normTxt)) {
        if (!/^(?:เฉลย|คำตอบ)(?:\s*ข้อ(?:ที่)?\s*\d+)?\s*[:=\-]?\s*(?:ตอบ(?:ตัวเลือก|ข้อ)?\s*)?1\s*$/i.test(normTxt)) {
          authoredChars += normTxt.replace(/\s+/g, '').length;
        }
      }

      cleanedBlocks.push(finalXml);
    });

    const hasRealContent = mediaCount > 0 || authoredChars >= 12;
    const contentScore = (mediaCount * 350) + authoredChars;
    return { hasRealContent, mediaCount, authoredChars, contentScore, blocks: cleanedBlocks };
  }

  function assembleSmartTutoringBodyXml(partEntries = [], params = {}) {
    const targetAudience = String(params.targetAudience || 'STUDENT').toUpperCase();
    const isTeacher = targetAudience === 'TEACHER';
    const blueprintRows = Array.isArray(params.blueprintRows) ? params.blueprintRows : [];

    const bpList = [];
    const bpByNorm = new Map();
    const strandOrder = [];
    const strandMetaMap = new Map();

    blueprintRows.forEach((r) => {
      if (!r || !r.indicatorCode) return;
      const norm = normIndCodeKey_(r.indicatorCode);
      if (bpByNorm.has(norm)) return;
      const sNo = String(r.strandNo || '1');
      const entry = {
        bpIndex: bpList.length + 1,
        strandNo: sNo,
        strandName: String(r.strandName || `สาระที่ ${sNo}`),
        standardCode: String(r.standardCode || ''),
        indicatorCode: String(r.indicatorCode).trim(),
        indicatorDesc: String(r.indicatorDesc || '').trim(),
        normKey: norm
      };
      bpList.push(entry);
      bpByNorm.set(norm, entry);
      if (!strandMetaMap.has(sNo)) {
        strandOrder.push(sNo);
        strandMetaMap.set(sNo, { strandNo: sNo, strandName: entry.strandName, indicators: [] });
      }
      strandMetaMap.get(sNo).indicators.push(entry);
    });

    const indicatorBuckets = new Map();
    const strandFallbackBuckets = new Map();

    partEntries.forEach((part) => {
      const authorLabel = part.authorSchool ||
        `${part.teacherName || 'คณะกรรมการ'}${part.schoolId ? ' (' + getSchoolShortName(part.schoolId) + ')' : ''}`;
      const allBlocks = extractWordTopLevelBlocks_(part.bodyXml || '');
      const contentBlocks = allBlocks.filter((b) => !isTutoringTopFileChromeBlock_(b));
      if (!contentBlocks.length) return;

      const fullBodyPlain = contentBlocks.map((b) => b.text || '').join('\n');
      const hasLegacySplitSections = /^ส่วนที่\s*2\s*[:\-]?\s*(?:แบบฝึก|ข้อสอบ)/im.test(normalizeThaiDigits(fullBodyPlain));

      const rawSegments = [];
      let curSeg = null;

      contentBlocks.forEach((blk) => {
        const flat = normalizeThaiDigits(String(blk.text || '')).replace(/\s+/g, ' ').trim();
        let headerInd = '';

        const unitM = /^(?:หน่วยย่อย|ตัวชี้วัด)(?:ที่\s*\d{1,3})?\s*[:\-—]?\s*(.*)$/i.exec(flat);
        if (unitM && !/^ตัวชี้วัด(?:ในเอกสารชุดนี้|ที่รับผิดชอบ|ที่มุ่งพัฒนา)/i.test(flat)) {
          headerInd = extractIndicatorCodeFromText_(flat);
        } else if (/^1\s*[\.\)]\s*สรุป(?:ความรู้|เนื้อหา)(?:ประจำ)?ตัวชี้วัด/i.test(flat)) {
          headerInd = extractIndicatorCodeFromText_(flat);
        } else if (!hasLegacySplitSections && blk.tag === 'w:p' && flat.length <= 165 && !/^(?:ข้อ|เฉลย|คำตอบ|2\s*[\.\)])/i.test(flat)) {
          const leadM = /^(?:มาตรฐาน[^\n]*?\s+)?([ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+)\b/i.exec(flat);
          if (leadM) headerInd = extractIndicatorCodeFromText_(leadM[1]);
        }

        if (headerInd) {
          const nKey = normIndCodeKey_(headerInd);
          if (curSeg && curSeg.normKey === nKey && curSeg.blocks.length <= 1) {
            curSeg.blocks.push(blk);
            return;
          }
          curSeg = { indCode: headerInd, normKey: nKey, blocks: [blk] };
          rawSegments.push(curSeg);
        } else if (curSeg) {
          curSeg.blocks.push(blk);
        } else {
          curSeg = { indCode: '', normKey: '', blocks: [blk] };
          rawSegments.push(curSeg);
        }
      });

      const namedSegs = rawSegments.filter((s) => s.normKey);
      if (namedSegs.length > 0) {
        if (!rawSegments[0].normKey && rawSegments.length > 1 && rawSegments[1].normKey) {
          rawSegments[1].blocks = rawSegments[0].blocks.concat(rawSegments[1].blocks);
        }
        namedSegs.forEach((seg) => {
          const bpEntry = bpByNorm.get(seg.normKey);
          const canonicalCode = bpEntry ? bpEntry.indicatorCode : seg.indCode;
          const cleaned = cleanAndScoreTutoringModule_(seg.blocks, targetAudience, canonicalCode);
          if (!cleaned.hasRealContent) return;

          const prev = indicatorBuckets.get(seg.normKey);
          if (!prev || cleaned.contentScore >= prev.contentScore) {
            indicatorBuckets.set(seg.normKey, {
              normKey: seg.normKey,
              indCode: canonicalCode,
              bpEntry: bpEntry || null,
              blocks: cleaned.blocks,
              contentScore: cleaned.contentScore,
              authorLabel
            });
          }
        });
        return;
      }

      const subStdInd = extractIndicatorCodeFromText_(part.subStandard || '');
      const bodyInds = extractAllIndicatorCodesFromText_(fullBodyPlain).filter((ic) => bpByNorm.size === 0 || bpByNorm.has(normIndCodeKey_(ic)));
      const singleInd = subStdInd || (bodyInds.length === 1 ? bodyInds[0] : '');

      if (singleInd) {
        const nKey = normIndCodeKey_(singleInd);
        const bpEntry = bpByNorm.get(nKey);
        const canonicalCode = bpEntry ? bpEntry.indicatorCode : singleInd;
        const cleaned = cleanAndScoreTutoringModule_(contentBlocks, targetAudience, canonicalCode);
        if (cleaned.hasRealContent) {
          const prev = indicatorBuckets.get(nKey);
          if (!prev || cleaned.contentScore >= prev.contentScore) {
            indicatorBuckets.set(nKey, {
              normKey: nKey,
              indCode: canonicalCode,
              bpEntry: bpEntry || null,
              blocks: cleaned.blocks,
              contentScore: cleaned.contentScore,
              authorLabel
            });
          }
        }
        return;
      }

      const cleanedWhole = cleanAndScoreTutoringModule_(contentBlocks, targetAudience, '');
      if (!cleanedWhole.hasRealContent) return;

      let inferredStrand = String(part.strandNo || '1').trim();
      if (bodyInds.length > 0 && bpByNorm.size > 0) {
        const sCounts = {};
        bodyInds.forEach((ic) => {
          const b = bpByNorm.get(normIndCodeKey_(ic));
          if (b) sCounts[b.strandNo] = (sCounts[b.strandNo] || 0) + 1;
        });
        const bestS = Object.keys(sCounts).sort((a, b) => sCounts[b] - sCounts[a])[0];
        if (bestS) inferredStrand = bestS;
        bodyInds.forEach((ic) => {
          const nk = normIndCodeKey_(ic);
          if (!indicatorBuckets.has(nk) && bpByNorm.has(nk)) {
            indicatorBuckets.set(nk, {
              normKey: nk,
              indCode: bpByNorm.get(nk).indicatorCode,
              bpEntry: bpByNorm.get(nk),
              blocks: [],
              coveredViaWholeStrand: true,
              contentScore: 1,
              authorLabel
            });
          }
        });
      }
      if (!strandFallbackBuckets.has(inferredStrand)) strandFallbackBuckets.set(inferredStrand, []);
      strandFallbackBuckets.get(inferredStrand).push({ authorLabel, blocks: cleanedWhole.blocks });
    });

    const coveredIndicators = [];
    const missingIndicators = [];
    const blueprintChecklist = bpList.map((bp) => {
      const hit = indicatorBuckets.get(bp.normKey);
      if (hit) coveredIndicators.push(bp.indicatorCode);
      else missingIndicators.push(bp.indicatorCode);
      return {
        bpIndex: bp.bpIndex,
        strandNo: bp.strandNo,
        strandName: bp.strandName,
        indicatorCode: bp.indicatorCode,
        indicatorDesc: bp.indicatorDesc,
        covered: Boolean(hit),
        authorLabel: hit ? hit.authorLabel : ''
      };
    });

    if (bpList.length === 0) {
      Array.from(indicatorBuckets.values()).forEach((v) => coveredIndicators.push(v.indCode));
    }

    if (params.onlyExtractMeta) {
      return {
        usedFallback: false,
        hasRealContent: indicatorBuckets.size > 0 || strandFallbackBuckets.size > 0,
        coveredCount: coveredIndicators.length,
        totalBlueprintCount: bpList.length,
        coveredIndicators,
        missingIndicators,
        blueprintChecklist,
        bodyXml: ''
      };
    }

    if (indicatorBuckets.size === 0 && strandFallbackBuckets.size === 0) {
      const fallbackXml = partEntries.map((p, idx) => {
        const divider = idx > 0 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
        return divider + String(p.bodyXml || '');
      }).join('');
      return {
        usedFallback: true,
        coveredCount: 0,
        totalBlueprintCount: bpList.length,
        coveredIndicators: [],
        missingIndicators: bpList.map((x) => x.indicatorCode),
        blueprintChecklist,
        bodyXml: fallbackXml
      };
    }

    const accentColor = isTeacher ? '991B1B' : '1B4332';
    const softFill = isTeacher ? 'FEF2F2' : 'ECFDF5';
    const chapterFill = isTeacher ? 'FEE2E2' : 'D1FAE5';
    const outXmlParts = [];
    let emittedAnyStrand = false;

    const effectiveStrands = strandOrder.length > 0
      ? strandOrder
      : Array.from(new Set(['1', '2', '3', '4', '5'].filter((s) => strandFallbackBuckets.has(s)))).concat(
          bpList.length === 0 ? ['1'] : []
        );

    if (bpList.length > 0) {
      effectiveStrands.forEach((sNo) => {
        const sMeta = strandMetaMap.get(sNo);
        const sInds = (sMeta && sMeta.indicators) || [];
        const activeMods = sInds
          .map((bp) => ({ bp, mod: indicatorBuckets.get(bp.normKey) }))
          .filter((x) => x.mod && !x.mod.coveredViaWholeStrand && x.mod.blocks.length > 0);
        const fallbacks = strandFallbackBuckets.get(sNo) || [];

        if (activeMods.length === 0 && fallbacks.length === 0) return;

        if (emittedAnyStrand) {
          outXmlParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
        }
        emittedAnyStrand = true;

        const strandTitleClean = String((sMeta && sMeta.strandName) || '').replace(/^สาระที่\s*\d+\s*/, '').trim();
        const coveredInStrand = sInds.filter((bp) => indicatorBuckets.has(bp.normKey)).length;

        outXmlParts.push(
          buildFixedTable_(
            [{
              cells: [{
                fill: chapterFill,
                paras: [
                  buildSarabunPara_(`สาระที่ ${sNo}${strandTitleClean ? ' : ' + strandTitleClean : ''}`, { sz: 36, bold: true, color: accentColor, jc: 'left', before: 50, after: 16, keepNext: true }),
                  buildSarabunPara_(`บรรจุเนื้อหาและแบบฝึกย่อยแล้ว ${coveredInStrand} จาก ${sInds.length} ตัวชี้วัดตามผัง O-NET 2569`, { sz: 28, bold: true, color: '334155', jc: 'left', before: 0, after: 40, keepNext: true })
                ]
              }]
            }],
            [8306],
            { borderColor: accentColor, borderSz: 10 }
          )
        );

        activeMods.forEach(({ bp, mod }, mIdx) => {
          outXmlParts.push(
            buildSarabunPara_('', { sz: 18, before: mIdx === 0 ? 60 : 120, after: 20 }),
            buildFixedTable_(
              [{
                cells: [{
                  fill: softFill,
                  paras: [
                    buildSarabunPara_(`ตัวชี้วัดที่ ${bp.bpIndex}: ${bp.indicatorCode}${bp.indicatorDesc ? ' — ' + bp.indicatorDesc : ''}`, { sz: 32, bold: true, color: accentColor, jc: 'left', before: 30, after: 12, keepNext: true }),
                    buildSarabunPara_(`ผู้เรียบเรียงต้นฉบับ: ${mod.authorLabel}`, { sz: 26, italic: true, color: '475569', jc: 'left', before: 0, after: 26, keepNext: true })
                  ]
                }]
              }],
              [8306],
              { borderColor: accentColor, borderSz: 6 }
            ),
            ...mod.blocks
          );
        });

        fallbacks.forEach((fb) => {
          outXmlParts.push(
            buildSarabunPara_(`เอกสารสรุปประจำสาระที่ ${sNo} — ผู้เรียบเรียง: ${fb.authorLabel}`, { sz: 30, bold: true, color: accentColor, jc: 'left', before: 100, after: 30, keepNext: true }),
            ...fb.blocks
          );
        });
      });
    } else {
      let seq = 0;
      Array.from(indicatorBuckets.values()).forEach((mod) => {
        if (!mod.blocks || !mod.blocks.length) return;
        seq += 1;
        outXmlParts.push(
          buildSarabunPara_('', { sz: 18, before: seq === 1 ? 40 : 120, after: 20 }),
          buildFixedTable_(
            [{
              cells: [{
                fill: softFill,
                paras: [
                  buildSarabunPara_(`ตัวชี้วัดที่ ${seq}: ${mod.indCode}`, { sz: 32, bold: true, color: accentColor, jc: 'left', before: 30, after: 12, keepNext: true }),
                  buildSarabunPara_(`ผู้เรียบเรียงต้นฉบับ: ${mod.authorLabel}`, { sz: 26, italic: true, color: '475569', jc: 'left', before: 0, after: 26, keepNext: true })
                ]
              }]
            }],
            [8306],
            { borderColor: accentColor, borderSz: 6 }
          ),
          ...mod.blocks
        );
      });
      Array.from(strandFallbackBuckets.entries()).forEach(([sNo, fbs]) => {
        fbs.forEach((fb) => {
          outXmlParts.push(
            buildSarabunPara_(`สาระที่ ${sNo} — ผู้เรียบเรียง: ${fb.authorLabel}`, { sz: 32, bold: true, color: accentColor, jc: 'left', before: 100, after: 30, keepNext: true }),
            ...fb.blocks
          );
        });
      });
    }

    return {
      usedFallback: false,
      coveredCount: coveredIndicators.length,
      totalBlueprintCount: bpList.length,
      coveredIndicators,
      missingIndicators,
      blueprintChecklist,
      bodyXml: outXmlParts.join('')
    };
  }

  function computeExamIocSummary(reviews = [], examKeyItems = [], approvedCommitteeTeachers = []) {
    const committeeList = Array.isArray(approvedCommitteeTeachers) ? approvedCommitteeTeachers : [];
    const totalCommitteeCount = committeeList.length;
    const evaluatorIds = new Set();

    const sortedKeys = (examKeyItems || []).slice().sort((a, b) => Number(a.itemNo) - Number(b.itemNo));
    const itemAccum = new Map();
    sortedKeys.forEach((k) => {
      itemAccum.set(Number(k.itemNo), {
        itemNo: Number(k.itemNo),
        strandNo: k.strandNo || '',
        indicatorCode: k.indicatorCode || '',
        itemType: k.itemType || 'MC4',
        sum: 0,
        evaluatorCount: 0,
        plusOneCount: 0,
        zeroCount: 0,
        minusOneCount: 0,
        comments: [],
        reviewerScores: []
      });
    });

    (reviews || []).forEach((rev) => {
      const tId = String(rev.teacherId || '').trim();
      const tName = String(rev.teacherName || tId || 'คณะกรรมการ');
      const schoolId = String(rev.schoolId || '');
      let scoresObj = rev.scores || {};
      if (typeof scoresObj === 'string') {
        try { scoresObj = JSON.parse(scoresObj || '{}'); } catch (_) { scoresObj = {}; }
      }
      let commentsObj = rev.comments || {};
      if (typeof commentsObj === 'string') {
        try { commentsObj = JSON.parse(commentsObj || '{}'); } catch (_) { commentsObj = {}; }
      }

      let hasAnyScore = false;
      Object.keys(scoresObj).forEach((rawKey) => {
        const itemNo = Number(rawKey);
        const val = Number(scoresObj[rawKey]);
        if (!itemAccum.has(itemNo)) return;
        if (val !== 1 && val !== 0 && val !== -1) return;

        hasAnyScore = true;
        const acc = itemAccum.get(itemNo);
        acc.sum += val;
        acc.evaluatorCount += 1;
        if (val === 1) acc.plusOneCount += 1;
        else if (val === 0) acc.zeroCount += 1;
        else acc.minusOneCount += 1;

        const commentTxt = String(commentsObj[rawKey] || commentsObj[itemNo] || '').trim();
        acc.reviewerScores.push({ teacherId: tId, teacherName: tName, schoolId, score: val, comment: commentTxt });
        if (commentTxt) {
          acc.comments.push({ teacherName: tName, schoolId, score: val, comment: commentTxt });
        }
      });

      if (hasAnyScore && tId) evaluatorIds.add(tId);
    });

    const items = Array.from(itemAccum.values()).map((acc) => {
      const ioc = acc.evaluatorCount > 0 ? Math.round((acc.sum / acc.evaluatorCount) * 100) / 100 : null;
      const passed = ioc !== null && ioc >= 0.5;
      const needsRevision = ioc !== null && (ioc < 0.5 || acc.minusOneCount > 0);
      return {
        ...acc,
        ioc,
        passed,
        needsRevision
      };
    });

    const scoredItems = items.filter((it) => it.ioc !== null);
    const passingItemsCount = items.filter((it) => it.passed).length;
    const needsRevisionItems = items.filter((it) => it.needsRevision).map((it) => it.itemNo);
    const overallAvgIoc = scoredItems.length > 0
      ? Math.round((scoredItems.reduce((s, it) => s + it.ioc, 0) / scoredItems.length) * 100) / 100
      : 0;
    const evaluatedCount = evaluatorIds.size;
    const quorumMet = totalCommitteeCount > 0 ? evaluatedCount >= totalCommitteeCount : evaluatedCount > 0;
    const allItemsPass = items.length > 0 && scoredItems.length === items.length && passingItemsCount === items.length;

    const evaluatedTeacherList = committeeList.filter((t) => evaluatorIds.has(String(t.teacherId || '').trim()));
    const pendingTeacherList = committeeList.filter((t) => !evaluatorIds.has(String(t.teacherId || '').trim()));

    return {
      totalItems: items.length,
      scoredItemsCount: scoredItems.length,
      passingItemsCount,
      needsRevisionItems,
      overallAvgIoc,
      evaluatedCount,
      totalCommitteeCount,
      quorumMet,
      allItemsPass,
      evaluatedTeacherIds: Array.from(evaluatorIds),
      evaluatedTeacherList,
      pendingTeacherList,
      items
    };
  }

  function buildOfficialIocReportDocumentXml(params = {}) {
    const subjectCode = String(params.subjectCode || '61');
    const subjectName = String(params.subjectName || SUBJECT_NAMES[subjectCode] || `รายวิชา (${subjectCode})`);
    const examRound = String(params.round || params.examRound || 'PRE').toUpperCase();
    const roundLabel = examRound === 'POST' ? 'Post O-NET (ชุดทดสอบหลังติว)' : 'Pre O-NET (ชุดทดสอบก่อนติว)';
    const reportDateText = String(params.reportDateText || formatThaiDateFull(new Date()));
    const reporterName = String(params.reporterName || 'ประธานคณะกรรมการตรวจประเมินข้อสอบ (IOC)');
    const schoolClusterName = String(params.schoolClusterName || 'กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 (8 โรงเรียน)');
    const iocSummary = params.iocSummary || { totalItems: 0, passingItemsCount: 0, overallAvgIoc: 0, evaluatedCount: 0, totalCommitteeCount: 0, items: [] };
    const reviews = Array.isArray(params.reviews) ? params.reviews : [];
    const schoolNameMap = params.schoolNameMap || {};

    const iocRows = [
      {
        isHeader: true,
        cells: [
          { text: 'ข้อที่', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'ตัวชี้วัด', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'ผู้ตรวจ', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: '+1', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: '0', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: '-1', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'ค่า IOC', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'ผลประเมิน / ข้อเสนอแนะ', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' }
        ]
      }
    ];

    (iocSummary.items || []).forEach((it) => {
      const hasIoc = hasFiniteNumber(it.ioc);
      const iocText = fmtFixed(it.ioc, 2, '-');
      const statusTxt = !hasIoc
        ? 'รอประเมิน'
        : (it.passed ? (it.minusOneCount > 0 ? 'ผ่าน (มีข้อทักท้วง -1)' : 'ผ่านเกณฑ์ (>= 0.50)') : 'ควรปรับปรุง (< 0.50)');
      const noteText = (it.comments || []).length
        ? `${statusTxt}: ${it.comments.map((c) => `${c.teacherName}: ${c.comment}`).join(' ; ')}`
        : statusTxt;
      iocRows.push({
        cells: [
          { text: String(it.itemNo), sz: 28, bold: true, jc: 'center' },
          { text: String(it.indicatorCode || '-'), sz: 26, jc: 'left' },
          { text: `${it.evaluatorCount}`, sz: 28, jc: 'center' },
          { text: `${it.plusOneCount}`, sz: 28, jc: 'center' },
          { text: `${it.zeroCount}`, sz: 28, jc: 'center' },
          { text: `${it.minusOneCount}`, sz: 28, jc: 'center', color: it.minusOneCount > 0 ? '991B1B' : '' },
          { text: iocText, sz: 28, bold: true, jc: 'center', color: hasIoc && !it.passed ? '991B1B' : '166534' },
          { text: noteText, sz: 24, jc: 'left' }
        ]
      });
    });

    const evaluatorRows = [
      {
        isHeader: true,
        cells: [
          { text: 'ลำดับ', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'ชื่อ - นามสกุล คณะกรรมการ', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'สถานศึกษา', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' },
          { text: 'ความเห็นเพิ่มเติม', sz: 28, bold: true, fill: 'EFECE6', jc: 'center' }
        ]
      }
    ];
    if (reviews.length) {
      reviews.forEach((rv, idx) => {
        evaluatorRows.push({
          cells: [
            { text: `${idx + 1}`, sz: 28, jc: 'center' },
            { text: String(rv.teacherName || '-'), sz: 28, jc: 'left' },
            { text: String(schoolNameMap[rv.schoolId] || rv.schoolId || '-'), sz: 26, jc: 'left' },
            { text: String(rv.summaryNote || 'ตรวจประเมินครบถ้วนตามผัง สทศ.'), sz: 26, jc: 'left' }
          ]
        });
      });
    } else {
      evaluatorRows.push({
        cells: [
          { text: '-', sz: 28, jc: 'center' },
          { text: 'ยังไม่มีข้อมูลการบันทึกผลประเมิน IOC', sz: 28, jc: 'left' },
          { text: '-', sz: 28, jc: 'center' },
          { text: '-', sz: 28, jc: 'center' }
        ]
      });
    }

    const avgIocDocxTxt = Number(iocSummary.evaluatedCount || 0) > 0
      ? fmtFixed(iocSummary.overallAvgIoc, 2, '0.00')
      : '- (รอตรวจ)';

    const bodyBlocks = [
      buildSarabunPara_('แบบรายงานผลการตรวจประเมินความเที่ยงตรงเชิงเนื้อหาของข้อสอบ (IOC)', { sz: 38, bold: true, jc: 'center', before: 40, after: 20 }),
      buildSarabunPara_('โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)', { sz: 32, bold: true, jc: 'center', before: 0, after: 16 }),
      buildSarabunPara_(`ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569 — ${schoolClusterName}`, { sz: 30, bold: true, jc: 'center', before: 0, after: 80 }),
      buildSarabunPara_(`        ตามที่คณะกรรมการผู้รับผิดชอบจัดทำข้อสอบและตรวจสอบคุณภาพข้อสอบคู่ขนาน O-NET ประจำกลุ่มโรงเรียนศรีเสาวภาค ได้ร่วมกันตรวจพิจารณาความสอดคล้องของข้อคำถามกับตัวชี้วัดและผังการสร้างข้อสอบ สทศ. (Index of Item-Objective Congruence : IOC) ในรายวิชา${subjectName} (รหัสวิชา ${subjectCode}) ชุด${roundLabel} โดยกำหนดเกณฑ์พิจารณาค่าดัชนีความสอดคล้องผ่านเกณฑ์ที่ IOC ตั้งแต่ 0.50 ขึ้นไป สรุปผลการประเมินรายข้อได้ดังต่อไปนี้`, { sz: 32, jc: 'thaiDistribute', before: 40, after: 80 }),
      buildFixedTable_(
        [
          { cells: [{ text: 'รายวิชา / ชุดข้อสอบ', sz: 30, bold: true, fill: 'F8FAFC' }, { text: `${subjectName} (${subjectCode}) — ${roundLabel}`, sz: 30, bold: true }] },
          { cells: [{ text: 'องค์ประชุมคณะกรรมการ', sz: 30, bold: true, fill: 'F8FAFC' }, { text: `ประเมินแล้ว ${iocSummary.evaluatedCount} จาก ${iocSummary.totalCommitteeCount || iocSummary.evaluatedCount} ท่าน`, sz: 30 }] },
          { cells: [{ text: 'ผลสรุปภาพรวม IOC', sz: 30, bold: true, fill: 'F8FAFC' }, { text: `ผ่านเกณฑ์ (IOC >= 0.50) จำนวน ${iocSummary.passingItemsCount}/${iocSummary.totalItems} ข้อ | ค่าเฉลี่ย IOC = ${avgIocDocxTxt}`, sz: 30, bold: true }] },
          { cells: [{ text: 'วันที่จัดทำรายงาน', sz: 30, bold: true, fill: 'F8FAFC' }, { text: reportDateText, sz: 30 }] }
        ],
        [2500, 5806],
        { borderColor: '333333', borderSz: 6 }
      ),
      buildSarabunPara_('1. ตารางผลการประเมินค่าดัชนีความสอดคล้อง (IOC) รายข้อ', { sz: 34, bold: true, jc: 'left', before: 140, after: 60, keepNext: true }),
      buildFixedTable_(iocRows, [700, 1450, 900, 850, 850, 850, 1000, 1706], { borderColor: '333333', borderSz: 4 }),
      buildSarabunPara_('2. รายชื่อคณะกรรมการผู้ตรวจประเมินคุณภาพข้อสอบ (IOC)', { sz: 34, bold: true, jc: 'left', before: 140, after: 60, keepNext: true }),
      buildFixedTable_(evaluatorRows, [800, 3000, 2506, 2000], { borderColor: '333333', borderSz: 4 }),
      buildSarabunPara_('ลงชื่อ .......................................................... ผู้รายงานผลการตรวจประเมิน', { sz: 32, jc: 'right', before: 280, after: 20 }),
      buildSarabunPara_(`(${reporterName})`, { sz: 32, jc: 'right', before: 0, after: 20 }),
      buildSarabunPara_(`วันที่จัดทำรายงาน: ${reportDateText}`, { sz: 32, jc: 'right', before: 0, after: 40 })
    ].join('');

    return [
      '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ',
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
      '<w:body>',
      bodyBlocks,
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2160" w:right="1440" w:bottom="1440" w:left="2160" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>',
      '</w:body></w:document>'
    ].join('');
  }

  /* ---- v14: Auto-Extract Practice Items from Tutoring .docx & Split-Screen IOC Preview Parser (1:1 synced with core_logic.js) ---- */
  function normalizeChoiceTokenTo14_(rawToken) {
    const t = normalizeThaiDigits(String(rawToken || ''))
      .replace(/^(?:คำตอบที่ถูก|คำตอบ|ตอบข้อ|ตอบ|เฉลย|ข้อที่|ข้อ)\s*[:=\-]?\s*/i, '')
      .replace(/[\.\)\]\s]+$/g, '')
      .replace(/^[\(\[\s]+/g, '')
      .trim();
    if (['1', '2', '3', '4'].includes(t)) return t;
    const map = { 'ก': '1', 'ข': '2', 'ค': '3', 'ง': '4', 'a': '1', 'b': '2', 'c': '3', 'd': '4' };
    const first = t.charAt(0).toLowerCase();
    if (map[first] && t.length <= 2) return map[first];
    const m = /^([1-4])\b/.exec(t);
    return m ? m[1] : '';
  }

  function isUneditedPlaceholderText_(txt) {
    const s = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!s) return true;
    if (/\.{5,}|…{3,}/.test(s)) return true;
    if (/พิมพ์คำถามแบบฝึกทักษะ|พิมพ์โจทย์(?:แบบฝึก|ข้อที่)|\[พิมพ์โจทย์|อธิบายเหตุผลของคำตอบที่ถูกต้อง และจุดที่นักเรียนมักเข้าใจผิด|\[อธิบายเหตุผล|\[อธิบายวิธีคิด|ข้อ\s*\.\.\./i.test(s)) {
      return true;
    }
    return false;
  }

  function extractIndicatorCodeFromText_(txt) {
    const norm = normalizeThaiDigits(String(txt || '')).replace(/\s+/g, ' ').trim();
    const m = /([ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+)/i.exec(norm);
    if (m) {
      return m[1]
        .replace(/^([ทควต])\s*(\d)/i, '$1 $2')
        .replace(/\s*ป\.\s*/i, ' ป.')
        .replace(/\s+/g, ' ')
        .trim();
    }
    const slugM = /([ทควต])[\s_\-]*(\d+)[\.\-](\d+)[\s_\-]*ป[\.\-_\s]*(\d+)[\/\-_](\d+)/i.exec(norm);
    if (slugM) {
      return `${slugM[1]} ${slugM[2]}.${slugM[3]} ป.${slugM[4]}/${slugM[5]}`;
    }
    return '';
  }

  function cleanTutoringSummaryLine_(rawLine) {
    return String(rawLine || '')
      .replace(/^•\s*พิมพ์สรุปเนื้อหาสำคัญ[^:]*:\s*/i, '')
      .replace(/^•\s*จุดเน้นการสอนเพิ่มเติมสำหรับครูผู้สอน[^:]*:\s*/i, '')
      .replace(/^•\s*สรุปหลักการสำคัญ[^:]*:\s*/i, '')
      .trim();
  }

  function isTutoringBoilerplateLine_(txt) {
    const s = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!s) return true;
    if (isUneditedPlaceholderText_(s)) return true;
    if (/^\[พื้นที่(?:ใส่สรุปความรู้|สำหรับครูใส่สรุปความรู้|สำหรับใส่ภาพ|สำหรับภาพประกอบ)/i.test(s)) return true;
    if (/^•?\s*แทรกรูปภาพ(?:หรืออินโฟกราฟิก|ประกอบ)/i.test(s)) return true;
    if (/^คำชี้แจง\s*:|^คำชี้แจงสำหรับคณะกรรมการ|^คำแนะนำ(?:\s*สำหรับ|\s*:)|^คำสั่ง\s*:\s*เลือกตัวเลือกที่ถูกต้องที่สุด|^แนวทางสำหรับครูผู้จัดทำ|^แนวทางการสอนของครู\s*:/i.test(s)) return true;
    if (/^\[กรอบวางแผนภาพ|^พื้นที่ให้นักเรียนฝึก(?:แสดงวิธีทำ|ทดเลข)/i.test(s)) return true;
    return false;
  }

  function splitChoicesFromParagraphLine_(rawLine) {
    const line = normalizeThaiDigits(String(rawLine || '')).replace(/\u00A0/g, ' ').trim();
    if (!line) return [];
    const markerRe = /(?:^|\s+)(?:([1-4])\.\s+|([1-4])\)\s*|\(([1-4])\)\s*|([กขคง])[\.\)]\s*|([A-Da-d])[\.\)]\s+)/g;
    const rawMatches = [];
    let m;
    while ((m = markerRe.exec(line)) !== null) {
      const rawKey = m[1] || m[2] || m[3] || m[4] || m[5];
      const numKey = normalizeChoiceTokenTo14_(rawKey);
      if (!numKey) continue;
      const prefixWs = /^\s+/.exec(m[0]);
      const markerStart = m.index + (prefixWs ? prefixWs[0].length : 0);
      const valueStart = m.index + m[0].length;
      rawMatches.push({ numKey, markerStart, valueStart });
    }
    if (!rawMatches.length || rawMatches[0].markerStart !== 0) return [];

    const matches = [rawMatches[0]];
    for (let i = 1; i < rawMatches.length; i++) {
      const prevNum = Number(matches[matches.length - 1].numKey);
      const curNum = Number(rawMatches[i].numKey);
      if (curNum === prevNum + 1) {
        matches.push(rawMatches[i]);
      }
    }

    const out = [];
    for (let i = 0; i < matches.length; i++) {
      const end = i + 1 < matches.length ? matches[i + 1].markerStart : line.length;
      let val = line.slice(matches[i].valueStart, end).trim();
      val = val.replace(/\s*\(หมายเหตุ\s*สทศ\..*?\)\s*$/i, '').trim();
      out.push({ key: matches[i].numKey, text: val });
    }
    return out;
  }

  function extractTutoringItemsFromSingleXml_(documentXml = '') {
    const out = {
      summaryLines: [],
      unitsMap: new Map(),
      itemsMap: new Map(),
      keyMetaMap: new Map()
    };
    if (!documentXml) return out;

    const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(String(documentXml));
    const bodyXml = bodyMatch ? bodyMatch[1] : String(documentXml);
    const blocks = extractWordTopLevelBlocks_(bodyXml);

    let sectionMode = 'HEADER';
    let currentUnitIdx = 0;
    let autoUnitCounter = 0;
    let currentItemNo = null;
    let currentItemKey = null;
    let inExplanationKey = null;

    function makeItemKey(uIdx, no) {
      return `${Number(uIdx || 0)}::${Number(no)}`;
    }

    function activateUnit(explicitNo, indCode, rawHeading) {
      let uIdx = explicitNo && Number(explicitNo) > 0 ? Number(explicitNo) : 0;
      if (!uIdx && indCode) {
        for (const [k, u] of out.unitsMap.entries()) {
          if (u.indicatorCode === indCode) {
            uIdx = k;
            break;
          }
        }
      }
      if (!uIdx) {
        uIdx = currentUnitIdx > 0 ? currentUnitIdx : (++autoUnitCounter);
      }
      if (uIdx > autoUnitCounter) autoUnitCounter = uIdx;
      if (!out.unitsMap.has(uIdx)) {
        out.unitsMap.set(uIdx, {
          unitIdx: uIdx,
          indicatorCode: indCode || '',
          title: String(rawHeading || '').replace(/\s*\(ฉบับครูผู้สอน\)\s*$/i, '').trim(),
          summaryLines: []
        });
      } else {
        const existing = out.unitsMap.get(uIdx);
        if (!existing.indicatorCode && indCode) existing.indicatorCode = indCode;
        if (!existing.title && rawHeading) existing.title = String(rawHeading).replace(/\s*\(ฉบับครูผู้สอน\)\s*$/i, '').trim();
      }
      currentUnitIdx = uIdx;
      return out.unitsMap.get(uIdx);
    }

    function ensureItem(uIdx, no) {
      const n = Number(no);
      const key = makeItemKey(uIdx, n);
      if (!out.itemsMap.has(key)) {
        const unitObj = uIdx > 0 ? out.unitsMap.get(uIdx) : null;
        out.itemsMap.set(key, {
          key,
          unitIdx: Number(uIdx || 0),
          itemNo: n,
          indicatorCode: (unitObj && unitObj.indicatorCode) || '',
          stemLines: [],
          choices: {}
        });
      }
      return out.itemsMap.get(key);
    }

    function ensureKeyMeta(uIdx, no) {
      const n = Number(no);
      const key = makeItemKey(uIdx, n);
      if (!out.keyMetaMap.has(key)) {
        const unitObj = uIdx > 0 ? out.unitsMap.get(uIdx) : null;
        out.keyMetaMap.set(key, {
          key,
          unitIdx: Number(uIdx || 0),
          itemNo: n,
          indicatorCode: (unitObj && unitObj.indicatorCode) || '',
          correctChoice: '',
          explanation: ''
        });
      }
      return out.keyMetaMap.get(key);
    }

    function appendSummaryLine(rawLine) {
      const cleaned = cleanTutoringSummaryLine_(rawLine);
      if (!cleaned || isTutoringBoilerplateLine_(cleaned)) return;
      out.summaryLines.push(cleaned);
      if (currentUnitIdx > 0 && out.unitsMap.has(currentUnitIdx)) {
        out.unitsMap.get(currentUnitIdx).summaryLines.push(cleaned);
      }
    }

    blocks.forEach((blk) => {
      const rawText = String(blk.text || '');
      const normText = normalizeThaiDigits(rawText).replace(/\r/g, '');
      const flat = normText.replace(/\s+/g, ' ').trim();
      if (!flat) return;

      const unitBannerM = /^(?:หน่วยย่อย|ตัวชี้วัด)ที่\s*(\d{1,3})\s*[:\-—]?\s*(.*)$/i.exec(flat);
      if (unitBannerM && !/^ตัวชี้วัด(?:ในเอกสารชุดนี้|ที่รับผิดชอบ|ที่มุ่งพัฒนา)/i.test(flat)) {
        activateUnit(Number(unitBannerM[1]), extractIndicatorCodeFromText_(flat), flat);
        sectionMode = 'SUMMARY';
        currentItemNo = null;
        currentItemKey = null;
        inExplanationKey = null;
        return;
      }

      if (/^ส่วนที่\s*1\s*[:\-]?\s*สรุปความรู้/i.test(flat)) {
        currentUnitIdx = 0;
        sectionMode = 'SUMMARY';
        currentItemNo = null;
        currentItemKey = null;
        inExplanationKey = null;
        return;
      }
      if (/^ส่วนที่\s*2\s*[:\-]?\s*(?:แบบฝึก|ข้อสอบ|ตัวข้อสอบ)/i.test(flat)) {
        sectionMode = 'QUESTIONS';
        currentItemNo = null;
        currentItemKey = null;
        inExplanationKey = null;
        return;
      }
      if (/^ส่วนที่\s*3\s*[:\-]?\s*(?:ตารางสรุป)?เฉลย/i.test(flat)) {
        sectionMode = 'KEYS';
        currentItemNo = null;
        currentItemKey = null;
        inExplanationKey = null;
        return;
      }

      if (blk.tag === 'w:tbl') {
        const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/gi;
        let trM;
        let parsedAnyKeyRow = false;
        while ((trM = trRegex.exec(blk.xml)) !== null) {
          const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/gi;
          const cells = [];
          let tcM;
          while ((tcM = tcRegex.exec(trM[0])) !== null) {
            cells.push(extractPlainTextFromDocxXml(tcM[0]).replace(/\s+/g, ' ').trim());
          }
          if (cells.length >= 3) {
            const c0 = normalizeThaiDigits(cells[0]);
            const itemM = /^\s*(?:ข้อ(?:ที่)?\s*)?(\d{1,3})\s*$/.exec(c0);
            if (itemM) {
              const no = Number(itemM[1]);
              const km = ensureKeyMeta(currentUnitIdx, no);
              if (cells.length >= 4) {
                const indCand = cells[1].trim();
                const ansCand = normalizeChoiceTokenTo14_(cells[2]);
                const expCand = cells[3].trim();
                if (indCand && !/รหัสตัวชี้วัด/.test(indCand)) km.indicatorCode = km.indicatorCode || indCand;
                if (ansCand) km.correctChoice = ansCand;
                if (expCand && !isUneditedPlaceholderText_(expCand)) km.explanation = expCand;
                parsedAnyKeyRow = true;
              } else if (cells.length === 3) {
                const ansCand = normalizeChoiceTokenTo14_(cells[1]);
                const expCand = cells[2].trim();
                if (ansCand) km.correctChoice = ansCand;
                if (expCand && !isUneditedPlaceholderText_(expCand)) km.explanation = expCand;
                parsedAnyKeyRow = true;
              }
            }
          }
        }
        if (parsedAnyKeyRow || sectionMode === 'HEADER') return;
      }

      const lines = normText.split('\n').map(l => l.trim()).filter(Boolean);
      lines.forEach((line) => {
        const modSumM = /^1\s*[\.\)]\s*สรุป(?:ความรู้|เนื้อหา)(?:ประจำ)?ตัวชี้วัด(?:ที่\s*(\d{1,3}))?(.*)$/i.exec(line);
        if (modSumM) {
          const uNo = modSumM[1] ? Number(modSumM[1]) : null;
          activateUnit(uNo, extractIndicatorCodeFromText_(line), line);
          sectionMode = 'SUMMARY';
          currentItemNo = null;
          currentItemKey = null;
          inExplanationKey = null;
          return;
        }

        const modPracM = /^2\s*[\.\)]\s*(?:แบบฝึก(?:ย่อย|ทักษะ)?|ข้อสอบ)(?:ประจำ)?(?:ตัวชี้วัด(?:ที่\s*(\d{1,3}))?)?(.*)$/i.exec(line);
        if (modPracM) {
          const uNo = modPracM[1] ? Number(modPracM[1]) : null;
          const indC = extractIndicatorCodeFromText_(line);
          if (uNo || indC) activateUnit(uNo, indC, '');
          sectionMode = 'QUESTIONS';
          currentItemNo = null;
          currentItemKey = null;
          inExplanationKey = null;
          return;
        }

        const inlineAnsM = /^(?:เฉลย|คำตอบ)(?:\s*ข้อ(?:ที่)?\s*(\d{1,3}))?\s*[:=\-]?\s*(?:ตอบ(?:ตัวเลือก(?:ที่)?|ข้อ(?:ที่)?)?\s*)?([1-4กขคงA-Da-d])(?:\s*[\.\)])?(?:\s*(?:\||[:\-]|วิธีคิด[^\s:]*|เหตุผล|คำอธิบาย[^\s:]*|เพราะ)\s*[:=\-]?\s*(.*))?$/i.exec(line);
        if (inlineAnsM) {
          const targetNo = inlineAnsM[1] ? Number(inlineAnsM[1]) : currentItemNo;
          if (targetNo) {
            const km = ensureKeyMeta(currentUnitIdx, targetNo);
            const ch = normalizeChoiceTokenTo14_(inlineAnsM[2]);
            if (ch) km.correctChoice = ch;
            const expRaw = String(inlineAnsM[3] || '')
              .replace(/^(?:วิธีคิด(?:และคำอธิบายอย่างละเอียด|และเหตุผล|ละเอียด)?|เหตุผล|คำอธิบาย(?:อย่างละเอียด|ละเอียด)?)\s*(?:\([^)]*\))?\s*[:=\-]?\s*/i, '')
              .trim();
            if (expRaw && !isUneditedPlaceholderText_(expRaw)) {
              km.explanation = expRaw;
            }
            inExplanationKey = km.key;
          }
          return;
        }

        const expStartM = /^(?:วิธีคิด(?:และคำอธิบายอย่างละเอียด|และเหตุผล|ละเอียด)?|คำอธิบาย(?:อย่างละเอียด|ละเอียด)?|แนวทางอธิบาย[^:]*|เหตุผล(?:ละเอียด)?|แนวคิด)\s*(?:\([^)]*\))?\s*[:=\-]\s*(.*)$/i.exec(line);
        if (expStartM && sectionMode !== 'SUMMARY') {
          const targetNo = currentItemNo;
          if (targetNo !== null) {
            const km = ensureKeyMeta(currentUnitIdx, targetNo);
            inExplanationKey = km.key;
            const expBody = expStartM[1].trim();
            if (expBody && !isUneditedPlaceholderText_(expBody)) {
              km.explanation = km.explanation ? `${km.explanation} ${expBody}` : expBody;
            }
          }
          return;
        }

        if (sectionMode === 'KEYS') return;

        const qStartM = /^ข้อ(?:ที่)?\s*(\d{1,3})\s*[\.\):]?\s*(.*)$/.exec(line);
        if (qStartM) {
          sectionMode = 'QUESTIONS';
          const qNo = Number(qStartM[1]);
          currentItemNo = qNo;
          const it = ensureItem(currentUnitIdx, qNo);
          currentItemKey = it.key;
          inExplanationKey = null;
          let rest = qStartM[2].trim();
          const indBracketM = /^\[([^\]]+)\]\s*(.*)$/.exec(rest);
          if (indBracketM) {
            const bracketContent = indBracketM[1].trim();
            if (/[ทควต]\s*\d+\.\d+/i.test(bracketContent)) {
              it.indicatorCode = extractIndicatorCodeFromText_(bracketContent) || bracketContent;
              rest = indBracketM[2].trim();
            }
          }
          if (rest && !isUneditedPlaceholderText_(rest)) {
            it.stemLines.push(rest);
          }
          return;
        }

        if (sectionMode === 'SUMMARY') {
          appendSummaryLine(line);
          return;
        }

        if (inExplanationKey && out.keyMetaMap.has(inExplanationKey)) {
          if (!isTutoringBoilerplateLine_(line)) {
            const km = out.keyMetaMap.get(inExplanationKey);
            km.explanation = km.explanation ? `${km.explanation} ${line}` : line;
          }
          return;
        }

        if (sectionMode === 'QUESTIONS' && currentItemNo !== null) {
          const splitCh = splitChoicesFromParagraphLine_(line);
          if (splitCh.length > 0) {
            const it = ensureItem(currentUnitIdx, currentItemNo);
            splitCh.forEach((c) => {
              if (c.text && !isUneditedPlaceholderText_(c.text)) {
                it.choices[c.key] = c.text;
              }
            });
          } else if (!isTutoringBoilerplateLine_(line)) {
            const it = ensureItem(currentUnitIdx, currentItemNo);
            if (Object.keys(it.choices).length === 0) {
              it.stemLines.push(line);
            }
          }
        }
      });
    });

    return out;
  }

  function buildSummaryPairFromLines_(lines, fallbackTitle, fallbackText) {
    const cleanLines = (lines || []).filter(Boolean);
    let title = fallbackTitle;
    let text = '';
    if (cleanLines.length > 0) {
      const firstLine = cleanLines[0];
      if (firstLine.length <= 95 && cleanLines.length > 1) {
        title = firstLine;
        text = cleanLines.slice(1).join(' ').slice(0, 650).trim();
      } else {
        text = cleanLines.join(' ').slice(0, 650).trim();
      }
    }
    if (!text) text = fallbackText;
    return { summaryTitle: title, summaryText: text };
  }

  function extractPracticeItemsFromTutoringDocxXml(params = {}) {
    const subjectCode = String(params.subjectCode || '61').trim();
    const strandNo = String(params.strandNo || '1').trim();
    const subStandard = String(params.subStandard || '').trim();
    const expectedIndicators = Array.isArray(params.expectedIndicators) ? params.expectedIndicators.filter(Boolean) : [];
    const defaultIndicator = expectedIndicators[0] || (subStandard && subStandard !== 'ALL' ? subStandard : `สาระที่ ${strandNo}`);

    const stuParsed = extractTutoringItemsFromSingleXml_(params.studentDocXml || '');
    const tchParsed = extractTutoringItemsFromSingleXml_(params.teacherDocXml || '');

    const subjLabel = SUBJECT_NAMES[subjectCode] || subjectCode;
    const globalSummaryLines = stuParsed.summaryLines.length > 0 ? stuParsed.summaryLines : tchParsed.summaryLines;
    const globalFallbackTitle = `${subjLabel} สาระที่ ${strandNo}${subStandard && subStandard !== 'ALL' ? ' (' + subStandard + ')' : ''} — สรุปตรงจุดออกสอบ`;
    const globalFallbackText = `ทบทวนหลักการสำคัญ ${subjLabel} สาระที่ ${strandNo} (${defaultIndicator}) ก่อนฝึกทำโจทย์`;
    const globalSum = buildSummaryPairFromLines_(globalSummaryLines, globalFallbackTitle, globalFallbackText);
    const summaryTitle = globalSum.summaryTitle;
    const summaryText = globalSum.summaryText;

    const allKeysSet = new Set([
      ...Array.from(stuParsed.itemsMap.keys()),
      ...Array.from(tchParsed.itemsMap.keys())
    ]);
    const sortedKeys = Array.from(allKeysSet).sort((ka, kb) => {
      const [ua, ia] = String(ka).split('::').map(Number);
      const [ub, ib] = String(kb).split('::').map(Number);
      if (ua !== ub) return ua - ub;
      return ia - ib;
    });

    const hasPerUnitItems = sortedKeys.some((k) => Number(String(k).split('::')[0]) > 0);
    const items = [];
    const warnings = [];
    let skippedNoKeyCount = 0;
    let skippedIncompleteCount = 0;
    let seqNo = 0;

    sortedKeys.forEach((key) => {
      const sIt = stuParsed.itemsMap.get(key);
      const tIt = tchParsed.itemsMap.get(key);
      const kMeta = tchParsed.keyMetaMap.get(key) || stuParsed.keyMetaMap.get(key) || {};
      const [uIdx, localNo] = String(key).split('::').map(Number);

      const stemText = (sIt && sIt.stemLines.length ? sIt.stemLines.join(' ') : (tIt && tIt.stemLines.length ? tIt.stemLines.join(' ') : '')).trim();
      const mergedChoices = Object.assign({}, (tIt && tIt.choices) || {}, (sIt && sIt.choices) || {});
      const c1 = String(mergedChoices['1'] || '').trim();
      const c2 = String(mergedChoices['2'] || '').trim();
      const c3 = String(mergedChoices['3'] || '').trim();
      const c4 = String(mergedChoices['4'] || '').trim();

      if (!stemText || !c1 || !c2 || !c3 || !c4) {
        skippedIncompleteCount++;
        return;
      }

      const correctChoice = String(kMeta.correctChoice || '').trim();
      if (!['1', '2', '3', '4'].includes(correctChoice)) {
        skippedNoKeyCount++;
        return;
      }

      const stuUnit = uIdx > 0 ? stuParsed.unitsMap.get(uIdx) : null;
      const tchUnit = uIdx > 0 ? tchParsed.unitsMap.get(uIdx) : null;
      const fallbackUnitInd = (uIdx > 0 && expectedIndicators[uIdx - 1]) ? expectedIndicators[uIdx - 1] : defaultIndicator;

      const indicatorCode = String(
        kMeta.indicatorCode ||
        (tIt && tIt.indicatorCode) ||
        (sIt && sIt.indicatorCode) ||
        (stuUnit && stuUnit.indicatorCode) ||
        (tchUnit && tchUnit.indicatorCode) ||
        fallbackUnitInd
      ).trim();

      let itemSummaryTitle = summaryTitle;
      let itemSummaryText = summaryText;
      if (uIdx > 0) {
        const unitLines = (stuUnit && stuUnit.summaryLines.length > 0)
          ? stuUnit.summaryLines
          : ((tchUnit && tchUnit.summaryLines.length > 0) ? tchUnit.summaryLines : []);
        const unitHeading = (stuUnit && stuUnit.title) || (tchUnit && tchUnit.title) || `${subjLabel} — สรุปความรู้ตัวชี้วัด ${indicatorCode}`;
        const unitSum = buildSummaryPairFromLines_(
          unitLines,
          unitHeading,
          summaryText || `ทบทวนหลักการสำคัญตัวชี้วัด ${indicatorCode} ก่อนฝึกทำโจทย์`
        );
        itemSummaryTitle = unitSum.summaryTitle;
        itemSummaryText = unitSum.summaryText;
      }

      seqNo += 1;
      const finalItemNo = hasPerUnitItems ? seqNo : localNo;
      const explanation = String(kMeta.explanation || `คำตอบที่ถูกต้องคือตัวเลือกที่ ${correctChoice} (ตามหลักการตัวชี้วัด ${indicatorCode})`).trim();

      items.push({
        itemNo: finalItemNo,
        subjectCode,
        strandNo,
        indicatorCode,
        summaryTitle: itemSummaryTitle,
        summaryText: itemSummaryText,
        questionText: stemText,
        choice1: c1,
        choice2: c2,
        choice3: c3,
        choice4: c4,
        correctChoice,
        explanation
      });
    });

    if (skippedNoKeyCount > 0) {
      warnings.push(`พบโจทย์ ${skippedNoKeyCount} ข้อที่ยังไม่มีเฉลย 1–4 ในไฟล์ฉบับครู`);
    }
    return {
      items,
      summaryTitle,
      summaryText,
      skippedNoKeyCount,
      skippedIncompleteCount,
      warnings
    };
  }

  function buildRelsImageLookup_(relsXml = '', mediaMap = {}) {
    const lookup = {};
    if (!relsXml || !mediaMap) return lookup;
    const relTagRegex = /<Relationship\b([^>]*?)\/?\s*>/gi;
    let m;
    while ((m = relTagRegex.exec(relsXml)) !== null) {
      const attrs = m[1];
      const idM = /\bId\s*=\s*"([^"]+)"/i.exec(attrs);
      const typeM = /\bType\s*=\s*"([^"]+)"/i.exec(attrs);
      const targetM = /\bTarget\s*=\s*"([^"]+)"/i.exec(attrs);
      if (!idM || !typeM || !targetM) continue;
      if (!typeM[1].toLowerCase().endsWith('/image')) continue;
      const rId = idM[1];
      const cleanTarget = targetM[1].replace(/^\/+/, '').replace(/^(\.\.\/)+/, '').replace(/^word\//i, '');
      const dataUrl = mediaMap[cleanTarget] || mediaMap['word/' + cleanTarget] || '';
      if (dataUrl) lookup[rId] = dataUrl;
    }
    return lookup;
  }

  function extractImagesFromBlockXml_(blockXml = '', rIdLookup = {}) {
    const urls = [];
    const seen = new Set();
    const re = /\br:(?:embed|id|link)\s*=\s*"([^"]+)"/gi;
    let m;
    while ((m = re.exec(String(blockXml || ''))) !== null) {
      const url = rIdLookup[m[1]];
      if (url && !seen.has(url)) {
        seen.add(url);
        urls.push(url);
      }
    }
    return urls;
  }

  function parseTableRowsFromBlockXml_(tblXml = '', rIdLookup = {}) {
    const rows = [];
    const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/gi;
    let trM;
    while ((trM = trRegex.exec(String(tblXml || ''))) !== null) {
      const cells = [];
      const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/gi;
      let tcM;
      while ((tcM = tcRegex.exec(trM[0])) !== null) {
        const cellXml = tcM[0];
        const text = extractPlainTextFromDocxXml(cellXml).replace(/\r/g, '').trim();
        const images = extractImagesFromBlockXml_(cellXml, rIdLookup);
        cells.push({ text, images });
      }
      if (cells.length > 0) rows.push(cells);
    }
    return rows;
  }

  function parseExamDocxItemsForIocPreview(partEntries = [], subjectCode = '61') {
    const sub = String(subjectCode || '61');
    const itemsByNo = {};

    function ensurePreviewItem(no) {
      const n = Number(no);
      if (!itemsByNo[n]) {
        itemsByNo[n] = {
          itemNo: n,
          indicatorFromDoc: '',
          sharedPassageBlocks: [],
          stemLines: [],
          choices: {},
          tables: [],
          images: [],
          teacherSolutionLines: [],
          extractedKey: '',
          sourceFiles: [],
          hasRealContent: false,
          isTemplatePlaceholder: false
        };
      }
      return itemsByNo[n];
    }

    const orderedParts = (Array.isArray(partEntries) ? partEntries.slice() : []).sort((a, b) => {
      const ra = String(a && a.targetAudience || '').toUpperCase() === 'STUDENT' ? 0 : 1;
      const rb = String(b && b.targetAudience || '').toUpperCase() === 'STUDENT' ? 0 : 1;
      return ra - rb;
    });

    orderedParts.forEach((part) => {
      if (!part || !part.documentXml) return;
      const aud = String(part.targetAudience || 'STUDENT').toUpperCase();
      const rIdLookup = buildRelsImageLookup_(part.relsXml || '', part.mediaMap || {});
      const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(String(part.documentXml));
      const bodyXml = bodyMatch ? bodyMatch[1] : String(part.documentXml);
      const blocks = extractWordTopLevelBlocks_(bodyXml);

      if (aud === 'TEACHER') {
        const keyRes = extractAnswerKeysFromTeacherDocxXml(part.documentXml, sub);
        const extractedKeysMap = (keyRes && keyRes.keys) || {};
        Object.keys(extractedKeysMap).forEach((kNo) => {
          const entry = ensurePreviewItem(Number(kNo));
          entry.extractedKey = extractedKeysMap[kNo];
        });
      }

      const populatedFromStudent = new Set();
      if (aud === 'TEACHER') {
        Object.keys(itemsByNo).forEach((kNo) => {
          const ex = itemsByNo[kNo];
          if (ex && (ex.stemLines.length > 0 || ex.tables.length > 0 || ex.images.length > 0)) {
            populatedFromStudent.add(Number(kNo));
          }
        });
      }

      let currentItemNo = null;
      let pendingSharedStimulus = [];

      blocks.forEach((blk) => {
        if (isPlaceholderOrChromeBlock_(blk, { targetAudience: aud })) return;
        const rawTxt = String(blk.text || '').replace(/\r/g, '');
        const cleanTxt = normalizeThaiDigits(rawTxt).trim();
        const blkImages = extractImagesFromBlockXml_(blk.xml, rIdLookup);

        if (blk.tag === 'w:p' && !/^\s*ข้อ\s*\d/.test(cleanTxt)) {
          const rangeM = /(?:ตอบคำถาม|พิจารณา.*?ข้อ|items?)\s*(?:ข้อ\s*)?(\d{1,2})\s*(?:[-–—]|ถึง|and|to)\s*(\d{1,2})/i.exec(cleanTxt);
          if (rangeM) {
            currentItemNo = null;
            pendingSharedStimulus.push({
              type: 'p',
              text: rawTxt.trim(),
              images: blkImages,
              rangeStart: Number(rangeM[1]),
              rangeEnd: Number(rangeM[2])
            });
            return;
          }
        }

        const itemM = blk.tag === 'w:p'
          ? /^\s*ข้อ\s*(\d{1,2})(?:\.(\d{1,2}))?(?:\s*[\.\):]|(?=\s+\[|\s+จง|\s+ข้อ|\s|$))(.*)$/s.exec(cleanTxt)
          : null;

        if (itemM) {
          const parentNo = Number(itemM[1]);
          const subNo = itemM[2] ? Number(itemM[2]) : null;
          const entry = ensurePreviewItem(parentNo);
          if (part.fileName && !entry.sourceFiles.includes(part.fileName)) {
            entry.sourceFiles.push(part.fileName);
          }

          if (!subNo) {
            currentItemNo = parentNo;
            if (pendingSharedStimulus.length > 0) {
              pendingSharedStimulus.forEach((stim) => {
                const rStart = stim.rangeStart || parentNo;
                const rEnd = stim.rangeEnd || parentNo;
                for (let targetNo = rStart; targetNo <= rEnd; targetNo++) {
                  if (aud === 'TEACHER' && populatedFromStudent.has(targetNo)) continue;
                  const tEntry = ensurePreviewItem(targetNo);
                  if (stim.text && !tEntry.sharedPassageBlocks.includes(stim.text)) {
                    tEntry.sharedPassageBlocks.push(stim.text);
                  }
                  (stim.images || []).forEach((u) => {
                    if (!tEntry.images.includes(u)) tEntry.images.push(u);
                  });
                }
              });
              pendingSharedStimulus = [];
            }
          }

          let rest = String(itemM[3] || '').trim();
          const indBracketM = /^\[([^\]]+)\]\s*(.*)$/s.exec(rest);
          if (indBracketM && /[ทควต]\s*\d+\.\d+|O-NET/i.test(indBracketM[1])) {
            if (!entry.indicatorFromDoc) entry.indicatorFromDoc = indBracketM[1].trim();
            rest = indBracketM[2].trim();
          }

          if (aud === 'TEACHER' && populatedFromStudent.has(parentNo)) {
            return;
          }

          if (subNo) {
            const subLabel = `ข้อ ${parentNo}.${subNo} ${rest}`.trim();
            entry.stemLines.push(subLabel);
          } else if (rest) {
            if (isUneditedPlaceholderText_(rest)) {
              entry.isTemplatePlaceholder = true;
            }
            entry.stemLines.push(rest);
          }
          blkImages.forEach((u) => {
            if (!entry.images.includes(u)) entry.images.push(u);
          });
          return;
        }

        if (currentItemNo === null) {
          if (cleanTxt || blkImages.length > 0) {
            const lastStim = pendingSharedStimulus[pendingSharedStimulus.length - 1];
            pendingSharedStimulus.push({
              type: blk.tag,
              text: rawTxt.trim(),
              images: blkImages,
              rangeStart: lastStim ? lastStim.rangeStart : null,
              rangeEnd: lastStim ? lastStim.rangeEnd : null
            });
          }
          return;
        }

        const entry = ensurePreviewItem(currentItemNo);

        if (/^(?:เฉลย|แนวคำตอบ)\s*(?:ข้อ\s*\d+)?/i.test(cleanTxt)) {
          const solTxt = rawTxt.trim();
          if (solTxt && !entry.teacherSolutionLines.includes(solTxt)) {
            entry.teacherSolutionLines.push(solTxt);
          }
          return;
        }

        if (aud === 'TEACHER' && populatedFromStudent.has(currentItemNo)) {
          return;
        }

        if (blk.tag === 'w:tbl') {
          const rows = parseTableRowsFromBlockXml_(blk.xml, rIdLookup);
          const flatTbl = cleanTxt.replace(/\s+/g, ' ');
          if (/^\[กรอบวาง|พื้นที่สำหรับภาพประกอบ/.test(flatTbl) && blkImages.length === 0) {
            return;
          }
          if (rows.length > 0) entry.tables.push(rows);
          blkImages.forEach((u) => {
            if (!entry.images.includes(u)) entry.images.push(u);
          });
          return;
        }

        blkImages.forEach((u) => {
          if (!entry.images.includes(u)) entry.images.push(u);
        });

        const paraLines = rawTxt.split('\n').map(l => l.trim()).filter(Boolean);
        paraLines.forEach((pLine) => {
          const splitCh = splitChoicesFromParagraphLine_(pLine);
          if (splitCh.length > 0) {
            splitCh.forEach((c) => {
              if (c.text) {
                if (isUneditedPlaceholderText_(c.text)) entry.isTemplatePlaceholder = true;
                entry.choices[c.key] = c.text;
              }
            });
          } else {
            if (isUneditedPlaceholderText_(pLine)) entry.isTemplatePlaceholder = true;
            entry.stemLines.push(pLine);
          }
        });
      });
    });

    let realCount = 0;
    Object.keys(itemsByNo).forEach((k) => {
      const it = itemsByNo[k];
      const nonPlaceholderStem = it.stemLines.some(l => !isUneditedPlaceholderText_(l));
      const nonPlaceholderChoices = Object.values(it.choices).some(c => !isUneditedPlaceholderText_(c));
      it.hasRealContent = nonPlaceholderStem || nonPlaceholderChoices || it.images.length > 0 || it.tables.length > 0;
      if (it.hasRealContent) realCount++;
    });

    return {
      itemsByNo,
      totalParsedItems: Object.keys(itemsByNo).length,
      realContentCount: realCount
    };
  }

  /* ---- Tier-1 Deterministic Exam & Solution Auditor (NIETS Rules + Math Calculator + 3-Way Key Check) ---- */
  function extractMathAwareTextFromXml_(xml = '') {
    let s = String(xml || '');
    s = s.replace(/<m:f\b[\s\S]*?<\/m:f>/gi, (fXml) => {
      const numM = /<m:num\b[^>]*>([\s\S]*?)<\/m:num>/i.exec(fXml);
      const denM = /<m:den\b[^>]*>([\s\S]*?)<\/m:den>/i.exec(fXml);
      const numTxt = numM ? extractPlainTextFromDocxXml(numM[1]).replace(/\s+/g, '') : '';
      const denTxt = denM ? extractPlainTextFromDocxXml(denM[1]).replace(/\s+/g, '') : '';
      if (numTxt && denTxt) return ` ((${numTxt})/(${denTxt})) `;
      return ' ' + extractPlainTextFromDocxXml(fXml) + ' ';
    });
    return normalizeThaiDigits(extractPlainTextFromDocxXml(s)).replace(/\s+/g, ' ').trim();
  }

  function evaluateSafeArithmeticExpr_(rawExpr) {
    let s = normalizeThaiDigits(String(rawExpr || ''))
      .replace(/,/g, '')
      .replace(/[×xX]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[–—−]/g, '-')
      .replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)')
      .replace(/\s+/g, '');
    if (!s || /[^0-9.+\-*/()]/.test(s)) return null;
    if (/\d\(|\)\d|\)\(/.test(s)) return null;

    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if ('+-*/()'.includes(ch)) {
        tokens.push(ch);
        i++;
      } else if (/[0-9.]/.test(ch)) {
        let numStr = '';
        let dotCount = 0;
        while (i < s.length && /[0-9.]/.test(s[i])) {
          if (s[i] === '.') dotCount++;
          numStr += s[i++];
        }
        if (dotCount > 1 || numStr === '.') return null;
        tokens.push(Number(numStr));
      } else {
        return null;
      }
    }
    if (!tokens.length) return null;

    let pos = 0;
    function parseExpr() {
      let val = parseTerm();
      if (val === null) return null;
      while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
        const op = tokens[pos++];
        const rhs = parseTerm();
        if (rhs === null) return null;
        val = op === '+' ? val + rhs : val - rhs;
      }
      return val;
    }
    function parseTerm() {
      let val = parseFactor();
      if (val === null) return null;
      while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
        const op = tokens[pos++];
        const rhs = parseFactor();
        if (rhs === null) return null;
        if (op === '/') {
          if (Math.abs(rhs) < 1e-12) return null;
          val = val / rhs;
        } else {
          val = val * rhs;
        }
      }
      return val;
    }
    function parseFactor() {
      if (pos >= tokens.length) return null;
      if (tokens[pos] === '+' || tokens[pos] === '-') {
        const sign = tokens[pos++] === '-' ? -1 : 1;
        const f = parseFactor();
        return f === null ? null : sign * f;
      }
      if (tokens[pos] === '(') {
        pos++;
        const inner = parseExpr();
        if (inner === null || tokens[pos] !== ')') return null;
        pos++;
        return inner;
      }
      if (typeof tokens[pos] === 'number') {
        return tokens[pos++];
      }
      return null;
    }

    const result = parseExpr();
    if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
    return result;
  }

  function hasBinaryArithmeticOp_(exprStr) {
    const cleaned = normalizeThaiDigits(String(exprStr || ''))
      .replace(/[×xX]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[–—−]/g, '-')
      .replace(/\s+/g, '')
      .replace(/^[+\-]/, '')
      .replace(/\([+\-]/g, '(');
    return /[+\-*/]/.test(cleaned);
  }

  function auditArithmeticEquationsInLines_(lines = []) {
    const checkedEquations = [];
    const mismatchedEquations = [];
    let lastComputedValue = null;

    const mergedLines = [];
    lines.forEach((rawLine) => {
      const ln = normalizeThaiDigits(String(rawLine || '')).trim();
      if (!ln) return;
      if (/^=\s*[\(\d+\-]/.test(ln) && mergedLines.length > 0) {
        mergedLines[mergedLines.length - 1] = mergedLines[mergedLines.length - 1] + ' ' + ln;
      } else {
        mergedLines.push(ln);
      }
    });

    mergedLines.forEach((ln) => {
      if (!ln || !ln.includes('=')) return;
      if (/(?:^|\s)น\.|นาฬิกา|ชั่วโมง|นาที/.test(ln)) return;

      let matchedChainOnLine = false;
      const eqRe = /([\(\d][\d,.\s+\-–—−*×xX/÷%()]*=[\s\d,.+\-–—−*×xX/÷%()=]+)/g;
      let m;
      while ((m = eqRe.exec(ln)) !== null) {
        const rawChain = m[1]
          .replace(/[+\-–—−*×xX/÷(\s]+$/, '')
          .replace(/^[\s)+*×xX/÷]+/, '')
          .trim();
        if (!rawChain.includes('=')) continue;
        const sides = rawChain.split('=').map(x => x.trim()).filter(Boolean);
        if (sides.length < 2) continue;

        matchedChainOnLine = true;
        const anyOp = sides.some(hasBinaryArithmeticOp_);
        const vals = sides.map(evaluateSafeArithmeticExpr_);
        if (vals.some(v => v === null)) {
          const lastSideVal = evaluateSafeArithmeticExpr_(sides[sides.length - 1]);
          if (lastSideVal !== null) lastComputedValue = lastSideVal;
          continue;
        }
        lastComputedValue = vals[vals.length - 1];
        if (!anyOp) continue;

        for (let k = 0; k < vals.length - 1; k++) {
          const a = vals[k];
          const b = vals[k + 1];
          const tol = Math.max(0.025, Math.abs(a) * 0.006);
          if (Math.abs(a - b) <= tol) {
            checkedEquations.push(`${sides[k]} = ${sides[k + 1]}`);
          } else {
            const expectedStr = Number.isInteger(Number(a.toFixed(6))) ? String(Math.round(a)) : String(Number(a.toFixed(4)));
            mismatchedEquations.push({
              expr: `${sides[k]} = ${sides[k + 1]}`,
              expected: expectedStr,
              actual: sides[k + 1]
            });
          }
        }
      }

      if (!matchedChainOnLine) {
        const tailEqs = Array.from(ln.matchAll(/=\s*(-?\d[\d,]*(?:\.\d+)?)(?![\d.,])/g));
        if (tailEqs.length > 0) {
          const tailVal = evaluateSafeArithmeticExpr_(tailEqs[tailEqs.length - 1][1]);
          if (tailVal !== null) lastComputedValue = tailVal;
        }
      }
    });

    return { checkedEquations, mismatchedEquations, lastComputedValue };
  }

  function mapChoiceTokenTo14_(tok) {
    const s = normalizeThaiDigits(String(tok || '')).trim();
    const map = { '1': '1', '2': '2', '3': '3', '4': '4', 'ก': '1', 'ข': '2', 'ค': '3', 'ง': '4', 'A': '1', 'B': '2', 'C': '3', 'D': '4', 'a': '1', 'b': '2', 'c': '3', 'd': '4' };
    return map[s] || '';
  }

  function parsePart1SummaryTableKeys_(docXml = '') {
    const out = {};
    const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/gi;
    let trM;
    while ((trM = trRegex.exec(String(docXml || ''))) !== null) {
      const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/gi;
      const cells = [];
      let tcM;
      while ((tcM = tcRegex.exec(trM[0])) !== null) {
        cells.push(extractPlainTextFromDocxXml(tcM[0]).replace(/\s+/g, ' ').trim());
      }
      if (cells.length >= 2) {
        const c0 = normalizeThaiDigits(cells[0]);
        const itemM = /^\s*(?:ข้อ\s*)?(\d{1,2})\s*$/.exec(c0);
        if (itemM) {
          const rawAns = normalizeThaiDigits(cells[cells.length - 1]).trim();
          if (rawAns && rawAns !== '-' && !/เฉลยคำตอบ|\.\.\.|ระบุ/.test(rawAns)) {
            out[Number(itemM[1])] = rawAns;
          }
        }
      }
    }
    return out;
  }

  function parseCandidateItemForAudit_(rawBlocks = [], itemNo = 1, bpItem = null) {
    const iType = String((bpItem && bpItem.itemType) || 'MC4').toUpperCase();
    let mediaCount = 0;
    let authoredChars = 0;
    let hasMathInChoices = false;
    const stemParts = [];
    const choicesMap = {};
    const numPrBuffer = [];
    let inSol = false;
    let inlineKeyRaw = '';
    let inlineKeyNorm = '';
    let statedAnsItemNo = null;
    const solutionLines = [];

    rawBlocks.forEach((blk, idx) => {
      const xml = String(blk.xml || '');
      const mCount = (xml.match(/<w:drawing\b|<w:pict\b|<v:imagedata\b|<a:blip\b/gi) || []).length;
      mediaCount += mCount;
      const plain = normalizeThaiDigits(String(blk.text || '')).replace(/\s+/g, ' ').trim();
      const mathAware = extractMathAwareTextFromXml_(xml);

      if (!isExamBlockBoilerplateOnly_(plain, itemNo)) {
        const stripped = plain
          .replace(/^\s*ข้อ\s*\d{1,2}(?:\.\d{1,2})?\s*[\.\):]?\s*/i, '')
          .replace(/\[\s*[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*\]/gi, '')
          .replace(/\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi, '')
          .replace(/\s+/g, '');
        authoredChars += stripped.length;
      }

      if (/^(?:เฉลย(?:\s|[:=\-]|ข้อ|ตอบ|$)|วิธีคิด|วิธีทำ|แนวคิด|คำอธิบายเฉลย)/i.test(plain)) {
        if (isExamBlockBoilerplateOnly_(plain, itemNo)) return;
        inSol = true;
        if (!inlineKeyRaw && /^เฉลย/i.test(plain)) {
          const noM = /^เฉลย\s*ข้อ(?:ที่)?\s*(\d{1,2})/i.exec(plain);
          if (noM) statedAnsItemNo = Number(noM[1]);
          const afterAns = plain
            .replace(/^เฉลย(?:\s*ข้อ(?:ที่)?\s*\d{1,2})?\s*[:=\-\s]*(?:ตอบ(?:ตัวเลือก|ข้อ)?\s*)?/i, '')
            .split(/\||วิธีคิด|วิธีทำ|แนวคิด|เหตุผล|เพราะ/i)[0]
            .trim();
          if (iType === 'MC4') {
            const chM = /^(?:ข้อ\s*|ตัวเลือก\s*)?([1-4กขคงA-Da-d])(?![0-9])/.exec(afterAns);
            if (chM) {
              inlineKeyRaw = chM[1];
              inlineKeyNorm = mapChoiceTokenTo14_(chM[1]);
            }
          } else if (iType === 'NUMERIC') {
            const numM = /^([+\-]?\d[\d,]*(?:\.\d+)?(?:\s*\/\s*\d+)?)/.exec(afterAns);
            if (numM) {
              inlineKeyRaw = numM[1].replace(/\s+/g, '');
              inlineKeyNorm = inlineKeyRaw.replace(/,/g, '');
            }
          } else {
            inlineKeyRaw = afterAns.split(/\s+/)[0] || '';
            inlineKeyNorm = inlineKeyRaw;
          }
        }
        solutionLines.push(mathAware);
        return;
      }

      if (inSol) {
        if (plain) solutionLines.push(mathAware);
        return;
      }

      if (idx === 0) {
        const cleanedStem = plain
          .replace(/^\s*ข้อ\s*\d{1,2}(?:\.\d{1,2})?\s*[\.\):]?\s*(?:\d{1,2}\s*[\.\)]\s*)?/i, '')
          .replace(/\[\s*[ทควต]\s*\d+\.\d+\s*ป\.\s*\d+\/\d+\s*\]/gi, '')
          .replace(/\[พิมพ์โจทย์[^\]]*\]/gi, '')
          .replace(/(^|\])\s*\[\s*([^\[\]]{4,})\s*\]\s*$/, '$1 $2')
          .trim();
        if (cleanedStem) stemParts.push(cleanedStem);
        return;
      }

      if (iType === 'MC4' && blk.tag === 'w:p') {
        const cleanChoiceLine = plain.replace(/\s*\(\s*หมายเหตุ\s*สทศ\.[^)]*\)/gi, '').trim();
        const parsedCh = splitChoicesFromParagraphLine_(cleanChoiceLine);
        if (parsedCh.length > 0) {
          if (/<m:oMath\b/i.test(xml)) hasMathInChoices = true;
          parsedCh.forEach(c => {
            if (!isUneditedPlaceholderText_(c.text)) choicesMap[c.key] = c.text.trim();
          });
          return;
        }
        if (/<w:numPr\b/i.test(xml) && cleanChoiceLine && !/^ข้อ\s*\d+/i.test(cleanChoiceLine)) {
          if (/<m:oMath\b/i.test(xml)) hasMathInChoices = true;
          numPrBuffer.push(cleanChoiceLine);
          return;
        }
      }

      if (!isExamBlockBoilerplateOnly_(plain, itemNo) && !/ช่องเขียน\/ระบายคำตอบ|\[\s*\]\s*\[\s*\]/.test(plain)) {
        stemParts.push(plain);
      }
    });

    if (Object.keys(choicesMap).length === 0 && numPrBuffer.length === 4) {
      numPrBuffer.forEach((txt, k) => { choicesMap[String(k + 1)] = txt; });
    }

    const hasRealContent = mediaCount > 0 || authoredChars >= 6;
    const contentScore = (mediaCount * 350) + authoredChars;
    return {
      hasRealContent,
      contentScore,
      mediaCount,
      hasMathInChoices,
      stemText: stemParts.join(' ').replace(/\s+/g, ' ').trim(),
      choicesMap,
      inlineKeyRaw,
      inlineKeyNorm,
      statedAnsItemNo,
      solutionLines
    };
  }

  function auditExamAnswerKeyAndSolutions(partEntries = [], params = {}) {
    const subjectCode = String(params.subjectCode || '61');
    const singleFileMode = Boolean(params.singleFileMode);
    const bpItems = NIETS_2569_EXAM_ITEMS[subjectCode] || [];
    const bpByNo = new Map();
    bpItems.forEach(it => bpByNo.set(Number(it.itemNo), it));

    const tchBestByNo = new Map();
    const stuBestByNo = new Map();

    partEntries.forEach((part) => {
      const aud = String(part.targetAudience || 'TEACHER').toUpperCase();
      const rawDocXml = String(part.documentXml || part.bodyXml || '');
      const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(rawDocXml);
      const bodyXml = convertFloatingAnchorsToInline_(bodyMatch ? bodyMatch[1] : rawDocXml);
      const tableKeys = aud === 'TEACHER' ? parsePart1SummaryTableKeys_(rawDocXml) : {};
      const authorLabel = part.authorLabel ||
        `${part.teacherName || 'ผู้จัดทำ'}${part.schoolId ? ' (' + part.schoolId + ')' : ''}`;

      const blocks = extractWordTopLevelBlocks_(bodyXml);
      let curCand = null;
      let pendingLeading = [];
      const fileCands = [];

      blocks.forEach((blk) => {
        if (isPlaceholderOrChromeBlock_(blk, { targetAudience: aud })) return;
        const cleanTxt = normalizeThaiDigits(blk.text || '').trim();
        const itemM = blk.tag === 'w:p'
          ? /^\s*ข้อ\s*(\d{1,2})(?:\.(\d{1,2}))?(?:\s*[.\):]|(?=\s+\[|\s+จง|\s+ข้อ|\s|$))/.exec(cleanTxt)
          : null;
        if (itemM) {
          const parentNo = Number(itemM[1]);
          const subNo = itemM[2] ? Number(itemM[2]) : null;
          if (subNo && curCand && curCand.itemNo === parentNo) {
            curCand.rawBlocks.push(blk);
            return;
          }
          const detached = detachTrailingStimulusForNextItem_(curCand, bpByNo);
          const leading = pendingLeading.concat(detached);
          pendingLeading = [];
          curCand = { itemNo: parentNo, rawBlocks: [blk, ...leading] };
          fileCands.push(curCand);
        } else if (curCand) {
          curCand.rawBlocks.push(blk);
        } else {
          pendingLeading.push(blk);
        }
      });

      fileCands.forEach((c) => {
        const bp = bpByNo.get(c.itemNo) || null;
        const parsed = parseCandidateItemForAudit_(c.rawBlocks, c.itemNo, bp);
        if (!parsed.hasRealContent) return;
        const entry = Object.assign({}, parsed, {
          itemNo: c.itemNo,
          authorLabel,
          fileName: part.fileName || '',
          tableKeyRaw: tableKeys[c.itemNo] || ''
        });
        const targetMap = aud === 'TEACHER' ? tchBestByNo : stuBestByNo;
        const prev = targetMap.get(c.itemNo);
        if (!prev || entry.contentScore > prev.contentScore) {
          targetMap.set(c.itemNo, entry);
        }
      });
    });

    const targetItemNos = singleFileMode
      ? Array.from(new Set([...tchBestByNo.keys(), ...stuBestByNo.keys()])).sort((a, b) => a - b)
      : bpItems.map(b => Number(b.itemNo));

    const itemReports = [];
    let errorCount = 0;
    let warnCount = 0;
    let passCount = 0;
    let missingCount = 0;

    targetItemNos.forEach((itemNo) => {
      const bp = bpByNo.get(itemNo) || { itemNo, strandNo: '1', indicatorCode: '', itemType: 'MC4' };
      const iType = String(bp.itemType || 'MC4').toUpperCase();
      const tch = tchBestByNo.get(itemNo) || null;
      const stu = stuBestByNo.get(itemNo) || null;
      const primary = tch || stu;

      if (!primary) {
        missingCount++;
        itemReports.push({
          itemNo,
          strandNo: bp.strandNo,
          indicatorCode: bp.indicatorCode,
          itemType: iType,
          status: 'MISSING',
          authorLabel: '',
          stemPreview: '',
          effectiveKey: '',
          errors: [],
          warnings: ['ยังไม่มีไฟล์ข้อสอบส่งเข้ามาในข้อนี้'],
          verifiedNotes: []
        });
        return;
      }

      const errors = [];
      const warnings = [];
      const verifiedNotes = [];

      if (!singleFileMode) {
        if (tch && !stu) {
          warnings.push('พบโจทย์และเฉลยในฉบับครู แต่ไฟล์ฉบับนักเรียนยังเป็นแม่แบบว่างเปล่า (ระบบรวมเล่มกู้โจทย์และตัดเฉลยให้อัตโนมัติได้)');
        } else if (stu && !tch) {
          warnings.push('พบโจทย์ในฉบับนักเรียน แต่ในฉบับครูยังไม่ได้พิมพ์โจทย์และเฉลยวิธีคิด');
        }
      }

      const stemText = (tch && tch.stemText) || (stu && stu.stemText) || '';
      const hasAnyMedia = Boolean((tch && tch.mediaCount > 0) || (stu && stu.mediaCount > 0));
      const choicesMap = (tch && Object.keys(tch.choicesMap).length ? tch.choicesMap : (stu ? stu.choicesMap : {})) || {};

      if (/(?:ดังรูป|ดังภาพ|จากรูป|จากภาพ|จากแผนภูมิ|จากกราฟ|พิจารณาภาพ|พิจารณารูป|พิจารณาแผนภูมิ|พิจารณากราฟ)/i.test(stemText) && !hasAnyMedia) {
        errors.push('โจทย์ระบุอ้างอิงรูปภาพ/กราฟ/แผนภูมิ แต่ไม่พบรูปภาพแทรกอยู่ในข้อนี้');
      }

      if (iType === 'MC4') {
        const cKeys = ['1', '2', '3', '4'];
        const presentKeys = cKeys.filter(k => Boolean(choicesMap[k]));
        if (presentKeys.length > 0 && presentKeys.length < 4) {
          errors.push(`พบตัวเลือกเพียง ${presentKeys.length} ตัวเลือก (ต้องมีครบ 4 ตัวเลือก 1–4)`);
        } else if (presentKeys.length === 4) {
          const seenChoiceNorm = new Map();
          cKeys.forEach(k => {
            const normCh = normalizeThaiDigits(choicesMap[k]).replace(/\s+/g, '').toLowerCase();
            if (seenChoiceNorm.has(normCh)) {
              errors.push(`ตัวเลือกที่ ${seenChoiceNorm.get(normCh)} และตัวเลือกที่ ${k} มีข้อความซ้ำกัน ("${choicesMap[k]}")`);
            } else {
              seenChoiceNorm.set(normCh, k);
            }
          });

          const mathInCh = Boolean((tch && tch.hasMathInChoices) || (stu && stu.hasMathInChoices));
          if (!mathInCh) {
            const parsedNums = cKeys.map(k => {
              const m = /^\s*(-?\d[\d,]*(?:\.\d+)?)\s*([^\d.\-/]*)$/.exec(normalizeThaiDigits(choicesMap[k]).trim());
              if (!m) return null;
              return { val: Number(m[1].replace(/,/g, '')), unit: m[2].replace(/\s+/g, '') };
            });
            if (parsedNums.every(Boolean) && parsedNums.every(p => p.unit === parsedNums[0].unit)) {
              const vs = parsedNums.map(p => p.val);
              const asc = vs[0] <= vs[1] && vs[1] <= vs[2] && vs[2] <= vs[3];
              const desc = vs[0] >= vs[1] && vs[1] >= vs[2] && vs[2] >= vs[3];
              if (!asc && !desc) {
                warnings.push(`ตัวเลือกที่เป็นตัวเลข (${vs.join(', ')}) ยังไม่ได้เรียงจากน้อยไปมากหรือมากไปน้อยตามเกณฑ์ สทศ.`);
              }
            }
          }
        }
      }

      let effectiveKey = '';
      if (tch) {
        const tableKeyRaw = tch.tableKeyRaw || '';
        const tableKeyNorm = iType === 'MC4' ? mapChoiceTokenTo14_(tableKeyRaw) : tableKeyRaw.replace(/,/g, '');
        const inlineKeyRaw = tch.inlineKeyRaw || '';
        const inlineKeyNorm = tch.inlineKeyNorm || '';

        effectiveKey = inlineKeyNorm || tableKeyNorm || '';

        if (tch.statedAnsItemNo && tch.statedAnsItemNo !== itemNo) {
          warnings.push(`บรรทัดเฉลยท้ายข้อพิมพ์เลขข้อผิดเป็น "เฉลย ข้อ ${tch.statedAnsItemNo}" (แต่อยู่ใต้ข้อที่ ${itemNo})`);
        }

        if (!effectiveKey) {
          errors.push('ยังไม่พบคำตอบเฉลยของข้อนี้ในไฟล์ฉบับครู');
        } else {
          if (tableKeyNorm && inlineKeyNorm && tableKeyNorm !== inlineKeyNorm) {
            warnings.push(`ตารางสรุปเฉลยส่วนที่ 1 ระบุคำตอบเป็น "${tableKeyRaw}" ไม่ตรงกับเฉลยท้ายข้อที่ระบุ "${inlineKeyRaw}" (กรุณาปรับตารางสรุปส่วนที่ 1 ให้ตรงกัน)`);
          } else if (tableKeyNorm && inlineKeyNorm && tableKeyNorm === inlineKeyNorm) {
            verifiedNotes.push(`ตารางสรุปเฉลยส่วนที่ 1 ตรงกับเฉลยท้ายข้อ (${inlineKeyNorm})`);
          }

          const rawForRule = inlineKeyRaw || tableKeyRaw;
          if (iType === 'NUMERIC') {
            if (/\./.test(rawForRule) || /\//.test(rawForRule)) {
              errors.push(`คำตอบที่เฉลย ("${rawForRule}") เป็นทศนิยมหรือเศษส่วน ผิดกติกาข้อสอบอัตนัยระบายตัวเลข สทศ. (ต้องเป็นจำนวนเต็ม 000–999 เท่านั้น นักเรียนไม่สามารถระบายจุดทศนิยมลงกระดาษคำตอบได้ — แนะนำปรับตัวเลขโจทย์ให้คำตอบลงตัวเป็นจำนวนเต็ม)`);
            } else {
              const chk = validateExamKeyByType('NUMERIC', rawForRule, subjectCode);
              if (!chk.ok) {
                errors.push(`คำตอบระบายตัวเลข "${rawForRule}" ไม่ผ่านเกณฑ์ สทศ.: ${chk.reason}`);
              } else {
                verifiedNotes.push(`รูปแบบคำตอบระบายตัวเลข (${chk.normalized}) เป็นจำนวนเต็มอยู่ในเกณฑ์ 000–999 ถูกต้อง`);
              }
            }
          } else if (iType !== 'ESSAY') {
            const chk = validateExamKeyByType(iType, effectiveKey, subjectCode);
            if (!chk.ok) {
              errors.push(`รูปแบบเฉลย "${rawForRule}" ไม่ถูกต้องตามประเภท ${iType}: ${chk.reason}`);
            }
          }
        }

        if (tch.solutionLines && tch.solutionLines.length > 0) {
          const eqAudit = auditArithmeticEquationsInLines_(tch.solutionLines);
          if (eqAudit.mismatchedEquations.length > 0) {
            eqAudit.mismatchedEquations.forEach(mm => {
              errors.push(`พบสมการคำนวณผิดในวิธีคิด: "${mm.expr}" (คำนวณค่าจริงได้ ${mm.expected})`);
            });
          } else if (eqAudit.checkedEquations.length > 0) {
            verifiedNotes.push(`ตรวจสมการคำนวณในวิธีคิดผ่านถูกต้อง ${eqAudit.checkedEquations.length} ขั้นตอน`);
          }

          const solFull = tch.solutionLines.join(' ');
          const solBodyOnly = solFull.replace(/^เฉลย(?:\s*ข้อ(?:ที่)?\s*\d{1,2})?\s*[:=\-\s]*(?:ตอบ(?:ตัวเลือก|ข้อ)?\s*)?[^\|]+/i, '').trim();

          if (iType === 'MC4' && effectiveKey) {
            const explicitOptM = /(?:ตรงกับตัวเลือก|ดังนั้น\s*คำตอบคือ|ตอบตัวเลือก|ตอบข้อ)\s*([1-4กขคงA-Da-d])(?![0-9])/i.exec(solBodyOnly);
            if (explicitOptM) {
              const conclOpt = mapChoiceTokenTo14_(explicitOptM[1]);
              if (conclOpt && conclOpt !== effectiveKey) {
                errors.push(`วิธีคิดสรุปคำตอบว่าเป็นตัวเลือกที่ ${conclOpt} แต่บรรทัดเฉลยระบุเป็นตัวเลือกที่ ${effectiveKey}`);
              } else if (conclOpt === effectiveKey) {
                verifiedNotes.push(`บทสรุปในวิธีคิดตรงกับตัวเลือกที่ ${effectiveKey}`);
              }
            }

            if (eqAudit.lastComputedValue !== null && Object.keys(choicesMap).length === 4 && !(tch.hasMathInChoices)) {
              const finalNum = eqAudit.lastComputedValue;
              const hasProfit = /ได้กำไร/.test(solBodyOnly);
              const hasLoss = /ขาดทุน/.test(solBodyOnly) && !hasProfit;

              const matchingKeys = ['1', '2', '3', '4'].filter(k => {
                const chTxt = normalizeThaiDigits(choicesMap[k]);
                if (hasProfit && /ขาดทุน/.test(chTxt)) return false;
                if (hasLoss && /กำไร/.test(chTxt)) return false;
                const numM = /(-?\d[\d,]*(?:\.\d+)?)/.exec(chTxt);
                if (!numM) return false;
                const chVal = Number(numM[1].replace(/,/g, ''));
                return Math.abs(chVal - finalNum) <= 0.015;
              });

              if (matchingKeys.length === 1) {
                if (matchingKeys[0] !== effectiveKey) {
                  errors.push(`ผลคำนวณสุดท้ายในวิธีคิดได้ ${finalNum} ซึ่งตรงกับตัวเลือกที่ ${matchingKeys[0]} ("${choicesMap[matchingKeys[0]]}") แต่ระบุเฉลยเป็นตัวเลือกที่ ${effectiveKey} ("${choicesMap[effectiveKey] || '-'}")`);
                } else {
                  verifiedNotes.push(`ผลคำนวณสุดท้าย (${finalNum}) ตรงกับตัวเลือกที่ ${effectiveKey} ("${choicesMap[effectiveKey]}")`);
                }
              }
            }
          } else if (iType === 'NUMERIC' && effectiveKey && eqAudit.lastComputedValue !== null) {
            const keyNum = Number(String(inlineKeyRaw || effectiveKey).replace(/,/g, ''));
            if (Number.isFinite(keyNum) && Math.abs(keyNum - eqAudit.lastComputedValue) > 0.025) {
              errors.push(`ผลคำนวณสุดท้ายในวิธีคิดได้ ${eqAudit.lastComputedValue} ไม่ตรงกับคำตอบที่ระบุไว้ (${inlineKeyRaw || effectiveKey})`);
            } else if (Number.isFinite(keyNum)) {
              verifiedNotes.push(`ผลคำนวณสุดท้ายในวิธีคิด (${eqAudit.lastComputedValue}) ตรงกับคำตอบที่เฉลย`);
            }
          }
        } else {
          warnings.push('ยังไม่พบคำอธิบายวิธีคิดละเอียดใต้ข้อนี้ในไฟล์ฉบับครู');
        }
      }

      const status = errors.length > 0 ? 'ERROR' : (warnings.length > 0 ? 'WARN' : 'PASS');
      if (status === 'ERROR') errorCount++;
      else if (status === 'WARN') warnCount++;
      else passCount++;

      const choiceSummary = iType === 'MC4' && choicesMap[effectiveKey]
        ? `${effectiveKey} (${choicesMap[effectiveKey]})`
        : effectiveKey;

      itemReports.push({
        itemNo,
        strandNo: bp.strandNo,
        indicatorCode: bp.indicatorCode,
        itemType: iType,
        status,
        authorLabel: primary.authorLabel,
        stemPreview: stemText.length > 140 ? stemText.slice(0, 140) + '…' : stemText,
        effectiveKey: choiceSummary || (tch ? (tch.inlineKeyRaw || tch.tableKeyRaw || '-') : 'ฉบับนักเรียน'),
        errors,
        warnings,
        verifiedNotes
      });
    });

    return {
      subjectCode,
      totalItems: targetItemNos.length,
      passCount,
      warnCount,
      errorCount,
      missingCount,
      items: itemReports
    };
  }

  function auditTutoringDocxSolutions(documentXml = '') {
    const blocks = extractWordTopLevelBlocks_(String(documentXml || ''));
    const lines = blocks.map(b => extractMathAwareTextFromXml_(b.xml)).filter(Boolean);
    return auditArithmeticEquationsInLines_(lines);
  }

  if (typeof window !== 'undefined') {
    window.extractPracticeItemsFromTutoringDocxXml = extractPracticeItemsFromTutoringDocxXml;
    window.parseExamDocxItemsForIocPreview = parseExamDocxItemsForIocPreview;
  }

  async function unpackDocxWithMediaInBrowser_(base64OrArrayBuffer) {
    if (!base64OrArrayBuffer) return { documentXml: '', relsXml: '', mediaMap: {} };
    if (typeof JSZip !== 'undefined') {
      const isB64 = typeof base64OrArrayBuffer === 'string';
      const zip = await JSZip.loadAsync(base64OrArrayBuffer, isB64 ? { base64: true } : undefined);
      const docFile = zip.file('word/document.xml');
      const relsFile = zip.file('word/_rels/document.xml.rels');
      const documentXml = docFile ? await docFile.async('string') : '';
      const relsXml = relsFile ? await relsFile.async('string') : '';
      const mediaMap = {};
      const mimeByExt = {
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        gif: 'image/gif',
        webp: 'image/webp',
        svg: 'image/svg+xml'
      };
      const fileEntries = Object.keys(zip.files);
      for (let i = 0; i < fileEntries.length; i++) {
        const zPath = fileEntries[i];
        const zEntry = zip.files[zPath];
        if (!zEntry || zEntry.dir) continue;
        if (!/^word\/media\//i.test(zPath)) continue;
        const ext = (zPath.split('.').pop() || '').toLowerCase();
        const mime = mimeByExt[ext];
        if (!mime) continue;
        try {
          const b64 = await zEntry.async('base64');
          const relTarget = zPath.replace(/^word\//i, '');
          mediaMap[relTarget] = `data:${mime};base64,${b64}`;
        } catch (e) {}
      }
      return { documentXml, relsXml, mediaMap };
    }
    /* Fallback if JSZip is unavailable */
    let ab = base64OrArrayBuffer;
    if (typeof base64OrArrayBuffer === 'string') {
      const bin = atob(base64OrArrayBuffer);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      ab = u8.buffer;
    }
    const xmls = await extractDocxXmlInBrowser(ab);
    return { documentXml: xmls.documentXml || '', relsXml: '', mediaMap: {} };
  }

  async function extractDocxXmlInBrowser(arrayBuffer) {
    if (typeof JSZip !== 'undefined') {
      const zip = await JSZip.loadAsync(arrayBuffer);
      const docFile = zip.file('word/document.xml');
      const styleFile = zip.file('word/styles.xml');
      return {
        documentXml: docFile ? await docFile.async('string') : '',
        stylesXml: styleFile ? await styleFile.async('string') : ''
      };
    }
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= 0; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('ไฟล์ไม่ใช่รูปแบบ .docx มาตรฐาน');
    const cdCount = view.getUint16(eocd + 10, true);
    let ptr = view.getUint32(eocd + 16, true);
    const out = { documentXml: '', stylesXml: '' };
    const decoder = new TextDecoder('utf-8');
    for (let idx = 0; idx < cdCount; idx++) {
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOffset = view.getUint32(ptr + 42, true);
      const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;
      if (name === 'word/document.xml' || name === 'word/styles.xml') {
        const lNameLen = view.getUint16(localOffset + 26, true);
        const lExtraLen = view.getUint16(localOffset + 28, true);
        const dataStart = localOffset + 30 + lNameLen + lExtraLen;
        const slice = bytes.subarray(dataStart, dataStart + compSize);
        let text = '';
        if (method === 0) text = decoder.decode(slice);
        else if (method === 8 && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(slice);
          writer.close();
          const buf = await new Response(ds.readable).arrayBuffer();
          text = decoder.decode(buf);
        }
        if (name === 'word/document.xml') out.documentXml = text;
        if (name === 'word/styles.xml') out.stylesXml = text;
      }
    }
    return out;
  }

  /* ========================================================================
   * 4. INITIALIZATION & NAVIGATION
   * ======================================================================== */
  function togglePassInput(inputId, btnId) {
    const inp = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (!inp || !btn) return;
    const toText = inp.type === 'password';
    inp.type = toText ? 'text' : 'password';
    btn.textContent = toText ? 'ซ่อน' : 'แสดง';
  }

  function scrubLegacyPasswordStorage() {
    try {
      const keys = Object.values(ROLE_CRED_KEYS).concat([STUDENT_CRED_KEY]);
      keys.forEach(k => {
        const raw = localStorage.getItem(k);
        if (!raw) return;
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, 'p')) {
          delete obj.p;
          localStorage.setItem(k, JSON.stringify(obj));
        }
      });
      localStorage.removeItem(STAFF_CRED_KEY);
    } catch (e) {}
  }

  function getSavedRoleCred(tabRole) {
    try {
      const raw = localStorage.getItem(ROLE_CRED_KEYS[tabRole]);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') {
          if (Object.prototype.hasOwnProperty.call(obj, 'p')) delete obj.p;
          return obj;
        }
      }
    } catch (e) {}
    return null;
  }

  function prefillAllRoleLogins() {
    /* Admin exclusive card is pre-selected by default for 1-click access */
    selectAdminProfile(false);
    const adminSaved = getSavedRoleCred('ADMIN');
    const adminPassInp = document.getElementById('adminLoginPass');
    const clearAdminBtn = document.getElementById('btnClearSavedAdmin');
    if (adminSaved && adminSaved.authToken) {
      if (adminPassInp) {
        adminPassInp.value = '';
        adminPassInp.placeholder = '✓ จำสิทธิ์ในเครื่องนี้แล้ว (กดเข้าสู่ระบบได้ทันที หรือพิมพ์รหัสใหม่)';
      }
      const chkAdmin = document.getElementById('chkRememberAdmin');
      if (chkAdmin) chkAdmin.checked = true;
      if (clearAdminBtn) clearAdminBtn.classList.remove('hidden');
    } else {
      if (adminPassInp) adminPassInp.placeholder = 'กรอกรหัสผ่านแอดมิน';
      if (clearAdminBtn) clearAdminBtn.classList.add('hidden');
    }

    ['COMMITTEE', 'INSTRUCTOR', 'ACADEMIC'].forEach(tabRole => {
      const ui = ROLE_UI_MAP[tabRole];
      if (!ui) return;
      const clearBtn = document.getElementById(ui.clearBtn);
      const saved = getSavedRoleCred(tabRole);
      if (clearBtn) clearBtn.classList.toggle('hidden', !(saved && (saved.authToken || saved.u)));
      renderRoleTeacherSelect(tabRole);
    });
  }

  function clearSavedRoleCred(tabRole) {
    try {
      localStorage.removeItem(ROLE_CRED_KEYS[tabRole]);
      if (tabRole === 'ADMIN') localStorage.removeItem(STAFF_CRED_KEY);
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch (e) {}
    if (tabRole === 'ADMIN') {
      const passInp = document.getElementById('adminLoginPass');
      const clearBtn = document.getElementById('btnClearSavedAdmin');
      if (passInp) {
        passInp.value = '';
        passInp.placeholder = 'กรอกรหัสผ่านแอดมิน';
      }
      if (clearBtn) clearBtn.classList.add('hidden');
    } else if (ROLE_UI_MAP[tabRole]) {
      const ui = ROLE_UI_MAP[tabRole];
      const passInp = document.getElementById(ui.loginPass);
      const clearBtn = document.getElementById(ui.clearBtn);
      if (passInp) {
        passInp.value = '';
        passInp.placeholder = 'กรอกรหัสผ่าน';
      }
      if (clearBtn) clearBtn.classList.add('hidden');
    }
    showToast('ล้างสิทธิ์ที่จำไว้ในเครื่องนี้เรียบร้อยแล้วครับ', 'info');
  }

  function persistActiveSession(payload) {
    try {
      if (!payload) localStorage.removeItem(ACTIVE_SESSION_KEY);
      else localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function canTeacherAccessTab(teacher, tab) {
    if (!teacher) return false;
    if (teacherHasRole(teacher, 'SUPER_ADMIN')) return true;
    if (tab === 'COMMITTEE' && teacherHasRole(teacher, 'COMMITTEE_TEACHER')) return true;
    if (tab === 'INSTRUCTOR' && teacherHasRole(teacher, 'SUBJECT_TEACHER')) return true;
    if (tab === 'ACADEMIC' && teacherHasRole(teacher, 'SCHOOL_ACADEMIC')) return true;
    return false;
  }

  function activateTeacherSessionUI(teacher, targetTab, authToken, preloadedWorkspace = null) {
    if (authToken) STATE.authToken = authToken;
    STATE.currentTeacher = teacher;
    const roleLabel = formatTeacherRolesTh(teacher);
    document.getElementById('currentUserBadge').textContent = `${teacher.fullName} (${roleLabel})`;
    document.getElementById('currentUserBadge').classList.remove('hidden');
    document.getElementById('btnLogout').classList.remove('hidden');

    if (teacher.schoolId && teacher.schoolId !== 'ALL') {
      ['gradeSchoolId', 'repSchoolId', 'rosterSchoolId', 'instWeakSchoolId', 'instPracSchoolId'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = teacher.schoolId;
      });
    }
    if (teacher.subjectCode && teacher.subjectCode !== 'ALL') {
      ['upSubjectCode', 'pbAutoSyncSubject', 'pbSubject', 'pbFilterSubject', 'iocSubject', 'instWeakSubjectCode', 'instPracSubjectCode'].forEach(id => {
        const el = document.getElementById(id);
        if (el && Array.from(el.options || []).some(o => o.value === teacher.subjectCode)) {
          el.value = teacher.subjectCode;
        }
      });
      if (typeof onUploadSubjectChange === 'function') onUploadSubjectChange();
      if (typeof onPbSubjectChange === 'function') onPbSubjectChange();
    }

    if (typeof syncIocSubjectLock_ === 'function') syncIocSubjectLock_();
    let defaultRoleTab = 'COMMITTEE';
    if (teacherHasRole(teacher, 'SUPER_ADMIN')) defaultRoleTab = 'ADMIN';
    else if (teacherHasRole(teacher, 'COMMITTEE_TEACHER')) defaultRoleTab = 'COMMITTEE';
    else if (teacherHasRole(teacher, 'SUBJECT_TEACHER')) defaultRoleTab = 'INSTRUCTOR';
    else if (teacherHasRole(teacher, 'SCHOOL_ACADEMIC')) defaultRoleTab = 'ACADEMIC';

    const destTab = (targetTab && targetTab !== 'STUDENT' && canTeacherAccessTab(teacher, targetTab))
      ? targetTab
      : defaultRoleTab;
    switchMainTab(destTab, preloadedWorkspace);
    renderNotificationsPopover();
  }

  async function activateStudentSessionUI(student, authToken, preloadedPortalData = null) {
    if (authToken) STATE.authToken = authToken;
    STATE.currentStudent = student;
    if (!STATE.practiceAttempts) STATE.practiceAttempts = {};
    if (!STATE.practiceCardState) STATE.practiceCardState = {};
    STATE.practiceMode = 'STEP';
    STATE.practiceStepIndex = 0;
    STATE.stuStrandFilter = 'ALL';
    STATE.stuIndicatorFilter = 'ALL';
    STATE.stuStatusFilter = 'ALL';
    STATE.stuBrowseLimit = 20;
    STATE.stuStreak = 0;
    stopStudentQuizTimer_();
    STATE.quizSession = null;
    try {
      STATE.stuHideSummaryFirst = localStorage.getItem('SRISAOWAPHAK69_HIDE_HINT') === '1';
      const chkHint = document.getElementById('chkStuHideSummaryFirst');
      if (chkHint) chkHint.checked = STATE.stuHideSummaryFirst;
    } catch (_) {}
    document.getElementById('currentUserBadge').textContent = `นักเรียน: ${student.fullName}`;
    document.getElementById('currentUserBadge').classList.remove('hidden');
    document.getElementById('btnLogout').classList.remove('hidden');
    const heroBento = document.getElementById('studentHeroBento');
    if (heroBento) heroBento.classList.add('hidden');
    document.getElementById('studentLoginCard').classList.add('hidden');
    document.getElementById('studentWorkspace').classList.remove('hidden');
    document.getElementById('stuWelcomeTitle').textContent = `สวัสดี ${student.fullName} (${formatDisplayClass_(student.room)})`;
    await refreshStudentWorkspace(STATE.studentSubFilter || 'ALL', preloadedPortalData);
    runGlassRevealAnimation(document.getElementById('studentWorkspace'));
    renderNotificationsPopover();
  }

  async function restoreSavedAuthAndSession() {
    scrubLegacyPasswordStorage();

    /* 1. Pre-fill remembered student school + name (without plaintext password) */
    try {
      const stuRaw = localStorage.getItem(STUDENT_CRED_KEY);
      if (stuRaw) {
        const stuSaved = JSON.parse(stuRaw);
        if (stuSaved && stuSaved.schoolId) {
          document.getElementById('stuSchoolSelect').value = stuSaved.schoolId;
          syncSchoolPillChips('stuSchoolSelect');
          await onStudentSchoolChange();
          if (stuSaved.studentId) {
            document.getElementById('stuNameSelect').value = stuSaved.studentId;
            syncStudentNameChips();
            onStudentNameChange(false);
            document.getElementById('chkRememberStudent').checked = !!stuSaved.authToken;
          }
        }
      }
    } catch (e) {}

    /* 2. Auto-restore verified HMAC session token from server */
    try {
      const sessRaw = localStorage.getItem(ACTIVE_SESSION_KEY);
      if (!sessRaw) return;
      const sess = JSON.parse(sessRaw);
      if (sess && sess.authToken) {
        const res = await callGas('apiRestoreSession', { authToken: sess.authToken });
        if (res && res.ok) {
          STATE.authToken = res.authToken || sess.authToken;
          if (res.kind === 'TEACHER' && res.teacher) {
            activateTeacherSessionUI(res.teacher, sess.activeTab, STATE.authToken, res.initialWorkspace || null);
            return;
          }
          if (res.kind === 'STUDENT' && res.student) {
            await activateStudentSessionUI(res.student, STATE.authToken, res.portalData || null);
            return;
          }
        }
      }
      persistActiveSession(null);
    } catch (e) {
      persistActiveSession(null);
    }
  }

  async function initAppBootstrap() {
    if (window.__ONET_BOOTSTRAPPED__) return;
    window.__ONET_BOOTSTRAPPED__ = true;

    loadSavedGlassSettings();
    refreshIcons();
    updateExamCountdown('2027-01-30');
    runGlassRevealAnimation();
    renderNotificationsPopover();

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        toggleGlassPanel(false);
        toggleNotificationsPanel(false);
        closeCustomModal();
        closeStuImageLightbox();
        const iocOverlay = document.getElementById('iocA4PreviewOverlay');
        if (iocOverlay) iocOverlay.remove();
      }
    });

    let hydratedFromCache = false;
    try {
      const cachedRaw = localStorage.getItem(BOOTSTRAP_SWR_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.ok && Array.isArray(cached.schools) && cached.schools.length > 0) {
          STATE.config = cached.config || {};
          STATE.schools = cached.schools || [];
          STATE.teachers = cached.teachers || [];
          STATE.students = cached.students || [];
          STATE.blueprint = cached.blueprint || [];
          STATE.examStructure = cached.examStructure || [];
          updateExamCountdown(STATE.config.EXAM_DATE_CE);
          populateAllSchoolDropdowns();
          prefillAllRoleLogins();
          onUploadSubjectChange();
          renderDigitalAnswerSheetGrid();
          renderNotificationsPopover();
          hydratedFromCache = true;
        }
      }
    } catch (_) {}

    try {
      const res = await callGas('apiGetBootstrapData');
      if (res && res.ok) {
        STATE.config = res.config;
        STATE.schools = res.schools || [];
        STATE.teachers = res.teachers || [];
        STATE.students = res.students || [];
        STATE.blueprint = res.blueprint || [];
        STATE.examStructure = res.examStructure || [];
        try {
          localStorage.setItem(BOOTSTRAP_SWR_KEY, JSON.stringify(res));
        } catch (_) {}
        updateExamCountdown(STATE.config.EXAM_DATE_CE);
        populateAllSchoolDropdowns();
        if (!hydratedFromCache) {
          prefillAllRoleLogins();
          onUploadSubjectChange();
          renderDigitalAnswerSheetGrid();
        }
        await restoreSavedAuthAndSession();
        renderNotificationsPopover();
      }
    } catch (err) {
      if (!hydratedFromCache) {
        showToast('โหลดข้อมูลเริ่มต้นไม่สำเร็จ: ' + err.message, 'error');
      }
    }
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initAppBootstrap();
  } else {
    window.addEventListener('DOMContentLoaded', initAppBootstrap);
  }

  function populateAllSchoolDropdowns() {
    const ids = [
      'stuSchoolSelect',
      'commFilterSchool', 'commRegSchool',
      'instFilterSchool', 'instRegSchool',
      'acadFilterSchool', 'acadRegSchool',
      'gradeSchoolId', 'repSchoolId', 'rosterSchoolId',
      'instWeakSchoolId', 'instPracSchoolId'
    ];
    ids.forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prevVal = sel.value;
      let html = '';
      if (id === 'stuSchoolSelect') html += '<option value="">-- เลือกโรงเรียน (8 โรงเรียน) --</option>';
      if (id === 'commFilterSchool' || id === 'instFilterSchool' || id === 'acadFilterSchool') {
        html += '<option value="ALL">แสดงทุกโรงเรียน (8 โรงเรียน)</option>';
      }
      if (id === 'repSchoolId' || id === 'instWeakSchoolId' || id === 'instPracSchoolId') {
        html += '<option value="ALL">รวมทั้งกลุ่มโรงเรียนศรีเสาวภาค (8 โรงเรียน)</option>';
      }
      STATE.schools.forEach(s => {
        html += `<option value="${escHtml(s.schoolId)}">${escHtml(s.schoolNo)}. ${escHtml(s.schoolName)}</option>`;
      });
      sel.innerHTML = html;
      if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
        sel.value = prevVal;
      }
    });
    renderAllSchoolPillChips();
  }

  function getSchoolChipLabel(school) {
    if (!school) return '';
    const map = {
      SCH01: '1. วัดราษฎร์บำรุง',
      SCH02: '2. วัดกุ่มหักฯ',
      SCH03: '3. วัดหนองตะเฆ่',
      SCH04: '4. วัดลำบัว',
      SCH05: '5. บ้านคลองห้าฯ',
      SCH06: '6. วัดหนองโรง',
      SCH07: '7. วัดคลองห้า',
      SCH08: '8. อนุบาลหนองแคฯ'
    };
    if (map[school.schoolId]) return map[school.schoolId];
    return `${school.schoolNo}. ${String(school.schoolName || '').replace(/^โรงเรียน/, '')}`;
  }

  function renderAllSchoolPillChips() {
    const chipTargets = [
      { id: 'stuSchoolSelect', allowAll: false },
      { id: 'commFilterSchool', allowAll: true },
      { id: 'commRegSchool', allowAll: false },
      { id: 'instFilterSchool', allowAll: true },
      { id: 'instRegSchool', allowAll: false },
      { id: 'acadFilterSchool', allowAll: true },
      { id: 'acadRegSchool', allowAll: false }
    ];
    chipTargets.forEach(({ id, allowAll }) => {
      const sel = document.getElementById(id);
      const wrap = document.getElementById(`${id}Chips`);
      if (!sel || !wrap) return;
      let html = '';
      if (allowAll) {
        const active = sel.value === 'ALL' ? ' is-active' : '';
        const pressed = sel.value === 'ALL' ? 'true' : 'false';
        html += `<button type="button" class="gw-school-chip${active}" data-school-id="ALL" aria-pressed="${pressed}" onclick="selectSchoolPill('${id}', 'ALL')">ทุกโรงเรียน (8 แห่ง)</button>`;
      }
      (STATE.schools || []).forEach(s => {
        const active = sel.value === s.schoolId ? ' is-active' : '';
        const pressed = sel.value === s.schoolId ? 'true' : 'false';
        const fullTitle = `${s.schoolNo}. ${s.schoolName}`;
        html += `<button type="button" class="gw-school-chip${active}" data-school-id="${escHtml(s.schoolId)}" title="${escHtml(fullTitle)}" aria-pressed="${pressed}" onclick="selectSchoolPill('${id}', '${escHtml(s.schoolId)}')">${escHtml(getSchoolChipLabel(s))}</button>`;
      });
      wrap.innerHTML = html;
    });
  }

  function syncSchoolPillChips(selectId) {
    const sel = document.getElementById(selectId);
    const wrap = document.getElementById(`${selectId}Chips`);
    if (!sel || !wrap) return;
    const val = sel.value;
    wrap.querySelectorAll('.gw-school-chip').forEach(btn => {
      const isAct = btn.getAttribute('data-school-id') === val;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
  }

  function selectSchoolPill(selectId, schoolVal) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    sel.value = schoolVal;
    syncSchoolPillChips(selectId);
    if (typeof sel.onchange === 'function') {
      sel.onchange();
    } else {
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function switchMainTab(tab, preloadedWorkspace = null) {
    STATE.activeTab = tab;
    toggleGlassPanel(false);
    toggleNotificationsPanel(false);

    ['STUDENT', 'COMMITTEE', 'INSTRUCTOR', 'ACADEMIC', 'ADMIN'].forEach(t => {
      ['tabBtn_', 'mobBtn_'].forEach(prefix => {
        const btn = document.getElementById(prefix + t);
        if (btn) {
          if (t === tab) btn.setAttribute('aria-current', 'page');
          else btn.removeAttribute('aria-current');
        }
      });
      const p = document.getElementById('panel_' + t);
      if (p) p.classList.add('hidden');
      if (t !== 'STUDENT') {
        const ac = document.getElementById('authCard_' + t);
        if (ac) ac.classList.add('hidden');
      }
    });

    const meta = VIEW_META[tab] || VIEW_META.STUDENT;
    const titleEl = document.getElementById('gwViewTitle');
    const greetEl = document.getElementById('gwGreetingText');
    if (titleEl) titleEl.textContent = meta.title;
    if (greetEl) {
      if (STATE.currentTeacher && tab !== 'STUDENT' && canTeacherAccessTab(STATE.currentTeacher, tab)) {
        greetEl.textContent = `สวัสดีคุณครู ${STATE.currentTeacher.fullName} | ${meta.greeting}`;
      } else if (STATE.currentStudent && tab === 'STUDENT') {
        greetEl.textContent = `สวัสดี ${STATE.currentStudent.fullName} | พร้อมฝึกทำโจทย์ O-NET แล้ว!`;
      } else {
        greetEl.textContent = meta.greeting;
      }
    }

    if (tab === 'STUDENT') {
      const targetPanel = document.getElementById('panel_STUDENT');
      targetPanel.classList.remove('hidden');
      runGlassRevealAnimation(targetPanel);
      return;
    }

    if (!canTeacherAccessTab(STATE.currentTeacher, tab)) {
      const roleAuth = document.getElementById('authCard_' + tab);
      if (roleAuth) {
        if (ROLE_UI_MAP[tab]) renderRoleTeacherSelect(tab);
        roleAuth.classList.remove('hidden');
        refreshIcons();
        runGlassRevealAnimation(roleAuth);
      }
      return;
    }

    const activePanel = document.getElementById('panel_' + tab);
    activePanel.classList.remove('hidden');
    runGlassRevealAnimation(activePanel);

    if (STATE.currentTeacher && STATE.authToken) {
      try {
        if (localStorage.getItem(ACTIVE_SESSION_KEY)) {
          persistActiveSession({ type: 'TEACHER', authToken: STATE.authToken, activeTab: tab });
        }
      } catch (e) {}
    }

    if (preloadedWorkspace && Array.isArray(preloadedWorkspace.submissions)) {
      STATE.cachedSubmissions = preloadedWorkspace.submissions;
    }

    if (tab === 'COMMITTEE') {
      if (preloadedWorkspace && Array.isArray(preloadedWorkspace.submissions)) {
        renderCommitteeSubmissionsList();
        renderNotificationsPopover();
      } else {
        loadCommitteeSubmissions();
      }
    }
    if (tab === 'INSTRUCTOR') {
      if (preloadedWorkspace && Array.isArray(preloadedWorkspace.submissions)) {
        renderInstructorMaterialsGrid();
      } else {
        loadInstructorMaterials();
      }
    }
    if (tab === 'ACADEMIC') {
      if (preloadedWorkspace && preloadedWorkspace.gradingInit && preloadedWorkspace.gradingInit.ok) {
        applyGradingSheetInitData_(preloadedWorkspace.gradingInit, '');
      } else {
        loadGradingSheetData();
      }
      if (preloadedWorkspace && Array.isArray(preloadedWorkspace.rosterStudents)) {
        const rosSch = (document.getElementById('rosterSchoolId') && document.getElementById('rosterSchoolId').value)
          || (STATE.currentTeacher && STATE.currentTeacher.schoolId) || '';
        applyAcademicRosterList_(rosSch, preloadedWorkspace.rosterStudents);
      } else {
        refreshRosterTable();
      }
      if (preloadedWorkspace && Array.isArray(preloadedWorkspace.submissions)) {
        renderAcademicMaterialsGrid();
      } else {
        loadAcademicMaterials();
      }
    }
    if (tab === 'ADMIN') {
      if (preloadedWorkspace && preloadedWorkspace.superAdminData && preloadedWorkspace.superAdminData.ok) {
        refreshSuperAdminDashboard(preloadedWorkspace.superAdminData);
      } else {
        refreshSuperAdminDashboard();
      }
    }
  }

  function logoutAll() {
    stopStudentQuizTimer_();
    STATE.quizSession = null;
    STATE.currentStudent = null;
    STATE.currentTeacher = null;
    STATE.authToken = '';
    STATE.gradingDirty = false;
    STATE.practiceAttempts = {};
    STATE.practiceCardState = {};
    STATE.stuStreak = 0;
    persistActiveSession(null);
    ['stuPasswordInput', 'stuPasswordConfirm', 'commLoginPass', 'instLoginPass', 'acadLoginPass', 'adminLoginPass'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    document.getElementById('currentUserBadge').classList.add('hidden');
    document.getElementById('btnLogout').classList.add('hidden');
    const heroBento = document.getElementById('studentHeroBento');
    if (heroBento) heroBento.classList.remove('hidden');
    document.getElementById('studentLoginCard').classList.remove('hidden');
    document.getElementById('studentWorkspace').classList.add('hidden');
    prefillAllRoleLogins();
    switchMainTab('STUDENT');
    renderNotificationsPopover();
  }

  /* ========================================================================
   * 5. TAB 1: STUDENT FLOW (CHOOSE SCHOOL -> CHOOSE NAME -> PASSWORD -> GO)
   * ======================================================================== */
  function toggleStudentQuickAdd() {
    document.getElementById('stuQuickAddBox').classList.toggle('hidden');
  }

  async function onStudentSchoolChange() {
    const schoolId = document.getElementById('stuSchoolSelect').value;
    const sel = document.getElementById('stuNameSelect');
    const chipsWrap = document.getElementById('stuNameChipsWrap');
    const searchWrap = document.getElementById('stuNameSearchWrap');
    const searchInp = document.getElementById('stuNameSearchInput');
    const selfWrap = document.getElementById('stuSelfAddWrap');
    const quickBox = document.getElementById('stuQuickAddBox');
    document.getElementById('stuPasswordBox').classList.add('hidden');
    document.getElementById('stuPasswordInput').value = '';
    quickBox.classList.add('hidden');
    if (searchInp) searchInp.value = '';

    if (!schoolId) {
      selfWrap.classList.add('hidden');
      if (searchWrap) searchWrap.classList.add('hidden');
      sel.innerHTML = '<option value="">-- กรุณาเลือกโรงเรียนก่อน --</option>';
      if (chipsWrap) chipsWrap.innerHTML = '<span class="text-xs" style="color: var(--gw-muted);">-- กรุณาเลือกโรงเรียนด้านบนก่อน --</span>';
      return;
    }

    selfWrap.classList.remove('hidden');

    let list = STATE.studentListCache[schoolId];
    if (!list) {
      const preloaded = (STATE.students || []).filter(s => s.schoolId === schoolId);
      if (preloaded.length) {
        list = preloaded;
      } else {
        sel.innerHTML = '<option value="">กำลังโหลดรายชื่อนักเรียน...</option>';
        if (chipsWrap) chipsWrap.innerHTML = '<span class="text-xs" style="color: var(--gw-muted);">กำลังโหลดรายชื่อนักเรียน...</span>';
        list = (await callGas('apiListStudentsBySchool', schoolId)) || [];
      }
      STATE.studentListCache[schoolId] = list;
    }

    if (!list.length) {
      if (searchWrap) searchWrap.classList.add('hidden');
      sel.innerHTML = '<option value="">(ยังไม่มีรายชื่อนักเรียน — เพิ่มชื่อตนเองด้านล่างได้เลย)</option>';
      if (chipsWrap) chipsWrap.innerHTML = '<span class="text-xs" style="color: var(--gw-muted);">(ยังไม่มีรายชื่อนักเรียนในโรงเรียนนี้ — เพิ่มชื่อตนเองด้านล่างได้เลย)</span>';
      document.getElementById('stuAddNo').value = '1';
      quickBox.classList.remove('hidden');
      return;
    }

    document.getElementById('stuAddNo').value = String(list.length + 1);
    sel.innerHTML = '<option value="">-- เลือกชื่อ-นามสกุลของตนเอง --</option>' + list.map(s =>
      `<option value="${escHtml(s.studentId)}" data-needs="${s.needsPasswordSetup ? '1' : '0'}">เลขที่ ${escHtml(s.studentNo)} ${escHtml(s.fullName)} (${escHtml(formatDisplayClass_(s.room))})</option>`
    ).join('');
    if (searchWrap) searchWrap.classList.toggle('hidden', list.length < 6);
    renderStudentNameChips(list);
  }

  function renderStudentNameChips(list) {
    const chipsWrap = document.getElementById('stuNameChipsWrap');
    const sel = document.getElementById('stuNameSelect');
    if (!chipsWrap) return;
    const activeId = sel ? sel.value : '';
    const q = String((document.getElementById('stuNameSearchInput') && document.getElementById('stuNameSearchInput').value) || '').trim().toLowerCase();
    const filtered = q
      ? (list || []).filter(s =>
          String(s.studentNo || '').toLowerCase().includes(q) ||
          String(s.fullName || '').toLowerCase().includes(q)
        )
      : (list || []);
    if (!filtered.length) {
      chipsWrap.innerHTML = '<span class="text-xs" style="color: var(--gw-muted);">ไม่พบชื่อที่ตรงกับคำค้นหา</span>';
      return;
    }
    chipsWrap.innerHTML = filtered.map(s => {
      const isAct = s.studentId === activeId;
      return `<button type="button" class="gw-school-chip${isAct ? ' is-active' : ''}" data-stu-id="${escHtml(s.studentId)}" aria-pressed="${isAct ? 'true' : 'false'}" onclick="selectStudentNamePill('${escHtml(s.studentId)}')">เลขที่ ${escHtml(s.studentNo)} ${escHtml(s.fullName)}</button>`;
    }).join('');
  }

  function filterStudentNameChips() {
    const schoolId = document.getElementById('stuSchoolSelect').value;
    const list = (schoolId && STATE.studentListCache[schoolId]) || [];
    renderStudentNameChips(list);
  }

  function syncStudentNameChips() {
    const sel = document.getElementById('stuNameSelect');
    const chipsWrap = document.getElementById('stuNameChipsWrap');
    if (!sel || !chipsWrap) return;
    const val = sel.value;
    chipsWrap.querySelectorAll('.gw-school-chip').forEach(btn => {
      const isAct = btn.getAttribute('data-stu-id') === val;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
  }

  function selectStudentNamePill(studentId) {
    const sel = document.getElementById('stuNameSelect');
    if (!sel) return;
    sel.value = studentId;
    syncStudentNameChips();
    onStudentNameChange(true);
  }

  async function submitStudentQuickAdd() {
    const schoolId = document.getElementById('stuSchoolSelect').value;
    const studentNo = document.getElementById('stuAddNo').value.trim() || '1';
    const roomEl = document.getElementById('stuAddRoom');
    const room = (roomEl && roomEl.value) ? normalizeClientRoom(roomEl.value) : 'ป.6';
    const prefix = document.getElementById('stuAddPrefix').value;
    const firstName = document.getElementById('stuAddFirst').value.trim();
    const lastName = document.getElementById('stuAddLast').value.trim();
    if (!schoolId || !firstName) {
      showToast('กรุณากรอกชื่อจริงของนักเรียนก่อนบันทึก', 'error');
      return;
    }
    return withButtonBusy('btnStudentQuickAddSubmit', 'กำลังบันทึกชื่อ...', async () => {
      try {
        const res = await callGas('apiStudentQuickAdd', {
          schoolId,
          studentNo,
          prefix,
          firstName,
          lastName,
          room
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'เพิ่มชื่อไม่สำเร็จ', 'error');
          return;
        }
        const freshList = Array.isArray(res.schoolStudents)
          ? res.schoolStudents
          : ((await callGas('apiListStudentsBySchool', schoolId)) || []);
        STATE.studentListCache[schoolId] = freshList;
        STATE.students = (STATE.students || []).filter(s => s.schoolId !== schoolId).concat(freshList);

        document.getElementById('stuAddFirst').value = '';
        document.getElementById('stuAddLast').value = '';
        document.getElementById('stuQuickAddBox').classList.add('hidden');

        await onStudentSchoolChange();
        const targetId = (res.student && res.student.studentId) || (freshList[freshList.length - 1] && freshList[freshList.length - 1].studentId);
        if (targetId) {
          document.getElementById('stuNameSelect').value = targetId;
          syncStudentNameChips();
          onStudentNameChange(true);
        }
        showToast('เพิ่มชื่อเข้าโรงเรียนสำเร็จ! ตั้งรหัสผ่านของตนเองแล้วเข้าเรียนได้เลยครับ', 'success');
      } catch (err) {
        showToast('บันทึกชื่อไม่สำเร็จ: ' + err.message, 'error');
      }
    });
  }

  function onStudentNameChange(shouldFocus = false) {
    const sel = document.getElementById('stuNameSelect');
    const opt = sel.options[sel.selectedIndex];
    const box = document.getElementById('stuPasswordBox');
    const inp = document.getElementById('stuPasswordInput');
    const confirmWrap = document.getElementById('stuPasswordConfirmWrap');
    const confirmInp = document.getElementById('stuPasswordConfirm');
    if (!opt || !opt.value) {
      box.classList.add('hidden');
      if (confirmWrap) confirmWrap.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    const needsSetup = opt.getAttribute('data-needs') === '1';
    if (confirmWrap) confirmWrap.classList.toggle('hidden', !needsSetup);
    if (confirmInp) confirmInp.value = '';
    inp.value = '';

    let hasSavedToken = false;
    try {
      const stuRaw = localStorage.getItem(STUDENT_CRED_KEY);
      if (stuRaw) {
        const stuSaved = JSON.parse(stuRaw);
        if (stuSaved && stuSaved.studentId === opt.value && stuSaved.authToken && !needsSetup) {
          hasSavedToken = true;
        }
      }
    } catch (e) {}

    document.getElementById('stuPasswordLabel').textContent = needsSetup
      ? '3. เข้าครั้งแรก — ตั้งรหัสผ่านของตัวเองได้เลย (อย่างน้อย 4 ตัว)'
      : '3. กรอกรหัสผ่านของตนเองเพื่อเข้าสู่ระบบ';
    inp.placeholder = needsSetup
      ? 'ตั้งรหัสผ่านของตัวเอง เช่น 1234'
      : (hasSavedToken ? '✓ จำสิทธิ์ในเครื่องนี้แล้ว (กดเข้าห้องเรียนได้ทันที หรือพิมพ์รหัสใหม่)' : 'กรอกรหัสผ่านของตนเอง');
    document.getElementById('stuPasswordHint').textContent = needsSetup
      ? 'ครั้งต่อไป เลือกโรงเรียน | เลือกชื่อตัวเอง | ใส่รหัสนี้แล้วเข้าใช้งานได้เลย!'
      : 'หากลืมรหัสผ่าน แจ้งคุณครูวิชาการประจำโรงเรียนกดรีเซ็ตให้ได้ทันที';
    if (shouldFocus) setTimeout(() => inp.focus(), 40);
  }

  async function submitStudentLogin() {
    const schoolId = document.getElementById('stuSchoolSelect').value;
    const sel = document.getElementById('stuNameSelect');
    const studentId = sel.value;
    const passVal = document.getElementById('stuPasswordInput').value;
    const confirmEl = document.getElementById('stuPasswordConfirm');
    const confirmVal = confirmEl ? confirmEl.value : passVal;
    if (!schoolId || !studentId) {
      showToast('กรุณาเลือกโรงเรียนและเลือกชื่อของตนเองก่อนครับ', 'error');
      return;
    }
    const opt = sel.options[sel.selectedIndex];
    const needsSetup = opt && opt.getAttribute('data-needs') === '1';

    if (needsSetup) {
      if (!passVal || passVal.length < 4) {
        showToast('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษรครับ', 'error');
        document.getElementById('stuPasswordInput').focus();
        return;
      }
      if (passVal !== confirmVal) {
        showToast('รหัสผ่านยืนยันทั้งสองช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้งครับ', 'error');
        if (confirmEl) confirmEl.focus();
        return;
      }
    }

    return withButtonBusy('btnStudentLoginSubmit', 'กำลังเข้าสู่ห้องเรียน...', async () => {
      try {
        let res = null;
        if (needsSetup) {
          res = await callGas('apiStudentLoginOrSetup', {
            schoolId,
            studentId,
            password: '',
            newPassword: passVal
          });
        } else if (!passVal) {
          let stuSaved = null;
          try {
            const raw = localStorage.getItem(STUDENT_CRED_KEY);
            if (raw) stuSaved = JSON.parse(raw);
          } catch (e) {}
          if (stuSaved && stuSaved.schoolId === schoolId && stuSaved.studentId === studentId && stuSaved.authToken) {
            const restored = await callGas('apiRestoreSession', { authToken: stuSaved.authToken });
            if (restored && restored.ok && restored.kind === 'STUDENT' && restored.student && restored.student.studentId === studentId) {
              res = restored;
            } else {
              try {
                delete stuSaved.authToken;
                localStorage.setItem(STUDENT_CRED_KEY, JSON.stringify(stuSaved));
              } catch (e) {}
              showToast('สิทธิ์ที่จำไว้หมดอายุ กรุณากรอกรหัสผ่านของตนเองใหม่อีกครั้งครับ', 'error');
              onStudentNameChange(true);
              return;
            }
          } else {
            showToast('กรุณากรอกรหัสผ่านของตนเองก่อนเข้าสู่ระบบครับ', 'error');
            document.getElementById('stuPasswordInput').focus();
            return;
          }
        } else {
          res = await callGas('apiStudentLoginOrSetup', {
            schoolId,
            studentId,
            password: passVal,
            newPassword: ''
          });
        }

        if (!res || !res.ok) {
          showToast((res && (res.error || res.message)) || 'ไม่สามารถเข้าสู่ระบบได้', 'error');
          return;
        }

        /* Mark password as already set in client cache so next login prompts regular password */
        if (opt) opt.setAttribute('data-needs', '0');
        (STATE.studentListCache[schoolId] || []).forEach(s => {
          if (s.studentId === studentId) s.needsPasswordSetup = false;
        });
        (STATE.students || []).forEach(s => {
          if (s.schoolId === schoolId && s.studentId === studentId) s.needsPasswordSetup = false;
        });

        const authToken = res.authToken || STATE.authToken || '';
        if (document.getElementById('chkRememberStudent').checked) {
          try {
            localStorage.setItem(STUDENT_CRED_KEY, JSON.stringify({ schoolId, studentId, authToken }));
          } catch (e) {}
          persistActiveSession({ type: 'STUDENT', authToken, activeTab: 'STUDENT' });
        } else {
          try { localStorage.removeItem(STUDENT_CRED_KEY); } catch (e) {}
          persistActiveSession(null);
        }
        document.getElementById('stuPasswordInput').value = '';
        if (confirmEl) confirmEl.value = '';
        STATE.practiceAttempts = {};
        await activateStudentSessionUI(res.student, authToken, res.portalData || null);
      } catch (err) {
        showToast('เข้าสู่ระบบไม่สำเร็จ: ' + err.message, 'error');
      }
    });
  }

  const GITHUB_PAGES_ORIGIN = 'https://keardtisakkaruna.github.io/onet-srisaowaphak';

  function resolvePracticeAssetUrl_(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s) || s.startsWith('data:')) return s;
    const clean = s.replace(/^\.\//, '');
    if (typeof window !== 'undefined' && window.location && /script\.google\.com|googleusercontent\.com/i.test(window.location.hostname || '')) {
      return `${GITHUB_PAGES_ORIGIN}/${clean}`;
    }
    return `./${clean}`;
  }

  function parseRichContent_(rawJson) {
    if (!rawJson) return {};
    if (typeof rawJson === 'object') return rawJson;
    try {
      const parsed = JSON.parse(String(rawJson));
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function formatMultilineEsc_(str) {
    return escHtml(String(str || '').trim()).replace(/\r?\n/g, '<br>');
  }

  function renderRichTableHtml_(tbl) {
    if (!tbl || !Array.isArray(tbl.headers) || !Array.isArray(tbl.rows)) return '';
    return `
      <div class="stu-rich-table-wrap">
        <table class="stu-rich-table">
          <thead>
            <tr>${tbl.headers.map(h => `<th>${formatMultilineEsc_(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tbl.rows.map(row => `<tr>${(Array.isArray(row) ? row : []).map(cell => `<td>${formatMultilineEsc_(cell)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderItemMediaHtml_(it) {
    const urls = String(it.imageUrl || '').split('|').map(x => x.trim()).filter(Boolean);
    const rich = parseRichContent_(it.richContentJson);
    const parts = [];
    urls.forEach((rawU, i) => {
      const src = resolvePracticeAssetUrl_(rawU);
      const cap = `${SUBJECT_NAMES[it.subjectCode] || it.subjectCode} • ${it.indicatorCode || ''}${urls.length > 1 ? ` (ภาพ ${i + 1})` : ''}`;
      parts.push(`
        <div class="stu-fig-wrap" role="button" tabindex="0" aria-label="คลิกเพื่อขยายรูปภาพประกอบโจทย์"
             onclick="openStuImageLightbox('${escHtml(src)}', '${escHtml(cap)}')"
             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openStuImageLightbox('${escHtml(src)}', '${escHtml(cap)}');}">
          <img src="${escHtml(src)}" alt="รูปประกอบโจทย์ ${escHtml(it.indicatorCode || '')}" class="stu-fig-img" loading="lazy">
          <div class="text-[11px] font-semibold mt-1.5" style="color: #475569;">🔍 แตะหรือคลิกที่ภาพเพื่อขยายดูรายละเอียด</div>
        </div>`);
    });
    if (rich.table) {
      parts.push(renderRichTableHtml_(rich.table));
    }
    return parts.join('');
  }

  function openStuImageLightbox(src, caption) {
    const lb = document.getElementById('stuImageLightbox');
    const img = document.getElementById('stuLightboxImg');
    const cap = document.getElementById('stuLightboxCaption');
    if (!lb || !img) return;
    img.src = src;
    if (cap) cap.textContent = caption || 'รูปภาพประกอบโจทย์';
    lb.classList.remove('hidden');
  }

  function closeStuImageLightbox() {
    const lb = document.getElementById('stuImageLightbox');
    if (lb) lb.classList.add('hidden');
  }

  function toggleStudentMaterialsPanel(forceState) {
    STATE.stuMaterialsExpanded = typeof forceState === 'boolean' ? forceState : !STATE.stuMaterialsExpanded;
    const body = document.getElementById('stuMaterialsBody');
    const btn = document.getElementById('btnToggleStuMaterials');
    if (body) body.classList.toggle('hidden', !STATE.stuMaterialsExpanded);
    if (btn) {
      btn.setAttribute('aria-expanded', STATE.stuMaterialsExpanded ? 'true' : 'false');
      btn.textContent = STATE.stuMaterialsExpanded ? 'ซ่อนคลังเอกสาร ▴' : 'แสดงคลังเอกสาร ▾';
    }
  }

  async function refreshStudentWorkspace(subjectFilter = 'ALL', preloadedData = null) {
    const data = (preloadedData && preloadedData.ok)
      ? preloadedData
      : await callGas('apiGetStudentPortalData', {
          authToken: STATE.authToken || '',
          studentId: STATE.currentStudent.studentId,
          schoolId: STATE.currentStudent.schoolId
        });
    STATE.studentPortalData = data;
    const hasPractice = Array.isArray(data && data.practiceItems) && data.practiceItems.length > 0;
    toggleStudentMaterialsPanel(!hasPractice);
    renderStudentMaterialsPanel(STATE.stuMatFilter || subjectFilter || 'ALL');
    populateStudentSubFilters();
    syncStudentModeButtons_();
    renderStudentPracticeCards(subjectFilter);
  }

  function filterStudentMaterials(subCode) {
    STATE.stuMatFilter = subCode || 'ALL';
    ['ALL', '61', '64', '65', '63'].forEach(k => {
      const btn = document.getElementById('stuMatFilter_' + k);
      if (btn) btn.classList.toggle('is-active', k === STATE.stuMatFilter);
    });
    renderStudentMaterialsPanel(STATE.stuMatFilter);
  }

  function renderStudentMaterialsPanel(subCode = 'ALL') {
    const listEl = document.getElementById('stuMaterialsList');
    const summaryEl = document.getElementById('stuMaterialsSummaryBar');
    const countBadge = document.getElementById('stuMaterialsCountBadge');
    if (!listEl || !summaryEl) return;
    const data = STATE.studentPortalData || {};
    const allMats = (data.studentMaterials || []).map(normalizeSubMetaClient_).sort((a, b) => {
      const rank = (x) => (x.docCategory === 'MERGED_BOOK' ? 0 : (x.docCategory === 'PREPOST_EXAM' ? 1 : 2));
      return rank(a) - rank(b) || Number(a.strandNo || 99) - Number(b.strandNo || 99);
    });
    if (countBadge) countBadge.textContent = `${allMats.length} รายการ`;
    const visible = subCode === 'ALL' ? allMats : allMats.filter(m => String(m.subjectCode) === String(subCode));
    summaryEl.textContent = allMats.length
      ? `มีเอกสารฉบับนักเรียนพร้อมดาวน์โหลดทั้งหมด ${allMats.length} รายการ (แสดง ${visible.length} รายการ)`
      : 'ยังไม่มีเอกสารฉบับนักเรียนที่ผ่านการอนุมัติในขณะนี้';
    if (!visible.length) {
      listEl.innerHTML = '<div class="gw-subcard text-xs md:col-span-2" style="color: var(--gw-muted);">ยังไม่มีเอกสารฉบับนักเรียนในหมวดวิชานี้ (หากครูผู้ดูแลกลุ่มฯ อนุมัติหรือรวมเล่มแล้ว เอกสารจะแสดงที่นี่โดยอัตโนมัติครับ)</div>';
      return;
    }
    listEl.innerHTML = visible.map(doc => `
      <div class="gw-subcard space-y-2 border" style="border-color: var(--gw-accent-soft);">
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <span class="font-bold" style="color: var(--gw-accent);">${escHtml(SUBJECT_NAMES[doc.subjectCode] || doc.subjectCode)} | สาระที่ ${escHtml(doc.strandNo)}</span>
          <div class="flex flex-wrap gap-1">${formatSubmissionCardBadges_(doc)}</div>
        </div>
        <div class="font-bold text-xs">${escHtml(doc.fileName)}</div>
        <div class="text-[11px]" style="color: var(--gw-muted);">${doc.subStandard && doc.subStandard !== 'ALL' ? escHtml(doc.subStandard) + ' | ' : ''}จัดทำโดย: ${escHtml(doc.teacherName)} (${escHtml(getSchoolShortName(doc.schoolId))})</div>
        <div class="flex flex-wrap gap-2 pt-1">
          ${doc.pdfFileUrl ? `<a href="${escHtml(doc.pdfFileUrl)}" target="_blank" class="gw-btn-primary !py-1.5 !px-3 text-xs">📄 ดาวน์โหลด PDF ฉบับนักเรียน</a>` : ''}
          <a href="${escHtml(doc.driveFileUrl)}" target="_blank" class="${doc.pdfFileUrl ? 'gw-btn-soft' : 'gw-btn-primary'} !py-1.5 !px-3 text-xs !font-bold">📘 ดาวน์โหลด Word (.docx)</a>
        </div>
      </div>
    `).join('');
  }

  function syncStudentModeButtons_() {
    const mode = STATE.practiceMode || 'STEP';
    const btnStep = document.getElementById('btnStuModeStep');
    const btnAll = document.getElementById('btnStuModeAll');
    const btnQuiz = document.getElementById('btnStuModeQuiz');
    if (btnStep) btnStep.classList.toggle('is-active', mode === 'STEP');
    if (btnAll) btnAll.classList.toggle('is-active', mode === 'ALL');
    if (btnQuiz) btnQuiz.classList.toggle('is-active', mode === 'QUIZ');
  }

  function populateStudentSubFilters() {
    const items = (STATE.studentPortalData && STATE.studentPortalData.practiceItems) || [];
    const subKey = STATE.studentSubFilter || 'ALL';
    const strandSel = document.getElementById('stuStrandFilter');
    const indSel = document.getElementById('stuIndicatorFilter');
    if (!strandSel || !indSel) return;

    const subItems = subKey === 'ALL' ? items : items.filter(x => String(x.subjectCode) === String(subKey));
    const strands = Array.from(new Set(subItems.map(x => String(x.strandNo || '1')))).sort((a, b) => Number(a) - Number(b));
    if (STATE.stuStrandFilter !== 'ALL' && !strands.includes(STATE.stuStrandFilter)) {
      STATE.stuStrandFilter = 'ALL';
    }
    strandSel.innerHTML = '<option value="ALL">ทุกสาระการเรียนรู้ (' + strands.length + ' สาระ)</option>' +
      strands.map(st => `<option value="${escHtml(st)}">สาระที่ ${escHtml(st)}</option>`).join('');
    strandSel.value = STATE.stuStrandFilter;

    const strandItems = STATE.stuStrandFilter === 'ALL'
      ? subItems
      : subItems.filter(x => String(x.strandNo) === String(STATE.stuStrandFilter));
    const inds = Array.from(new Set(strandItems.map(x => String(x.indicatorCode || '').trim()).filter(Boolean)));
    if (STATE.stuIndicatorFilter !== 'ALL' && !inds.includes(STATE.stuIndicatorFilter)) {
      STATE.stuIndicatorFilter = 'ALL';
    }
    indSel.innerHTML = '<option value="ALL">ทุกตัวชี้วัด (' + inds.length + ' ตัวชี้วัด)</option>' +
      inds.map(ind => `<option value="${escHtml(ind)}">${escHtml(ind)}</option>`).join('');
    indSel.value = STATE.stuIndicatorFilter;
  }

  function getFilteredStudentPracticeItems_() {
    const data = STATE.studentPortalData || {};
    const items = data.practiceItems || [];
    const doneSet = new Set(data.completedItemIds || []);
    const subKey = STATE.studentSubFilter || 'ALL';
    const strandKey = STATE.stuStrandFilter || 'ALL';
    const indKey = STATE.stuIndicatorFilter || 'ALL';
    const statusKey = STATE.stuStatusFilter || 'ALL';

    return items.filter(it => {
      if (subKey !== 'ALL' && String(it.subjectCode) !== String(subKey)) return false;
      if (strandKey !== 'ALL' && String(it.strandNo) !== String(strandKey)) return false;
      if (indKey !== 'ALL' && String(it.indicatorCode || '').trim() !== String(indKey)) return false;
      if (statusKey === 'DONE' && !doneSet.has(it.itemId)) return false;
      if (statusKey === 'TODO' && doneSet.has(it.itemId)) return false;
      return true;
    });
  }

  function filterStudentPractice(subCode) {
    STATE.studentSubFilter = subCode || 'ALL';
    STATE.stuStrandFilter = 'ALL';
    STATE.stuIndicatorFilter = 'ALL';
    STATE.practiceStepIndex = 0;
    STATE.stuBrowseLimit = 20;
    if (STATE.practiceMode === 'QUIZ') {
      exitStudentQuizChallenge(true);
    }
    ['ALL', '61', '64', '65', '63'].forEach(k => {
      const btn = document.getElementById('stuSubFilter_' + k);
      if (btn) btn.classList.toggle('is-active', k === STATE.studentSubFilter);
    });
    populateStudentSubFilters();
    renderStudentPracticeCards(STATE.studentSubFilter);
  }

  function onStudentStrandFilterChange() {
    const el = document.getElementById('stuStrandFilter');
    STATE.stuStrandFilter = el ? el.value : 'ALL';
    STATE.stuIndicatorFilter = 'ALL';
    STATE.practiceStepIndex = 0;
    STATE.stuBrowseLimit = 20;
    populateStudentSubFilters();
    renderStudentPracticeCards(STATE.studentSubFilter);
  }

  function onStudentIndicatorFilterChange() {
    const el = document.getElementById('stuIndicatorFilter');
    STATE.stuIndicatorFilter = el ? el.value : 'ALL';
    STATE.practiceStepIndex = 0;
    STATE.stuBrowseLimit = 20;
    renderStudentPracticeCards(STATE.studentSubFilter);
  }

  function filterStudentStatus(statusKey) {
    STATE.stuStatusFilter = statusKey || 'ALL';
    STATE.practiceStepIndex = 0;
    STATE.stuBrowseLimit = 20;
    ['ALL', 'TODO', 'DONE'].forEach(k => {
      const btn = document.getElementById('stuStatusFilter_' + k);
      if (btn) btn.classList.toggle('is-active', k === STATE.stuStatusFilter);
    });
    renderStudentPracticeCards(STATE.studentSubFilter);
  }

  function toggleStuHideSummaryFirst() {
    const chk = document.getElementById('chkStuHideSummaryFirst');
    STATE.stuHideSummaryFirst = Boolean(chk && chk.checked);
    try { localStorage.setItem('SRISAOWAPHAK69_HIDE_HINT', STATE.stuHideSummaryFirst ? '1' : '0'); } catch (_) {}
    renderStudentPracticeCards(STATE.studentSubFilter);
  }

  function setStudentPracticeMode(mode) {
    if (mode === 'QUIZ') {
      startStudentQuizChallenge();
      return;
    }
    stopStudentQuizTimer_();
    STATE.quizSession = null;
    STATE.practiceMode = mode === 'ALL' ? 'ALL' : 'STEP';
    STATE.practiceStepIndex = 0;
    STATE.stuBrowseLimit = 20;
    syncStudentModeButtons_();
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function jumpStudentPracticeTo(idx) {
    if (STATE.practiceMode === 'QUIZ' && STATE.quizSession) {
      STATE.quizSession.index = Math.max(0, Math.min(STATE.quizSession.items.length - 1, Number(idx || 0)));
      renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
      return;
    }
    const filtered = getFilteredStudentPracticeItems_();
    if (!filtered.length) return;
    STATE.practiceStepIndex = Math.max(0, Math.min(filtered.length - 1, Number(idx || 0)));
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function stepStudentPractice(delta) {
    if (STATE.practiceMode === 'QUIZ' && STATE.quizSession) {
      const nextQ = STATE.quizSession.index + Number(delta || 0);
      if (nextQ >= STATE.quizSession.items.length) {
        finishStudentQuizChallenge();
        return;
      }
      STATE.quizSession.index = Math.max(0, nextQ);
      renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
      return;
    }
    const filtered = getFilteredStudentPracticeItems_();
    if (!filtered.length) return;
    const nextIdx = (STATE.practiceStepIndex || 0) + Number(delta || 0);
    STATE.practiceStepIndex = Math.max(0, Math.min(filtered.length - 1, nextIdx));
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function loadMoreStudentPracticeCards() {
    STATE.stuBrowseLimit = (STATE.stuBrowseLimit || 20) + 20;
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function stopStudentQuizTimer_() {
    if (STATE.quizSession && STATE.quizSession.timerId) {
      clearInterval(STATE.quizSession.timerId);
      STATE.quizSession.timerId = null;
    }
  }

  function formatQuizDuration_(sec) {
    const s = Math.max(0, Number(sec || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function shuffleArray_(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startStudentQuizChallenge() {
    const data = STATE.studentPortalData || {};
    const doneSet = new Set(data.completedItemIds || []);
    // Build pool from current subject/strand/indicator (ignore DONE filter so quiz always has enough items)
    const allItems = data.practiceItems || [];
    const subKey = STATE.studentSubFilter || 'ALL';
    const strandKey = STATE.stuStrandFilter || 'ALL';
    const indKey = STATE.stuIndicatorFilter || 'ALL';
    const pool = allItems.filter(it => {
      if (subKey !== 'ALL' && String(it.subjectCode) !== String(subKey)) return false;
      if (strandKey !== 'ALL' && String(it.strandNo) !== String(strandKey)) return false;
      if (indKey !== 'ALL' && String(it.indicatorCode || '').trim() !== String(indKey)) return false;
      return true;
    });
    if (!pool.length) {
      showToast('ยังไม่มีโจทย์ในหมวดที่เลือกสำหรับโหมดตะลุยครับ', 'info');
      return;
    }

    const todoPool = shuffleArray_(pool.filter(x => !doneSet.has(x.itemId)));
    const donePool = shuffleArray_(pool.filter(x => doneSet.has(x.itemId)));
    const picked = todoPool.concat(donePool).slice(0, Math.min(10, pool.length));

    stopStudentQuizTimer_();
    // Clear card UI state for the picked quiz items so student starts fresh
    if (!STATE.practiceCardState) STATE.practiceCardState = {};
    picked.forEach(it => { delete STATE.practiceCardState[it.itemId]; });

    STATE.practiceMode = 'QUIZ';
    STATE.quizSession = {
      items: picked,
      index: 0,
      results: {}, // itemId -> { selectedChoice, isCorrect, correctChoice, explanation }
      elapsedSec: 0,
      finished: false,
      timerId: null
    };
    STATE.quizSession.timerId = setInterval(() => {
      if (!STATE.quizSession || STATE.quizSession.finished) return;
      STATE.quizSession.elapsedSec++;
      const lbl = document.getElementById('stuQuizTimerLabel');
      if (lbl) lbl.textContent = `⏱ ${formatQuizDuration_(STATE.quizSession.elapsedSec)}`;
    }, 1000);

    syncStudentModeButtons_();
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function finishStudentQuizChallenge() {
    if (!STATE.quizSession) return;
    STATE.quizSession.finished = true;
    stopStudentQuizTimer_();
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function exitStudentQuizChallenge(silent = false) {
    stopStudentQuizTimer_();
    STATE.quizSession = null;
    STATE.practiceMode = 'STEP';
    STATE.practiceStepIndex = 0;
    syncStudentModeButtons_();
    if (!silent) renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function getStudentRankInfo_(pct) {
    if (pct >= 90) return '🏆 แชมป์ O-NET ศรีเสาวภาค';
    if (pct >= 65) return '🌟 นักติวมือโปร';
    if (pct >= 30) return '⭐ นักฝึกฝีมือดี';
    return '🌱 นักสำรวจฝึกหัด';
  }

  function updateStudentSummaryHeader_() {
    const data = STATE.studentPortalData;
    if (!data) return;
    const items = data.practiceItems || [];
    const doneSet = new Set(data.completedItemIds || []);
    const pct = items.length ? Math.round((doneSet.size / items.length) * 100) : 0;

    const progText = document.getElementById('stuProgressText');
    const progBar = document.getElementById('stuProgressBar');
    const rankEl = document.getElementById('stuRankBadge');
    const streakEl = document.getElementById('stuStreakBadge');

    if (progText) progText.textContent = `ความก้าวหน้า ${pct}% (${doneSet.size}/${items.length} ข้อ)`;
    if (progBar) progBar.style.width = `${pct}%`;
    if (rankEl) rankEl.textContent = getStudentRankInfo_(pct);
    if (streakEl) {
      const s = STATE.stuStreak || 0;
      streakEl.classList.toggle('hidden', s < 2);
      if (s >= 2) streakEl.textContent = `🔥 ตอบถูกต่อเนื่อง ${s} ข้อ`;
    }

    // Update live counts and active state on subject tabs
    const curSub = STATE.studentSubFilter || 'ALL';
    const subNamesShort = { ALL: 'ทุกวิชา', '61': 'ภาษาไทย', '64': 'คณิตศาสตร์', '65': 'วิทยาศาสตร์ฯ', '63': 'ภาษาอังกฤษ' };
    ['ALL', '61', '64', '65', '63'].forEach(code => {
      const btn = document.getElementById('stuSubFilter_' + code);
      if (!btn) return;
      const cnt = code === 'ALL' ? items.length : items.filter(x => String(x.subjectCode) === code).length;
      btn.textContent = `${subNamesShort[code]} (${cnt})`;
      btn.classList.toggle('is-active', code === curSub);
    });

    // Update 4-Subject Progress + Pre/Post Cards
    const histBox = document.getElementById('stuExamHistoryBox');
    if (histBox) {
      const subIcons = { '61': '📘', '64': '📐', '65': '🔬', '63': '🔤' };
      const curSub = STATE.studentSubFilter || 'ALL';
      histBox.innerHTML = ['64', '61', '65', '63'].map(code => {
        const subItems = items.filter(x => String(x.subjectCode) === code);
        const subDone = subItems.filter(x => doneSet.has(x.itemId)).length;
        const subPct = subItems.length ? Math.round((subDone / subItems.length) * 100) : 0;
        const pre = (data.examHistory || []).find(r => r.subjectCode === code && r.round === 'PRE');
        const post = (data.examHistory || []).find(r => r.subjectCode === code && r.round === 'POST');
        const isSel = curSub === code;
        return `<button type="button" onclick="filterStudentPractice('${code}')" class="stu-subject-card${isSel ? ' is-active' : ''}">
          <div class="flex items-center justify-between gap-1 text-xs font-bold">
            <span>${subIcons[code]} ${escHtml(SUBJECT_NAMES[code])}</span>
            <span class="gw-tabular" style="color: var(--gw-accent);">${subPct}%</span>
          </div>
          <div class="stu-mini-bar"><span style="width: ${subPct}%;"></span></div>
          <div class="flex items-center justify-between gap-1 mt-2 text-[11px] gw-tabular" style="color: var(--gw-muted);">
            <span>ผ่าน ${subDone}/${subItems.length} ข้อ</span>
            <span>Pre: <b>${pre ? pre.totalScore : '-'}</b> | Post: <b style="color: var(--gw-accent);">${post ? post.totalScore : '-'}</b></span>
          </div>
        </button>`;
      }).join('');
    }
  }

  function toggleCardHintBox(itemId) {
    const box = document.getElementById('pracHintBody_' + itemId);
    const btn = document.getElementById('btnToggleHint_' + itemId);
    if (!box) return;
    const willShow = box.classList.contains('hidden');
    box.classList.toggle('hidden', !willShow);
    if (btn) btn.textContent = willShow ? 'ซ่อนสรุปความรู้ ▴' : 'เปิดอ่านสรุปตรงจุดออกสอบ ▾';
  }

  function retryStudentPracticeItem(itemId) {
    if (!STATE.practiceCardState) STATE.practiceCardState = {};
    if (!STATE.practiceAttempts) STATE.practiceAttempts = {};
    delete STATE.practiceCardState[itemId];
    delete STATE.practiceAttempts[itemId];
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function revealCompletedExplanation(itemId) {
    if (!STATE.practiceCardState) STATE.practiceCardState = {};
    const st = STATE.practiceCardState[itemId] || {};
    st.showReview = !st.showReview;
    STATE.practiceCardState[itemId] = st;
    renderStudentPracticeCards(STATE.studentSubFilter || 'ALL');
  }

  function renderQuizSummaryPanel_(qs) {
    const total = qs.items.length;
    const correctCount = qs.items.filter(it => qs.results[it.itemId] && qs.results[it.itemId].isCorrect).length;
    const pct = total ? Math.round((correctCount / total) * 100) : 0;
    const msg = pct >= 80
      ? 'ยอดเยี่ยมมาก! ความแม่นยำระดับพร้อมลงสนาม O-NET จริงเลยครับ'
      : (pct >= 50
        ? 'เก่งมากเลย! ทบทวนข้อที่ยังพลาดด้านล่างอีกนิด รับรองคะแนนพุ่งแน่นอน'
        : 'เริ่มต้นได้ดีมาก! ลองอ่านคำอธิบายข้อที่พลาดแล้วท้าทายชุดใหม่อีกครั้งนะ');
    const stars = pct >= 80 ? '⭐⭐⭐' : (pct >= 50 ? '⭐⭐' : '⭐');

    return `
      <div class="text-center space-y-2 pb-3 border-b" style="border-color: var(--gw-line);">
        <div class="text-2xl">${stars}</div>
        <h3 class="text-lg font-bold">สรุปผลการตะลุยโจทย์ ${total} ข้อ</h3>
        <div class="text-3xl font-bold gw-tabular" style="color: var(--gw-accent);">${correctCount} / ${total} <span class="text-base">(${pct}%)</span></div>
        <div class="text-xs font-semibold" style="color: var(--gw-muted);">เวลาที่ใช้: ${formatQuizDuration_(qs.elapsedSec)} • ${escHtml(msg)}</div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button type="button" onclick="startStudentQuizChallenge()" class="gw-btn-primary !py-2 !px-4 text-xs font-bold">⚡ ตะลุยชุดใหม่ 10 ข้อ</button>
          <button type="button" onclick="exitStudentQuizChallenge()" class="gw-btn-soft !py-2 !px-4 text-xs font-bold">กลับโหมดฝึกปกติ</button>
        </div>
      </div>
      <div class="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
        ${qs.items.map((it, idx) => {
          const r = qs.results[it.itemId];
          const ok = r && r.isCorrect;
          return `<div class="gw-subcard space-y-1 text-xs border" style="border-color: ${ok ? 'var(--gw-success-bd)' : 'var(--gw-danger-bd)'};">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold">${idx + 1}. ${escHtml(SUBJECT_NAMES[it.subjectCode] || it.subjectCode)} (${escHtml(it.indicatorCode)})</span>
              <span class="${ok ? 'gw-badge-success' : 'gw-badge-danger'}">${ok ? '✓ ถูก' : (r ? '✕ ผิด (ตอบข้อ ' + escHtml(r.selectedChoice) + ')' : 'ไม่ได้ตอบ')}</span>
            </div>
            <div class="font-semibold">${formatMultilineEsc_(it.questionText.slice(0, 180))}${it.questionText.length > 180 ? '…' : ''}</div>
            ${r ? `<div class="text-[11px]" style="color: var(--gw-muted);"><b>เฉลยข้อ ${escHtml(r.correctChoice)}:</b> ${formatMultilineEsc_(r.explanation)}</div>` : ''}
          </div>`;
        }).join('')}
      </div>`;
  }

  function renderSinglePracticeCardHtml_(it, opts = {}) {
    const isQuiz = Boolean(opts.isQuiz);
    const isDone = Boolean(opts.isDone);
    const st = (STATE.practiceCardState && STATE.practiceCardState[it.itemId]) || {};
    const indDesc = getIndicatorDesc(it.indicatorCode);
    const mediaHtml = renderItemMediaHtml_(it);
    const hideSummaryInitially = !isQuiz && STATE.stuHideSummaryFirst && !(st.tries > 0) && !st.locked;
    const eliminatedSet = new Set(st.eliminatedChoices || []);

    let feedbackHtml = '';
    let feedbackCls = 'hidden';
    if (st.locked && st.isCorrect) {
      feedbackCls = 'gw-alert-success text-xs stu-pop';
      feedbackHtml = `<b>ถูกต้อง! เก่งมากเลย 🎉</b><br>${formatMultilineEsc_(st.explanation || '')}`;
    } else if (st.locked && !st.isCorrect) {
      feedbackCls = 'gw-alert-danger text-xs';
      feedbackHtml = `<b>ยังไม่ถูกนะครับ (คำตอบที่ถูกคือข้อ ${escHtml(st.correctChoice)})</b><br>${formatMultilineEsc_(st.explanation || '')}`;
    } else if (!st.locked && st.tries === 1) {
      feedbackCls = 'gw-alert-warn text-xs';
      feedbackHtml = '<b>ยังไม่ถูกนะครับ (โอกาสแก้ตัวครั้งที่ 2)</b><br>ลองอ่าน "สรุปตรงจุดออกสอบ" ด้านบน แล้วเลือกคำตอบใหม่อีกครั้งได้เลยครับ!';
    } else if (isDone && st.showReview) {
      feedbackCls = 'gw-alert-info text-xs';
      feedbackHtml = `<b>💡 เฉลยข้อ ${escHtml(it.correctChoice)}:</b><br>${formatMultilineEsc_(it.explanation || '—')}`;
    }

    const canAdvanceInStep = (STATE.practiceMode === 'STEP' || isQuiz) && st.locked;
    const isLastQuizQ = isQuiz && STATE.quizSession && (STATE.quizSession.index + 1 >= STATE.quizSession.items.length);

    return `
      <div class="gw-panel space-y-3" data-item-id="${escHtml(it.itemId)}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex flex-wrap items-center gap-1.5">
            ${opts.displayNumber ? `<span class="px-2 py-0.5 rounded-md text-xs font-bold gw-tabular" style="background: var(--gw-button); color: var(--gw-button-ink);">ข้อ ${opts.displayNumber}</span>` : ''}
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold" style="background: var(--gw-accent-soft); color: var(--gw-accent);">
              ${escHtml(SUBJECT_NAMES[it.subjectCode] || it.subjectCode)} | สาระที่ ${escHtml(it.strandNo || '-')} | ${escHtml(it.indicatorCode)}
            </span>
          </div>
          <span id="pracStatus_${escHtml(it.itemId)}" class="${isDone ? 'gw-badge-success' : 'gw-badge-warn'}">
            ${isDone ? '✓ ผ่านแล้ว' : 'รอฝึกทำ'}
          </span>
        </div>

        ${indDesc ? `<div class="text-xs" style="color: var(--gw-muted);">${escHtml(indDesc)}</div>` : ''}

        ${!isQuiz ? `
          <div class="gw-subcard text-xs leading-relaxed space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="font-bold text-sm" style="color: var(--gw-accent);">${escHtml(it.summaryTitle)}</h4>
              <button type="button" id="btnToggleHint_${escHtml(it.itemId)}" onclick="toggleCardHintBox('${escHtml(it.itemId)}')" class="text-[11px] font-bold underline cursor-pointer" style="color: var(--gw-accent);">
                ${hideSummaryInitially ? 'เปิดอ่านสรุปตรงจุดออกสอบ ▾' : 'ซ่อนสรุปความรู้ ▴'}
              </button>
            </div>
            <div id="pracHintBody_${escHtml(it.itemId)}" class="${hideSummaryInitially ? 'hidden ' : ''}pt-1">
              <b>สรุปตรงจุดออกสอบ:</b> ${formatMultilineEsc_(it.summaryText)}
            </div>
          </div>` : ''}

        <div class="text-sm font-bold leading-relaxed pt-1">${formatMultilineEsc_(it.questionText)}</div>

        ${mediaHtml ? `<div class="space-y-2.5">${mediaHtml}</div>` : ''}

        <div id="pracChoices_${escHtml(it.itemId)}" class="space-y-2">
          ${[1, 2, 3, 4].map(n => {
            const cStr = String(n);
            const isChosen = String(st.selectedChoice || '') === cStr;
            const isCorrectKey = String(st.correctChoice || '') === cStr;
            let extraCls = '';
            let disabledAttr = '';
            if (st.submitting) {
              disabledAttr = 'disabled';
              if (isChosen) extraCls = ' is-loading';
            } else if (st.locked) {
              disabledAttr = 'disabled';
              if (st.isCorrect && isChosen) extraCls = ' is-correct';
              else if (!st.isCorrect && isChosen) extraCls = ' is-wrong';
              else if (!st.isCorrect && isCorrectKey) extraCls = ' is-correct';
            } else if (eliminatedSet.has(cStr)) {
              disabledAttr = 'disabled';
              extraCls = ' is-eliminated';
            }
            return `
              <button type="button" data-choice="${n}" ${disabledAttr}
                onclick="answerStudentPractice('${escHtml(it.itemId)}', '${n}')"
                class="stu-choice-btn${extraCls}">
                <span class="stu-choice-num">${n}</span>
                <span class="flex-1">${formatMultilineEsc_(it['choice' + n])}</span>
              </button>`;
          }).join('')}
        </div>

        <div id="pracFeedback_${escHtml(it.itemId)}" class="${feedbackCls}">${feedbackHtml}</div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div class="flex flex-wrap items-center gap-2">
            ${(!isQuiz && st.locked) ? `<button type="button" onclick="retryStudentPracticeItem('${escHtml(it.itemId)}')" class="gw-btn-soft !py-1.5 !px-3 text-xs font-bold">🔄 ลองทำข้อนี้ใหม่</button>` : ''}
            ${(!isQuiz && isDone && !st.locked) ? `<button type="button" onclick="revealCompletedExplanation('${escHtml(it.itemId)}')" class="gw-btn-soft !py-1.5 !px-3 text-xs font-bold">${st.showReview ? 'ซ่อนเฉลย' : '💡 ดูเฉลยและวิธีคิด'}</button>` : ''}
          </div>
          ${canAdvanceInStep ? `<button type="button" onclick="stepStudentPractice(1)" class="gw-btn-primary !py-1.5 !px-4 text-xs font-bold">${isLastQuizQ ? 'ดูสรุปคะแนน 🏆' : 'ข้อถัดไป →'}</button>` : ''}
        </div>
      </div>`;
  }

  function renderStudentPracticeCards(subFilter) {
    const data = STATE.studentPortalData;
    if (!data) return;
    if (subFilter !== undefined) STATE.studentSubFilter = subFilter || 'ALL';
    updateStudentSummaryHeader_();

    const doneSet = new Set(data.completedItemIds || []);
    const container = document.getElementById('stuPracticeContainer');
    const stepNav = document.getElementById('stuStepperNav');
    const stepStatus = document.getElementById('stuStepperStatus');
    const qMapEl = document.getElementById('stuQuestionMap');
    const quizBar = document.getElementById('stuQuizBar');
    const quizSummary = document.getElementById('stuQuizSummary');
    const browseMoreWrap = document.getElementById('stuBrowseMoreWrap');
    const filteredCountText = document.getElementById('stuFilteredCountText');

    // QUIZ CHALLENGE MODE
    if (STATE.practiceMode === 'QUIZ' && STATE.quizSession) {
      const qs = STATE.quizSession;
      if (browseMoreWrap) browseMoreWrap.classList.add('hidden');
      if (stepNav) stepNav.classList.add('hidden');
      if (quizBar) quizBar.classList.toggle('hidden', qs.finished);
      if (filteredCountText) filteredCountText.textContent = `โหมดตะลุยโจทย์ ${qs.items.length} ข้อ`;

      if (qs.finished) {
        if (quizSummary) {
          quizSummary.classList.remove('hidden');
          quizSummary.innerHTML = renderQuizSummaryPanel_(qs);
        }
        container.className = 'hidden';
        return;
      }

      if (quizSummary) quizSummary.classList.add('hidden');
      const curItem = qs.items[qs.index];
      const qProgLbl = document.getElementById('stuQuizProgressLabel');
      const qScoreLbl = document.getElementById('stuQuizScoreLabel');
      const qTimerLbl = document.getElementById('stuQuizTimerLabel');
      const liveCorrect = qs.items.filter(x => qs.results[x.itemId] && qs.results[x.itemId].isCorrect).length;
      if (qProgLbl) qProgLbl.textContent = `ข้อที่ ${qs.index + 1} / ${qs.items.length}`;
      if (qScoreLbl) qScoreLbl.textContent = `ถูก ${liveCorrect} ข้อ`;
      if (qTimerLbl) qTimerLbl.textContent = `⏱ ${formatQuizDuration_(qs.elapsedSec)}`;

      if (stepNav && qMapEl) {
        stepNav.classList.remove('hidden');
        if (stepStatus) stepStatus.textContent = `ข้อที่ ${qs.index + 1} / ${qs.items.length}`;
        const prevBtn = document.getElementById('btnStuStepPrev');
        const nextBtn = document.getElementById('btnStuStepNext');
        if (prevBtn) prevBtn.disabled = qs.index <= 0;
        if (nextBtn) {
          nextBtn.disabled = false;
          nextBtn.textContent = qs.index + 1 >= qs.items.length ? 'ส่งคำตอบ & ดูผล 🏆' : 'ข้อถัดไป →';
        }
        qMapEl.innerHTML = qs.items.map((it, idx) => {
          const r = qs.results[it.itemId];
          let cls = 'stu-qmap-dot';
          if (idx === qs.index) cls += ' is-current';
          else if (r && r.isCorrect) cls += ' is-done';
          else if (r && !r.isCorrect) cls += ' is-quiz-wrong';
          return `<button type="button" class="${cls}" onclick="jumpStudentPracticeTo(${idx})" aria-label="ไปยังข้อที่ ${idx + 1}">${idx + 1}</button>`;
        }).join('');
      }

      container.className = 'max-w-3xl mx-auto space-y-4';
      container.innerHTML = renderSinglePracticeCardHtml_(curItem, {
        isQuiz: true,
        isDone: doneSet.has(curItem.itemId),
        displayNumber: qs.index + 1
      });
      return;
    }

    // NORMAL STUDY MODE (STEP or ALL)
    if (quizBar) quizBar.classList.add('hidden');
    if (quizSummary) quizSummary.classList.add('hidden');

    const filtered = getFilteredStudentPracticeItems_();
    if (filteredCountText) {
      filteredCountText.textContent = `พบโจทย์ตรงตัวกรอง ${filtered.length} ข้อ`;
    }

    if (!filtered.length) {
      if (stepNav) stepNav.classList.add('hidden');
      if (browseMoreWrap) browseMoreWrap.classList.add('hidden');
      container.className = 'space-y-4';
      container.innerHTML = '<div class="gw-panel text-xs text-center py-6" style="color: var(--gw-muted);">ไม่พบแบบฝึกในตัวกรองที่เลือก ลองเปลี่ยนเป็น "ทุกวิชา" หรือ "ทั้งหมด" ได้เลยครับ</div>';
      return;
    }

    if (STATE.practiceMode === 'STEP') {
      if (browseMoreWrap) browseMoreWrap.classList.add('hidden');
      const safeIdx = Math.max(0, Math.min(STATE.practiceStepIndex || 0, filtered.length - 1));
      STATE.practiceStepIndex = safeIdx;
      const curItem = filtered[safeIdx];

      if (stepNav) stepNav.classList.remove('hidden');
      if (stepStatus) stepStatus.textContent = `ข้อที่ ${safeIdx + 1} / ${filtered.length}`;
      const prevBtn = document.getElementById('btnStuStepPrev');
      const nextBtn = document.getElementById('btnStuStepNext');
      if (prevBtn) prevBtn.disabled = safeIdx <= 0;
      if (nextBtn) {
        nextBtn.disabled = safeIdx >= filtered.length - 1;
        nextBtn.textContent = 'ข้อถัดไป →';
      }
      if (qMapEl) {
        qMapEl.innerHTML = filtered.map((it, idx) => {
          let cls = 'stu-qmap-dot';
          if (idx === safeIdx) cls += ' is-current';
          else if (doneSet.has(it.itemId)) cls += ' is-done';
          return `<button type="button" class="${cls}" onclick="jumpStudentPracticeTo(${idx})" aria-label="ไปยังข้อที่ ${idx + 1}">${idx + 1}</button>`;
        }).join('');
      }

      container.className = 'max-w-3xl mx-auto space-y-4';
      container.innerHTML = renderSinglePracticeCardHtml_(curItem, {
        isQuiz: false,
        isDone: doneSet.has(curItem.itemId),
        displayNumber: safeIdx + 1
      });
    } else {
      if (stepNav) stepNav.classList.add('hidden');
      const limit = STATE.stuBrowseLimit || 20;
      const visibleList = filtered.slice(0, limit);
      if (browseMoreWrap) {
        browseMoreWrap.classList.toggle('hidden', filtered.length <= visibleList.length);
        const btnMore = document.getElementById('btnStuBrowseMore');
        if (btnMore) btnMore.textContent = `แสดงโจทย์เพิ่มอีก ${Math.min(20, filtered.length - visibleList.length)} ข้อ (แสดงแล้ว ${visibleList.length}/${filtered.length})`;
      }
      container.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';
      container.innerHTML = visibleList.map((it, idx) => renderSinglePracticeCardHtml_(it, {
        isQuiz: false,
        isDone: doneSet.has(it.itemId),
        displayNumber: idx + 1
      })).join('');
    }
  }

  async function answerStudentPractice(itemId, choiceNo) {
    if (!STATE.practiceAttempts) STATE.practiceAttempts = {};
    if (!STATE.practiceCardState) STATE.practiceCardState = {};
    const st = STATE.practiceCardState[itemId] || {
      tries: 0,
      eliminatedChoices: [],
      locked: false,
      selectedChoice: '',
      isCorrect: false,
      explanation: '',
      correctChoice: '',
      submitting: false
    };
    if (st.submitting || st.locked) return;

    const isQuiz = STATE.practiceMode === 'QUIZ' && Boolean(STATE.quizSession);
    st.submitting = true;
    st.selectedChoice = String(choiceNo);
    STATE.practiceCardState[itemId] = st;
    renderStudentPracticeCards();

    try {
      const res = await callGas('apiSubmitPracticeAnswer', {
        authToken: STATE.authToken || '',
        studentId: STATE.currentStudent.studentId,
        schoolId: STATE.currentStudent.schoolId,
        itemId,
        selectedAnswer: choiceNo
      });

      const currentTry = (STATE.practiceAttempts[itemId] || 0) + 1;
      STATE.practiceAttempts[itemId] = currentTry;

      st.submitting = false;
      st.tries = currentTry;
      st.isCorrect = Boolean(res && res.isCorrect);
      st.correctChoice = String((res && res.correctChoice) || '');
      st.explanation = String((res && res.explanation) || '');

      if (st.isCorrect) {
        st.locked = true;
        STATE.stuStreak = (STATE.stuStreak || 0) + 1;
        if (STATE.studentPortalData && !STATE.studentPortalData.completedItemIds.includes(itemId)) {
          STATE.studentPortalData.completedItemIds.push(itemId);
        }
      } else if (isQuiz || currentTry >= 2) {
        st.locked = true;
        STATE.stuStreak = 0;
      } else {
        if (!st.eliminatedChoices.includes(String(choiceNo))) {
          st.eliminatedChoices.push(String(choiceNo));
        }
        STATE.stuStreak = 0;
      }
      STATE.practiceCardState[itemId] = st;

      if (isQuiz && STATE.quizSession) {
        STATE.quizSession.results[itemId] = {
          selectedChoice: String(choiceNo),
          isCorrect: st.isCorrect,
          correctChoice: st.correctChoice,
          explanation: st.explanation
        };
      }
      renderStudentPracticeCards();
    } catch (err) {
      st.submitting = false;
      STATE.practiceCardState[itemId] = st;
      showToast('ส่งคำตอบไม่สำเร็จ: ' + (err && err.message ? err.message : err), 'error');
      renderStudentPracticeCards();
    }
  }

  /* ========================================================================
   * 6. DEDICATED ROLE AUTHENTICATION (COMMITTEE / ACADEMIC / EXCLUSIVE ADMIN)
   * ======================================================================== */
  function selectAdminProfile(shouldFocus = false) {
    const card = document.getElementById('btnAdminProfileCard');
    const badge = document.getElementById('adminSelectBadge');
    const box = document.getElementById('adminPassBox');
    const inp = document.getElementById('adminLoginPass');
    if (card) card.classList.add('is-selected');
    if (badge) badge.textContent = '✓ เลือกแล้ว';
    if (box) box.classList.remove('hidden');
    if (shouldFocus && inp) setTimeout(() => inp.focus(), 40);
  }

  async function submitAdminExclusiveLogin() {
    const adminUser = 'keardtisakkaruna@gmail.com';
    const rawPass = document.getElementById('adminLoginPass').value;
    const saved = getSavedRoleCred('ADMIN');

    if (!rawPass && !(saved && saved.authToken)) {
      selectAdminProfile(true);
      showToast('กรุณากรอกรหัสผ่านแอดมิน (ครูเกียรติศักดิ์)', 'error');
      return;
    }

    return withButtonBusy('btnAdminLoginSubmit', 'กำลังเข้าสู่ระบบ...', async () => {
      try {
        let res = null;
        if (!rawPass) {
          const restored = await callGas('apiRestoreSession', { authToken: saved.authToken });
          if (restored && restored.ok && restored.kind === 'TEACHER' && restored.teacher && restored.teacher.role === 'SUPER_ADMIN') {
            res = restored;
          } else {
            try { localStorage.removeItem(ROLE_CRED_KEYS.ADMIN); } catch (e) {}
            document.getElementById('btnClearSavedAdmin').classList.add('hidden');
            document.getElementById('adminLoginPass').placeholder = 'กรอกรหัสผ่านแอดมิน';
            selectAdminProfile(true);
            showToast('สิทธิ์ที่จำไว้หมดอายุ กรุณากรอกรหัสผ่านแอดมินใหม่อีกครั้งครับ', 'error');
            return;
          }
        } else {
          res = await callGas('apiTeacherLogin', {
            usernameOrEmail: adminUser,
            password: rawPass
          });
        }

        if (!res || !res.ok) { showToast((res && res.error) || 'เข้าสู่ระบบไม่สำเร็จ', 'error'); return; }

        const authToken = res.authToken || STATE.authToken || '';
        if (document.getElementById('chkRememberAdmin').checked) {
          try {
            localStorage.setItem(ROLE_CRED_KEYS.ADMIN, JSON.stringify({ u: adminUser, authToken }));
          } catch (e) {}
          document.getElementById('btnClearSavedAdmin').classList.remove('hidden');
          persistActiveSession({ type: 'TEACHER', authToken, activeTab: 'ADMIN' });
        } else {
          try { localStorage.removeItem(ROLE_CRED_KEYS.ADMIN); } catch (e) {}
          document.getElementById('btnClearSavedAdmin').classList.add('hidden');
          persistActiveSession(null);
        }
        document.getElementById('adminLoginPass').value = '';
        activateTeacherSessionUI(res.teacher, 'ADMIN', authToken, res.initialWorkspace || null);
      } catch (err) {
        showToast('เข้าสู่ระบบไม่สำเร็จ: ' + err.message, 'error');
      }
    });
  }

  function toggleRoleAuthMode(tabRole, mode) {
    const ui = ROLE_UI_MAP[tabRole];
    if (!ui) return;
    const loginForm = document.getElementById(ui.loginForm);
    const regForm = document.getElementById(ui.regForm);
    const btnLogin = document.getElementById(ui.btnLogin);
    const btnReg = document.getElementById(ui.btnReg);
    if (loginForm) loginForm.classList.toggle('hidden', mode !== 'LOGIN');
    if (regForm) regForm.classList.toggle('hidden', mode !== 'REGISTER');
    if (btnLogin) btnLogin.classList.toggle('is-active', mode === 'LOGIN');
    if (btnReg) btnReg.classList.toggle('is-active', mode === 'REGISTER');
    if (mode === 'REGISTER') {
      const filterEl = document.getElementById(ui.filterSchool);
      const regSch = document.getElementById(ui.regSchool);
      const filterVal = filterEl ? filterEl.value : '';
      if (filterVal && filterVal !== 'ALL' && regSch) {
        regSch.value = filterVal;
        syncSchoolPillChips(ui.regSchool);
      }
    }
  }

  function getSchoolShortName(schoolId) {
    const s = (STATE.schools || []).find(x => x.schoolId === schoolId);
    return s ? s.schoolName.replace(/^โรงเรียน/, 'รร.') : schoolId;
  }

  function getPendingNoticeIdForRole(tabRole) {
    const ui = ROLE_UI_MAP[tabRole];
    if (ui && ui.pendingNotice) return ui.pendingNotice;
    return ({ COMMITTEE: 'commPendingNotice', INSTRUCTOR: 'instPendingNotice', ACADEMIC: 'acadPendingNotice' })[tabRole] || '';
  }

  function formatTeacherSubjectBadge(tabRole, subjectCode, bracketStyle) {
    if (tabRole === 'ACADEMIC') return '';
    if (tabRole === 'INSTRUCTOR' && (!subjectCode || subjectCode === 'ALL')) {
      return bracketStyle ? ' [ครบ 4 วิชา]' : ' (ครบ 4 วิชา)';
    }
    if (subjectCode && SUBJECT_NAMES[subjectCode]) {
      return bracketStyle ? ` [${SUBJECT_NAMES[subjectCode]}]` : ` (${SUBJECT_NAMES[subjectCode]})`;
    }
    return '';
  }

  function renderRoleTeacherSelect(tabRole) {
    const ui = ROLE_UI_MAP[tabRole];
    if (!ui) return;
    const filterSel = document.getElementById(ui.filterSchool);
    const teacherSel = document.getElementById(ui.selectTeacher);
    const chipsWrap = document.getElementById(ui.chipsWrap);
    const chipsBox = document.getElementById(ui.chipsBox);
    const emptyHint = document.getElementById(ui.emptyHint);
    const passBox = document.getElementById(ui.passBox);
    if (!filterSel || !teacherSel) return;

    const allRoleTeachers = (STATE.teachers || []).filter(t => teacherHasRole(t, ui.roleCode));
    const filterSchool = filterSel.value || 'ALL';
    const filtered = filterSchool === 'ALL'
      ? allRoleTeachers
      : allRoleTeachers.filter(t => t.schoolId === filterSchool);

    const prevVal = teacherSel.value;
    const saved = getSavedRoleCred(tabRole);

    /* Quick-select chips strictly follow the school filter */
    if (filtered.length > 0 && chipsWrap && chipsBox) {
      chipsWrap.classList.remove('hidden');
      chipsBox.innerHTML = filtered.map(t => {
        const subTag = formatTeacherSubjectBadge(tabRole, t.subjectCode, false);
        const pendingTag = t.status !== 'APPROVED' ? ' [รออนุมัติ]' : '';
        return `<button type="button" data-user="${escHtml(t.usernameOrEmail)}"
                        onclick="quickPickTeacherChip('${tabRole}', '${escHtml(t.usernameOrEmail)}')"
                        class="gw-name-chip">
                  <span>${escHtml(t.fullName)}</span>
                  <span class="opacity-75 font-normal">| ${escHtml(getSchoolShortName(t.schoolId))}${escHtml(subTag)}${escHtml(pendingTag)}</span>
                </button>`;
      }).join('');
    } else if (chipsWrap) {
      chipsWrap.classList.add('hidden');
      if (chipsBox) chipsBox.innerHTML = '';
    }

    if (!filtered.length) {
      teacherSel.innerHTML = '<option value="">(ยังไม่มีรายชื่อครูในรายการนี้)</option>';
      if (emptyHint) emptyHint.classList.remove('hidden');
      if (passBox) passBox.classList.add('hidden');
      return;
    }

    if (emptyHint) emptyHint.classList.add('hidden');
    teacherSel.innerHTML = '<option value="">-- คลิกเลือกชื่อครูเพื่อกรอกรหัสผ่าน --</option>' + filtered.map(t => {
      const schName = getSchoolShortName(t.schoolId);
      const subLabel = formatTeacherSubjectBadge(tabRole, t.subjectCode, true);
      const statusLabel = t.status !== 'APPROVED' ? ' (รอครูเกียรติศักดิ์อนุมัติ)' : '';
      return `<option value="${escHtml(t.usernameOrEmail)}">${escHtml(t.fullName)} | ${escHtml(schName)}${escHtml(subLabel)}${escHtml(statusLabel)}</option>`;
    }).join('');

    if (prevVal && filtered.some(t => t.usernameOrEmail === prevVal)) {
      teacherSel.value = prevVal;
    } else if (saved && saved.u && filtered.some(t => t.usernameOrEmail === saved.u)) {
      teacherSel.value = saved.u;
    } else if (filtered.length === 1) {
      teacherSel.value = filtered[0].usernameOrEmail;
    }
    onRoleTeacherSelected(tabRole, false);
  }

  function quickPickTeacherChip(tabRole, username) {
    const ui = ROLE_UI_MAP[tabRole];
    if (!ui) return;
    const filterSel = document.getElementById(ui.filterSchool);
    const teacherSel = document.getElementById(ui.selectTeacher);
    if (teacherSel && !Array.from(teacherSel.options).some(o => o.value === username) && filterSel) {
      filterSel.value = 'ALL';
      renderRoleTeacherSelect(tabRole);
    }
    if (teacherSel) {
      teacherSel.value = username;
      onRoleTeacherSelected(tabRole, true);
    }
  }

  function onRoleTeacherSelected(tabRole, shouldFocus = false) {
    const ui = ROLE_UI_MAP[tabRole];
    if (!ui) return;
    const teacherSel = document.getElementById(ui.selectTeacher);
    const passBox = document.getElementById(ui.passBox);
    const passInp = document.getElementById(ui.loginPass);
    const chipsBox = document.getElementById(ui.chipsBox);
    const pendingEl = document.getElementById(getPendingNoticeIdForRole(tabRole));
    if (!teacherSel || !passBox || !passInp) return;

    const chosenUser = teacherSel.value;
    if (chipsBox) {
      chipsBox.querySelectorAll('.gw-name-chip').forEach(btn => {
        btn.classList.toggle('is-selected', btn.getAttribute('data-user') === chosenUser);
      });
    }

    if (!chosenUser) {
      passBox.classList.add('hidden');
      if (pendingEl) pendingEl.classList.add('hidden');
      return;
    }

    const pickedT = (STATE.teachers || []).find(t => t.usernameOrEmail === chosenUser);
    if (pendingEl) {
      if (pickedT && pickedT.status !== 'APPROVED') {
        pendingEl.textContent = `บัญชี "${pickedT.fullName}" กำลังรออนุมัติสิทธิ์จากครูเกียรติศักดิ์ กรุณา เมื่ออนุมัติแล้วจึงจะเข้าใช้งานได้ครับ`;
        pendingEl.classList.remove('hidden');
      } else {
        pendingEl.classList.add('hidden');
      }
    }

    passBox.classList.remove('hidden');
    const saved = getSavedRoleCred(tabRole);
    if (saved && saved.u === chosenUser && saved.authToken) {
      passInp.value = '';
      passInp.placeholder = '✓ จำสิทธิ์ในเครื่องนี้แล้ว (กดเข้าสู่ระบบได้เลย หรือพิมพ์รหัสใหม่)';
    } else {
      passInp.placeholder = 'กรอกรหัสผ่าน';
      if (!shouldFocus) passInp.value = '';
    }
    if (shouldFocus) setTimeout(() => passInp.focus(), 40);
  }

  async function submitRoleRegister(tabRole) {
    const ui = ROLE_UI_MAP[tabRole];
    if (!ui) return;
    const schoolId = document.getElementById(ui.regSchool).value;
    const fullName = document.getElementById(ui.regName).value.trim();
    const password = document.getElementById(ui.regPass).value;
    const subjectCode = ui.regSubject && document.getElementById(ui.regSubject)
      ? document.getElementById(ui.regSubject).value
      : 'ALL';
    const checkedBoxes = ui.regRolesName
      ? Array.from(document.querySelectorAll(`input[name="${ui.regRolesName}"]:checked`)).map(cb => cb.value)
      : [ui.roleCode];

    if (!checkedBoxes.length) {
      showToast('กรุณาติ๊กเลือกบทบาทที่รับผิดชอบอย่างน้อย 1 บทบาทครับ', 'error');
      return;
    }

    return withButtonBusy(ui.regSubmitBtn, 'กำลังส่งลงทะเบียน...', async () => {
      try {
        const res = await callGas('apiRegisterTeacher', {
          fullName,
          schoolId,
          roles: checkedBoxes,
          role: checkedBoxes.join(','),
          subjectCode,
          password
        });
        if (!res || !res.ok) { showToast((res && res.error) || 'ลงทะเบียนไม่สำเร็จ', 'error'); return; }

        if (res.teacher) {
          const existingIdx = (STATE.teachers || []).findIndex(t => t.teacherId === res.teacher.teacherId);
          if (existingIdx !== -1) {
            STATE.teachers[existingIdx] = res.teacher;
          } else {
            STATE.teachers = (STATE.teachers || []).concat([res.teacher]);
          }
        }
        document.getElementById(ui.regName).value = '';
        document.getElementById(ui.regPass).value = '';

        toggleRoleAuthMode(tabRole, 'LOGIN');
        if (schoolId) document.getElementById(ui.filterSchool).value = schoolId;
        ['COMMITTEE', 'INSTRUCTOR', 'ACADEMIC'].forEach(rTab => renderRoleTeacherSelect(rTab));

        if (res.teacher) {
          const teacherSel = document.getElementById(ui.selectTeacher);
          if (teacherSel && Array.from(teacherSel.options).some(o => o.value === res.teacher.usernameOrEmail)) {
            teacherSel.value = res.teacher.usernameOrEmail;
            onRoleTeacherSelected(tabRole, false);
          }
        }
        const pendingEl = document.getElementById(getPendingNoticeIdForRole(tabRole));
        if (pendingEl) {
          pendingEl.textContent = res.message || `ลงทะเบียน "${fullName}" สำเร็จ! ขณะนี้อยู่ระหว่างรอครูเกียรติศักดิ์กดอนุมัติสิทธิ์ก่อนเข้าใช้งานครับ`;
          pendingEl.classList.remove('hidden');
        }
        renderNotificationsPopover();
        showToast(res.message || 'ลงทะเบียนชื่อครูสำเร็จ! รอครูเกียรติศักดิ์กดอนุมัติก่อนเข้าใช้งานครับ', 'success');
      } catch (err) {
        showToast('ลงทะเบียนไม่สำเร็จ: ' + err.message, 'error');
      }
    });
  }

  async function submitRoleSelectLogin(tabRole) {
    const ui = ROLE_UI_MAP[tabRole];
    if (!ui) return;
    const chosenUser = document.getElementById(ui.selectTeacher).value;
    const rawPass = document.getElementById(ui.loginPass).value;
    const rememberChecked = document.getElementById(ui.chkRemember).checked;
    const clearBtn = document.getElementById(ui.clearBtn);
    const saved = getSavedRoleCred(tabRole);

    if (!chosenUser) {
      showToast('กรุณาเลือกชื่อครูจากรายการก่อนเข้าสู่ระบบ (หากยังไม่มีชื่อ กดปุ่ม + ลงทะเบียนด้านบน)', 'error');
      return;
    }

    if (!rawPass && !(saved && saved.u === chosenUser && saved.authToken)) {
      showToast('กรุณากรอกรหัสผ่านเพื่อเข้าสู่ระบบครับ', 'error');
      document.getElementById(ui.loginPass).focus();
      return;
    }

    return withButtonBusy(ui.loginSubmitBtn, 'กำลังเข้าสู่ระบบ...', async () => {
      try {
        let res = null;
        if (!rawPass) {
          const restored = await callGas('apiRestoreSession', { authToken: saved.authToken });
          if (restored && restored.ok && restored.kind === 'TEACHER' && restored.teacher && restored.teacher.usernameOrEmail === chosenUser) {
            res = restored;
          } else {
            try { localStorage.removeItem(ROLE_CRED_KEYS[tabRole]); } catch (e) {}
            if (clearBtn) clearBtn.classList.add('hidden');
            document.getElementById(ui.loginPass).placeholder = 'กรอกรหัสผ่าน';
            showToast('สิทธิ์ที่จำไว้หมดอายุ กรุณากรอกรหัสผ่านเพื่อเข้าสู่ระบบครับ', 'error');
            document.getElementById(ui.loginPass).focus();
            return;
          }
        } else {
          res = await callGas('apiTeacherLogin', {
            usernameOrEmail: chosenUser,
            password: rawPass
          });
        }

        if (!res || !res.ok) { showToast((res && res.error) || 'เข้าสู่ระบบไม่สำเร็จ', 'error'); return; }

        const authToken = res.authToken || STATE.authToken || '';
        const matchingTabs = ['COMMITTEE', 'INSTRUCTOR', 'ACADEMIC'].filter(tKey => canTeacherAccessTab(res.teacher, tKey));
        if (rememberChecked) {
          try {
            matchingTabs.forEach(tKey => {
              localStorage.setItem(ROLE_CRED_KEYS[tKey], JSON.stringify({ u: chosenUser, authToken }));
              const cBtn = ROLE_UI_MAP[tKey] && document.getElementById(ROLE_UI_MAP[tKey].clearBtn);
              if (cBtn) cBtn.classList.remove('hidden');
            });
          } catch (e) {}
          persistActiveSession({ type: 'TEACHER', authToken, activeTab: tabRole });
        } else {
          try {
            matchingTabs.forEach(tKey => localStorage.removeItem(ROLE_CRED_KEYS[tKey]));
          } catch (e) {}
          if (clearBtn) clearBtn.classList.add('hidden');
          persistActiveSession(null);
        }
        document.getElementById(ui.loginPass).value = '';
        activateTeacherSessionUI(res.teacher, tabRole, authToken, res.initialWorkspace || null);
      } catch (err) {
        showToast('เข้าสู่ระบบไม่สำเร็จ: ' + err.message, 'error');
      }
    });
  }

  /* ========================================================================
   * 7. TAB 2: COMMITTEE DOCX / PDF UPLOAD & PRE-CHECK + ANTI-SHIFT TEMPLATE
   * ======================================================================== */
  const LOCKED_DOCX_TEMPLATE_B64 = [
    'UEsDBBQAAAAIAAlBb13UmUC5EAEAACIFAAAcAAAAd29yZC9fcmVscy9kb2N1bWVudC54bWwucmVs',
    'c7WUy07DMBBFfyXynjgJUAqq2w1C6haFD3DtyUPED9lTRP8ei7RNiiqLhbuca_veo9GMV5tvNWRf',
    '4HxvNCNlXpAMtDCy1y0jH_Xb3ZJs1qt3GDiGG77rrc_CE-0Z6RDtC6VedKC4z40FHU4a4xTHULqW',
    'Wi4-eQu0KooFdXMPcumZbSUjbitLktUHC__xNk3TC3g1Yq9A45UI6vEwgA-O3LWAjIx1HnwIvR5f',
    'pYzXe7UDF_o4EZylGMR9SojGGNQG5204SzGIh5QQoOUfhpMSQ3hMOguAGPo-n4ajEkNYpETogEtw',
    'E8BYl7H8p9vnV7H8Zcp8DG9hiv8tRzHag-e066Cx5rsB5utwlE4Q9OKzW_8AUEsDBBQAAAAIAAlB',
    'b13rtK9vNwEAAIMCAAARAAAAZG9jUHJvcHMvY29yZS54bWylkl1rwjAUhv9KyX2bpmVOShthG15N',
    'GEzZ2F1IjhrWfJBkVv_90qpVmXe7TN4nD-85bT3bqzbZgfPS6AaRLEcJaG6E1JsGrZbzdIoSH5gW',
    'rDUaGnQAj2a05rbixsGbMxZckOCT6NG-4rZB2xBshbHnW1DMZ5HQMVwbp1iIR7fBlvFvtgFc5PkE',
    'KwhMsMBwL0ztaEQnpeCj0v64dhAIjqEFBTp4TDKCL2wAp_zdB0NyRSoZDhbuoudwpPdejmDXdVlX',
    'DmjsT_Dn4vV9GDWVut8UB0RrwSvugAXj6EqnmikQNb667BfYMh8WcdNrCeLpcMX9zXrcwU72X4mS',
    'gRiP9WnooxtEEstWx9HOyUf5_LKcI1rkxSQlJCXlMi-rYlKRh6ycPn711W4cF6k6lfiX9SyhQ_Pb',
    'H4f-AlBLAwQUAAAACAAJQW9dH6OSluYAAADOAgAACwAAAF9yZWxzLy5yZWxzrZLPSgMxEIdfJcy9',
    'O9tWRKRpL1LoTaQ-QEhmd4PNHyZTrW9vKIpW6tpDj5n85ss3QxarQ9ipV-LiU9QwbVpQFG1yPvYa',
    'nrfryR2slosn2hmpiTL4XFRtiUXDIJLvEYsdKJjSpEyx3nSJg5F65B6zsS-mJ5y17S3yTwacMtXG',
    'aeCNm4Lavme6hJ26zlt6SHYfKMqZJ34lKtlwT6LhLbFD91luKhbwvM3scpu_J8VAYpwRgzYxTTLX',
    'bhZP5VuoujzWcjkmxoTm11wPHYSiIzeuZHIeM7q5ppHdF0nhnxUdM19KePIxlx9QSwMEFAAAAAgA',
    'CUFvXdJ3_LdtAAAAewAAABsAAAB3b3JkL19yZWxzL2hlYWRlcjEueG1sLnJlbHNNjEEOAiEMRa9C',
    'uneKLowxw8xuDmD0AA1WIA6FUGI8vixd_rz3_rx-824-3DQVcXCcLBgWX55JgoPHfTtcYF3mG-_U',
    'h6ExVTUjEXUQe69XRPWRM-lUKssgr9Iy9TFbwEr-TYHxZO0Z2_8H4PIDUEsDBBQAAAAIAAlBb13S',
    'd_y3bQAAAHsAAAAbAAAAd29yZC9fcmVscy9oZWFkZXIyLnhtbC5yZWxzTYxBDgIhDEWvQrp3ii6M',
    'McPMbg5g9AANViAOhVBiPL4sXf689_68fvNuPtw0FXFwnCwYFl-eSYKDx307XGBd5hvv1IehMVU1',
    'IxF1EHuvV0T1kTPpVCrLIK_SMvUxW8BK_k2B8WTtGdv_B-DyA1BLAwQUAAAACAAJQW9d-179skkC',
    'AACRCwAAEAAAAHdvcmQvaGVhZGVyMS54bWzdlt1yojAUx1-Fyb1GsHVdRu107Lbd2Rtn6j5ADAGy',
    'JR-TRNB9-g3IhyttB_DOGxKSc37nf3JO0MXDgSVOSpSmgi-BO54Ah3AsAsqjJfi9fR7NwcNqkflx',
    'oBxryrWfSbwEsTHSh1DjmDCkx4xiJbQIzRgLBkUYUkxgJlQAvYk7KWZSCUy0ttw14inSoMSxNk1I',
    'wu1mKBRDxr6qCDKk3vdyZOkSGbqjCTVHy57MKoxYgr3ifokY1YJyF_8kqBwqD9Ul7snlSeA9I9wU',
    'EaEiidUguI6pbNIYSrObcQVJv0oiZQmoS-DeXVeDJ4UyOzTALvKDkxNLTsq_JrqTDhXJEbVHFwn_',
    'x6yUMER5E3jQ0ZwdrnvfD-BdAmR0XXFelNjLhkavo_3k7zWLk16sssjnqenrxLzFSNY3EB-6wcq-',
    'y3l3EMdIGXJoGG5vyD38DudtkDcAZBP03DZq2hs1g7mqFqhjL1-ArKoWqWNTX5I-SG42jOS1Sd-G',
    'kaZt0nwYqdVOmTvDNOjX49UlgdbzjKP73TXbTCVGH5kVlP_oyuKxUfnwBzuZn6JkCRSNYgPgagHr',
    'zdOjnD8LbrQ1RhpT--3YvjpvSKHdnm_efgG7jvUHi_Ej1y1jmPO42CghwmKu_1Yiph4oV9b6cg3r',
    'YkgQj6otE4-2r3mcHQ1o9XpKoZQdJsHa1sKpZ9ujtCe4I5H9tpeWN5Iq5dqoLTmYvFl8LRG2iUpF',
    'NFEpAavN48uP3Lo2u6nkP6mzJtLqMeTGSv1JtoQHTaKwuOiw-I-9-gdQSwMEFAAAAAgACUFvXScA',
    '3pD2AQAAewgAABAAAAB3b3JkL2hlYWRlcjIueG1spZbbbqMwEIZfBfk-MZA2m0Wl1apVt6u9iZTs',
    'AzjGBKv4INtAuk-_hhjIhqoCcsPgw3zzDzMGHp5OLPdKojQVPAbB0gce4VgklB9j8Gf_utiAp8eH',
    'KsoS5dmtXEeVxDHIjJERhBpnhCG9ZBQroUVqllgwKNKUYgIroRIY-oHf3EklMNHacp8RL5EGDseG',
    'NCEJt4upUAwZO1RHyJB6L-TC0iUy9EBzaj4s21-3GBGDQvHIIRadoNolOgtypvVQY-KeXV4ELhjh',
    'pokIFcmtBsF1RmWfxlyaXcxaSPlVEiXLQVeC4O62GrwoVFnTA8fIT85OLD8r_5oY-CMqUiM6jzES',
    '_o_ZKmGI8j7wrEdz8XCD-2mA8Bogj7cV56cShexp9DbaL_7esTiZxHJFvkxN3yZmlyHZnUB8Ggdz',
    'fVfz7iDOkDLk1DOCyZB7-B1uhqBwBsgmGAZD1Goyag1rVQPQyF6-AllVA9LIpr4mfZLceh4pHJK-',
    'zSOthqTNPNKgnapgjWkyrcfbQwKt5wVHTztrtpkcRn8wK6j-6MrmslW1Uc68Cm60V0VIY2rfDPs3',
    'b4cUOhR8u_sN7DzWn0xmP7gebIY1j4utEiJt7vVfu7VEeQxWIXAzz_p6DuvG5Igf2yWTLfZvdZwD',
    'TWg7tLugkw1dFrBJCTZ_E4__AFBLAwQUAAAACAAJQW9dWHnbIpIAAADkAAAAEwAAAGRvY1Byb3Bz',
    'L2N1c3RvbS54bWydzkEKwjAQheGrlNnbVBcipWk34tpFdR_SaRtoZkImLfb2RgQP4PLxw8drupdf',
    'ig2jOCYNx7KCAsny4GjS8OhvhwsUkgwNZmFCDTsKdG1zjxwwJodSZIBEw5xSqJUSO6M3UuZMuYwc',
    'vUl5xknxODqLV7arR0rqVFVnZVdJ7A_hx8HXq7f0Lzmw_byTZ7-H7Kn2DVBLAwQUAAAACAAJQW9d',
    '4vyd2pMAAADmAAAAEAAAAGRvY1Byb3BzL2FwcC54bWydzkEKwjAQheGrhOxtqguR0rQbce2iug_J',
    'tA00MyETS3t7I4IHcPn44eO1_RYWsUJiT6jlsaqlALTkPE5aPobb4SIFZ4POLISg5Q4s-669J4qQ',
    'sgcWBUDWcs45NkqxnSEYrkrGUkZKweQy06RoHL2FK9lXAMzqVNdnBVsGdOAO8QfKr9is-V_Ukf38',
    '4-ewx-Kp7g1QSwMEFAAAAAgACUFvXZyJyZHOAQAArQYAABIAAAB3b3JkL2Zvb3Rub3Rlcy54bWzV',
    'lM1O4zAQx18l8r11UgFaRU05gEDcEN19AOM4jYXtsWwnoW-_k8RNuiyqCj1xib9mfvOfmdjr23et',
    'klY4L8EUJFumJBGGQynNriB_fj8sfpHEB2ZKpsCIguyFJ7ebdZdXAMFAED5BgvF5Z3lB6hBsTqnn',
    'tdDML7XkDjxUYclBU6gqyQXtwJV0lWbpMLMOuPAew90x0zJPIk7_TwMrDB5W4DQLuHQ7qpl7a-wC',
    '6ZYF-SqVDHtkpzcHDBSkcSaPiMUkqHfJR0FxOHi4c-KOLvfAGy1MGCJSJxRqAONraec0vkvDw_oA',
    'aU8l0WpFphZkV5f14N6xDocZeI78cnTSalR-mpilZ3SkR0we50j4N-ZBiWbSzIG_VZqj4mbXXwOs',
    'PgLs7rLmPDpo7EyTl9GezNvE6i_2F1ixycep-cvEbGtm8QZqnj_tDDj2qlARtizBqif9b02On5yk',
    'y8PeooUXljkWwBHckmVBFtlgaIfPs-sHbxnHCGjAqiDwdqe9sZJ9zqurafHS9CFZE4DQzZpO7uMn',
    'zrdhr_roLVMFeYhqXkQlHL6ZIjpG42o-jvsTbpI9HdBBM529Pk2XgwnSNMMrs_2YevoTMv80g1NV',
    'OFr4zV9QSwMEFAAAAAgACUFvXdJ3_LdtAAAAewAAAB0AAAB3b3JkL19yZWxzL2Zvb3Rub3Rlcy54',
    'bWwucmVsc02MQQ4CIQxFr0K6d4oujDHDzG4OYPQADVYgDoVQYjy-LF3-vPf-vH7zbj7cNBVxcJws',
    'GBZfnkmCg8d9O1xgXeYb79SHoTFVNSMRdRB7r1dE9ZEz6VQqyyCv0jL1MVvASv5NgfFk7Rnb_wfg',
    '8gNQSwMEFAAAAAgACUFvXT9Kjo3BAQAAkgYAABEAAAB3b3JkL2VuZG5vdGVzLnhtbM2U227jIBCG',
    'X8XiPsGOutXKitOLHla9q5rdB6AYx6jAIMD25u13fAjOtlWUNje9MaeZb_6ZMaxv_mqVtMJ5CaYg',
    '2TIliTAcSml2Bfnz-2Hxk9xs1l0uTGkgCJ-gvfF5Z3lB6hBsTqnntdDML7XkDjxUYclBU6gqyQXt',
    'wJV0lWbpMLMOuPAe4bfMtMyTCaff08AKg4cVOM0CLt2OauZeG7tAumVBvkglwx7Z6fUBAwVpnMkn',
    'xCIK6l3yUdA0HDzcOXFHlzvgjRYmDBGpEwo1gPG1tHMaX6XhYX2AtKeSaLUisQXZ1WU9uHOsw2EG',
    'niO_HJ20GpWfJmbpGR3pEdHjHAn_xzwo0UyaOfCXSnNU3OzH5wCrtwC7u6w5vxw0dqbJy2iP5jWy',
    'jPgUa2rycWr-MjHbmlm8gZrnjzsDjr0oVIQtS7DqSf9bk6MXJ-nysLdo4IVljgVwBLdkWZBFNtjZ',
    '4fPk-sFbxjEAGrAqCLzcaW-sZJ_y6iounps-ImsCELpZ0-g-fqb5NuxVH71lqiD3o5hnUQmH76OY',
    '_CZbEU-n7QiLouMBHRTT6PRRqhxMkKYZHpjt27TT75_1h_pPVGCe-80_UEsDBBQAAAAIAAlBb13S',
    'd_y3bQAAAHsAAAAcAAAAd29yZC9fcmVscy9lbmRub3Rlcy54bWwucmVsc02MQQ4CIQxFr0K6d4ou',
    'jDHDzG4OYPQADVYgDoVQYjy-LF3-vPf-vH7zbj7cNBVxcJwsGBZfnkmCg8d9O1xgXeYb79SHoTFV',
    'NSMRdRB7r1dE9ZEz6VQqyyCv0jL1MVvASv5NgfFk7Rnb_wfg8gNQSwMEFAAAAAgACUFvXWPtXtYd',
    'AQAAQwMAABIAAAB3b3JkL2ZvbnRUYWJsZS54bWyd0d1uwiAUB_BXIdwrtZmNaazeLEt2vz0AArVE',
    'Dqfh4NS3H622a-KN3RUQ8v_lfGz3V3DsxwSy6Cu-WmacGa9QW3-s-PfXx2LDGUXptXToTcVvhvh-',
    't72UNfpILKU9laAq3sTYlkKQagxIWmJrfPqsMYCM6RmOAmQ4nduFQmhltAfrbLyJPMsK_mDCKwrW',
    'tVXmHdUZjI99XgTjkoieGtvSoF1e0S4YdBtQGaLUMbi7B9L6kVm9PUFgVUDCOi5TM4-KeirFV1l_',
    'A_cHrOcB-RNQKHOdZ2wehkjJqWP1PKcYHasnzv-KmQCko25mKfkwV9FlZZSNpGYqmnlFrUfuBt2M',
    'QJWfR49BHlyS0tZZWhzrYXafXHew-zLY0AIXu19QSwMEFAAAAAgACUFvXdJ3_LdtAAAAewAAAB0A',
    'AAB3b3JkL19yZWxzL2ZvbnRUYWJsZS54bWwucmVsc02MQQ4CIQxFr0K6d4oujDHDzG4OYPQADVYg',
    'DoVQYjy-LF3-vPf-vH7zbj7cNBVxcJwsGBZfnkmCg8d9O1xgXeYb79SHoTFVNSMRdRB7r1dE9ZEz',
    '6VQqyyCv0jL1MVvASv5NgfFk7Rnb_wfg8gNQSwMEFAAAAAgACUFvXdRtP2z5BQAAyh8AABUAAAB3',
    'b3JkL3RoZW1lL3RoZW1lMS54bWztWU1v20YQ_SsE742-JcuIEtj6iJvYiRErKXIcUStyrSWX2F3a',
    '0a1ITr0UKJAWPTRAbz0URQM0QINe-mMMJGjTH9EhKUu70jKxE7sIUMuAzV2-mX2cmZ19pq7ffBwy',
    '54gISXnUcSvXyq5DIo-PaeR33AfDwWcbriMVRGNgPCIdd0ake_PGddhUAQmJg9aR3ISOGygVb5ZK',
    '0sNpkNd4TCK8N-EiBIVD4ZfGAo7Ra8hK1XK5WQqBRq4TQYhO700m1CPOMHXpLpz3Gf6KlEwnPCYO',
    'vGxF3SLDjqeV9I-cyS4TzhGwjovrjPnxkDxWrsNAKrzRccvZxy3duF5aGDFVYKvZDbLP3G5uMJ5W',
    'MzvhjxaG9Xqj3txa-K_m_tdx_Va_2W8u_GUA8Dx80orFZ6varc-xGii_tPjutXq1ioHX_NfW8FuN',
    '9MfA15b4-hp-MOguY6iB8svGGr6x3d7umf4bS3xzDd8qb_XqLQOfgQJGo-kautxo1rqnT7uATDjb',
    'scLbjfqgVZ3Dl6iSVl25faSKai2EQy4GCMiSC4pGjprFZAIe4rrA6EhQZ5f6ARZeDBGXOF2ulgfl',
    'Gv5Of-rZVZZR2CSgWedTnlybSvk40hM0Vh33Nnp1NcjrV69Onrw8efL7ydOnJ09-na-9brcDka_b',
    'vf3pm3-ef-n8_duPb599a8dLHf_ml6_e_PHnu9wrg9Z3L968fPH6-6__-vmZBb4lYKTDhzQk0rlL',
    'jp37PMQHtCxARuJ8FsMAqG6xFfkSIkhtLOi-Cgz03RkwsOC2iRnHhwLbhQ14Kzk0CB8EIlHUArwT',
    'hAZwj3O2zYX1me6ka-lRSCLfvrhIdNx9gCPb2t2VLPeTGOue2lx2A2LQ3GeYcvBJRJST3uNTQixm',
    'jyg14rpHPcElnyjnEXW2gVpDMqQjZTfaoSHmZWYjiPk2YrP30NnmzOa-R45MJO4NYDaXhBlhvAWJ',
    'gtDKGEKmI3dBBTaSBzPhGQGXCjPtE8ad_phIabO5J2YG3TvYZuxp32Oz0EQKRac25C5wriN7fNoN',
    'IIytnGkU6NjP5RRLFJx9rqwkuLlD0jHmAaLCdD-kRJ1vbz_ANmQvkPROImxbgnBzP87YBIjN-ZYI',
    'jRa7Jai1OrYT3yjtXUIYHMOYEOfB5zY8j7md9O0Au8oOscXmNpi1mo4jIlErpeLGklgqjZI9ID4v',
    '4LM3W2k8M4hCEEWe707NkunjURda65V5U6OVUpFuWjuJezKEM3ndD8Aoq3Qs7fU6E9F59xjaHH6A',
    'DTm3DTb2M8dmCIzYC2YIqDJs7RZNErtJup0ys8RqNzE37TINpRXRE9LovQpoRfs0Lk_7oMJ4_cPz',
    'S9M7F690iprJqr4pwq2qmi4XY_rpi5oeJNE-wXPkStNcaZr_o6Yp2s9XSuZKyVwpmf9MySzFS0l_',
    '0ZN5CQvf-kwoYwdqxsiuzGSPxL0_HuBkNsiMFi-Z4gAv58sZOF9Adu0Irr6gKjgIIMZllEjyRXw5',
    '9-5LJ-YStZNb6D7TXkm4x8f5bKVy-moTDUAt51F7nc6jUlP5bLO1fIe3cJ-NfKkTaGROz05CW8wk',
    'UbOQaNXORqJSvigWbQuLjcq7WJS0rOD55ED6TrxRzxlhxWFVjzvuBJgkcx-nSb6MhBfF1Hz6quUp',
    '2_ULS7hBQqs6k4RWjQEeI6vTF5zydtue8aqVRmvjslJeWu8ULDJHzjFuv1oDXXkQox_8Bwovwxh9',
    'yrRvAfOjjuupebA_pM_EQqoeyCCHZbfyGIRUEeEwGmLZ66lg0ZJbpdoqf7rk2uVPL3Kl1SSTyYR4',
    'qmBmOcR7uRPr3Y8EpwOeIOmDYHzsjFgi7gMGqtGqpAEcU6kW0RxToRX4MoorXSuv-Cyaxjcwy60K',
    'LA5gfsDovT2HZ9cLStqzZGxXn6xkC-PIH1zEOfx-o5XmWXCetAq72aUe-xqxmp1Yw9r22hvldx8Y',
    'H382aNQ27NRqdmpFx8gFSgRtuWZB3KqFCb2Ag2G1eEua4MxGa99489EhboAeytiEKZm_M3uMurx7',
    '-l3loilkpjf-BVBLAwQUAAAACAAJQW9doNBOGm8CAABSDAAAEgAAAHdvcmQvbnVtYmVyaW5nLnht',
    'bM2XS27bMBCGryJw71By5AeEKEHbIIWLvoCmB6Al2ibCF0hKis_QRXfttmfrSTqULPlRILBlBPDG',
    'tDgz3_wUOUP75u5Z8KCkxjIlUxRdhSigMlM5k8sUfX98GExRYB2ROeFK0hStqUV3tzdVIgsxpwbc',
    'ApEls6VUhsw5OFRRHFTRKKh0FKMA6NImlc5StHJOJxjbbEUFsVeCZUZZtXBXmRJYLRYso7hSJsfD',
    'MArrb9qojFoLOd4RWRLb4sT_NKWpBONCGUEcPJolFsQ8FXoAdE0cmzPO3BrY4bjFqBQVRiYbxKAT',
    '5EOSRtBmaCPMMXmbkHuVFYJKV2fEhnLQoKRdMb1dRl8aGFctpHxpEaXg2y2I4vP24N6QCoYt8Bj5',
    'eRMkeKP8ZWIUHrEjHtFFHCNhP2erRBAmt4l7vZqdlxuNTgMMDwF6ed7mvDeq0FsaO482k08dyxf9',
    'CazNJu8uzZ4n5tuKaIp8yyFz6wzJ3OdCBHtPsxxaF_JtJzEUupXxk013erNw1Lw1lDylKKwpouCO',
    'faQl5Y9rTQFUEg4K13PD8k_exr0NYe_LSw4ODAYfDV8dFCFUckl9Qu9RZ2shURMFrfFBdJPzgnPq',
    'Ot4jfe5Mf3__7OY_ZO0sp4uNu_5q_MBkDjY_naLJsNaxInJZt-jrceh98cYZ16xD6dFrSP9xqvQo',
    'jntoH76C9l9_TtU-jMY9tF9fxJEZTqc9tMcXcWZAag_to4s4M_F1n1odX8SZGYV9anVyGdonfWp1',
    'ehHax_FxtYr37r-NqqD-bC7Dg_tylh8sAihf4Gc_3Hl054brlrxj20bhvbD6WfrkeOffwO0_UEsD',
    'BBQAAAAIAAlBb13Ii2NfrQEAACgJAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbMVWy07DMBD8lShX',
    '1LjlgBBqy4HHETiUD3DtTWqIH7I3pf171klbKdCUQhtxibyenZ2xd6NkfLvSZbIEH5Q1k3SUDdME',
    'jLBSmWKSvs4eB9fp7XQ8WzsICaWaMEkXiO6GsSAWoHnIrANDSG695kihL5jj4p0XwC6HwysmrEEw',
    'OMBYI52O7yHnVYnJXbMfS09SpWO-M0WaPKxou7ETY3aQ8eagTak3fs35iTLXrsWI8WFGofIWI8aH',
    'GWFZXNA9tli018nizpVKcKREtjTySx8Gmx5kHso6JyyUC98ECA1HKXwlxviPzmyeKwHSikoTJbPz',
    'vAqUDfKRirRErESsr-2ZJtQrCafofFgvnbcCQqDh1mW2QzRXprmZF-7xiWuqzWI626VsjtuLj4Dr',
    'EsJ-Aw12kvx2EIT1MCBhBx7VHj0y-EJoYDHxnAcWVUCrj5OuU88pDnGaJMij5Kl0r502lZ6Dp_X-',
    'Zu_gXk3k1qKx2DVxO7hXE9STAx62aL-vHSDSquvF26A9t4IK8XkJXa3YwOc0gfTV7tCroeY56vXc',
    'C-AS_H4TDfbf-pdbfVb_-kw_AVBLAwQUAAAACAAJQW9dNqTQcaYMAADRowAAEQAAAHdvcmQvZG9j',
    'dW1lbnQueG1s7V1tb9vIEf4rCwEtkg8R9WZZVs855Bzn7DaXBLGv_XA4CDRFWWwoUSXpt6AfTqmA',
    'OGkKFGgcn5JrrrYb5C5GgMSX9Kh_w5_S3VkuuRIpm5JtWY4XNiRyyZ1d7swzMzs7S332-XpNR6uq',
    'aWlGfTqRTqYSSK0rRlmrL08nvl68caWQQJYt18uybtTV6cSGaiU-v_rZWrFsKCs1tW6jmlKcX64b',
    'pryk4-tr6RxaS0-gtUY6l0CYeN0qrjWU6UTVthtFSbKUqlqTrWRNU0zDMip2UjFqklGpaIoqrRlm',
    'Wcqk0ik4apiGoloW7smMXF-VLUauFqZmNNQ6vlgxzJps41NzWarJ5r2VxhVMvSHb2pKma_YGpp3K',
    'MzLGdGLFrBc9Elf8DpEqRdoh74vVMOO0S6tc90YHWpRMVcd9MOpWVWsEjzEsNXyxyoisHvYQqzU9',
    'YEE6dzweXDflNfwVEIzT_TKtVNNpzw-nmE7F4Agh4deI04XuNllParJWDxoeami4wU1PDEYg00ug',
    'sXw85nxpGiuNgJp2PGrz9Xs-LYL5AWh5TOYfzTpeZxaqcsNHoLIej5gnd4ReTlKqsmmr6wGN9MBE',
    'JqQpqRAmlBmCEH7ATDpMKjswqbxEehUiFFOWewjhXoUoxRTqXkoRD5cfjlImTGlyOErZMKXCcJRC',
    '4oQVyb0hSGkBxuRatjwwhUmpZpRVPRsow3ReUWPCg2Gt4IFVUoLnIXS0mP1hdPI-HY3vz3Cd4QhY',
    'ZbtcHYhKhulmidSVbbkqW1We4mDqDOOVkduo4TEijs-SUd4g3w34uGOSr3uq2rilrtsSObEasoK5',
    'hNaKcsVWsdOQw04Vrqdis4SbhxNdI4o1k08loMqfFVy2KuvTCQWbedUkpZJPnX54xzeMum0R2pai',
    'YT2_OIcWZOx7rdTvLPyBUFasiMLqtboVuhlaXqKfMxZ81407pmFU6GPcZ33Keb207s9YvWUKrajL',
    '8MBwya5eWZyDJ9bKGjulD-Q9hE0YAuOEB6FhqpZqrqqJq27nO9d56zpN13njOgeuswcH-NNxnRdw',
    'te06v7qdR3DbPrmng29-5TrvXOcx3PbUdR6wG97A53PX2QWae3AbvuE9FP4AFd_A6Y7r_Nd1tl3n',
    'e9f54HaeoNtXbs0uIiD6Hsi1SQ88Es-gwk-u8z-g-zP0FV_9CCQ-up1NlEespMmepOt-lJnIT5ER',
    'sem4UHYPJlbY2gq5iiVXZPgPQAxeE_4Srh6USgtff_H70q1rX82WSugSPl28e-3Wda_g8jF5k-9i',
    'TTp3OHN0tWKPF2uymTBrWNnJsmaL4QN_PuTAixHWAYT6sNt0nV_I_R4cHwGKKZZ3oPoW3PlPOG6j',
    'S6R25yHTKA-g0gEoAF4Z4JKf0bUc4jRJC-TkAMg2yTFpkXavp7ct-PRA73ZapAo5-A4uvQJltQk9',
    'aEdLlL2ke1_eMC3pf8LDaG808DCV12UypniaU8jieavk3fAFtkh4wg5nRoOxgPjKugriYOgGFkF5',
    'xTbIqXUfo4pWJnI2yP1Lhm0btUFqmNpydaAmNCylZXVu8Cp_jF9F6h42qXu8vzS1Mjlcxt8zhk4H',
    'PFPIeK11FU_kCpmAIqtpU1KepCty3V5o6JrN-DWnyrhhrxaDg0I_2VkU04M-2EpMnmfy5I89fCEG',
    '1yemyN9gfI9s5XDORzQj9TyXVS3jyxVNx_VnC7OzNyYieEptma7KJhuZr2QzGJUQblJdQ9B7OZ1J',
    '9TxwPwLs6fpQkPyeSAFXeWsRYbx5A5Hh7UPuXBjvbITxzp6u8fZdqbCRiDAAkaYiQglLARqPxiRT',
    'AAKTApMCk7uex-TN2z5CydOQy-ZP5t4FGCZV9liVNhx3MFz741MK7Gw_a3v69jUSmSeO5cg6x8by',
    'xYDliKdSrNmKrFtqgkE0ovSsAUsnNw5MR_Ac5QEg7mEPDJGEWETkIVTBB0_PwGQKmAmYfcIwg1gg',
    'nJJyah1fu85_4KBFIfgSW9EkC3--A__VoZUQ1MKUt1AGXSqgfq1EBRyELRUgFyA_hWgyFz3kvV0W',
    'GSSn_qrDB_CRH9PFCWFdBfAE8E5qGeevqGcdR9hAAUUBxdOB4j7YtDcQdn0PmHwM5u4RHL8HK7fF',
    '1tF-YLPK3tV56u5iQ_lTst-iuDCIAoUChWEUlkrz2NDdnF9YFIZOQExA7FQMXctbmyAWrAO2a5MZ',
    'N2y0fiEh0z4BGGHJBMwEzGJassXZazNzs3dLCzNzt2_fFPZMAE0A7VTsGQ2dfA9W6gWbi_mrfW2Y',
    '1rVZxmNvomRkZiNKp1K_EcZOYFBgMBYG05cRrO99gMDIS7fzJHprA8lfA4h1_gaQxLj7EXKan8DN',
    'EGkhhU-h1jbDL1lz6E1-PiLh-UcKZGjxCeoaWgRNQAo0vR_CO0enxwvBOXnByRDBecZ0cxtyq-jc',
    '5AVbPX7JUiFpAvtDBMKzz4JykLVOxcmTCbpBpietfR-Of4WrW2wHDKS7E4E8AHF9AeLVRr_9y4ph',
    '_w6o7MH_tjc9Ijc9ZZOh18zAPOcigEGePbo0X0c3sTSgNc2uokV13b5MCSPWexpG5HrDdSJqGF5B',
    'E7tCUM9AULOXaZLCDucmdM2aWeLDHvBvk-qiNugiKtZNuPU5p9Ng7xTPc04fomSjXPGJPCekSat0',
    'g0YHjpn0ddUqG8o6Ynjw8ywOWZP15h7ki27ciL8jqNAtVudvR1A-Qnbyp-GhUua99o0Z2U-XLqKu',
    'vYBde3T2WGRmy4vDEGGjewHfchsKeVW3c8iqBdkMFgRW4-8Ei4DhEVIQJQNanaZcm5Z9E65MZkLS',
    'YVdl7bpm2aa2tGKr46h_tKiyQTTVyPaf8ULFp268AT3UApH4B1Vn23DeBs-txW1HIFnOvDvFpI96',
    'dd4eBD8VZAdINsOyeSKbTmOINy_dxFFsQXf_xYU64zin_LjFwx3vzGKfwLML_HQz5NWSpl-BA9Hy',
    'c2jE1sxRQYP3EPnZxBZY8CbjHbW0vR4YBMabEDZvdxX2OptHaHVPQvttyOzagYnSuWR-Ajfxd3xr',
    'Uuy4PE87LtmAS2sj2FrJcVds4xLbuC7sNq6XzKzzDgqLE4RVerdC74A-_oC64wW80Tji5R1EtUeG',
    'oFnDUdHm0MRyD3q84_kK4GGNNPV9CF0iItfjrhZEXCdKYXzDnP8mQPBjVNyN0wXR2qJvQPIxQ3T4',
    'PRv-xKBJIzQjiDr6Osif1h26MEamPu-CN4CQ_Tm7LOTUb83sWxFoGrtAU6aIfClznX-z6fY2m7Rj',
    'Tr-Tot4xFXpNTZ_ptwgnfdLhpBZw_zGnr8j0uMirvbYnSz2bAr1Yh-9FtZgcUfny3bNnoJia7PUW',
    'b7teQUTk0Y89vWTEubTrbv1IPLCe_YVxsrq3mRrchdy3TWh_FxYmt4FO02-QRs6oam-jb0qlG_N3',
    'FxYhAlX6VoRyRiWWh7wcz18i8d-Q1Y6vzXoWmom8P4MAjf8qLF_sH7C3bz3g1vN4m_oWSG6BSLVZ',
    'nBS3_EEEcs5TIGdqapI21lU6mU1NjSy843dBRHdEdOfiRnd8Xe95B8fN0WMYFrgSuLrAuOp1eUMu',
    'VRAyYH5Tt2-PcqjfpVEGLge3kiJuKYA5vsBMn4F9E4gYd0SISH7fpT8-x6efTfMzKxAXZGp7hclk',
    'sjekI_Jtz2pHQbRDwXFQsOascvaPYk1GsOaMstSPZE1WsOYMWJOLw5qcmCwJ11BMloa0S2KyJBAh',
    'rNHpTJYyYrI0vtwUk6WxZY2YLI0ta8RkaWxZc0KTJZFrOupc02yRZsc98jY5BuuG_Et6WuyN4RE_',
    'tSPy58LsG8GvVPJM68nT7PoVyV-gEH5TlmTa8e-uHpK3IuntPCW9pbOZqYjiialCKmhH5MKJnB0R',
    '7TpvuXABtAWuBK4uLq6O2KVyXJgxUylgJmAmYBZvMuFPQch8Yh_A6cBGXO-VeN5L_MiusIhpB9nR',
    'Q999tM_9bFWfPWsE7xT1r0f9i3NiQVZg_FPC-LGzV4fwSAUiBCI-YUQM4TwKRIw7IsQaULSHGPYN',
    '98G_e89eJnCkb-jP3fqtJbEt_WkU-RaCZDIpHEABbmHuzigjTziAAhGfFCKi0kmEA3jRESEcwDN3',
    'ALPDO4BBlpGlKjZ9pCosbd9VK6qp1hU1kCy1Iq_odgKZRa08nTDny15SQ78K8Joz7nbPQWwsL9z3',
    'JDQ9lYKgfRUf5wvZAjk2TA0rWTyYhmmbsmazSliEEWAJi2GapsqA5JNMGZoqQ5ESnBPRDG6mvZxO',
    'TKagmYph2Nzp8ooNp0xBabau3lmG47KhkKQADwR3NFupkrQkBi42cBLpQHkDDnCVlRp-iqv_B1BL',
    'AwQUAAAACAAJQW9dk4gBcN0BAADyBQAAEQAAAHdvcmQvc2V0dGluZ3MueG1spZTbbtswDIZfxdB9',
    'YjtYt8GoW2zregA27CLZAzCSbAuRREGSneXtR8dxnG5AkTRXkk3x409S4u39H6OTTvqg0JYsn2cs',
    'kZajULYu2e_V4-wzS0IEK0CjlSXbycDu7263RZAx0qGQEMCGYut4yZoYXZGmgTfSQJgbxT0GrOKc',
    'o0mxqhSX6Ra9SBdZnu13ziOXIRDoG9gOAjvgzP80dNKSsUJvINKnr1MDftO6GdEdRLVWWsUdsbOP',
    'IwZL1npbHBCzo6DepRgEHZbRw58Td3B5QN4aaeM-YuqlJg1oQ6PclMZ7aWRsRkj3VhKd0ezYgvzD',
    'dT148LClZQKeI18MTkYPyt8m5tkZHekRR49zJLyOOSoxoOwU-F2lOSlufnMZYPEvwNXXNefJY-sm',
    'mrqO9mI3R1b_ri9gHZp8mlq4TsyyAUcv0PDipbboYa1JEbUsoaon_bVm_cQRKjgNu6_ANzXVwoq9',
    'W9qbGiXk0kmtCfbde_Th-PvJg6GLojjoE4uQFbQ6rmC9jOiSbdGBLtmnRcb2ZtlJ-8WKX0I8SxA0',
    'HccTFegghzPD1Jl2y2EgjifzG0ZbC4ZSeTWgfqKQvan1F7SwD5mexozkIB_Rxh8wxYzNbPXcs9dK',
    'qPFz8BzH9d1fUEsDBBQAAAAIAAlBb10pyKrMjwQAADAfAAAPAAAAd29yZC9zdHlsZXMueG1s5VlZ',
    'b9s4EP4rgt4THZZP1C1Sp0aC7bZG42KfaYmyiFKklqTipL9-SV12TCk-pBib3aeYM8PhfHMQn5gP',
    'n55ibDxCxhElU9O5tk0DEp8GiKyn5s_l_GpkGlwAEgBMCZyaz5Cbnz5-2Ey4eMaQG7E_uV8TysAK',
    'S-3G8YyN0zcN6ZXwSexPzUiIZGJZ3I9gDPg1TSCRypCyGAi5ZGsrBuxXmlz5NE6AQCuEkXi2XNse',
    'lG7YMV5oGCIf3lI_jSER2X6LQSw9UsIjlPDS2-YYbxvKgoRRH3IuMxHj3F8MEKncOJ7mKEY-o5yG',
    '4lqCKSLKXMntjp39ivHWQf80B27pQKU_oP4tDEGKBVdLtmDFslhlf-aUCG5sJoD7CE3N5Z3xAGSl',
    'UrJ4-MOUcp_XCKMbwjVjS_kjdMEoDbPf_Lc0fQR4avZcs5DM-L4MA7IuZSK6Wt6pA1YoQOVSWllF',
    'vNY-imR_lZ2SAB9lTkEooOyMka18YqSa0x3Yhcek8Ljrw9KylvWw3C2eE7k7kXDXDCSRcpip7oOp',
    '-U11BVaiIN8ppySrAAExLLEVRhnmv-dZH-VxZG70o4QalxfHLJWk5izBUthwnJHtyQ9N0YIhyuTk',
    'lDbjcVEWGKM7FASQ5IYkQgH8K4LkJ4dBJhIrnOdW_rgnQRVk8ARUKHJebLM0nEGM_wS5NU2aTTEM',
    'RY3WsUe5fkWFoHHzfobW0SsOrJfBWBWI5pTXV3eJBNbzm0vzQIFM03dSV2gCn8TrDVBN4nZa-gN9',
    'WnLZzhycBOEOAnVb601ZKAynSyQ-xZSVtu6Xofe5bx59IbSE6DZCdC8M0a2pottFFXuNEHtvBtGZ',
    'e7fDkQbRq4HodQDRa4TodQkRZQs049YrNW0Jpd8IpX-BhmwZ_KAx-MEFWu3c4B8Eo2SthV6IO4x7',
    'lfvK-ufcYL8iLhaVZj9mpTW26kOxH8Mr6sOYgUSxYC0Av5CfmzWddPTKm_Ig6djNeBO1k5x7l84d',
    'M9qe1_cGNwq9kIwazpRO8gf5heHuX3DOSL_gnFa9-RmtMKKZ_FlL9gtlhxkfmvUpPpkJfZ_pFEJQ',
    'vwV9qIn2aFLa1BOOvU_xT0WpswiF8nwG8YYoZZNnfFyxacWh2kLX2YWCfj6zuBj0gdcWus46FPTz',
    'GcfFoI-1b9pToessRUE_n6FcDLrjjtpi10mOwn4-wbkc9kHri25Yi334DrCPW990o1rso38_dtdt',
    'fdWNa7GP3wH2_rF3nR9J8L709PLDRuoYRuSX_mVTaeqSUDwJVlRcPZseelarwVr3wWP3B71ZwaDS',
    'UqielPP3pcNMsx7pnFJBqIA_YAgZJL7-hBUWFgarTLqCfrjqRSYeIRM3GK2r03gqy8B9hhLRhmeX',
    '6JeyYZuBC6U91POqJ0r5rtuZTHv7PDR1_-6TtVctfqTqXyggFbT2q2fnacaueZqxu-inCvp-VksD',
    'Q1kY2-wc3U5Nie6s2d4yPV9I8Pq0wdzgvzhsBfbaWSthnzxqO07_Z5O2j3w_pYW-kznbLd17GLOv',
    'sjTf0ngF9bSoqhkk111qtLbhl7_4x38AUEsBAhQAFAAAAAgACUFvXdSZQLkQAQAAIgUAABwAAAAA',
    'AAAAAAAAAAAAAAAAAHdvcmQvX3JlbHMvZG9jdW1lbnQueG1sLnJlbHNQSwECFAAUAAAACAAJQW9d',
    '67SvbzcBAACDAgAAEQAAAAAAAAAAAAAAAABKAQAAZG9jUHJvcHMvY29yZS54bWxQSwECFAAUAAAA',
    'CAAJQW9dH6OSluYAAADOAgAACwAAAAAAAAAAAAAAAACwAgAAX3JlbHMvLnJlbHNQSwECFAAUAAAA',
    'CAAJQW9d0nf8t20AAAB7AAAAGwAAAAAAAAAAAAAAAAC_AwAAd29yZC9fcmVscy9oZWFkZXIxLnht',
    'bC5yZWxzUEsBAhQAFAAAAAgACUFvXdJ3_LdtAAAAewAAABsAAAAAAAAAAAAAAAAAZQQAAHdvcmQv',
    'X3JlbHMvaGVhZGVyMi54bWwucmVsc1BLAQIUABQAAAAIAAlBb137Xv2ySQIAAJELAAAQAAAAAAAA',
    'AAAAAAAAAAsFAAB3b3JkL2hlYWRlcjEueG1sUEsBAhQAFAAAAAgACUFvXScA3pD2AQAAewgAABAA',
    'AAAAAAAAAAAAAAAAggcAAHdvcmQvaGVhZGVyMi54bWxQSwECFAAUAAAACAAJQW9dWHnbIpIAAADk',
    'AAAAEwAAAAAAAAAAAAAAAACmCQAAZG9jUHJvcHMvY3VzdG9tLnhtbFBLAQIUABQAAAAIAAlBb13i',
    '_J3akwAAAOYAAAAQAAAAAAAAAAAAAAAAAGkKAABkb2NQcm9wcy9hcHAueG1sUEsBAhQAFAAAAAgA',
    'CUFvXZyJyZHOAQAArQYAABIAAAAAAAAAAAAAAAAAKgsAAHdvcmQvZm9vdG5vdGVzLnhtbFBLAQIU',
    'ABQAAAAIAAlBb13Sd_y3bQAAAHsAAAAdAAAAAAAAAAAAAAAAACgNAAB3b3JkL19yZWxzL2Zvb3Ru',
    'b3Rlcy54bWwucmVsc1BLAQIUABQAAAAIAAlBb10_So6NwQEAAJIGAAARAAAAAAAAAAAAAAAAANAN',
    'AAB3b3JkL2VuZG5vdGVzLnhtbFBLAQIUABQAAAAIAAlBb13Sd_y3bQAAAHsAAAAcAAAAAAAAAAAA',
    'AAAAAMAPAAB3b3JkL19yZWxzL2VuZG5vdGVzLnhtbC5yZWxzUEsBAhQAFAAAAAgACUFvXWPtXtYd',
    'AQAAQwMAABIAAAAAAAAAAAAAAAAAZxAAAHdvcmQvZm9udFRhYmxlLnhtbFBLAQIUABQAAAAIAAlB',
    'b13Sd_y3bQAAAHsAAAAdAAAAAAAAAAAAAAAAALQRAAB3b3JkL19yZWxzL2ZvbnRUYWJsZS54bWwu',
    'cmVsc1BLAQIUABQAAAAIAAlBb13UbT9s-QUAAMofAAAVAAAAAAAAAAAAAAAAAFwSAAB3b3JkL3Ro',
    'ZW1lL3RoZW1lMS54bWxQSwECFAAUAAAACAAJQW9doNBOGm8CAABSDAAAEgAAAAAAAAAAAAAAAACI',
    'GAAAd29yZC9udW1iZXJpbmcueG1sUEsBAhQAFAAAAAgACUFvXciLY1-tAQAAKAkAABMAAAAAAAAA',
    'AAAAAAAAJxsAAFtDb250ZW50X1R5cGVzXS54bWxQSwECFAAUAAAACAAJQW9dNqTQcaYMAADRowAA',
    'EQAAAAAAAAAAAAAAAAAFHQAAd29yZC9kb2N1bWVudC54bWxQSwECFAAUAAAACAAJQW9dk4gBcN0B',
    'AADyBQAAEQAAAAAAAAAAAAAAAADaKQAAd29yZC9zZXR0aW5ncy54bWxQSwECFAAUAAAACAAJQW9d',
    'KciqzI8EAAAwHwAADwAAAAAAAAAAAAAAAADmKwAAd29yZC9zdHlsZXMueG1sUEsFBgAAAAAVABUA',
    'bQUAAKIwAAAAAA=='
  ].join('');
  function onUploadCategoryChange() {
    onUploadStrandChange();
    const slots = STATE.preCheckSlots || {};
    Object.keys(slots).forEach(k => {
      if (slots[k]) runSlotDocxPreCheck(k, true);
    });
  }

  function onUploadSubjectChange() {
    const subCode = document.getElementById('upSubjectCode').value;
    const rows = STATE.blueprint.filter(r => r.subjectCode === subCode);
    const strandMap = new Map();
    rows.forEach(r => {
      if (!strandMap.has(r.strandNo)) strandMap.set(r.strandNo, r.strandName);
    });
    const strandSel = document.getElementById('upStrandNo');
    strandSel.innerHTML = Array.from(strandMap.entries()).map(([no, name]) =>
      `<option value="${escHtml(no)}">สาระที่ ${escHtml(no)} ${escHtml(name)}</option>`
    ).join('');
    onUploadStrandChange();
  }

  function onUploadStrandChange() {
    const subCode = document.getElementById('upSubjectCode').value;
    const strandNo = document.getElementById('upStrandNo').value;
    const rows = STATE.blueprint.filter(r => r.subjectCode === subCode && String(r.strandNo) === String(strandNo));
    const stdSet = Array.from(new Set(rows.map(r => r.standardCode)));
    const roundSel = document.getElementById('upExamRound');
    const rKey = (roundSel && roundSel.value === 'POST') ? 'POST' : 'PRE';
    const customExamItems = (STATE.examStructure || []).filter(k => k.subjectCode === subCode && k.round === rKey);

    const subSel = document.getElementById('upSubStandard');
    const prevVal = subSel.value;
    let html = '<option value="ALL">ครบทั้งสาระ (ทำรวมเป็นชุดเดียวของสาระนี้)</option>';
    if (stdSet.length > 1) {
      html += '<optgroup label="แบ่งตามมาตรฐานย่อย">';
      stdSet.forEach(sd => {
        const stdExam = getExamBlueprintItemsForScope({
          subjectCode: subCode,
          strandNo,
          subStandard: sd,
          examScope: 'BY_STRAND',
          examItems: customExamItems
        });
        const rng = formatLockedRangeSummary_(stdExam);
        html += `<option value="${escHtml(sd)}">มาตรฐาน ${escHtml(sd)}${rng !== '-' ? ' (' + escHtml(rng) + ')' : ''}</option>`;
      });
      html += '</optgroup>';
    }
    if (rows.length > 1) {
      html += '<optgroup label="แบ่งรายตัวชี้วัด (กรณีครูช่วยกันทำหลายคน)">';
      rows.forEach(r => {
        const normInd = String(r.indicatorCode || '').replace(/\s+/g, '');
        const exactItems = getExamBlueprintItemsForScope({
          subjectCode: subCode,
          strandNo,
          subStandard: 'ALL',
          examScope: 'BY_STRAND',
          examItems: customExamItems
        }).filter(it => String(it.indicatorCode || '').replace(/\s+/g, '') === normInd);
        const rngTag = exactItems.length ? ` [ข้อสอบ ${formatLockedRangeSummary_(exactItems)}]` : '';
        html += `<option value="${escHtml(r.indicatorCode)}">เฉพาะตัวชี้วัด ${escHtml(r.indicatorCode)}${escHtml(rngTag)}</option>`;
      });
      html += '</optgroup>';
    }
    subSel.innerHTML = html;
    if (Array.from(subSel.options).some(o => o.value === prevVal)) subSel.value = prevVal;

    const docCatEl = document.getElementById('upDocCategory');
    const scopeEl = document.getElementById('upExamScope');
    const isExam = docCatEl && docCatEl.value === 'PREPOST_EXAM';
    const isWholeExam = isExam && scopeEl && scopeEl.value === 'WHOLE_SUBJECT';
    const inds = getExpectedUploadIndicators();
    const scopedItems = getExamBlueprintItemsForScope({
      subjectCode: subCode,
      strandNo: isWholeExam ? 'ALL' : strandNo,
      subStandard: isWholeExam ? 'ALL' : subSel.value,
      examScope: isWholeExam ? 'WHOLE_SUBJECT' : 'BY_STRAND',
      examItems: customExamItems
    });
    const lockedRangeText = formatLockedRangeSummary_(scopedItems);
    const lockedExamHtml = `
      <div class="mb-2 rounded-lg px-2.5 py-1.5 border text-xs font-bold flex flex-wrap items-center gap-2" style="background: rgba(16,185,129,0.12); border-color: rgba(16,185,129,0.35); color: var(--gw-ink);">
        <span>🔒 ช่วงเลขข้อสอบคู่ขนาน Pre/Post ตามผัง สทศ. ของขอบเขตนี้:</span>
        <span class="px-2 py-0.5 rounded bg-emerald-600 text-white">${escHtml(lockedRangeText)}</span>
        <span class="text-[11px] font-normal opacity-85">(${scopedItems.length} ข้อ | เวลาแอดมินกดรวมเล่มจะเรียงเข้าข้อ 1..N อัตโนมัติ)</span>
      </div>
    `;
    document.getElementById('expectedIndicatorsBox').innerHTML = `
      ${lockedExamHtml}
      <div class="font-bold">${isWholeExam ? `ตัวชี้วัดในผังข้อสอบชุดนี้ (${inds.length} ตัวชี้วัด — เฉพาะไฟล์ฉบับครูต้องมีผัง/เฉลย, ฉบับนักเรียนห้ามใส่รหัสตัวชี้วัด):` : `รหัสตัวชี้วัดที่รับผิดชอบในขอบเขตนี้ (${inds.length} ตัวชี้วัด):`}</div>
      <div class="pt-1">${inds.map(i => `<span class="inline-block rounded-lg px-2 py-0.5 mr-1 mb-1 font-bold border" style="background: var(--gw-input-bg); border-color: var(--gw-line);">${escHtml(i)}</span>`).join('')}</div>
    `;
  }

  function getExpectedUploadIndicatorsForCategory_(docCategoryOverride, examScopeOverride) {
    const subCode = document.getElementById('upSubjectCode').value;
    const strandNo = document.getElementById('upStrandNo').value;
    const chosenStd = (document.getElementById('upSubStandard') && document.getElementById('upSubStandard').value) || 'ALL';
    const docCatEl = document.getElementById('upDocCategory');
    const scopeEl = document.getElementById('upExamScope');
    const docCategory = String(docCategoryOverride || (docCatEl && docCatEl.value) || 'TUTORING_STRAND').toUpperCase();
    const examScope = String(examScopeOverride || (scopeEl && scopeEl.value) || 'BY_STRAND').toUpperCase();

    if (docCategory === 'PREPOST_EXAM') {
      const roundSel = document.getElementById('upExamRound');
      const rKey = (roundSel && roundSel.value === 'POST') ? 'POST' : 'PRE';
      const customExamItems = (STATE.examStructure || []).filter(k => k.subjectCode === subCode && k.round === rKey);
      const isWhole = examScope === 'WHOLE_SUBJECT';
      const scopedItems = getExamBlueprintItemsForScope({
        subjectCode: subCode,
        strandNo: isWhole ? 'ALL' : strandNo,
        subStandard: isWhole ? 'ALL' : chosenStd,
        examScope: isWhole ? 'WHOLE_SUBJECT' : 'BY_STRAND',
        examItems: customExamItems
      });
      const uniqueExamInds = Array.from(new Set(scopedItems.map(it => it.indicatorCode).filter(Boolean)));
      if (uniqueExamInds.length > 0) return uniqueExamInds;
    }

    return STATE.blueprint
      .filter(r => r.subjectCode === subCode && String(r.strandNo) === String(strandNo) && (chosenStd === 'ALL' || r.standardCode === chosenStd || r.indicatorCode === chosenStd))
      .map(r => r.indicatorCode);
  }

  function getExpectedUploadIndicators() {
    return getExpectedUploadIndicatorsForCategory_(null, null);
  }

  function uint8ToBase64_(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  async function buildTemplateDocxUint8_({ docCategory, targetAudience, examRound, examScope }) {
    const subCode = document.getElementById('upSubjectCode').value;
    const strandSel = document.getElementById('upStrandNo');
    const strandNo = strandSel.value;
    const strandText = strandSel.options[strandSel.selectedIndex] ? strandSel.options[strandSel.selectedIndex].textContent : `สาระที่ ${strandNo}`;
    const subName = SUBJECT_NAMES[subCode] || subCode;
    const subStandard = (document.getElementById('upSubStandard') && document.getElementById('upSubStandard').value) || 'ALL';
    const inds = getExpectedUploadIndicatorsForCategory_(docCategory, examScope);
    const indicatorDetails = STATE.blueprint.filter(r => String(r.subjectCode) === String(subCode) && inds.includes(r.indicatorCode));
    const roundKey = examRound === 'POST' ? 'POST' : 'PRE';
    const examItems = (STATE.examStructure || []).filter(k => k.subjectCode === subCode && k.round === roundKey);

    const binStr = atob(REPORT_DOCX_SKELETON_B64.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

    const zip = await JSZip.loadAsync(bytes);
    const xml = buildManuscriptTemplateDocumentXml({
      subjectCode: subCode,
      subjectName: subName,
      strandNo,
      strandName: strandText,
      subStandard: subStandard === 'ALL' ? 'ครบทั้งสาระ' : subStandard,
      expectedIndicators: inds,
      indicatorDetails,
      docCategory,
      targetAudience: String(targetAudience || 'STUDENT').toUpperCase(),
      examRound,
      examScope,
      examItems
    });
    zip.file('word/document.xml', xml);
    return zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE'
    });
  }

  async function downloadSpecificTemplateEdition(docCategory, targetAudience = 'STUDENT') {
    const catEl = document.getElementById('upDocCategory');
    const hasPendingFiles = (STATE.preCheckSlots && (STATE.preCheckSlots.STUDENT || STATE.preCheckSlots.TEACHER));
    if (catEl && !hasPendingFiles && catEl.value !== docCategory) {
      catEl.value = docCategory;
      onUploadCategoryChange();
    }
    return downloadLockedStrandDocxTemplate(targetAudience, docCategory);
  }

  async function downloadLockedStrandDocxTemplate(targetAudience = 'STUDENT', docCategoryOverride = '') {
    try {
      if (typeof JSZip === 'undefined') throw new Error('JSZip ยังไม่พร้อมทำงาน');
      const subCode = document.getElementById('upSubjectCode').value;
      const strandNo = document.getElementById('upStrandNo').value;
      const subName = SUBJECT_NAMES[subCode] || subCode;
      const docCategory = String(docCategoryOverride || (document.getElementById('upDocCategory') && document.getElementById('upDocCategory').value) || 'TUTORING_STRAND').toUpperCase();
      const examRound = (document.getElementById('upExamRound') && document.getElementById('upExamRound').value) || 'PRE';
      const examScope = (document.getElementById('upExamScope') && document.getElementById('upExamScope').value) || 'BY_STRAND';
      const subStandard = (document.getElementById('upSubStandard') && document.getElementById('upSubStandard').value) || 'ALL';
      const audience = String(targetAudience || 'STUDENT').toUpperCase();

      const u8 = await buildTemplateDocxUint8_({ docCategory, targetAudience: audience, examRound, examScope });
      const outBlob = new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const subSlug = subStandard === 'ALL' ? `สาระที่${strandNo}` : `สาระที่${strandNo}_${subStandard.replace(/\s+/g, '').replace(/[/.]/g, '-')}`;
      let editionNoSlug = '03_ฉบับที่3_เอกสารยกระดับ_ฉบับนักเรียน';
      if (docCategory === 'PREPOST_EXAM' && audience === 'STUDENT') editionNoSlug = `01_ฉบับที่1_ข้อสอบ_${examRound}_ฉบับนักเรียน`;
      else if (docCategory === 'PREPOST_EXAM' && audience === 'TEACHER') editionNoSlug = `02_ฉบับที่2_ข้อสอบ_${examRound}_ฉบับครู_มีเฉลย`;
      else if (docCategory !== 'PREPOST_EXAM' && audience === 'TEACHER') editionNoSlug = '04_ฉบับที่4_เอกสารยกระดับ_ฉบับครู_มีเฉลย';

      const scopeSlug = (docCategory === 'PREPOST_EXAM' && examScope === 'WHOLE_SUBJECT') ? 'ครบทั้งวิชา' : subSlug;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(outBlob);
      a.download = `${editionNoSlug}_${subName}_${scopeSlug}_2569.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      showToast(`ดาวน์โหลด "${editionNoSlug.replace(/^\d+_/, '')}" เรียบร้อยแล้วครับ!`, 'success');
    } catch (err) {
      showToast('ดาวน์โหลดแม่แบบไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  async function downloadAll4StrandTemplatesZip() {
    return withButtonBusy('btnDownload4PackZip', 'กำลังสร้างชุด 4 ฉบับ (.zip)...', async () => {
      try {
        if (typeof JSZip === 'undefined') throw new Error('JSZip ยังไม่พร้อมทำงาน');
        const subCode = document.getElementById('upSubjectCode').value;
        const strandNo = document.getElementById('upStrandNo').value;
        const subName = SUBJECT_NAMES[subCode] || subCode;
        const examRound = (document.getElementById('upExamRound') && document.getElementById('upExamRound').value) || 'PRE';
        const examScope = (document.getElementById('upExamScope') && document.getElementById('upExamScope').value) || 'BY_STRAND';
        const subStandard = (document.getElementById('upSubStandard') && document.getElementById('upSubStandard').value) || 'ALL';
        const subSlug = subStandard === 'ALL' ? `สาระที่${strandNo}` : `สาระที่${strandNo}_${subStandard.replace(/\s+/g, '').replace(/[/.]/g, '-')}`;
        const examScopeSlug = examScope === 'WHOLE_SUBJECT' ? 'ครบทั้งวิชา' : subSlug;

        const packZip = new JSZip();
        const [f1, f2, f3, f4] = await Promise.all([
          buildTemplateDocxUint8_({ docCategory: 'PREPOST_EXAM', targetAudience: 'STUDENT', examRound, examScope }),
          buildTemplateDocxUint8_({ docCategory: 'PREPOST_EXAM', targetAudience: 'TEACHER', examRound, examScope }),
          buildTemplateDocxUint8_({ docCategory: 'TUTORING_STRAND', targetAudience: 'STUDENT', examRound, examScope: 'BY_STRAND' }),
          buildTemplateDocxUint8_({ docCategory: 'TUTORING_STRAND', targetAudience: 'TEACHER', examRound, examScope: 'BY_STRAND' })
        ]);

        packZip.file(`01_ฉบับที่1_ข้อสอบ_${examRound}_ฉบับนักเรียน_${subName}_${examScopeSlug}_2569.docx`, f1);
        packZip.file(`02_ฉบับที่2_ข้อสอบ_${examRound}_ฉบับครู_มีเฉลย_${subName}_${examScopeSlug}_2569.docx`, f2);
        packZip.file(`03_ฉบับที่3_เอกสารยกระดับ_ฉบับนักเรียน_${subName}_${subSlug}_2569.docx`, f3);
        packZip.file(`04_ฉบับที่4_เอกสารยกระดับ_ฉบับครู_มีเฉลย_${subName}_${subSlug}_2569.docx`, f4);
        packZip.file(
          '00_อ่านก่อนทำ_วิธีจัดทำและส่งคืนทั้ง4ฉบับ.txt',
          [
            `ชุดแม่แบบมาตรฐานครบ 4 ฉบับ — โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET) ปีการศึกษา 2569`,
            `รายวิชา: ${subName} (${subCode}) | สาระที่ ${strandNo} | ขอบเขต: ${subStandard === 'ALL' ? 'ครบทั้งสาระ' : subStandard}`,
            ``,
            `ไฟล์ในชุดนี้ประกอบด้วย 4 ฉบับมาตรฐาน (ตั้งค่า A4 ฟอนต์ TH SarabunPSK 16pt ล็อกตาราง 8306 DXA เรียบร้อยแล้ว):`,
            `1. ฉบับที่ 1: ข้อสอบคู่ขนาน (${examRound}) ฉบับนักเรียน — ล็อกเลขข้อตามผัง สทศ. ห้ามใส่คำตอบ/เฉลย/รหัสตัวชี้วัด`,
            `2. ฉบับที่ 2: ข้อสอบคู่ขนาน (${examRound}) ฉบับครู — มีตารางสรุปเฉลย รหัสตัวชี้วัด และวิธีคิดละเอียด (ใช้ตรวจ IOC 2 หน้าจอคู่ขนาน)`,
            `3. ฉบับที่ 3: เอกสารยกระดับตามสาระฯ ฉบับนักเรียน — วนรายตัวชี้วัด: (1) สรุปความรู้/รูปภาพ/อินโฟกราฟิก + (2) แบบฝึกย่อย 2–5 ข้อ พร้อมตัวเลือก (ห้ามมีเฉลย)`,
            `4. ฉบับที่ 4: เอกสารยกระดับตามสาระฯ ฉบับครู — วนรายตัวชี้วัด: (1) สรุปความรู้/รูปภาพ/อินโฟกราฟิก + (2) แบบฝึกย่อย 2–5 ข้อ พร้อมตัวเลือกและเฉลยละเอียดรายข้อเพื่อให้ครูผู้สอนนำไปติวต่อได้ (ระบบดึงเข้าคลังฝึกออนไลน์อัตโนมัติ)`,
            ``,
            `กรณีใน 1 สาระมีครูช่วยกันทำหลายคน เลือกทำได้ 2 วิธี:`,
            `- วิธีที่ 1 (ทำรวมเป็นชุดเดียวของสาระ): แบ่งข้อ/แบ่งตัวชี้วัดกันพิมพ์ แล้วนำมารวมในไฟล์ 4 ฉบับของสาระนี้ ส่งครั้งเดียว`,
            `- วิธีที่ 2 (ต่างคนต่างส่งแยกตามมาตรฐาน/ตัวชี้วัด): ก่อนกดโหลดแม่แบบและก่อนอัปโหลด ให้แต่ละท่านเลือกช่อง "แบ่งงานในสาระ" เป็นมาตรฐานหรือตัวชี้วัดที่ตนรับผิดชอบ ระบบจะล็อกเลขข้อเฉพาะส่วนนั้นให้ และเมื่อแอดมินกดรวมเล่ม ระบบจะเรียงต่อกันให้อัตโนมัติ!`
          ].join('\r\n')
        );

        const zipBlob = await packZip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(zipBlob);
        a.download = `ชุดแม่แบบครบ4ฉบับ_${subName}_${subSlug}_2569.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        showToast(`ดาวน์โหลดชุดแม่แบบครบทั้ง 4 ฉบับ (.zip) สำหรับ ${subName} (${subSlug}) สำเร็จ!`, 'success');
      } catch (err) {
        showToast('สร้างไฟล์ .zip ไม่สำเร็จ: ' + err.message, 'error');
      }
    });
  }

  const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

  const UPLOAD_SLOT_KEYS = [
    'TUTORING_STRAND__STUDENT',
    'TUTORING_STRAND__TEACHER',
    'PREPOST_EXAM__STUDENT',
    'PREPOST_EXAM__TEACHER'
  ];

  function parseUploadSlotKey_(slotKey) {
    const parts = String(slotKey || '').split('__');
    const docCategory = parts[0] === 'PREPOST_EXAM' ? 'PREPOST_EXAM' : 'TUTORING_STRAND';
    const edition = parts[1] === 'TEACHER' ? 'TEACHER' : 'STUDENT';
    return { docCategory, edition };
  }

  function detectFileStrandFromDocx_(fileName, documentXml, subjectCode) {
    const fn = normalizeThaiDigits(String(fileName || ''));
    const plain = normalizeThaiDigits(extractPlainTextFromDocxXml(documentXml || '').slice(0, 1500));
    const subRows = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(subjectCode));
    const validStrands = new Set(subRows.map(r => String(r.strandNo)));

    const fnM = /สาระ(?:ที่)?\s*(\d+)/i.exec(fn);
    if (fnM && validStrands.has(fnM[1])) return fnM[1];

    const bodyM = /สาระที่\s*(\d+)\b/i.exec(plain);
    if (bodyM && validStrands.has(bodyM[1])) return bodyM[1];

    return '';
  }

  function switchUploadStrandTo(strandNo) {
    const sel = document.getElementById('upStrandNo');
    if (!sel) return;
    sel.value = String(strandNo);
    onUploadStrandChange();
    const slots = STATE.preCheckSlots || {};
    Object.keys(slots).forEach(k => {
      if (slots[k]) runSlotDocxPreCheck(k, true);
    });
    showToast(`ปรับขอบเขตด้านบนเป็น "สาระที่ ${strandNo}" ให้ตรงกับไฟล์เรียบร้อยครับ!`, 'success');
  }

  function detectSlotMismatchWarning_(fileName, documentXml, expectedCat, expectedAud) {
    const plain = extractPlainTextFromDocxXml(documentXml || '');
    const fn = String(fileName || '');
    const looksExam = /ฉบับที่\s*[12]|ข้อสอบคู่ขนาน|ตารางสรุปเฉลย|ผังข้อสอบ|PREPOST|Pre_ONET|Post_ONET|ข้อสอบ_/i.test(fn + ' ' + plain.slice(0, 1200));
    const looksTutoring = /ฉบับที่\s*[34]|เอกสารยกระดับ|แบบฝึกย่อยตัวชี้วัด|1\.\s*สรุปความรู้ตัวชี้วัด/i.test(fn + ' ' + plain.slice(0, 1200));
    if (expectedCat === 'TUTORING_STRAND' && looksExam && !looksTutoring) {
      return 'ไฟล์นี้ดูเหมือนเป็น "ข้อสอบคู่ขนาน Pre-Post (ฉบับที่ 1/2)" กรุณาย้ายไปแนบใน ชุดที่ 2 (ด้านล่าง) ครับ';
    }
    if (expectedCat === 'PREPOST_EXAM' && looksTutoring && !looksExam) {
      return 'ไฟล์นี้ดูเหมือนเป็น "เอกสารยกระดับตามสาระฯ (ฉบับที่ 3/4)" กรุณาย้ายไปแนบใน ชุดที่ 1 (ด้านบน) ครับ';
    }
    const looksTeacher = /ฉบับที่\s*[24]|ฉบับครู|ลับเฉพาะครู|สำหรับครูผู้สอน/i.test(fn + ' ' + plain.slice(0, 600));
    const looksStudent = /ฉบับที่\s*[13]|ฉบับนักเรียน/i.test(fn + ' ' + plain.slice(0, 600));
    if (expectedAud === 'STUDENT' && looksTeacher && !looksStudent) {
      return 'ไฟล์นี้ดูเหมือนเป็น "ฉบับครู" ไม่ควรใส่ในช่องฉบับนักเรียนครับ';
    }
    if (expectedAud === 'TEACHER' && looksStudent && !looksTeacher) {
      return 'ไฟล์นี้ดูเหมือนเป็น "ฉบับนักเรียน" กรุณาตรวจว่าแนบถูกช่อง (ฉบับครู) หรือไม่ครับ';
    }
    return '';
  }

  async function onSlotPdfSelected(slotKey) {
    const inp = document.getElementById('upPdfFile_' + slotKey);
    const lbl = document.getElementById('pdfStatus_' + slotKey);
    if (!STATE.companionPdfSlots) STATE.companionPdfSlots = {};
    if (!inp || !inp.files || !inp.files.length) {
      STATE.companionPdfSlots[slotKey] = null;
      if (lbl) lbl.textContent = '';
      return;
    }
    const f = inp.files[0];
    if (!/\.pdf$/i.test(f.name)) {
      showToast('ช่องนี้รองรับเฉพาะไฟล์ .pdf ล็อกหน้าเท่านั้นครับ', 'error');
      inp.value = '';
      STATE.companionPdfSlots[slotKey] = null;
      if (lbl) lbl.textContent = '';
      return;
    }
    if (f.size > MAX_UPLOAD_BYTES) {
      showToast('ขนาดไฟล์ PDF เกิน 25 MB กรุณาย่อขนาดไฟล์ก่อนแนบครับ', 'error');
      inp.value = '';
      STATE.companionPdfSlots[slotKey] = null;
      if (lbl) lbl.textContent = '';
      return;
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    STATE.companionPdfSlots[slotKey] = { fileBase64: uint8ToBase64_(bytes), fileName: f.name };
    if (lbl) {
      lbl.innerHTML = `<span class="font-bold" style="color: var(--gw-accent);">✓ แนบ PDF แล้ว: ${escHtml(f.name)}</span>`;
    }
  }

  function loadImageFromBlobClient_(blob) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(blob);
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  }

  async function optimizeDocxImagesInBrowser_(arrayBuffer) {
    const origBytes = arrayBuffer.byteLength || 0;
    if (origBytes < 2.2 * 1024 * 1024 || typeof JSZip === 'undefined' || typeof document === 'undefined') {
      return { arrayBuffer, compressedCount: 0, origBytes, newBytes: origBytes };
    }
    try {
      const zip = await JSZip.loadAsync(arrayBuffer);
      const minImgThreshold = origBytes > 8 * 1024 * 1024 ? 120 * 1024 : 260 * 1024;
      const MAX_DIM = 1550; // ~268 DPI across full 14.65 cm A4 printable width
      const mediaNames = Object.keys(zip.files).filter((n) => /^word\/media\/.+\.(png|jpe?g)$/i.test(n) && !zip.files[n].dir);
      if (!mediaNames.length) {
        return { arrayBuffer, compressedCount: 0, origBytes, newBytes: origBytes };
      }

      let compressedCount = 0;
      const renameTargetMap = new Map(); // oldMediaFileName -> newMediaFileName

      for (const mediaPath of mediaNames) {
        try {
          const imgBytes = await zip.file(mediaPath).async('uint8array');
          if (imgBytes.byteLength < minImgThreshold) continue;

          const isPng = /\.png$/i.test(mediaPath);
          const mimeIn = isPng ? 'image/png' : 'image/jpeg';
          const srcBlob = new Blob([imgBytes], { type: mimeIn });
          const bmp = await loadImageFromBlobClient_(srcBlob);
          const srcW = Number(bmp.width || bmp.naturalWidth || 0);
          const srcH = Number(bmp.height || bmp.naturalHeight || 0);
          if (!srcW || !srcH) continue;

          const scale = Math.min(1, MAX_DIM / Math.max(srcW, srcH));
          const dstW = Math.max(1, Math.round(srcW * scale));
          const dstH = Math.max(1, Math.round(srcH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = dstW;
          canvas.height = dstH;
          const ctx = canvas.getContext('2d', { willReadFrequently: isPng });
          if (!ctx) continue;
          ctx.drawImage(bmp, 0, 0, dstW, dstH);
          if (bmp && typeof bmp.close === 'function') bmp.close();

          let hasAlpha = false;
          if (isPng) {
            const imgData = ctx.getImageData(0, 0, dstW, dstH).data;
            const step = Math.max(4, Math.floor((imgData.length / 4) / 4000) * 4);
            for (let p = 3; p < imgData.length; p += step) {
              if (imgData[p] < 250) {
                hasAlpha = true;
                break;
              }
            }
          }

          const outMime = (isPng && hasAlpha) ? 'image/png' : 'image/jpeg';
          const outQuality = outMime === 'image/jpeg' ? 0.84 : undefined;
          const outBlob = await new Promise((res) => canvas.toBlob(res, outMime, outQuality));
          if (!outBlob) continue;
          const outImgBytes = new Uint8Array(await outBlob.arrayBuffer());

          if (outImgBytes.byteLength >= imgBytes.byteLength * 0.88) continue;

          if (isPng && outMime === 'image/jpeg') {
            const oldBase = mediaPath.split('/').pop();
            const newBase = oldBase.replace(/\.png$/i, '_opt.jpg');
            const newMediaPath = `word/media/${newBase}`;
            zip.remove(mediaPath);
            zip.file(newMediaPath, outImgBytes);
            renameTargetMap.set(oldBase, newBase);
          } else {
            zip.file(mediaPath, outImgBytes);
          }
          compressedCount += 1;
        } catch (_imgErr) {
          // Skip un-decodable image formats gracefully
        }
      }

      if (compressedCount === 0) {
        return { arrayBuffer, compressedCount: 0, origBytes, newBytes: origBytes };
      }

      if (renameTargetMap.size > 0) {
        const relFiles = Object.keys(zip.files).filter((n) => /^word\/_rels\/.+\.rels$/i.test(n) && !zip.files[n].dir);
        for (const rf of relFiles) {
          let rXml = await zip.file(rf).async('string');
          let changed = false;
          renameTargetMap.forEach((newBase, oldBase) => {
            const escOld = oldBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`(Target\\s*=\\s*"[^"]*?media\\/)${escOld}(")`, 'gi');
            if (re.test(rXml)) {
              rXml = rXml.replace(re, `$1${newBase}$2`);
              changed = true;
            }
          });
          if (changed) zip.file(rf, rXml);
        }
        if (zip.file('[Content_Types].xml')) {
          let ctXml = await zip.file('[Content_Types].xml').async('string');
          if (!/Extension\s*=\s*"jpg"/i.test(ctXml)) {
            ctXml = ctXml.replace('</Types>', '<Default ContentType="image/jpeg" Extension="jpg"/></Types>');
            zip.file('[Content_Types].xml', ctXml);
          }
        }
      }

      const newBuf = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      if (newBuf.byteLength < origBytes) {
        return { arrayBuffer: newBuf, compressedCount, origBytes, newBytes: newBuf.byteLength };
      }
      return { arrayBuffer, compressedCount: 0, origBytes, newBytes: origBytes };
    } catch (_err) {
      return { arrayBuffer, compressedCount: 0, origBytes, newBytes: origBytes };
    }
  }

  function triggerSmartAutoUploadPicker() {
    const inp = document.getElementById('upSmartAutoDocxInput');
    if (inp) inp.click();
  }

  function triggerPbQuickImportDocxPicker() {
    const inp = document.getElementById('pbQuickImportDocxInput');
    if (inp) inp.click();
  }

  function clearSinglePendingDocx() {
    STATE.pendingSingleUpload = null;
    STATE.preCheckSlots = {
      TUTORING_STRAND__STUDENT: null,
      TUTORING_STRAND__TEACHER: null,
      PREPOST_EXAM__STUDENT: null,
      PREPOST_EXAM__TEACHER: null
    };
    const inp = document.getElementById('upSmartAutoDocxInput');
    if (inp) inp.value = '';
    const card = document.getElementById('singleFilePreCheckCard');
    if (card) {
      card.classList.add('hidden');
      card.innerHTML = '';
    }
    const syncBox = document.getElementById('autoSyncPracticeToggleBox');
    if (syncBox) syncBox.classList.add('hidden');
    const lblPick = document.getElementById('lblSmartAutoUploadPick');
    if (lblPick) lblPick.textContent = 'เลือกไฟล์ Word (.docx) ที่ทำเสร็จแล้ว (ทีละ 1 ไฟล์)';
    const btn = document.getElementById('btnUploadManuscript');
    if (btn) {
      btn.disabled = true;
      btn.classList.add('opacity-60');
      btn.innerHTML = '<i data-lucide="cloud-upload" aria-hidden="true" class="w-4 h-4"></i><span>กรุณาเลือกไฟล์ .docx ด้านบนเพื่อให้ระบบรีเช็กก่อนส่ง</span>';
    }
    refreshIcons();
  }

  function overrideSingleUploadEdition(edNo) {
    if (!STATE.pendingSingleUpload) return;
    STATE.pendingSingleUpload.manualEditionNo = Number(edNo) || 0;
    evaluateAndRenderSinglePendingDocx_();
  }

  function overrideSingleUploadRound(roundVal) {
    if (!STATE.pendingSingleUpload) return;
    STATE.pendingSingleUpload.manualExamRound = String(roundVal || 'PRE').toUpperCase();
    evaluateAndRenderSinglePendingDocx_();
  }

  function overrideSingleUploadStrand(strandVal) {
    if (!STATE.pendingSingleUpload) return;
    STATE.pendingSingleUpload.manualStrandNo = String(strandVal || '1');
    STATE.pendingSingleUpload.manualSubStandard = '';
    evaluateAndRenderSinglePendingDocx_();
  }

  function overrideSingleUploadSubStd(subStdVal) {
    if (!STATE.pendingSingleUpload) return;
    STATE.pendingSingleUpload.manualSubStandard = String(subStdVal || '');
    evaluateAndRenderSinglePendingDocx_();
  }

  async function handleSmartAutoDocxFiles(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files.length) return;
    const file = inputEl.files[0];
    inputEl.value = '';

    if (!file.name.toLowerCase().endsWith('.docx')) {
      showToast('รองรับเฉพาะไฟล์ Word (.docx) เท่านั้นครับ', 'error');
      return;
    }
    if (file.size > 85 * 1024 * 1024) {
      showToast('ไฟล์ต้นฉบับใหญ่เกิน 85 MB กรุณากด Compress Pictures (220 ppi) ใน Word ก่อนเลือกครับ', 'error');
      return;
    }

    const card = document.getElementById('singleFilePreCheckCard');
    if (card) {
      card.className = 'gw-alert-warn rounded-xl border p-3.5 text-xs space-y-1.5';
      card.innerHTML = `<div class="font-bold">⏳ กำลังเปิดตรวจเนื้อหาไฟล์ "${escHtml(file.name)}" (${(file.size / 1024).toFixed(0)} KB) แยกฉบับ ตัวชี้วัด และตรวจหาข้อผิดพลาดให้อัตโนมัติ...</div>`;
      card.classList.remove('hidden');
    }

    try {
      const rawBuffer = await file.arrayBuffer();
      const optRes = await optimizeDocxImagesInBrowser_(rawBuffer);
      const arrayBuffer = optRes.arrayBuffer;
      if (arrayBuffer.byteLength > MAX_UPLOAD_BYTES) {
        showToast('หลังบีบอัดรูปภาพแล้วไฟล์ยังเกิน 25 MB กรุณาย่อรูปใน Word ก่อนส่งครับ', 'error');
        clearSinglePendingDocx();
        return;
      }

      const bytes = new Uint8Array(arrayBuffer);
      const base64Data = uint8ToBase64_(bytes);
      const xmls = await extractDocxXmlInBrowser(arrayBuffer);

      STATE.pendingSingleUpload = {
        fileObj: file,
        fileName: file.name,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileBase64: base64Data,
        documentXml: xmls.documentXml || '',
        stylesXml: xmls.stylesXml || '',
        origBytes: optRes.origBytes,
        newBytes: arrayBuffer.byteLength,
        compressedCount: optRes.compressedCount,
        manualEditionNo: 0,
        manualExamRound: '',
        manualStrandNo: '',
        manualSubStandard: ''
      };

      evaluateAndRenderSinglePendingDocx_();
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      clearSinglePendingDocx();
      showToast('ไม่สามารถอ่านโครงสร้างไฟล์ .docx ได้: ' + (err.message || String(err)), 'error');
    }
  }

  function evaluateAndRenderSinglePendingDocx_() {
    const p = STATE.pendingSingleUpload;
    if (!p) {
      clearSinglePendingDocx();
      return null;
    }

    const upSubEl = document.getElementById('upSubjectCode');
    const upStrandEl = document.getElementById('upStrandNo');
    const upRoundEl = document.getElementById('upExamRound');
    const curSubCode = (upSubEl && upSubEl.value) || '61';
    const curStrandVal = String((upStrandEl && upStrandEl.value) || '1');
    const curRoundVal = String((upRoundEl && upRoundEl.value) || 'PRE').toUpperCase();

    const cls = classifyCommitteeDocxEdition(p.fileName, p.documentXml, {
      docCategory: 'TUTORING_STRAND',
      targetAudience: 'STUDENT',
      examRound: curRoundVal,
      subjectCode: curSubCode,
      blueprintRows: STATE.blueprint || []
    });

    const canSwitchSub = !STATE.currentTeacher || !STATE.currentTeacher.subjectCode || STATE.currentTeacher.subjectCode === 'ALL' || (STATE.currentTeacher.role || '').includes('SUPER_ADMIN') || STATE.currentTeacher.subjectCode === cls.detectedSubjectCode;
    const effectiveSubjectCode = (cls.detectedSubjectCode && canSwitchSub) ? cls.detectedSubjectCode : curSubCode;
    if (upSubEl && upSubEl.value !== effectiveSubjectCode && Array.from(upSubEl.options).some(o => o.value === effectiveSubjectCode)) {
      upSubEl.value = effectiveSubjectCode;
      onUploadSubjectChange();
    }

    const edMap = {
      1: { docCategory: 'PREPOST_EXAM', edition: 'STUDENT', title: 'ฉบับที่ 1: ข้อสอบ Pre/Post — ฉบับนักเรียน' },
      2: { docCategory: 'PREPOST_EXAM', edition: 'TEACHER', title: 'ฉบับที่ 2: ข้อสอบ Pre/Post — ฉบับครู (มีเฉลย)' },
      3: { docCategory: 'TUTORING_STRAND', edition: 'STUDENT', title: 'ฉบับที่ 3: เอกสารยกระดับฯ — ฉบับนักเรียน' },
      4: { docCategory: 'TUTORING_STRAND', edition: 'TEACHER', title: 'ฉบับที่ 4: ข้อสอบ/เอกสารยกระดับฯ — ฉบับครู (มีเฉลย)'.replace('ข้อสอบ/', '') }
    };
    const chosenEdNo = p.manualEditionNo || cls.editionNo || 3;
    const chosenEd = edMap[chosenEdNo] || edMap[3];
    const finalDocCategory = chosenEd.docCategory;
    const finalEdition = chosenEd.edition;
    const finalEditionTitle = chosenEd.title;
    const finalExamRound = finalDocCategory === 'PREPOST_EXAM'
      ? (p.manualExamRound || cls.examRound || curRoundVal || 'PRE')
      : '';

    const bpRowsForSub = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(effectiveSubjectCode));
    const initStrandHint = p.manualStrandNo || cls.detectedStrandNo || curStrandVal || '1';
    const scopeInf = inferPartScopeFromXml_(
      {
        fileName: p.fileName,
        strandNo: initStrandHint,
        subStandard: p.manualSubStandard || 'ALL',
        bodyXml: p.documentXml
      },
      effectiveSubjectCode,
      finalDocCategory,
      bpRowsForSub
    );

    const isBlankTemplate = !Boolean(scopeInf && scopeInf.hasRealContent);
    const effectiveStrandNo = p.manualStrandNo || (scopeInf && scopeInf.strandNo) || cls.detectedStrandNo || curStrandVal || '1';
    const strandBpRows = bpRowsForSub.filter(r => String(r.strandNo) === String(effectiveStrandNo));
    const strandNameObj = strandBpRows[0];
    const strandDisplayLabel = effectiveStrandNo === 'ทั้งวิชา'
      ? 'ครบชุดทั้งรายวิชา'
      : `สาระที่ ${effectiveStrandNo}${strandNameObj && strandNameObj.strandName ? ' (' + strandNameObj.strandName + ')' : ''}`;

    let effectiveSubStandard = 'ALL';
    let scopeDisplayHtml = '';
    let validationExpectedInds = [];

    if (finalDocCategory === 'TUTORING_STRAND') {
      const coveredInds = (scopeInf && Array.isArray(scopeInf.coveredIndicators)) ? scopeInf.coveredIndicators : [];
      if (p.manualSubStandard) {
        effectiveSubStandard = p.manualSubStandard;
      } else if (coveredInds.length > 0) {
        effectiveSubStandard = (strandBpRows.length > 0 && coveredInds.length >= strandBpRows.length)
          ? 'ALL'
          : coveredInds.join(', ');
      } else {
        effectiveSubStandard = 'ALL';
      }

      if (coveredInds.length > 0) {
        validationExpectedInds = coveredInds;
        const modeNote = (strandBpRows.length > 0 && coveredInds.length < strandBpRows.length)
          ? `ส่งแยกตัวชี้วัด (${coveredInds.length} ตัวชี้วัด)`
          : `ครบทั้งสาระ (${coveredInds.length} ตัวชี้วัด)`;
        scopeDisplayHtml = `<span class="font-bold" style="color: var(--gw-accent);">${escHtml(coveredInds.join(', '))}</span> <span class="opacity-80">• ${escHtml(modeNote)}</span>`;
      } else if (isBlankTemplate) {
        scopeDisplayHtml = '<span class="gw-text-danger font-bold">ยังไม่พบเนื้อหาสรุปหรือแบบฝึกหัดที่พิมพ์แล้ว (ไฟล์แม่แบบว่างเปล่า)</span>';
      } else {
        const manualLbl = effectiveSubStandard === 'ALL' ? 'ครบทั้งสาระ' : effectiveSubStandard;
        scopeDisplayHtml = `<span class="font-bold">${escHtml(manualLbl)}</span> <span class="gw-text-warn">(ไม่พบรหัสตัวชี้วัดพิมพ์ในไฟล์ — ตรวจเลือกด้านล่างได้)</span>`;
      }
    } else {
      const authoredNos = (scopeInf && Array.isArray(scopeInf.authoredItemNos)) ? scopeInf.authoredItemNos : [];
      const authoredInds = (scopeInf && Array.isArray(scopeInf.authoredIndicators)) ? scopeInf.authoredIndicators : [];
      if (effectiveStrandNo === 'ทั้งวิชา') {
        effectiveSubStandard = 'ครบทั้งรายวิชาตามผัง 2569';
      } else if (p.manualSubStandard) {
        effectiveSubStandard = p.manualSubStandard;
      } else if (authoredInds.length === 1) {
        effectiveSubStandard = authoredInds[0];
      } else if (authoredNos.length > 0) {
        effectiveSubStandard = scopeInf.scopeSummary || 'ALL';
      } else {
        effectiveSubStandard = 'ALL';
      }
      validationExpectedInds = finalEdition === 'STUDENT' ? [] : authoredInds;

      if (authoredNos.length > 0) {
        const indSuffix = authoredInds.length > 0 ? ` • ตัวชี้วัด: ${authoredInds.join(', ')}` : '';
        scopeDisplayHtml = `<span class="font-bold" style="color: var(--gw-accent);">พบโจทย์จริง ${authoredNos.length} ข้อ (${escHtml(scopeInf.scopeSummary || ('ข้อ ' + authoredNos.join(', ')))}${escHtml(indSuffix)})</span>`;
      } else if (isBlankTemplate) {
        scopeDisplayHtml = '<span class="gw-text-danger font-bold">0 ข้อ — ยังไม่ได้พิมพ์โจทย์ข้อสอบเลย (ไฟล์แม่แบบว่างเปล่า)</span>';
      } else {
        scopeDisplayHtml = '<span class="font-bold">พบเนื้อหาข้อสอบแบบอิสระ</span>';
      }
    }

    const check = validateDocxXmlContent(p.documentXml, p.stylesXml, validationExpectedInds, {
      docCategory: finalDocCategory,
      targetAudience: finalEdition
    });
    const plainBodyNorm = normalizeThaiDigits(extractPlainTextFromDocxXml(p.documentXml || ''));
    const hasAnswerLeak = (finalEdition === 'STUDENT') && Boolean(check.hasAnswerLeak || cls.hasAnswerKeyContent);
    const blockReasons = [];
    const warnReasons = [];

    if (isBlankTemplate) {
      blockReasons.push(
        finalDocCategory === 'PREPOST_EXAM'
          ? 'ตรวจพบว่าเป็น "ไฟล์แม่แบบข้อสอบว่างเปล่า" (ยังไม่ได้พิมพ์โจทย์ข้อสอบเลยแม้แต่ข้อเดียว) ระบบไม่อนุญาตให้ส่งไฟล์ว่างเปล่า กรุณาเลือกไฟล์ที่พิมพ์โจทย์เสร็จแล้วครับ'
          : 'ตรวจพบว่าเป็น "ไฟล์แม่แบบเอกสารว่างเปล่า" (ยังไม่ได้พิมพ์เนื้อหาสรุปความรู้หรือแบบฝึกย่อยเลย) ระบบไม่อนุญาตให้ส่งไฟล์ว่างเปล่า กรุณาเลือกไฟล์ที่ทำเสร็จแล้วครับ'
      );
    }
    if (hasAnswerLeak) {
      const leakDetail = (check.answerLeakSnippets && check.answerLeakSnippets.length)
        ? ` (${check.answerLeakSnippets.slice(0, 2).join(' | ')})`
        : '';
      blockReasons.push(`พบคำว่า "เฉลย" หรือคำตอบของครูหลุดอยู่ในไฟล์ฉบับนักเรียน${leakDetail} — กรุณาลบเฉลยออกก่อนส่ง (หรือหากไฟล์นี้คือฉบับครู กดปุ่มสลับเป็นฉบับครูด้านล่างได้ทันทีครับ)`);
    }

    if (!isBlankTemplate && finalEdition === 'TEACHER' && !cls.hasAnswerKeyContent && !/เฉลย/.test(plainBodyNorm)) {
      warnReasons.push('ไฟล์นี้ถูกจัดเป็น "ฉบับครู" แต่ยังไม่พบคำว่า "เฉลย" ในเนื้อหา — กรุณาตรวจดูว่าเผลอหยิบไฟล์นักเรียนมาหรือไม่ครับ');
    }
    if (!isBlankTemplate && finalDocCategory === 'TUTORING_STRAND' && (!scopeInf.coveredIndicators || scopeInf.coveredIndicators.length === 0)) {
      warnReasons.push('ไม่พบรหัสตัวชี้วัด (เช่น ท 1.1 ป.6/2) พิมพ์ไว้ในเนื้อหา — กรุณาตรวจเลือกสาระและตัวชี้วัดในช่องด้านล่างให้ตรงกับไฟล์นี้ก่อนกดส่งครับ');
    }
    if (check.otherFonts && check.otherFonts.length > 0) {
      warnReasons.push(`พบฟอนต์อื่นปนอยู่ (${check.otherFonts.join(', ')}) — แนะนำใช้ TH SarabunPSK เป็นหลัก`);
    }
    if (check.layoutWarnings && check.layoutWarnings.length > 0) {
      warnReasons.push(`${check.layoutWarnings.join(' ; ')} (ระบบรวมเล่มจะช่วยล็อกรูปเป็น In Line with Text ให้อัตโนมัติ)`);
    }

    let singleExamAudit = null;
    let tutMathAudit = null;
    if (!isBlankTemplate && finalDocCategory === 'PREPOST_EXAM') {
      singleExamAudit = auditExamAnswerKeyAndSolutions([{
        fileName: p.fileName,
        teacherName: (STATE.currentTeacher && STATE.currentTeacher.fullName) || 'ครูผู้จัดทำ',
        schoolId: (STATE.currentTeacher && STATE.currentTeacher.schoolId) || '',
        targetAudience: finalEdition,
        documentXml: p.documentXml
      }], {
        subjectCode: effectiveSubjectCode,
        examRound: finalExamRound,
        singleFileMode: true
      });
      if (singleExamAudit.errorCount > 0) {
        warnReasons.push(`ตรวจพบข้อผิดพลาดด้านกติกาคำตอบ สทศ. / สมการคำนวณ / เฉลยไม่ตรงกัน จำนวน ${singleExamAudit.errorCount} ข้อ — กรุณาตรวจแก้ตามรายการรายข้อด้านล่างก่อนกดส่ง`);
      } else if (singleExamAudit.warnCount > 0) {
        warnReasons.push(`มีข้อสังเกตจากการรีเช็กข้อสอบ/ตารางสรุปเฉลย จำนวน ${singleExamAudit.warnCount} ข้อ — ดูรายละเอียดรายข้อด้านล่าง`);
      }
    } else if (!isBlankTemplate && finalDocCategory === 'TUTORING_STRAND' && finalEdition === 'TEACHER') {
      tutMathAudit = auditTutoringDocxSolutions(p.documentXml);
      if (tutMathAudit.mismatchedEquations.length > 0) {
        warnReasons.push(`พบสมการคำนวณในวิธีคิดไม่ตรงจำนวน ${tutMathAudit.mismatchedEquations.length} จุด — กรุณาตรวจทานตัวเลขด้านล่าง`);
      }
    }

    const canSubmit = blockReasons.length === 0;
    const isCleanPass = canSubmit && warnReasons.length === 0;

    let practicePreviewCount = 0;
    if (finalDocCategory === 'TUTORING_STRAND' && canSubmit) {
      const previewExt = extractPracticeItemsFromTutoringDocxXml({
        studentDocXml: finalEdition === 'STUDENT' ? p.documentXml : '',
        teacherDocXml: finalEdition === 'TEACHER' ? p.documentXml : '',
        subjectCode: effectiveSubjectCode,
        strandNo: String(effectiveStrandNo),
        subStandard: effectiveSubStandard,
        expectedIndicators: validationExpectedInds.length ? validationExpectedInds : strandBpRows.map(r => r.indicatorCode)
      });
      practicePreviewCount = (previewExt && previewExt.items) ? previewExt.items.length : 0;
    }

    const summaryParts = [
      finalDocCategory === 'PREPOST_EXAM' ? `ข้อสอบ ${finalExamRound}` : 'เอกสารยกระดับฯ',
      finalEdition === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู',
      check.hasSarabunFont && check.otherFonts.length === 0 ? 'TH SarabunPSK' : `พบฟอนต์อื่น (${check.otherFonts.join(', ') || 'ไม่ระบุ'})`,
      effectiveSubStandard === 'ALL' ? `สาระที่ ${effectiveStrandNo} (ครบสาระ)` : `ขอบเขต: ${effectiveSubStandard}`,
      canSubmit ? (warnReasons.length === 0 ? 'รีเช็กผ่านครบถ้วน' : `ผ่านแบบมีข้อสังเกต (${warnReasons.length})`) : 'บล็อกห้ามส่ง'
    ];

    p.slotKey = `${finalDocCategory}__${finalEdition}`;
    p.editionNo = chosenEdNo;
    p.editionTitle = finalEditionTitle;
    p.effectiveDocCategory = finalDocCategory;
    p.effectiveEdition = finalEdition;
    p.effectiveExamRound = finalExamRound;
    p.effectiveSubjectCode = effectiveSubjectCode;
    p.effectiveStrandNo = effectiveStrandNo;
    p.effectiveSubStandard = effectiveSubStandard;
    p.validationExpectedInds = validationExpectedInds;
    p.isBlankTemplate = isBlankTemplate;
    p.hasAnswerLeak = hasAnswerLeak;
    p.itemAudit = singleExamAudit;
    p.tutoringMathAudit = tutMathAudit;
    p.canSubmit = canSubmit;
    p.passed = isCleanPass;
    p.summary = summaryParts.join(' | ');

    STATE.preCheckSlots = {
      TUTORING_STRAND__STUDENT: null,
      TUTORING_STRAND__TEACHER: null,
      PREPOST_EXAM__STUDENT: null,
      PREPOST_EXAM__TEACHER: null
    };
    STATE.preCheckSlots[p.slotKey] = p;

    const strandChoices = Array.from(new Set(bpRowsForSub.map(r => String(r.strandNo))));
    const strandOptionsHtml = strandChoices.map(sNo => {
      const sRow = bpRowsForSub.find(r => String(r.strandNo) === sNo);
      const sel = String(effectiveStrandNo) === sNo ? 'selected' : '';
      return `<option value="${escHtml(sNo)}" ${sel}>สาระที่ ${escHtml(sNo)}${sRow && sRow.strandName ? ' ' + escHtml(sRow.strandName) : ''}</option>`;
    }).concat(finalDocCategory === 'PREPOST_EXAM' ? [`<option value="ทั้งวิชา" ${effectiveStrandNo === 'ทั้งวิชา' ? 'selected' : ''}>ครบทั้งรายวิชา</option>`] : []).join('');

    const indOptionsHtml = [`<option value="ALL" ${effectiveSubStandard === 'ALL' ? 'selected' : ''}>ครบทั้งสาระ / ตามที่ตรวจพบอัตโนมัติ</option>`]
      .concat(strandBpRows.map(r => {
        const sel = effectiveSubStandard === r.indicatorCode ? 'selected' : '';
        return `<option value="${escHtml(r.indicatorCode)}" ${sel}>เฉพาะตัวชี้วัด ${escHtml(r.indicatorCode)}</option>`;
      })).join('');

    const finalMb = p.newBytes / (1024 * 1024);
    const origMb = p.origBytes / (1024 * 1024);
    const sizeText = finalMb >= 1 ? `${finalMb.toFixed(2)} MB` : `${Math.max(1, Math.round(p.newBytes / 1024))} KB`;
    const optBadgeHtml = p.compressedCount > 0
      ? ` <span class="font-bold" style="color: var(--gw-accent);">(ย่อรูปอัตโนมัติ ${p.compressedCount} ภาพ จาก ${origMb.toFixed(2)} MB → ${sizeText})</span>`
      : '';

    const edPillsHtml = [
      { no: 1, lbl: '1. ข้อสอบ นร.' },
      { no: 2, lbl: '2. ข้อสอบ ครู+เฉลย' },
      { no: 3, lbl: '3. เอกสารติว นร.' },
      { no: 4, lbl: '4. เอกสารติว ครู+เฉลย' }
    ].map(b => {
      const active = b.no === chosenEdNo;
      return `<button type="button" onclick="overrideSingleUploadEdition(${b.no})" class="px-2 py-1 rounded-lg text-[11px] font-bold border transition ${active ? 'gw-btn-primary !py-1 !px-2.5' : 'gw-btn-soft !py-1 !px-2 opacity-80'}">${escHtml(b.lbl)}</button>`;
    }).join('');

    const roundPillsHtml = finalDocCategory === 'PREPOST_EXAM'
      ? `<div class="flex flex-wrap items-center gap-1.5 pt-1">
          <span class="opacity-75 text-[11px]">รอบข้อสอบ:</span>
          ${['PRE', 'POST'].map(rk => `<button type="button" onclick="overrideSingleUploadRound('${rk}')" class="px-2 py-0.5 rounded-lg text-[11px] font-bold border ${finalExamRound === rk ? 'gw-btn-primary !py-0.5 !px-2' : 'gw-btn-soft !py-0.5 !px-2 opacity-80'}">${rk === 'PRE' ? 'Pre-Test (ก่อนติว)' : 'Post-Test (หลังติว)'}</button>`).join('')}
        </div>`
      : '';

    const card = document.getElementById('singleFilePreCheckCard');
    if (card) {
      card.className = `${!canSubmit ? 'gw-alert-danger' : (isCleanPass ? 'gw-alert-success' : 'gw-alert-warn')} rounded-xl border p-3.5 text-xs space-y-2.5`;
      card.innerHTML = `
        <div class="flex flex-wrap items-start justify-between gap-2 pb-2 border-b" style="border-color: var(--gw-line);">
          <div class="font-bold text-sm">
            ${!canSubmit
              ? '🚨 ตรวจพบข้อผิดพลาดสำคัญ — ระบบล็อกห้ามส่งไฟล์นี้จนกว่าจะแก้ไข!'
              : (isCleanPass
                ? '✅ รีเช็กไฟล์ผ่านครบถ้วน — ตรวจสอบข้อมูลด้านล่างแล้วกดยืนยันส่งได้เลยครับ'
                : '⚠️ รีเช็กไฟล์เสร็จแล้ว — กรุณาตรวจดูข้อสังเกตด้านล่างก่อนกดยืนยันส่งครับ')}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" onclick="previewPendingSingleUploadDocx()" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold" style="color: var(--gw-accent);">👁️ พรีวิวดูหน้ากระดาษ</button>
            <button type="button" onclick="clearSinglePendingDocx()" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold">✕ เปลี่ยน / ยกเลิกไฟล์นี้</button>
          </div>
        </div>

        <div class="space-y-1.5 rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
          <div>📄 <b>ไฟล์ที่เลือก:</b> ${escHtml(p.fileName)} <span class="opacity-75">(${escHtml(sizeText)})</span>${optBadgeHtml}</div>
          <div>🏷️ <b>ระบบจำแนกเป็น:</b> <span class="font-bold" style="color: ${finalEdition === 'TEACHER' ? 'var(--gw-danger-ink)' : 'var(--gw-accent)'};">${escHtml(finalEditionTitle)}${finalExamRound ? ' • รอบ ' + escHtml(finalExamRound) : ''}</span></div>
          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span class="opacity-75 text-[11px]">สลับฉบับ (กรณีตั้งชื่อไฟล์ไม่ชัดเจน):</span>
            ${edPillsHtml}
          </div>
          ${roundPillsHtml}
        </div>

        <div class="space-y-1.5 rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
          <div>📚 <b>รายวิชา &amp; สาระ:</b> <b>${escHtml(SUBJECT_NAMES[effectiveSubjectCode] || effectiveSubjectCode)}</b> • <b>${escHtml(strandDisplayLabel)}</b></div>
          <div>🎯 <b>ตัวชี้วัด / เนื้อหาที่พบจริงในไฟล์นี้:</b> ${scopeDisplayHtml}</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div>
              <label class="block text-[10px] opacity-75 mb-0.5">ปรับสาระ (หากไม่ตรง):</label>
              <select onchange="overrideSingleUploadStrand(this.value)" class="gw-input !py-1 text-xs">${strandOptionsHtml}</select>
            </div>
            <div>
              <label class="block text-[10px] opacity-75 mb-0.5">ยืนยันตัวชี้วัด (กรณีทำแยกตัวชี้วัด):</label>
              <select onchange="overrideSingleUploadSubStd(this.value)" class="gw-input !py-1 text-xs">${indOptionsHtml}</select>
            </div>
          </div>
        </div>

        ${blockReasons.length ? `
          <div class="space-y-1 rounded-xl p-2.5 border border-rose-400 bg-rose-50/80 text-rose-900">
            <div class="font-bold">🚫 สาเหตุที่ระบบห้ามส่งไฟล์นี้:</div>
            ${blockReasons.map(r => `<div>• <b>${escHtml(r)}</b></div>`).join('')}
          </div>
        ` : ''}

        ${warnReasons.length ? `
          <div class="space-y-1 rounded-xl p-2.5 border border-amber-300 bg-amber-50/70 text-amber-950">
            <div class="font-bold">💡 จุดสังเกตให้คุณครูตรวจดูก่อนยืนยันส่ง (ส่งได้หากตรวจสอบแล้วถูกต้อง):</div>
            ${warnReasons.map(w => `<div>• ${escHtml(w)}</div>`).join('')}
          </div>
        ` : ''}

        ${singleExamAudit && singleExamAudit.items && singleExamAudit.items.length > 0 ? `
          <div class="space-y-2 rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: ${singleExamAudit.errorCount > 0 ? 'rgba(225,29,72,0.55)' : 'var(--gw-line-strong)'};">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="font-bold">🧮 ผลการรีเช็กโจทย์ • คำตอบ • วิธีคิดอัตโนมัติ (${singleExamAudit.totalItems} ข้อในไฟล์นี้)</div>
              <div class="flex flex-wrap gap-1 text-[11px] font-bold">
                <span class="px-2 py-0.5 rounded-full gw-badge-success">✓ ผ่าน ${singleExamAudit.passCount}</span>
                ${singleExamAudit.warnCount > 0 ? `<span class="px-2 py-0.5 rounded-full gw-badge-warn">⚠ สังเกต ${singleExamAudit.warnCount}</span>` : ''}
                ${singleExamAudit.errorCount > 0 ? `<span class="px-2 py-0.5 rounded-full gw-badge-danger">✗ ต้องแก้ ${singleExamAudit.errorCount}</span>` : ''}
              </div>
            </div>
            <div class="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
              ${renderExamAuditItemsListHtml_(singleExamAudit.items, true)}
            </div>
          </div>
        ` : ''}

        ${tutMathAudit && (tutMathAudit.checkedEquations.length > 0 || tutMathAudit.mismatchedEquations.length > 0) ? `
          <div class="space-y-1 rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: ${tutMathAudit.mismatchedEquations.length > 0 ? 'rgba(225,29,72,0.55)' : 'var(--gw-line)'};">
            <div class="font-bold">🧮 ผลตรวจเครื่องคิดเลขสมการในวิธีคิด (เอกสารติวฉบับครู)</div>
            ${tutMathAudit.mismatchedEquations.length > 0
              ? tutMathAudit.mismatchedEquations.map(mm => `<div class="text-rose-700 font-bold">✗ สมการไม่ตรง: ${escHtml(mm.expr)} (คำนวณจริงได้ ${escHtml(mm.expected)})</div>`).join('')
              : `<div class="font-bold" style="color: var(--gw-accent);">✓ ตรวจสมการคำนวณในวิธีคิดผ่านถูกต้องทั้ง ${tutMathAudit.checkedEquations.length} ขั้นตอน</div>`}
          </div>
        ` : ''}

        ${canSubmit && practicePreviewCount > 0 ? `
          <div class="font-bold" style="color: var(--gw-accent);">✨ พบโจทย์แบบฝึก 4 ตัวเลือกพร้อมดึงเข้าคลังฝึกออนไลน์นักเรียนอัตโนมัติ ${practicePreviewCount} ข้อ</div>
        ` : ''}
      `;
      card.classList.remove('hidden');
    }

    const lblPick = document.getElementById('lblSmartAutoUploadPick');
    if (lblPick) lblPick.textContent = `เปลี่ยนเป็นไฟล์อื่น (ไฟล์ปัจจุบัน: ${p.fileName})`;

    const syncBox = document.getElementById('autoSyncPracticeToggleBox');
    if (syncBox) syncBox.classList.toggle('hidden', !(finalDocCategory === 'TUTORING_STRAND' && canSubmit));

    const btn = document.getElementById('btnUploadManuscript');
    if (btn) {
      btn.disabled = !canSubmit;
      btn.classList.toggle('opacity-60', !canSubmit);
      btn.innerHTML = canSubmit
        ? `<i data-lucide="cloud-upload" aria-hidden="true" class="w-4 h-4"></i><span>✅ ตรวจทานถูกต้องแล้ว — ยืนยันส่งไฟล์ "${escHtml(p.editionTitle.split(':')[0])}" เข้าสู่ระบบ</span>`
        : '<i data-lucide="shield-alert" aria-hidden="true" class="w-4 h-4"></i><span>🚨 ไม่สามารถส่งไฟล์นี้ได้ — กรุณาแก้ไขปัญหาสีแดงด้านบนก่อน</span>';
    }
    refreshIcons();
    return p;
  }

  async function runSlotDocxPreCheck() {
    if (STATE.pendingSingleUpload) return evaluateAndRenderSinglePendingDocx_();
  }

  async function submitCommitteeUpload() {
    const st = STATE.pendingSingleUpload;
    if (!st || !st.fileBase64) {
      showToast('กรุณากดปุ่มเลือกไฟล์ Word (.docx) ที่ทำเสร็จแล้วก่อนครับ', 'error');
      return;
    }
    if (st.isBlankTemplate) {
      showToast('ไม่อนุญาตให้ส่งไฟล์แม่แบบว่างเปล่า กรุณาเลือกไฟล์ที่พิมพ์เนื้อหาหรือโจทย์เสร็จแล้วครับ', 'error');
      return;
    }
    if (st.effectiveEdition === 'STUDENT' && st.hasAnswerLeak) {
      showToast('ระบบบล็อกการส่งไฟล์ฉบับนักเรียนเนื่องจากตรวจพบ "เฉลย/คำตอบ" หลุดอยู่ในไฟล์ครับ', 'error');
      return;
    }

    const effCategory = st.effectiveDocCategory || 'TUTORING_STRAND';
    const effEdition = st.effectiveEdition || 'STUDENT';
    const effSubCode = st.effectiveSubjectCode || document.getElementById('upSubjectCode').value || '61';
    const isExam = effCategory === 'PREPOST_EXAM';
    const strandNo = st.effectiveStrandNo || '1';
    const subStandard = st.effectiveSubStandard || 'ALL';
    const examRound = isExam ? (st.effectiveExamRound || 'PRE') : '';
    const shouldAutoSyncPractice = !isExam &&
      Boolean(!document.getElementById('chkAutoSyncPracticeOnUpload') || document.getElementById('chkAutoSyncPracticeOnUpload').checked);

    const btn = document.getElementById('btnUploadManuscript');
    if (btn) btn.disabled = true;
    try {
      if (btn) btn.textContent = `กำลังอัปโหลด "${st.fileName}" เข้าสู่ Google Drive...`;
      const res = await callGas('apiUploadCommitteeManuscript', {
        authToken: STATE.authToken || '',
        teacherId: STATE.currentTeacher.teacherId,
        subjectCode: effSubCode,
        strandNo,
        subStandard,
        docCategory: effCategory,
        targetAudience: effEdition,
        examRound,
        pairGroupId: '',
        fileName: st.fileName,
        mimeType: st.mimeType,
        base64Data: st.fileBase64,
        pdfBase64Data: '',
        pdfFileName: '',
        preCheckPassed: st.passed,
        preCheckSummary: st.summary
      });
      if (!res || !res.ok) {
        showToast(`อัปโหลดไม่สำเร็จ: ${(res && res.error) || 'ไม่ทราบสาเหตุ'}`, 'error');
        if (btn) btn.disabled = false;
        return;
      }

      if (isExam) {
        STATE.iocPreviewCache = {};
      }

      let autoSyncMsg = '';
      if (shouldAutoSyncPractice && st.documentXml) {
        const bpInds = (st.validationExpectedInds && st.validationExpectedInds.length)
          ? st.validationExpectedInds
          : (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(effSubCode) && String(r.strandNo) === String(strandNo)).map(r => r.indicatorCode);
        const extracted = extractPracticeItemsFromTutoringDocxXml({
          studentDocXml: effEdition === 'STUDENT' ? st.documentXml : '',
          teacherDocXml: effEdition === 'TEACHER' ? st.documentXml : '',
          subjectCode: effSubCode,
          strandNo: String(strandNo),
          subStandard,
          expectedIndicators: bpInds
        });
        if (extracted && extracted.items && extracted.items.length > 0) {
          if (btn) btn.textContent = `กำลังดึงแบบฝึกเข้าคลังออนไลน์อัตโนมัติ (${extracted.items.length} ข้อ)...`;
          const syncRes = await callGas('apiBulkUpsertPracticeItems', {
            authToken: STATE.authToken || '',
            items: extracted.items
          });
          if (syncRes && syncRes.ok) {
            autoSyncMsg = ` + ดึงโจทย์เข้าคลังฝึกออนไลน์ ${syncRes.totalProcessed} ข้อ`;
          }
        }
      }

      showToast(`ส่งไฟล์ "${res.stampedName}" สำเร็จเรียบร้อยแล้ว${autoSyncMsg}! เลือกส่งไฟล์ถัดไปได้เลยครับ`, 'success');
      clearSinglePendingDocx();
      await loadCommitteeSubmissions();
      renderNotificationsPopover();
    } catch (err) {
      showToast('เกิดข้อผิดพลาดในการอัปโหลด: ' + (err.message || String(err)), 'error');
      evaluateAndRenderSinglePendingDocx_();
    }
  }

  function setCommitteeSubFilter() {
    STATE.committeeSubFilter = 'MINE';
    renderCommitteeSubmissionsList();
  }

  function renderCommitteeSubmissionsList() {
    const box = document.getElementById('committeeSubmissionsList');
    if (!box) return;
    const allSubs = (STATE.cachedSubmissions || []).map(normalizeSubMetaClient_);
    const myId = STATE.currentTeacher ? String(STATE.currentTeacher.teacherId || '').trim() : '';
    const isAdmin = Boolean(STATE.currentTeacher && String(STATE.currentTeacher.role || '').includes('SUPER_ADMIN'));
    const list = myId ? allSubs.filter(s => String(s.teacherId || '').trim() === myId) : [];

    const countBadge = document.getElementById('mySubmissionsCountBadge');
    if (countBadge) countBadge.textContent = `${list.length} ไฟล์`;

    if (!list.length) {
      box.innerHTML = '<div class="text-xs" style="color: var(--gw-muted);">ยังไม่มีรายการไฟล์ที่คุณครูอัปโหลดในขณะนี้</div>';
      return;
    }

    box.innerHTML = list.map(s => {
      const isOk = isApprovedSubmissionStatus_(s.reviewStatus);
      const badgeCls = isOk ? 'gw-badge-success' : (s.reviewStatus === 'ส่งแก้' ? 'gw-badge-danger' : 'gw-badge-warn');
      const canDelete = (String(s.teacherId || '').trim() === myId || isAdmin) && !isOk;
      const subTag = s.subStandard && s.subStandard !== 'ALL' ? ` | ${s.subStandard}` : '';
      return `
        <div class="gw-subcard space-y-1.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <a href="${escHtml(s.driveFileUrl)}" target="_blank" class="font-bold underline" style="color: var(--gw-accent);">${escHtml(s.fileName)}</a>
            <div class="flex items-center gap-1.5 flex-wrap">
              ${formatSubmissionCardBadges_(s)}
              <span class="${badgeCls}">${escHtml(s.reviewStatus || 'รอตรวจ')}</span>
              <button type="button" onclick="openSubmissionPreviewModal('${escHtml(s.submissionId)}', 'COMMITTEE')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold" style="color: var(--gw-accent);">👁️ พรีวิว</button>
              ${canDelete ? `<button type="button" onclick="deleteMySubmission('${escHtml(s.submissionId)}')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold" style="color: var(--gw-danger-ink);">ลบงาน</button>` : ''}
            </div>
          </div>
          ${s.pdfFileUrl ? `<div><a href="${escHtml(s.pdfFileUrl)}" target="_blank" class="text-xs font-bold underline" style="color: var(--gw-info-ink);">📄 เปิดไฟล์ PDF ล็อกหน้าคู่ขนาน (รวมเล่มไม่เพี้ยน 100%)</a></div>` : ''}
          <div class="text-xs" style="color: var(--gw-muted);">สาระที่ ${escHtml(s.strandNo)}${escHtml(subTag)} | ${escHtml(s.preCheckSummary)}</div>
          ${s.adminComment ? `<div class="text-xs font-bold gw-text-danger">ข้อเสนอแนะผู้ดูแล: ${escHtml(s.adminComment)}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  async function loadCommitteeSubmissions() {
    const res = await callGas('apiGetSubmissionsList', { authToken: STATE.authToken || '' });
    if (res && res.ok) STATE.cachedSubmissions = res.submissions || [];
    renderCommitteeSubmissionsList();
    renderNotificationsPopover();
  }

  function deleteMySubmission(submissionId) {
    const sub = (STATE.cachedSubmissions || []).find(s => s.submissionId === submissionId);
    const label = sub ? sub.fileName : submissionId;
    openCustomModal({
      title: 'ยืนยันการลบไฟล์ต้นฉบับ',
      subtitle: 'ลบออกจากรายการส่งงาน (ใช้กรณีส่งไฟล์ผิดรุ่นหรือต้องการส่งใหม่)',
      bodyHtml: `<div class="text-xs leading-relaxed">ต้องการลบรายการ <b>${escHtml(label)}</b> ออกจากรายการส่งงานใช่หรือไม่ครับ? (หากลบแล้วสามารถเลือกไฟล์ใหม่อัปโหลดซ้ำได้ทันที)</div>`,
      confirmText: 'ยืนยันลบงาน',
      danger: true,
      onConfirm: async () => {
        const res = await callGas('apiDeleteSubmission', {
          authToken: STATE.authToken || '',
          submissionId
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'ลบงานไม่สำเร็จ', 'error');
          return false;
        }
        showToast('ลบรายการต้นฉบับเรียบร้อยแล้วครับ', 'success');
        await loadCommitteeSubmissions();
      }
    });
  }

  /* ---- Tab 2B: Committee Practice Question Bank CRUD ---- */
  function switchCommitteeSubTab(sub) {
    const mode = (sub === 'BANK' || sub === 'PRACTICE_BANK')
      ? 'BANK'
      : (sub === 'IOC' ? 'IOC' : 'UPLOAD');
    const upPanel = document.getElementById('commPanel_UPLOAD');
    const bankPanel = document.getElementById('commPanel_PRACTICE_BANK');
    const iocPanel = document.getElementById('commPanel_IOC');
    const btnUp = document.getElementById('btnCommSub_UPLOAD');
    const btnBank = document.getElementById('btnCommSub_BANK');
    const btnIoc = document.getElementById('btnCommSub_IOC');
    if (upPanel) upPanel.classList.toggle('hidden', mode !== 'UPLOAD');
    if (bankPanel) bankPanel.classList.toggle('hidden', mode !== 'BANK');
    if (iocPanel) iocPanel.classList.toggle('hidden', mode !== 'IOC');
    if (btnUp) btnUp.classList.toggle('is-active', mode === 'UPLOAD');
    if (btnBank) btnBank.classList.toggle('is-active', mode === 'BANK');
    if (btnIoc) btnIoc.classList.toggle('is-active', mode === 'IOC');
    if (mode === 'BANK') {
      const strandSel = document.getElementById('pbStrand');
      if (!strandSel || !strandSel.options.length) onPbSubjectChange();
      loadPracticeBankList();
    } else if (mode === 'IOC') {
      syncIocSubjectLock_();
      const iocSubEl = document.getElementById('iocSubject');
      const tSub = STATE.currentTeacher && String(STATE.currentTeacher.subjectCode || '').trim();
      if (iocSubEl && !STATE.iocSubjectInitialized && ['64', '61', '65', '63'].includes(tSub)) {
        iocSubEl.value = tSub;
        STATE.iocSubjectInitialized = true;
      }
      loadExamIocData();
    }
  }

  /* ---- Tab 2C: Split-Screen Committee Exam IOC (+1 / 0 / -1) Studio & Official Reports ---- */
  function syncIocSubjectLock_() {
    const iocSubEl = document.getElementById('iocSubject');
    if (!iocSubEl) return;
    const teacher = STATE.currentTeacher;
    const tSub = teacher && String(teacher.subjectCode || '').trim();
    const isSuperAdmin = !!(teacher && typeof teacherHasRole === 'function' && teacherHasRole(teacher, 'SUPER_ADMIN'));
    const shouldLock = !isSuperAdmin && ['64', '61', '65', '63'].includes(tSub);
    Array.from(iocSubEl.options || []).forEach(opt => {
      opt.hidden = shouldLock && opt.value !== tSub;
      opt.disabled = shouldLock && opt.value !== tSub;
    });
    if (shouldLock) {
      iocSubEl.value = tSub;
      iocSubEl.disabled = true;
      iocSubEl.title = 'ล็อกเฉพาะรายวิชาที่ท่านได้รับมอบหมาย';
      iocSubEl.style.opacity = '0.9';
      iocSubEl.style.cursor = 'not-allowed';
      STATE.iocSubjectInitialized = true;
    } else {
      iocSubEl.disabled = false;
      iocSubEl.title = '';
      iocSubEl.style.opacity = '';
      iocSubEl.style.cursor = '';
    }
  }

  function getIndicatorDescByCode_(subjectCode, indicatorCode) {
    if (!indicatorCode) return '';
    const norm = String(indicatorCode).replace(/\s+/g, ' ').trim();
    const hit = (STATE.blueprint || []).find(b =>
      (!subjectCode || String(b.subjectCode) === String(subjectCode)) &&
      String(b.indicatorCode || '').replace(/\s+/g, ' ').trim() === norm
    );
    return hit && hit.indicatorDesc ? String(hit.indicatorDesc).trim() : '';
  }

  function toDriveEmbedPreviewUrl_(rawUrl) {
    const u = String(rawUrl || '').trim();
    if (!u) return '';
    const m = /\/file\/d\/([a-zA-Z0-9_-]+)/.exec(u);
    if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
    const idM = /[?&]id=([a-zA-Z0-9_-]+)/.exec(u);
    if (idM) return `https://drive.google.com/file/d/${idM[1]}/preview`;
    return u;
  }

  async function loadExamIocData(forceRefreshPreview = false) {
    syncIocSubjectLock_();
    const listEl = document.getElementById('iocItemsEvaluationList');
    const rightEl = document.getElementById('iocExamItemsPreviewList');
    const round = (document.getElementById('iocRound') && document.getElementById('iocRound').value) || 'PRE';
    const subjectCode = (document.getElementById('iocSubject') && document.getElementById('iocSubject').value) || '61';
    if (STATE.iocShowTeacherKey === undefined) STATE.iocShowTeacherKey = true;
    STATE.iocRightViewMode = 'DOC';
    if (!STATE.iocActiveItemNo) STATE.iocActiveItemNo = 1;

    if (listEl) {
      listEl.innerHTML = '<div class="text-xs py-6 text-center opacity-75">กำลังโหลดรายการประเมิน IOC รายข้อ...</div>';
    }
    if (rightEl) {
      rightEl.innerHTML = '<div class="text-xs py-6 text-center opacity-75">กำลังโหลดตัวข้อสอบรายข้อ...</div>';
    }

    try {
      const res = await callGas('apiGetExamIocData', {
        authToken: STATE.authToken,
        teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
        round,
        subjectCode
      });
      if (!res || !res.ok) {
        showToast((res && res.error) || 'โหลดข้อมูล IOC ไม่สำเร็จ', 'error');
        if (listEl) listEl.innerHTML = `<div class="text-xs py-4 text-center text-rose-500">${escHtml((res && res.error) || 'โหลดข้อมูลไม่สำเร็จ')}</div>`;
        return;
      }
      STATE.iocCurrentData = res;
      STATE.iocDraftScores = res.myReview && res.myReview.scores ? { ...res.myReview.scores } : {};
      STATE.iocDraftComments = res.myReview && res.myReview.comments ? { ...res.myReview.comments } : {};
      const firstNo = (res.examKeys && res.examKeys[0] && Number(res.examKeys[0].itemNo)) || 1;
      STATE.iocActiveItemNo = firstNo;
      STATE.iocSelectedRawDocIndex = 0;

      const noteEl = document.getElementById('iocSummaryNote');
      if (noteEl) noteEl.value = (res.myReview && res.myReview.summaryNote) || '';
      renderCommitteeIocPanel();
      /* Direct single-booklet PDF preview — no slow .docx Base64 extraction needed */
      renderIocRightPreviewPanel();
    } catch (err) {
      showToast('เกิดข้อผิดพลาดในการโหลดข้อมูล IOC: ' + err.message, 'error');
      if (listEl) listEl.innerHTML = `<div class="text-xs py-4 text-center text-rose-500">${escHtml(err.message)}</div>`;
    }
  }

  async function loadAndParseIocExamDocsPreview_(round, subjectCode, forceRefresh = false) {
    if (!STATE.iocPreviewCache) STATE.iocPreviewCache = {};
    const cacheKey = `${round}_${subjectCode}`;
    const badgeEl = document.getElementById('iocRightSourceBadge');

    const curData = STATE.iocCurrentData;
    const refs = (curData && curData.refDocs) || [];
    if (!refs.length) {
      STATE.iocPreviewCache[cacheKey] = { itemsByNo: {}, totalParsedItems: 0, realContentCount: 0, noDocs: true };
      renderIocRightPreviewPanel();
      return;
    }

    if (!forceRefresh && STATE.iocPreviewCache[cacheKey] && !STATE.iocPreviewCache[cacheKey].loading) {
      renderIocRightPreviewPanel();
      return;
    }

    STATE.iocPreviewCache[cacheKey] = { loading: true, itemsByNo: {}, totalParsedItems: 0, realContentCount: 0 };
    if (badgeEl) badgeEl.textContent = 'กำลังอ่านข้อสอบจากไฟล์ .docx...';
    renderIocRightPreviewPanel();

    try {
      const res = await callGas('apiGetExamDocsForIocPreview', {
        authToken: STATE.authToken || '',
        round,
        subjectCode
      });
      if (!res || !res.ok) {
        STATE.iocPreviewCache[cacheKey] = { itemsByNo: {}, totalParsedItems: 0, realContentCount: 0, error: (res && res.error) || 'โหลดไฟล์ข้อสอบไม่สำเร็จ' };
        renderIocRightPreviewPanel();
        return;
      }

      const partEntries = [];
      const docs = res.docs || [];
      for (let i = 0; i < docs.length; i++) {
        const d = docs[i];
        if (!d.base64Data) continue;
        try {
          const unpacked = await unpackDocxWithMediaInBrowser_(d.base64Data);
          if (unpacked.documentXml) {
            partEntries.push({
              targetAudience: d.targetAudience || 'STUDENT',
              documentXml: unpacked.documentXml,
              relsXml: unpacked.relsXml,
              mediaMap: unpacked.mediaMap,
              fileName: d.fileName,
              teacherName: d.teacherName,
              strandNo: d.strandNo
            });
          }
        } catch (parseErr) {}
      }

      const parsed = parseExamDocxItemsForIocPreview(partEntries, subjectCode);
      parsed.docCount = partEntries.length;
      STATE.iocPreviewCache[cacheKey] = parsed;
      /* Only re-render if user is still viewing the same round & subject */
      if (STATE.iocCurrentData && STATE.iocCurrentData.round === round && STATE.iocCurrentData.subjectCode === subjectCode) {
        renderIocRightPreviewPanel();
      }
    } catch (err) {
      STATE.iocPreviewCache[cacheKey] = { itemsByNo: {}, totalParsedItems: 0, realContentCount: 0, error: err.message };
      renderIocRightPreviewPanel();
    }
  }

  function styleIocScoreBtnHtml_(itemNo, btnVal, currentVal, canEdit) {
    const active = currentVal !== undefined && currentVal !== null && currentVal !== '' && Number(currentVal) === btnVal;
    let label = '0 (ไม่แน่ใจ)';
    let activeStyle = 'background:#d97706;color:#ffffff;border-color:#d97706;';
    if (btnVal === 1) {
      label = '+1 (สอดคล้อง)';
      activeStyle = 'background:#059669;color:#ffffff;border-color:#059669;';
    } else if (btnVal === -1) {
      label = '-1 (ไม่สอดคล้อง)';
      activeStyle = 'background:#dc2626;color:#ffffff;border-color:#dc2626;';
    }
    const idleStyle = 'background:var(--gw-surface);color:var(--gw-ink);border-color:var(--gw-line);';
    const disabledAttr = canEdit ? '' : 'disabled';
    return `<button type="button" id="iocScoreBtn_${itemNo}_${btnVal}" ${disabledAttr} onclick="event.stopPropagation(); setItemIocScore(${itemNo}, ${btnVal})" class="px-2.5 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap" style="${active ? activeStyle : idleStyle}">${label}</button>`;
  }

  function updateIocScoredProgressBadge_() {
    const badge = document.getElementById('iocScoredProgressBadge');
    if (!badge || !STATE.iocCurrentData) return;
    const keys = STATE.iocCurrentData.examKeys || [];
    let scored = 0;
    keys.forEach(k => {
      const no = Number(k.itemNo);
      const v = STATE.iocDraftScores[no] !== undefined ? STATE.iocDraftScores[no] : STATE.iocDraftScores[String(no)];
      if (v !== undefined && v !== null && v !== '' && [1, 0, -1].includes(Number(v))) scored++;
    });
    badge.textContent = `ให้คะแนนแล้ว ${scored}/${keys.length} ข้อ`;
  }

  function renderCommitteeIocPanel() {
    const data = STATE.iocCurrentData;
    if (!data) return;
    const summary = data.iocSummary || { totalItems: 0, passingItemsCount: 0, overallAvgIoc: 0, evaluatedCount: 0, totalCommitteeCount: 0, items: [], evaluatedTeacherList: [], pendingTeacherList: [] };
    const canEdit = !!data.canEvaluate;

    const quorumBox = document.getElementById('iocQuorumSummaryBox');
    if (quorumBox) {
      const doneNames = (summary.evaluatedTeacherList || []).map(t => t.fullName).join(', ');
      const waitNames = (summary.pendingTeacherList || []).map(t => t.fullName).join(', ');
      const avgIocTxt = Number(summary.evaluatedCount || 0) > 0 ? fmtFixed(summary.overallAvgIoc, 2, '0.00') : '- (รอตรวจ)';
      const passBadge = summary.allItemsPass && summary.quorumMet
        ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white whitespace-nowrap">✅ ผ่านเกณฑ์ครบองค์ประชุมพร้อมรวมเล่ม</span>'
        : `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-600 text-white whitespace-nowrap">${summary.quorumMet ? '⚠️ มีข้อควรปรับปรุงตามผล IOC' : '⏳ รอคณะกรรมการตรวจให้ครบองค์ประชุม'}</span>`;
      quorumBox.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-bold">องค์ประชุมกรรมการ: <span class="gw-tabular">${summary.evaluatedCount}/${summary.totalCommitteeCount || summary.evaluatedCount}</span> ท่าน | ผ่านเกณฑ์ (&gt;= 0.50): <span class="gw-tabular">${summary.passingItemsCount}/${summary.totalItems}</span> ข้อ | ค่า IOC เฉลี่ย: <span class="gw-tabular" style="color:var(--gw-accent);">${escHtml(avgIocTxt)}</span></div>
          <div>${passBadge}</div>
        </div>
        <div class="text-[11px] opacity-85">
          <span>ตรวจแล้ว: ${escHtml(doneNames || '-')}</span>
          ${waitNames ? `<span class="ml-2 text-amber-600 font-bold">| ยังรอตรวจ: ${escHtml(waitNames)}</span>` : ''}
        </div>
      `;
    }

    const readBadge = document.getElementById('iocReadOnlyBadge');
    if (readBadge) readBadge.classList.toggle('hidden', canEdit);
    const btnSave = document.getElementById('btnSaveMyIoc');
    const btnPlusAll = document.getElementById('btnIocMarkAllPlusOne');
    const noteEl = document.getElementById('iocSummaryNote');
    if (btnSave) btnSave.disabled = !canEdit;
    if (btnPlusAll) btnPlusAll.disabled = !canEdit;
    if (noteEl) noteEl.disabled = !canEdit;

    renderCommitteeIocLeftItemsOnly();
    renderIocRightPreviewPanel();
  }

  function renderCommitteeIocLeftItemsOnly() {
    const data = STATE.iocCurrentData;
    const listEl = document.getElementById('iocItemsEvaluationList');
    if (!data || !listEl) return;
    const summary = data.iocSummary || { items: [] };
    const canEdit = !!data.canEvaluate;
    const keyMap = new Map((data.examKeys || []).map(k => [Number(k.itemNo), k]));
    const filterMode = (document.getElementById('iocLeftItemFilter') && document.getElementById('iocLeftItemFilter').value) || 'ALL';

    updateIocScoredProgressBadge_();

    const allItems = summary.items || [];
    if (!allItems.length) {
      listEl.innerHTML = '<div class="text-xs py-6 text-center opacity-75">ไม่พบรายการข้อสอบในผังเฉลยสำหรับรอบและรายวิชานี้</div>';
      return;
    }

    const filteredItems = allItems.filter(it => {
      const no = Number(it.itemNo);
      const myScore = STATE.iocDraftScores[no] !== undefined ? STATE.iocDraftScores[no] : STATE.iocDraftScores[String(no)];
      const hasMyScore = myScore !== undefined && myScore !== null && myScore !== '' && [1, 0, -1].includes(Number(myScore));
      if (filterMode === 'UNSCORED') return !hasMyScore;
      if (filterMode === 'REVISE') return hasFiniteNumber(it.ioc) && !it.passed;
      return true;
    });

    if (!filteredItems.length) {
      listEl.innerHTML = '<div class="text-xs py-6 text-center opacity-75">ไม่มีข้อสอบในตัวกรองที่เลือก</div>';
      return;
    }

    listEl.innerHTML = filteredItems.map(it => {
      const itemNo = Number(it.itemNo);
      const kMeta = keyMap.get(itemNo) || {};
      const weight = kMeta.scoreWeight !== undefined ? Number(kMeta.scoreWeight) : (kMeta.weight !== undefined ? Number(kMeta.weight) : '-');
      const myScore = STATE.iocDraftScores[itemNo] !== undefined ? STATE.iocDraftScores[itemNo] : STATE.iocDraftScores[String(itemNo)];
      const myComment = STATE.iocDraftComments[itemNo] !== undefined ? STATE.iocDraftComments[itemNo] : (STATE.iocDraftComments[String(itemNo)] || '');
      const hasIoc = hasFiniteNumber(it.ioc);
      const iocBadge = !hasIoc
        ? '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-500/20 whitespace-nowrap">รอผล IOC</span>'
        : (it.passed
            ? `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-600 text-white whitespace-nowrap">IOC ${fmtFixed(it.ioc, 2)} (ผ่าน)</span>`
            : `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-600 text-white whitespace-nowrap">IOC ${fmtFixed(it.ioc, 2)} (ปรับปรุง)</span>`);
      const indDesc = getIndicatorDescByCode_(data.subjectCode, it.indicatorCode);
      const isFocused = Number(STATE.iocActiveItemNo) === itemNo;
      const peerCommentsHtml = (it.comments || []).length
        ? `<div class="mt-1.5 text-[11px] rounded-lg px-2 py-1 border" style="background:var(--gw-surface);border-color:var(--gw-line);">
            <span class="font-bold">ความเห็นกรรมการ:</span> ${it.comments.map(c => `${escHtml(c.teacherName)} (${c.score >= 0 ? '+' + c.score : c.score}): ${escHtml(c.comment)}`).join(' | ')}
          </div>`
        : '';

      return `
        <div id="iocEvalCard_${itemNo}" onclick="focusIocSplitItem(${itemNo}, 'LEFT')" class="ioc-item-row space-y-2 cursor-pointer ${isFocused ? 'is-active-item' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5 text-xs">
              <span class="font-bold px-2 py-0.5 rounded-lg whitespace-nowrap" style="background:var(--gw-accent-soft);color:var(--gw-accent);">ข้อ ${itemNo}</span>
              <span class="font-bold">${escHtml(it.indicatorCode || '-')}</span>
              <span class="px-1.5 py-0.5 rounded border text-[10px] whitespace-nowrap" style="border-color:var(--gw-line);">${escHtml(formatExamItemTypeLabel_(it.itemType))} (${escHtml(String(weight))} คะแนน)</span>
            </div>
            <div class="flex items-center gap-1.5 text-xs">
              <span class="text-[11px] opacity-75 whitespace-nowrap">ตรวจแล้ว ${it.evaluatorCount} คน</span>
              ${iocBadge}
            </div>
          </div>
          ${indDesc ? `<div class="text-[11px] leading-snug" style="color:var(--gw-muted);">ตัวชี้วัด: ${escHtml(indDesc)}</div>` : ''}
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex flex-wrap gap-1.5">
              ${styleIocScoreBtnHtml_(itemNo, 1, myScore, canEdit)}
              ${styleIocScoreBtnHtml_(itemNo, 0, myScore, canEdit)}
              ${styleIocScoreBtnHtml_(itemNo, -1, myScore, canEdit)}
            </div>
            <input type="text" id="iocCmt_${itemNo}" value="${escHtml(myComment)}" ${canEdit ? '' : 'disabled'} onclick="event.stopPropagation(); focusIocSplitItem(${itemNo}, 'LEFT')" oninput="onItemIocCommentInput(${itemNo}, this.value)" placeholder="ข้อเสนอแนะรายข้อ (กรณีให้ 0 หรือ -1)" class="gw-input flex-1 min-w-[170px] !py-1.5 text-xs">
          </div>
          ${peerCommentsHtml}
        </div>
      `;
    }).join('');
  }

  function pickSingleMasterIocDoc_(refs, round) {
    const list = Array.isArray(refs) ? refs : [];
    if (!list.length) return null;
    const isMaster = d => String(d.submissionId || '').startsWith('SUB_MASTER_') || /ฉบับสมบูรณ์/.test(String(d.fileName || ''));
    const isTeacher = d => String(d.targetAudience || '').toUpperCase() === 'TEACHER' || /ฉบับครู|มีเฉลย/.test(String(d.fileName || ''));
    const normRound = String(round || 'PRE').toUpperCase() === 'POST' ? 'POST' : 'PRE';
    const matchRound = d => !d.examRound || String(d.examRound).toUpperCase() === normRound;

    return list.find(d => matchRound(d) && isMaster(d) && isTeacher(d) && d.pdfFileUrl)
      || list.find(d => matchRound(d) && isMaster(d) && isTeacher(d))
      || list.find(d => matchRound(d) && isMaster(d) && d.pdfFileUrl)
      || list.find(d => matchRound(d) && isMaster(d))
      || list.find(d => matchRound(d) && isTeacher(d) && d.pdfFileUrl)
      || list.find(d => matchRound(d) && isTeacher(d))
      || list[0];
  }

  function renderIocRightPreviewPanel() {
    const data = STATE.iocCurrentData;
    const rightItemsEl = document.getElementById('iocExamItemsPreviewList');
    const rawDocBoxEl = document.getElementById('iocRawDocPreviewBox');
    const refBox = document.getElementById('iocRefDocsBox');
    const iframeWrap = document.getElementById('iocRawDocIframeWrap');
    const badgeEl = document.getElementById('iocRightSourceBadge');
    if (!data) return;

    if (rightItemsEl) rightItemsEl.classList.add('hidden');
    if (rawDocBoxEl) rawDocBoxEl.classList.remove('hidden');

    const refs = data.refDocs || [];
    const roundLabel = String(data.round || 'PRE').toUpperCase() === 'POST' ? 'Post O-NET (หลังติว)' : 'Pre O-NET (ก่อนติว)';
    const activeDoc = pickSingleMasterIocDoc_(refs, data.round);

    if (badgeEl) {
      badgeEl.textContent = activeDoc ? `เล่มฉบับสมบูรณ์ • ${roundLabel}` : 'รออัปโหลดไฟล์ข้อสอบ';
    }

    if (refBox) {
      if (!activeDoc) {
        refBox.innerHTML = '<div class="rounded-lg border px-3 py-3 text-xs opacity-80" style="border-color:var(--gw-line);">ยังไม่มีเล่มข้อสอบฉบับสมบูรณ์ในรอบและรายวิชานี้</div>';
        if (iframeWrap) iframeWrap.innerHTML = '<div class="p-8 text-center text-xs opacity-70">เมื่อมีการอัปโหลดเล่มข้อสอบฉบับสมบูรณ์ หน้ากระดาษจะแสดงที่นี่ทันที</div>';
      } else {
        const rawUrl = activeDoc.pdfFileUrl || activeDoc.driveFileUrl || '';
        const previewUrl = toDriveEmbedPreviewUrl_(rawUrl);
        refBox.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border" style="border-color:var(--gw-accent);background:var(--gw-accent-soft);">
            <div class="min-w-0 flex items-center gap-2 text-xs font-bold" style="color:var(--gw-accent);">
              <span>📕</span>
              <span class="truncate">${escHtml(activeDoc.fileName || ('ข้อสอบฉบับสมบูรณ์ ' + roundLabel))}</span>
            </div>
            ${rawUrl ? `<a href="${escHtml(rawUrl)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap bg-white border transition" style="border-color:var(--gw-accent);color:var(--gw-accent);">↗ เปิดเต็มจอ</a>` : ''}
          </div>
        `;
        if (iframeWrap) {
          iframeWrap.innerHTML = previewUrl
            ? `<iframe src="${escHtml(previewUrl)}" title="เล่มข้อสอบฉบับสมบูรณ์ ${escHtml(roundLabel)}" class="w-full border-0" style="height:660px;"></iframe>`
            : '<div class="p-6 text-center text-xs opacity-75">ไม่พบลิงก์แสดงตัวอย่างไฟล์</div>';
        }
      }
    }
    return;
  }

  function _legacyRenderIocRightItemsUnused_() {

    if (parsed && parsed.loading) {
      rightItemsEl.innerHTML = '<div class="text-xs py-8 text-center opacity-75">กำลังสกัดโจทย์ ตัวเลือก ภาพประกอบ และเฉลยรายข้อจากไฟล์ Word (.docx)...</div>';
      return;
    }

    const keys = (data.examKeys || []).slice().sort((a, b) => Number(a.itemNo) - Number(b.itemNo));
    const bpItems = NIETS_2569_EXAM_ITEMS[data.subjectCode] || [];
    const bpMap = new Map(bpItems.map(x => [Number(x.itemNo), x]));
    const itemsByNo = (parsed && parsed.itemsByNo) || {};

    let topNoticeHtml = '';
    if (!refs.length) {
      topNoticeHtml = `
        <div class="rounded-xl border px-3 py-2 text-xs" style="background:var(--gw-accent-soft);border-color:var(--gw-line);">
          <b>หมายเหตุ:</b> รอบและรายวิชานี้ยังไม่มีไฟล์ข้อสอบ <code>.docx</code> อัปโหลดเข้ามา — ด้านล่างแสดง <b>ผังโครงสร้างรายข้อตามมาตรฐาน สทศ. 2569</b> รอไฟล์ข้อสอบจริง (เมื่ออัปโหลดแล้ว ตัวโจทย์และตัวเลือกจะขึ้นแสดงรายข้ออัตโนมัติทันที)
        </div>
      `;
    } else if (parsed && parsed.realContentCount === 0) {
      topNoticeHtml = `
        <div class="rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2" style="background:var(--gw-accent-soft);border-color:var(--gw-line);">
          <span>พบไฟล์แนบในระบบแล้ว หากไฟล์เป็น PDF ล้วนหรือใช้รูปแบบพิเศษ สามารถกดสลับดูโหมด <b>📄 ไฟล์ต้นฉบับ</b> ด้านบนได้ทันที</span>
          <button type="button" onclick="setIocRightViewMode('DOC')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold">เปิดดูไฟล์ต้นฉบับ</button>
        </div>
      `;
    }

    const cardsHtml = keys.map(k => {
      const itemNo = Number(k.itemNo);
      const bp = bpMap.get(itemNo) || {};
      const docItem = itemsByNo[itemNo] || null;
      const indCode = k.indicatorCode || bp.indicatorCode || (docItem && docItem.indicatorFromDoc) || '-';
      const indDesc = getIndicatorDescByCode_(data.subjectCode, indCode);
      const weight = k.scoreWeight !== undefined ? Number(k.scoreWeight) : (bp.weight !== undefined ? Number(bp.weight) : '-');
      const itemType = k.itemType || bp.itemType || 'MC4';
      const systemKey = String(k.correctKey || (docItem && docItem.extractedKey) || '').trim();
      const isFocused = Number(STATE.iocActiveItemNo) === itemNo;

      const sharedHtml = docItem && docItem.sharedPassageBlocks && docItem.sharedPassageBlocks.length
        ? `<div class="ioc-shared-passage space-y-1">
            <div class="font-bold text-[11px]" style="color:var(--gw-accent);">📌 บทอ่าน / สถานการณ์ประกอบข้อสอบ:</div>
            ${docItem.sharedPassageBlocks.map(txt => `<div>${escHtml(txt)}</div>`).join('')}
          </div>`
        : '';

      const imagesHtml = docItem && docItem.images && docItem.images.length
        ? `<div class="space-y-1.5">${docItem.images.map(u => `<img src="${u}" alt="ภาพประกอบข้อ ${itemNo}" class="ioc-doc-img">`).join('')}</div>`
        : '';

      const stemLinesClean = docItem && docItem.stemLines
        ? docItem.stemLines.filter(l => !isUneditedPlaceholderText_(l))
        : [];
      const stemHtml = stemLinesClean.length
        ? `<div class="text-xs sm:text-[13px] font-semibold leading-relaxed space-y-1">${stemLinesClean.map(l => `<div>${escHtml(l)}</div>`).join('')}</div>`
        : `<div class="text-xs italic opacity-75">ยังไม่มีข้อความโจทย์จริงในไฟล์ .docx สำหรับข้อที่ ${itemNo} (${escHtml(formatExamItemTypeLabel_(itemType))})</div>`;

      const tablesHtml = docItem && docItem.tables && docItem.tables.length
        ? docItem.tables.map(rows => `
            <table class="ioc-doc-table">
              <tbody>
                ${rows.map((r, rIdx) => `<tr>${r.map(cell => {
                  const tag = rIdx === 0 ? 'th' : 'td';
                  const imgInCell = (cell.images || []).map(u => `<img src="${u}" alt="ภาพในตาราง" class="ioc-doc-img">`).join('');
                  return `<${tag}>${escHtml(cell.text || '')}${imgInCell}</${tag}>`;
                }).join('')}</tr>`).join('')}
              </tbody>
            </table>
          `).join('')
        : '';

      let choicesHtml = '';
      const choiceKeys = docItem && docItem.choices ? Object.keys(docItem.choices).filter(ck => !isUneditedPlaceholderText_(docItem.choices[ck])) : [];
      if (choiceKeys.length > 0) {
        choicesHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
          ${['1', '2', '3', '4'].filter(ck => docItem.choices[ck] && !isUneditedPlaceholderText_(docItem.choices[ck])).map(ck => {
            const isAns = showKey && systemKey === ck;
            return `<div class="ioc-choice-pill ${isAns ? 'is-correct-choice' : ''}">
              <span class="font-bold mr-1">${ck}.</span>${escHtml(docItem.choices[ck])}
              ${isAns ? '<span class="ml-1 text-[10px] font-bold text-emerald-600 whitespace-nowrap">✓ เฉลย</span>' : ''}
            </div>`;
          }).join('')}
        </div>`;
      }

      let teacherKeyHtml = '';
      if (showKey && (systemKey || (docItem && docItem.teacherSolutionLines && docItem.teacherSolutionLines.length))) {
        const solText = docItem && docItem.teacherSolutionLines && docItem.teacherSolutionLines.length
          ? docItem.teacherSolutionLines.filter(l => !isUneditedPlaceholderText_(l)).join(' | ')
          : '';
        teacherKeyHtml = `
          <div class="rounded-lg border px-2.5 py-1.5 text-[11px] space-y-0.5" style="background:rgba(5,150,105,0.08);border-color:rgba(5,150,105,0.3);">
            <div class="font-bold text-emerald-700">🔑 เฉลยในระบบ/ฉบับครู: ${escHtml(systemKey || '-')}</div>
            ${solText ? `<div class="leading-relaxed">${escHtml(solText)}</div>` : ''}
          </div>
        `;
      }

      return `
        <div id="iocPreviewCard_${itemNo}" onclick="focusIocSplitItem(${itemNo}, 'RIGHT')" class="ioc-item-row space-y-2 cursor-pointer ${isFocused ? 'is-active-item' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5 text-xs">
              <span class="font-bold px-2 py-0.5 rounded-lg whitespace-nowrap" style="background:var(--gw-accent-soft);color:var(--gw-accent);">ข้อ ${itemNo}</span>
              <span class="font-bold">${escHtml(indCode)}</span>
              <span class="px-1.5 py-0.5 rounded border text-[10px] whitespace-nowrap" style="border-color:var(--gw-line);">${escHtml(formatExamItemTypeLabel_(itemType))} • ${escHtml(String(weight))} คะแนน</span>
            </div>
            ${bp.sectionNo ? `<span class="text-[10px] font-bold opacity-70 whitespace-nowrap">ตอนที่ ${bp.sectionNo}</span>` : ''}
          </div>
          ${indDesc ? `<div class="text-[11px]" style="color:var(--gw-muted);">มาตรฐานตัวชี้วัด: ${escHtml(indDesc)}</div>` : ''}
          ${sharedHtml}
          ${stemHtml}
          ${imagesHtml}
          ${tablesHtml}
          ${choicesHtml}
          ${teacherKeyHtml}
        </div>
      `;
    }).join('');

    rightItemsEl.innerHTML = topNoticeHtml + cardsHtml;
  }

  function focusIocSplitItem(itemNo, sourceSide = 'LEFT') {
    const no = Number(itemNo);
    STATE.iocActiveItemNo = no;

    document.querySelectorAll('#iocItemsEvaluationList .ioc-item-row').forEach(el => {
      el.classList.toggle('is-active-item', el.id === `iocEvalCard_${no}`);
    });
    document.querySelectorAll('#iocExamItemsPreviewList .ioc-item-row').forEach(el => {
      el.classList.toggle('is-active-item', el.id === `iocPreviewCard_${no}`);
    });

    /* Smoothly align the opposite scrollable pane without jumping the page window */
    const targetContainer = sourceSide === 'LEFT'
      ? document.getElementById('iocExamItemsPreviewList')
      : document.getElementById('iocItemsEvaluationList');
    const targetCard = sourceSide === 'LEFT'
      ? document.getElementById(`iocPreviewCard_${no}`)
      : document.getElementById(`iocEvalCard_${no}`);

    if (targetContainer && targetCard && !targetContainer.classList.contains('hidden')) {
      const containerRect = targetContainer.getBoundingClientRect();
      const cardRect = targetCard.getBoundingClientRect();
      const nextTop = targetContainer.scrollTop + (cardRect.top - containerRect.top) - 8;
      targetContainer.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
    }
  }

  function setIocRightViewMode(mode) {
    STATE.iocRightViewMode = mode === 'DOC' ? 'DOC' : 'ITEMS';
    renderIocRightPreviewPanel();
  }

  function toggleIocRightShowKey() {
    STATE.iocShowTeacherKey = !(STATE.iocShowTeacherKey !== false);
    renderIocRightPreviewPanel();
  }

  function selectIocRawDocEmbed(idx) {
    STATE.iocSelectedRawDocIndex = Number(idx || 0);
    renderIocRightPreviewPanel();
  }

  function setIocMobilePaneMode(mode) {
    const m = (mode === 'LEFT' || mode === 'RIGHT') ? mode : 'BOTH';
    const leftCol = document.getElementById('iocSplitLeftCol');
    const rightCol = document.getElementById('iocSplitRightCol');
    if (leftCol) leftCol.classList.toggle('hidden', m === 'RIGHT');
    if (rightCol) rightCol.classList.toggle('hidden', m === 'LEFT');
    ['Both', 'Left', 'Right'].forEach(k => {
      const b = document.getElementById('btnIocMob' + k);
      if (b) b.classList.toggle('is-active', k.toUpperCase() === m);
    });
  }

  function setItemIocScore(itemNo, score) {
    if (!STATE.iocCurrentData || !STATE.iocCurrentData.canEvaluate) return;
    const no = Number(itemNo);
    STATE.iocDraftScores[no] = Number(score);
    [-1, 0, 1].forEach(val => {
      const btn = document.getElementById(`iocScoreBtn_${no}_${val}`);
      if (!btn) return;
      const active = Number(score) === val;
      if (active) {
        btn.style.background = val === 1 ? '#059669' : (val === 0 ? '#d97706' : '#dc2626');
        btn.style.color = '#ffffff';
        btn.style.borderColor = btn.style.background;
      } else {
        btn.style.background = 'var(--gw-surface)';
        btn.style.color = 'var(--gw-ink)';
        btn.style.borderColor = 'var(--gw-line)';
      }
    });
    updateIocScoredProgressBadge_();
    focusIocSplitItem(no, 'LEFT');
  }

  function onItemIocCommentInput(itemNo, val) {
    STATE.iocDraftComments[itemNo] = String(val || '');
  }

  function markAllIocPlusOne() {
    if (!STATE.iocCurrentData || !STATE.iocCurrentData.canEvaluate) {
      showToast('สิทธิ์นี้สามารถดูได้เฉพาะโหมดอ่านเท่านั้นครับ', 'error');
      return;
    }
    const items = STATE.iocCurrentData.examKeys || [];
    items.forEach(k => { STATE.iocDraftScores[Number(k.itemNo)] = 1; });
    renderCommitteeIocLeftItemsOnly();
    showToast(`ตั้งค่าคะแนน IOC = +1 ครบทั้ง ${items.length} ข้อแล้ว กดปรับแก้ไขรายข้อได้ก่อนกดบันทึกครับ`, 'info');
  }

  async function saveCommitteeIocReview() {
    const data = STATE.iocCurrentData;
    if (!data || !data.canEvaluate) {
      showToast('ไม่มีสิทธิ์บันทึกประเมิน IOC ในรายวิชานี้ครับ', 'error');
      return;
    }
    const keys = (data.examKeys || []).slice().sort((a, b) => Number(a.itemNo) - Number(b.itemNo));
    for (let i = 0; i < keys.length; i++) {
      const no = Number(keys[i].itemNo);
      const v = STATE.iocDraftScores[no] !== undefined ? STATE.iocDraftScores[no] : STATE.iocDraftScores[String(no)];
      if (v === undefined || v === null || v === '' || ![1, 0, -1].includes(Number(v))) {
        showToast(`กรุณาเลือกคะแนน IOC (+1 / 0 / -1) ให้ครบทุกข้อ (ยังขาดข้อ ${no})`, 'error');
        return;
      }
    }
    const btn = document.getElementById('btnSaveMyIoc');
    if (btn) btn.disabled = true;
    try {
      const summaryNote = (document.getElementById('iocSummaryNote') && document.getElementById('iocSummaryNote').value) || '';
      const res = await callGas('apiSaveExamIocReview', {
        authToken: STATE.authToken,
        teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
        round: data.round,
        subjectCode: data.subjectCode,
        scoresMap: STATE.iocDraftScores,
        commentsMap: STATE.iocDraftComments,
        summaryNote
      });
      if (!res || !res.ok) {
        showToast((res && res.error) || 'บันทึกผล IOC ไม่สำเร็จ', 'error');
        return;
      }
      STATE.iocCurrentData = res;
      STATE.iocDraftScores = res.myReview && res.myReview.scores ? { ...res.myReview.scores } : { ...STATE.iocDraftScores };
      STATE.iocDraftComments = res.myReview && res.myReview.comments ? { ...res.myReview.comments } : { ...STATE.iocDraftComments };
      renderCommitteeIocPanel();
      showToast('บันทึกผลตรวจประเมิน IOC ของท่านเรียบร้อยแล้วครับ!', 'success');
    } catch (err) {
      showToast('เกิดข้อผิดพลาดในการบันทึก IOC: ' + err.message, 'error');
    } finally {
      if (btn) btn.disabled = !STATE.iocCurrentData || !STATE.iocCurrentData.canEvaluate;
    }
  }

  function buildOfficialA4IocHtml(iocData) {
    const data = iocData || {};
    const subjectCode = String(data.subjectCode || '61');
    const subjectName = String(data.subjectName || SUBJECT_NAMES[subjectCode] || subjectCode);
    const round = String(data.round || 'PRE').toUpperCase();
    const roundLabel = round === 'POST' ? 'Post O-NET (ชุดทดสอบหลังติว)' : 'Pre O-NET (ชุดทดสอบก่อนติว)';
    const summary = data.iocSummary || { totalItems: 0, passingItemsCount: 0, overallAvgIoc: 0, evaluatedCount: 0, totalCommitteeCount: 0, items: [] };
    const reviews = Array.isArray(data.reviews) ? data.reviews : [];
    const schoolMap = {};
    (STATE.schools || []).forEach(s => { schoolMap[s.schoolId] = s.schoolName; });

    const introText = `ตามที่คณะกรรมการผู้รับผิดชอบจัดทำข้อสอบและตรวจสอบคุณภาพข้อสอบคู่ขนาน O-NET ประจำกลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 ได้ร่วมกันตรวจพิจารณาความสอดคล้องของข้อคำถามกับตัวชี้วัดและผังการสร้างข้อสอบ สทศ. (Index of Item-Objective Congruence : IOC) ในรายวิชา${subjectName} (รหัสวิชา ${subjectCode}) ชุด${roundLabel} โดยกำหนดเกณฑ์พิจารณาค่าดัชนีความสอดคล้องผ่านเกณฑ์ที่ IOC ตั้งแต่ 0.50 ขึ้นไป สรุปผลการประเมินรายข้อได้ดังต่อไปนี้`;

    const itemRows = (summary.items || []).map(it => {
      const hasIoc = hasFiniteNumber(it.ioc);
      const iocText = fmtFixed(it.ioc, 2, '-');
      const statusTxt = !hasIoc
        ? 'รอประเมิน'
        : (it.passed ? (it.minusOneCount > 0 ? 'ผ่าน (มีข้อทักท้วง -1)' : 'ผ่านเกณฑ์ (>= 0.50)') : 'ควรปรับปรุง (< 0.50)');
      const noteTxt = (it.comments || []).length
        ? `${statusTxt}: ${it.comments.map(c => `${c.teacherName}: ${c.comment}`).join(' ; ')}`
        : statusTxt;
      return `
        <tr>
          <td style="text-align:center;font-weight:700;">${it.itemNo}</td>
          <td style="text-align:left;">${escHtml(it.indicatorCode || '-')}</td>
          <td style="text-align:center;">${it.evaluatorCount}</td>
          <td style="text-align:center;">${it.plusOneCount}</td>
          <td style="text-align:center;">${it.zeroCount}</td>
          <td style="text-align:center;${it.minusOneCount > 0 ? 'color:#991B1B;font-weight:700;' : ''}">${it.minusOneCount}</td>
          <td style="text-align:center;font-weight:700;color:${hasIoc && !it.passed ? '#991B1B' : '#166534'};">${iocText}</td>
          <td style="text-align:left;">${escHtml(noteTxt)}</td>
        </tr>
      `;
    }).join('');

    const evalRows = reviews.length
      ? reviews.map((rv, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td style="text-align:left;">${escHtml(rv.teacherName || '-')}</td>
            <td style="text-align:left;">${escHtml(schoolMap[rv.schoolId] || rv.schoolId || '-')}</td>
            <td style="text-align:left;">${escHtml(rv.summaryNote || 'ตรวจประเมินครบถ้วนตามผัง สทศ.')}</td>
          </tr>
        `).join('')
      : '<tr><td colspan="4" style="text-align:center;">ยังไม่มีข้อมูลการบันทึกผลประเมิน IOC</td></tr>';

    const reportDate = formatThaiDateFull(new Date().toISOString().slice(0, 10));
    const reporter = STATE.currentTeacher && STATE.currentTeacher.fullName ? STATE.currentTeacher.fullName : 'ประธานคณะกรรมการตรวจประเมินข้อสอบ (IOC)';
    const avgIocA4Txt = Number(summary.evaluatedCount || 0) > 0 ? fmtFixed(summary.overallAvgIoc, 2, '0.00') : '- (รอตรวจ)';

    return `
      <div class="ioc-a4-doc" style="color:#000000;font-size:15.5pt;line-height:1.42;">
        <div style="text-align:center;font-size:20pt;font-weight:700;line-height:1.25;">แบบรายงานผลการตรวจประเมินความเที่ยงตรงเชิงเนื้อหาของข้อสอบ (IOC)</div>
        <div style="text-align:center;font-size:15.5pt;font-weight:700;line-height:1.35;margin-bottom:8pt;">โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)<br>ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569 — กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2</div>
        <p style="text-indent:2.5cm;text-align:justify;margin:6pt 0;line-height:1.45;word-wrap:break-word;overflow-wrap:break-word;">${escHtml(introText)}</p>
        <table class="doc-table" style="margin:8pt 0;">
          <tbody>
            <tr><td style="font-weight:700;width:30%;background:#F8FAFC;">รายวิชา / ชุดข้อสอบ</td><td style="font-weight:700;">${escHtml(subjectName)} (${escHtml(subjectCode)}) — ${escHtml(roundLabel)}</td></tr>
            <tr><td style="font-weight:700;background:#F8FAFC;">องค์ประชุมคณะกรรมการ</td><td>ประเมินแล้ว ${summary.evaluatedCount} จาก ${summary.totalCommitteeCount || summary.evaluatedCount} ท่าน</td></tr>
            <tr><td style="font-weight:700;background:#F8FAFC;">ผลสรุปภาพรวม IOC</td><td style="font-weight:700;">ผ่านเกณฑ์ (IOC &gt;= 0.50) จำนวน ${summary.passingItemsCount}/${summary.totalItems} ข้อ | ค่าเฉลี่ย IOC = ${escHtml(avgIocA4Txt)}</td></tr>
            <tr><td style="font-weight:700;background:#F8FAFC;">วันที่จัดทำรายงาน</td><td>${escHtml(reportDate)}</td></tr>
          </tbody>
        </table>
        <div class="print3x-heading" style="font-size:16pt;font-weight:700;margin-top:10pt;margin-bottom:4pt;break-after:avoid;page-break-after:avoid;">1. ตารางผลการประเมินค่าดัชนีความสอดคล้อง (IOC) รายข้อ</div>
        <table class="doc-table">
          <thead>
            <tr style="background:#EFECE6;">
              <th style="width:7%;text-align:center;">ข้อ</th>
              <th style="width:17%;text-align:center;">ตัวชี้วัด</th>
              <th style="width:9%;text-align:center;">ผู้ตรวจ</th>
              <th style="width:8%;text-align:center;">+1</th>
              <th style="width:8%;text-align:center;">0</th>
              <th style="width:8%;text-align:center;">-1</th>
              <th style="width:11%;text-align:center;">ค่า IOC</th>
              <th style="width:32%;text-align:center;">ผลประเมิน / ข้อเสนอแนะ</th>
            </tr>
          </thead>
          <tbody>${itemRows || '<tr><td colspan="8" style="text-align:center;">ไม่มีรายการข้อสอบ</td></tr>'}</tbody>
        </table>
        <div class="print3x-heading" style="font-size:16pt;font-weight:700;margin-top:12pt;margin-bottom:4pt;break-after:avoid;page-break-after:avoid;">2. รายชื่อคณะกรรมการผู้ตรวจประเมินคุณภาพข้อสอบ (IOC)</div>
        <table class="doc-table">
          <thead>
            <tr style="background:#EFECE6;">
              <th style="width:10%;text-align:center;">ลำดับ</th>
              <th style="width:34%;text-align:center;">ชื่อ - นามสกุล คณะกรรมการ</th>
              <th style="width:28%;text-align:center;">สถานศึกษา</th>
              <th style="width:28%;text-align:center;">ความเห็นเพิ่มเติม</th>
            </tr>
          </thead>
          <tbody>${evalRows}</tbody>
        </table>
        <div class="print3x-signature-block" style="margin-top:24pt;text-align:right;padding-right:1cm;break-inside:avoid;page-break-inside:avoid;">
          <div>ลงชื่อ .......................................................... ผู้รายงานผลการตรวจประเมิน</div>
          <div style="padding-right:2.2cm;">(${escHtml(reporter)})</div>
          <div style="padding-right:1.4cm;">วันที่จัดทำรายงาน: ${escHtml(reportDate)}</div>
        </div>
      </div>
    `;
  }

  const PRINT3X_MARGIN_PRESETS = {
    officialReport: { label: 'รายงานทางการ (บน 20 / ขวา 18 / ล่าง 20 / ซ้าย 25 มม.)', top: '20mm', right: '18mm', bottom: '20mm', left: '25mm' },
    saraban:        { label: 'ระเบียบสารบรรณ (บน 25 / ขวา 20 / ล่าง 20 / ซ้าย 30 มม.)', top: '25mm', right: '20mm', bottom: '20mm', left: '30mm' },
    compact:        { label: 'ประหยัดหน้ากระดาษ (บน 15 / ขวา 12 / ล่าง 15 / ซ้าย 18 มม.)', top: '15mm', right: '12mm', bottom: '15mm', left: '18mm' }
  };

  function print3xPopoutA4_(title, bodyHtml, presetKey = 'officialReport') {
    const cfg = PRINT3X_MARGIN_PRESETS[presetKey] || PRINT3X_MARGIN_PRESETS.officialReport;
    const baseHref = (window.location && window.location.href) ? window.location.href.replace(/[^/]*$/, '') : '';
    const fontUrlReg = baseHref ? (baseHref + 'fonts/THSarabun.ttf') : './fonts/THSarabun.ttf';
    const fontUrlBold = baseHref ? (baseHref + 'fonts/THSarabun-Bold.ttf') : './fonts/THSarabun-Bold.ttf';

    const cssRules = [
      "@font-face { font-family: 'TH SarabunPSK'; src: url('" + fontUrlReg + "') format('truetype'); font-weight: 400; font-style: normal; font-display: block; }",
      "@font-face { font-family: 'TH SarabunPSK'; src: url('" + fontUrlBold + "') format('truetype'); font-weight: 700; font-style: normal; font-display: block; }",
      '@page { size: A4 portrait; margin: 0; }',
      "* { box-sizing: border-box; font-family: 'TH SarabunPSK', 'Sarabun', sans-serif !important; font-synthesis: none !important; }",
      'html, body { margin: 0; padding: 0; background: #ffffff; color: #000000; font-size: 15.5pt; line-height: 1.42; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
      '.print3x-page-frame { width: 100%; border-collapse: collapse; border: none; margin: 0; padding: 0; }',
      '.print3x-page-frame > thead { display: table-header-group; }',
      '.print3x-page-frame > tfoot { display: table-footer-group; }',
      '.print3x-page-frame > thead > tr > td.print3x-frame-top { height: ' + cfg.top + '; border: none; padding: 0; }',
      '.print3x-page-frame > tfoot > tr > td.print3x-frame-bottom { height: ' + cfg.bottom + '; border: none; padding: 0; }',
      '.print3x-page-frame > tbody > tr > td.print3x-frame-body { border: none; padding: 0 ' + cfg.right + ' 0 ' + cfg.left + '; vertical-align: top; }',
      '.print3x-doc-body { width: 100%; color: #000000; font-size: 16pt; line-height: 1.4; }',
      '.print3x-doc-body p { margin: 6pt 0; line-height: 1.42; }',
      '.print3x-doc-body .th-word { display: inline; white-space: nowrap; }',
      '.print3x-doc-body .th-cj { display: inline; font-size: 0px; line-height: 0; white-space: nowrap; }',
      '.print3x-doc-body .th-wj { display: inline; font-size: 0px; line-height: 0; white-space: normal; }',
      '.print3x-doc-body table { width: 100%; border-collapse: collapse; margin: 6pt 0 10pt; table-layout: auto; }',
      '.print3x-doc-body table.doc-table { table-layout: fixed; }',
      '.print3x-doc-body table thead { display: table-header-group; }',
      '.print3x-doc-body table tr { break-inside: avoid; page-break-inside: avoid; }',
      '.print3x-doc-body table th, .print3x-doc-body table td { border: 1px solid #1e293b; padding: 4pt 6pt; font-size: 15pt; line-height: 1.35; vertical-align: middle; color: #000000; word-wrap: break-word; overflow-wrap: break-word; }',
      '.print3x-doc-body table th { background: #e2e8f0; font-weight: 700; text-align: center; }',
      'h1, h2, h3, .print3x-heading { break-after: avoid; page-break-after: avoid; }',
      '.print3x-signature-block { break-inside: avoid; page-break-inside: avoid; }',
      '.print3x-doc-body .diag-1page { font-size: 13pt; line-height: 1.2; }',
      '.print3x-doc-body .diag-1page table { margin: 3pt 0 5pt; table-layout: fixed; }',
      '.print3x-doc-body .diag-1page table th, .print3x-doc-body .diag-1page table td { padding: 1.8pt 3.5pt; font-size: 12.5pt; line-height: 1.15; }',
      '.print3x-doc-body .diag-1page table.diag-2col th, .print3x-doc-body .diag-1page table.diag-2col td { padding: 1.4pt 2.5pt; font-size: 12pt; line-height: 1.12; }',
      '.print3x-doc-body .diag-1page .diag-mid-sep { border-left: 2px solid #334155 !important; }'
    ].join('\n');

    let popup = null;
    try {
      popup = window.open('', '_blank', 'width=960,height=1080');
    } catch (e) {
      popup = null;
    }

    if (popup && popup.document) {
      try {
        popup.document.open();
        popup.document.write('<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>' + escHtml(title || 'พิมพ์รายงาน A4') + '</title></head><body></body></html>');
        popup.document.close();

        const stEl = popup.document.createElement('style');
        stEl.textContent = cssRules;
        popup.document.head.appendChild(stEl);

        popup.document.body.innerHTML =
          '<table class="print3x-page-frame">' +
          '<thead><tr><td class="print3x-frame-top"></td></tr></thead>' +
          '<tbody><tr><td class="print3x-frame-body"><div class="print3x-doc-body">' + bodyHtml + '</div></td></tr></tbody>' +
          '<tfoot><tr><td class="print3x-frame-bottom"></td></tr></tfoot>' +
          '</table>';

        let printed = false;
        const doPrint = () => {
          if (printed) return;
          printed = true;
          try { popup.focus(); popup.print(); } catch (err) {}
        };
        const fontsReady = (popup.document.fonts && popup.document.fonts.ready) ? popup.document.fonts.ready : Promise.resolve();
        fontsReady.then(() => setTimeout(doPrint, 180)).catch(() => setTimeout(doPrint, 300));
        setTimeout(doPrint, 1500);
        return true;
      } catch (err) {
        try { popup.close(); } catch (e2) {}
      }
    }

    /* Fallback if popup blocked: in-page dynamic @page print */
    const printArea = document.getElementById('printArea');
    if (printArea) printArea.innerHTML = bodyHtml;
    const oldSt = document.getElementById('print3x-fallback-page-style');
    if (oldSt && oldSt.parentNode) oldSt.parentNode.removeChild(oldSt);
    const dynSt = document.createElement('style');
    dynSt.id = 'print3x-fallback-page-style';
    dynSt.textContent = '@page { size: A4 portrait; margin: ' + cfg.top + ' ' + cfg.right + ' ' + cfg.bottom + ' ' + cfg.left + '; }';
    document.head.appendChild(dynSt);
    const cleanup = () => {
      const s = document.getElementById('print3x-fallback-page-style');
      if (s && s.parentNode) s.parentNode.removeChild(s);
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(cleanup, 4000);
    setTimeout(() => window.print(), 80);
    return false;
  }

  function updateIocPreviewMargins_(presetKey) {
    const sheet = document.getElementById('iocA4PreviewSheet');
    const cfg = PRINT3X_MARGIN_PRESETS[presetKey] || PRINT3X_MARGIN_PRESETS.officialReport;
    if (sheet) {
      sheet.style.padding = `${cfg.top} ${cfg.right} ${cfg.bottom} ${cfg.left}`;
    }
    STATE.iocPrintMarginPreset = presetKey;
  }

  function printCurrentIocA4Modal_() {
    const presetKey = (document.getElementById('iocPrintMarginSelect') && document.getElementById('iocPrintMarginSelect').value) || STATE.iocPrintMarginPreset || 'officialReport';
    const title = STATE.iocLastReportTitle || 'แบบรายงานผลการตรวจประเมิน IOC';
    const html = STATE.iocLastReportHtml || (document.getElementById('printArea') && document.getElementById('printArea').innerHTML) || '';
    if (!html) {
      showToast('ไม่พบเนื้อหารายงานสำหรับสั่งพิมพ์', 'error');
      return;
    }
    print3xPopoutA4_(title, html, presetKey);
  }

  async function resolveIocReportSource_(source = 'COMM') {
    if (source === 'ADMIN') {
      if (!STATE.adminIocCurrentData) await loadAdminIocDetail();
      return STATE.adminIocCurrentData;
    }
    if (!STATE.iocCurrentData) await loadExamIocData();
    return STATE.iocCurrentData;
  }

  async function previewAndPrintIocA4Report(source = 'COMM') {
    try {
      const iocData = await resolveIocReportSource_(source);
      if (!iocData) {
        showToast('ยังไม่มีข้อมูลผลการตรวจ IOC สำหรับสร้างรายงาน A4', 'error');
        return;
      }
      const reportHtml = buildOfficialA4IocHtml(iocData);
      STATE.iocLastReportHtml = reportHtml;
      STATE.iocLastReportTitle = `รายงานผลตรวจ_IOC_${iocData.round}_${iocData.subjectName}_2569`;
      const printArea = document.getElementById('printArea');
      if (printArea) printArea.innerHTML = reportHtml;

      const curPreset = STATE.iocPrintMarginPreset || 'officialReport';
      const cfg = PRINT3X_MARGIN_PRESETS[curPreset] || PRINT3X_MARGIN_PRESETS.officialReport;

      let overlay = document.getElementById('iocA4PreviewOverlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'iocA4PreviewOverlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'ตัวอย่างรายงานผลการตรวจ IOC มาตรฐานกระดาษ A4');
        overlay.style.overscrollBehavior = 'contain';
        overlay.className = 'no-print fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/80 p-4 pb-16 flex flex-col items-center';
        document.body.appendChild(overlay);
      }
      overlay.innerHTML = `
        <div class="sticky top-0 z-20 w-full max-w-[210mm] shrink-0 flex flex-wrap items-center justify-between gap-2 mb-3 bg-white text-slate-900 px-4 py-2.5 rounded-xl shadow-lg border border-slate-200">
          <div class="font-bold text-sm">ตัวอย่างรายงานผลการตรวจ IOC มาตรฐานกระดาษ A4 (TH SarabunPSK • print-3x)</div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="iocPrintMarginSelect" aria-label="เลือกระยะขอบกระดาษ A4" onchange="updateIocPreviewMargins_(this.value)" class="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-slate-50 text-slate-800">
              <option value="officialReport" ${curPreset === 'officialReport' ? 'selected' : ''}>ขอบมาตรฐานรายงาน (20/18/20/25 มม.)</option>
              <option value="saraban" ${curPreset === 'saraban' ? 'selected' : ''}>ขอบระเบียบสารบรรณ (25/20/20/30 มม.)</option>
              <option value="compact" ${curPreset === 'compact' ? 'selected' : ''}>ขอบประหยัดหน้า (15/12/15/18 มม.)</option>
            </select>
            <button type="button" onclick="printCurrentIocA4Modal_()" class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">🖨️ สั่งพิมพ์ / บันทึก PDF (A4)</button>
            <button type="button" onclick="document.getElementById('iocA4PreviewOverlay').remove()" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold">ปิดหน้าต่าง</button>
          </div>
        </div>
        <div id="iocA4PreviewSheet" class="w-full max-w-[210mm] shrink-0 bg-white text-slate-900 shadow-2xl rounded-sm" style="height:auto;min-height:297mm;padding:${cfg.top} ${cfg.right} ${cfg.bottom} ${cfg.left};box-sizing:border-box;">
          ${reportHtml}
        </div>
      `;
    } catch (err) {
      showToast('เปิดตัวอย่างรายงาน A4 ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  async function exportOfficialIocDocx(source = 'COMM') {
    try {
      const iocData = await resolveIocReportSource_(source);
      if (!iocData) {
        showToast('ยังไม่มีข้อมูลผลการตรวจ IOC สำหรับส่งออก Word', 'error');
        return;
      }
      if (typeof JSZip === 'undefined') {
        showToast('ไม่พบโมดูล JSZip สำหรับสร้างไฟล์ .docx', 'error');
        return;
      }
      const schoolNameMap = {};
      (STATE.schools || []).forEach(s => { schoolNameMap[s.schoolId] = s.schoolName; });
      const xml = buildOfficialIocReportDocumentXml({
        subjectCode: iocData.subjectCode,
        subjectName: iocData.subjectName,
        round: iocData.round,
        iocSummary: iocData.iocSummary,
        reviews: iocData.reviews,
        schoolNameMap,
        reporterName: STATE.currentTeacher ? STATE.currentTeacher.fullName : undefined
      });
      const binStr = atob(REPORT_DOCX_SKELETON_B64.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const zip = await JSZip.loadAsync(bytes);
      zip.file('word/document.xml', xml);
      const outBlob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        compression: 'DEFLATE'
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(outBlob);
      a.download = `รายงานผลตรวจ_IOC_${iocData.round}_${iocData.subjectName}_2569.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      showToast('ส่งออกรายงานผลตรวจ IOC ฉบับ Word (.docx) เรียบร้อยแล้วครับ!', 'success');
    } catch (err) {
      showToast('ส่งออกรายงาน Word (.docx) ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  function onPbSubjectChange() {
    const subEl = document.getElementById('pbSubject');
    const strandSel = document.getElementById('pbStrand');
    if (!subEl || !strandSel) return;
    const subCode = subEl.value || '61';
    const rows = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(subCode));
    const strandMap = new Map();
    rows.forEach(r => {
      if (!strandMap.has(String(r.strandNo))) strandMap.set(String(r.strandNo), r.strandName);
    });
    strandSel.innerHTML = Array.from(strandMap.entries()).map(([no, name]) =>
      `<option value="${escHtml(no)}">สาระที่ ${escHtml(no)} ${escHtml(name)}</option>`
    ).join('');
    onPbStrandChange();
  }

  function onPbStrandChange() {
    const subEl = document.getElementById('pbSubject');
    const strandEl = document.getElementById('pbStrand');
    const indSel = document.getElementById('pbIndicator');
    if (!subEl || !strandEl || !indSel) return;
    const subCode = subEl.value || '61';
    const strandNo = strandEl.value || '1';
    const rows = (STATE.blueprint || []).filter(r =>
      String(r.subjectCode) === String(subCode) && String(r.strandNo) === String(strandNo)
    );
    if (!rows.length) {
      indSel.innerHTML = '<option value="">-- ไม่พบตัวชี้วัด --</option>';
      return;
    }
    indSel.innerHTML = rows.map(r => {
      const desc = r.indicatorDesc ? ` — ${String(r.indicatorDesc).slice(0, 65)}` : '';
      return `<option value="${escHtml(r.indicatorCode)}">${escHtml(r.indicatorCode)}${escHtml(desc)}</option>`;
    }).join('');
  }

  function resetPracticeBankForm() {
    const titleEl = document.getElementById('pbFormTitle');
    const cancelBtn = document.getElementById('btnPbCancelEdit');
    const editIdEl = document.getElementById('pbEditItemId');
    if (titleEl) titleEl.textContent = 'ตรวจสอบ / แก้ไขรายข้อ หรือเพิ่มโจทย์เสริมด้วยตนเอง';
    if (cancelBtn) cancelBtn.classList.add('hidden');
    if (editIdEl) editIdEl.value = '';
    ['pbSummaryTitle', 'pbSummaryText', 'pbQuestionText', 'pbChoice1', 'pbChoice2', 'pbChoice3', 'pbChoice4', 'pbExplanation', 'pbImageUrl'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const correctEl = document.getElementById('pbCorrectChoice');
    if (correctEl) correctEl.value = '1';
    const saveBtn = document.getElementById('btnPbSave');
    if (saveBtn) {
      saveBtn.innerHTML = '<i data-lucide="save" class="w-4 h-4"></i><span>บันทึกโจทย์เข้าคลังฝึกออนไลน์</span>';
      refreshIcons();
    }
  }

  async function syncPracticeBankFromSubmittedDocs() {
    const subSel = document.getElementById('pbAutoSyncSubject');
    const subjectCode = subSel ? subSel.value : 'ALL';
    const resultBox = document.getElementById('pbAutoSyncResultBox');

    return withButtonBusy('btnSyncPracticeFromSubmitted', 'กำลังดึงโจทย์จากไฟล์ครู...', async () => {
      if (resultBox) {
        resultBox.classList.remove('hidden');
        resultBox.innerHTML = '⏳ กำลังสแกนไฟล์เอกสารยกระดับฯ (.docx) ที่คณะกรรมการส่งไว้ในระบบและสกัดโจทย์อัตโนมัติ...';
      }
      try {
        const res = await callGas('apiGetTutoringDocsForPracticeSync', {
          authToken: STATE.authToken || '',
          subjectCode
        });
        if (!res || !res.ok) {
          const msg = (res && res.error) || 'ไม่สามารถดึงไฟล์ต้นฉบับจาก Google Drive ได้';
          showToast(msg, 'error');
          if (resultBox) resultBox.innerHTML = `<span class="text-rose-500 font-bold">❌ ${escHtml(msg)}</span>`;
          return;
        }
        const docs = (res.docs || []).filter(d => d.base64Data);
        if (!docs.length) {
          const emptyMsg = 'ยังไม่พบไฟล์เอกสารยกระดับฯ (.docx) ที่ครูส่งไว้ในหมวดที่เลือก (เมื่อครูส่งไฟล์ที่เมนูย่อย 1 ระบบจะดึงโจทย์เข้าคลังให้ทันที หรือใช้ปุ่ม "เลือกไฟล์ .docx จากเครื่อง" ได้เลยครับ)';
          showToast(emptyMsg, 'info');
          if (resultBox) resultBox.innerHTML = `<span>ℹ️ ${escHtml(emptyMsg)}</span>`;
          return;
        }

        /* Group STUDENT + TEACHER files by (subjectCode | strandNo | subStandard) so paired files merge seamlessly */
        const groups = new Map();
        for (let i = 0; i < docs.length; i++) {
          const d = docs[i];
          const gKey = d.pairGroupId
            ? `PAIR_${d.pairGroupId}`
            : `${d.subjectCode || '61'}|${d.strandNo || '1'}|${d.subStandard || 'ALL'}`;
          if (!groups.has(gKey)) {
            groups.set(gKey, {
              subjectCode: d.subjectCode || '61',
              strandNo: d.strandNo || '1',
              subStandard: d.subStandard || 'ALL',
              teacherName: d.teacherName || '',
              studentDocXml: '',
              teacherDocXml: ''
            });
          }
          const unpacked = await unpackDocxWithMediaInBrowser_(d.base64Data);
          const grp = groups.get(gKey);
          if (String(d.targetAudience || '').toUpperCase() === 'STUDENT') {
            if (!grp.studentDocXml) grp.studentDocXml = unpacked.documentXml || '';
          } else {
            if (!grp.teacherDocXml) grp.teacherDocXml = unpacked.documentXml || '';
          }
        }

        const allExtractedItems = [];
        let totalSkippedNoKey = 0;
        groups.forEach((grp) => {
          const inds = (STATE.blueprint || [])
            .filter(b => b.subjectCode === grp.subjectCode && String(b.strandNo) === String(grp.strandNo))
            .map(b => b.indicatorCode);
          const ext = extractPracticeItemsFromTutoringDocxXml({
            studentDocXml: grp.studentDocXml,
            teacherDocXml: grp.teacherDocXml,
            subjectCode: grp.subjectCode,
            strandNo: grp.strandNo,
            subStandard: grp.subStandard,
            expectedIndicators: inds
          });
          totalSkippedNoKey += Number(ext.skippedNoKeyCount || 0);
          ext.items.forEach(it => {
            if (grp.teacherName) it.createdBy = `${grp.teacherName} (ดึงอัตโนมัติ)`;
            allExtractedItems.push(it);
          });
        });

        if (!allExtractedItems.length) {
          const warnTxt = totalSkippedNoKey > 0
            ? `พบไฟล์ต้นฉบับ ${docs.length} ไฟล์ และพบข้อคำถาม ${totalSkippedNoKey} ข้อ แต่ยังไม่พบเฉลยตัวเลือก 1–4 ในไฟล์ฉบับครู (กรุณาแนบไฟล์ฉบับครูที่มีตารางสรุปเฉลย ส่วนที่ 3 หรือบรรทัด "เฉลย ข้อ X: ตอบ ...")`
            : `สแกนไฟล์ต้นฉบับ ${docs.length} ไฟล์แล้ว ยังไม่พบข้อสอบปรนัย 4 ตัวเลือกที่กรอกข้อมูลแล้ว (หากไฟล์ยังเป็นข้อความตัวอย่างแม่แบบ กรุณาเติมโจทย์และเฉลยก่อนซิงค์ครับ)`;
          showToast(warnTxt, 'info');
          if (resultBox) resultBox.innerHTML = `<span>⚠️ ${escHtml(warnTxt)}</span>`;
          return;
        }

        const saveRes = await callGas('apiBulkUpsertPracticeItems', {
          authToken: STATE.authToken || '',
          items: allExtractedItems
        });
        if (!saveRes || !saveRes.ok) {
          const errTxt = (saveRes && saveRes.error) || 'บันทึกโจทย์ที่สกัดไม่สำเร็จ';
          showToast(errTxt, 'error');
          if (resultBox) resultBox.innerHTML = `<span class="text-rose-500 font-bold">❌ ${escHtml(errTxt)}</span>`;
          return;
        }

        const okTxt = `ซิงค์สำเร็จ! สกัดจากไฟล์ต้นฉบับ ${docs.length} ไฟล์ ได้โจทย์พร้อมสรุปความรู้ ${saveRes.totalProcessed} ข้อ (เพิ่มใหม่ ${saveRes.addedCount} ข้อ | อัปเดต ${saveRes.updatedCount} ข้อ)`;
        showToast(okTxt, 'success');
        if (resultBox) resultBox.innerHTML = `<span class="font-bold" style="color:var(--gw-accent);">✅ ${escHtml(okTxt)}</span>`;
        await loadPracticeBankList();
      } catch (err) {
        showToast('ซิงค์ข้อมูลไม่สำเร็จ: ' + err.message, 'error');
        if (resultBox) resultBox.innerHTML = `<span class="text-rose-500 font-bold">❌ ${escHtml(err.message)}</span>`;
      }
    });
  }

  async function importPracticeFromLocalDocxFiles(inputEl) {
    const files = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
    if (!files.length) return;
    const resultBox = document.getElementById('pbAutoSyncResultBox');
    const subjectCode = (document.getElementById('pbSubject') && document.getElementById('pbSubject').value) || '61';
    const strandNo = (document.getElementById('pbStrand') && document.getElementById('pbStrand').value) || '1';
    const inds = (STATE.blueprint || [])
      .filter(b => b.subjectCode === subjectCode && String(b.strandNo) === String(strandNo))
      .map(b => b.indicatorCode);

    return withButtonBusy('btnPbLocalDocxImport', 'กำลังอ่านไฟล์ .docx...', async () => {
      try {
        let studentDocXml = '';
        let teacherDocXml = '';
        for (let i = 0; i < files.length; i++) {
          const ab = await files[i].arrayBuffer();
          const xmls = await extractDocxXmlInBrowser(ab);
          const docXml = xmls.documentXml || '';
          if (/ฉบับครูผู้สอน|ส่วนที่\s*3\s*[:\-]?\s*เฉลย|คำตอบที่ถูก/i.test(docXml)) {
            teacherDocXml += '\n' + docXml;
          } else {
            studentDocXml += '\n' + docXml;
          }
        }
        /* If only one file was selected and classified as student, also pass as teacher in case inline keys exist */
        if (!teacherDocXml && studentDocXml) teacherDocXml = studentDocXml;

        const ext = extractPracticeItemsFromTutoringDocxXml({
          studentDocXml,
          teacherDocXml,
          subjectCode,
          strandNo,
          expectedIndicators: inds
        });
        if (!ext.items.length) {
          const msg = ext.skippedNoKeyCount > 0
            ? `พบโจทย์ ${ext.skippedNoKeyCount} ข้อในไฟล์ที่เลือก แต่ยังไม่พบเฉลยตัวเลือก 1–4 (สามารถเลือกคู่ทั้งไฟล์ฉบับนักเรียน + ไฟล์ฉบับครูพร้อมกันได้เลยครับ)`
            : 'ไม่พบโจทย์ปรนัย 4 ตัวเลือกพร้อมเฉลยในไฟล์ .docx ที่เลือก';
          showToast(msg, 'error');
          if (resultBox) {
            resultBox.classList.remove('hidden');
            resultBox.innerHTML = `<span class="text-amber-600 font-bold">⚠️ ${escHtml(msg)}</span>`;
          }
          return;
        }

        const saveRes = await callGas('apiBulkUpsertPracticeItems', {
          authToken: STATE.authToken || '',
          items: ext.items
        });
        if (!saveRes || !saveRes.ok) {
          showToast((saveRes && saveRes.error) || 'นำเข้าไม่สำเร็จ', 'error');
          return;
        }
        const okMsg = `นำเข้าจากไฟล์ .docx สำเร็จ ${saveRes.totalProcessed} ข้อ (เพิ่มใหม่ ${saveRes.addedCount} ข้อ | อัปเดต ${saveRes.updatedCount} ข้อ)`;
        showToast(okMsg, 'success');
        if (resultBox) {
          resultBox.classList.remove('hidden');
          resultBox.innerHTML = `<span class="font-bold" style="color:var(--gw-accent);">✅ ${escHtml(okMsg)}</span>`;
        }
        await loadPracticeBankList();
      } finally {
        inputEl.value = '';
      }
    });
  }

  async function loadPracticeBankList() {
    const filterEl = document.getElementById('pbFilterSubject');
    const subjectCode = filterEl ? filterEl.value : 'ALL';
    const res = await callGas('apiListPracticeItems', { subjectCode });
    const listBox = document.getElementById('pbItemsListBody');
    const countBadge = document.getElementById('pbCountBadge');
    if (!res || !res.ok) {
      if (listBox) listBox.innerHTML = '<div class="text-xs gw-text-danger">โหลดรายการข้อสอบไม่สำเร็จ</div>';
      return;
    }
    const items = res.items || [];
    STATE.practiceBankCache = items;
    if (countBadge) countBadge.textContent = `จำนวน ${items.length} ข้อ`;
    if (!listBox) return;
    if (!items.length) {
      listBox.innerHTML = '<div class="gw-subcard text-xs" style="color: var(--gw-muted);">ยังไม่มีข้อสอบในหมวดวิชานี้ สามารถกดปุ่ม <b>"ดึงโจทย์จากไฟล์ที่ครูส่งแล้วอัตโนมัติ"</b> ด้านบน หรือเพิ่มโจทย์ด้านซ้ายได้เลยครับ</div>';
      return;
    }

    listBox.innerHTML = items.map((it, idx) => {
      const imgUrl = String(it.imageUrl || '').split('|')[0].trim();
      const thumbSrc = imgUrl ? resolvePracticeAssetUrl_(imgUrl) : '';
      return `
      <div class="gw-subcard space-y-2">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold" style="background: var(--gw-accent-soft); color: var(--gw-accent);">
              ${idx + 1}. ${escHtml(SUBJECT_NAMES[it.subjectCode] || it.subjectCode)}
            </span>
            <span class="text-[11px] font-bold" style="color: var(--gw-muted);">
              สาระที่ ${escHtml(it.strandNo || '-')} | ${escHtml(it.indicatorCode || '-')}
            </span>
            ${thumbSrc ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-100 text-sky-800">🖼️ มีภาพประกอบ</span>' : ''}
            ${it.richContentJson ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">📊 มีตาราง</span>' : ''}
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="editPracticeBankItem('${escHtml(it.itemId)}')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold">แก้ไข</button>
            <button type="button" onclick="deletePracticeBankItem('${escHtml(it.itemId)}')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold" style="color: var(--gw-danger-ink);">ลบ</button>
          </div>
        </div>
        <div class="text-xs font-bold">${escHtml(it.summaryTitle)}</div>
        <div class="text-xs" style="color: var(--gw-muted);">คำถาม: ${escHtml(it.questionText)}</div>
        ${thumbSrc ? `<img src="${escHtml(thumbSrc)}" alt="ภาพประกอบ ${escHtml(it.itemId)}" class="max-h-24 rounded border bg-white p-1">` : ''}
        <div class="text-[11px]" style="color: var(--gw-accent);">
          เฉลยข้อ ${escHtml(it.correctChoice)} | ตัวเลือก 1) ${escHtml(it.choice1)} • 2) ${escHtml(it.choice2)} • 3) ${escHtml(it.choice3)} • 4) ${escHtml(it.choice4)}
        </div>
      </div>`;
    }).join('');
  }

  function editPracticeBankItem(itemId) {
    const it = (STATE.practiceBankCache || []).find(x => x.itemId === itemId);
    if (!it) return;
    document.getElementById('pbEditItemId').value = it.itemId;
    document.getElementById('pbSubject').value = it.subjectCode || '61';
    onPbSubjectChange();
    if (it.strandNo) document.getElementById('pbStrand').value = String(it.strandNo);
    onPbStrandChange();
    if (it.indicatorCode) document.getElementById('pbIndicator').value = it.indicatorCode;

    document.getElementById('pbSummaryTitle').value = it.summaryTitle || '';
    document.getElementById('pbSummaryText').value = it.summaryText || '';
    document.getElementById('pbQuestionText').value = it.questionText || '';
    document.getElementById('pbChoice1').value = it.choice1 || '';
    document.getElementById('pbChoice2').value = it.choice2 || '';
    document.getElementById('pbChoice3').value = it.choice3 || '';
    document.getElementById('pbChoice4').value = it.choice4 || '';
    document.getElementById('pbCorrectChoice').value = String(it.correctChoice || '1');
    document.getElementById('pbExplanation').value = it.explanation || '';
    const imgUrlEl = document.getElementById('pbImageUrl');
    if (imgUrlEl) imgUrlEl.value = it.imageUrl || '';

    const titleEl = document.getElementById('pbFormTitle');
    const cancelBtn = document.getElementById('btnPbCancelEdit');
    const saveBtn = document.getElementById('btnPbSave');
    if (titleEl) titleEl.textContent = '✏️ แก้ไขบทเรียน & โจทย์ฝึกออนไลน์';
    if (cancelBtn) cancelBtn.classList.remove('hidden');
    if (saveBtn) {
      saveBtn.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i><span>อัปเดตโจทย์ในคลังฝึกออนไลน์</span>';
      refreshIcons();
    }
    const formTitle = document.getElementById('pbFormTitle');
    if (formTitle && formTitle.scrollIntoView) formTitle.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function savePracticeBankItem() {
    const itemId = document.getElementById('pbEditItemId').value.trim();
    const subjectCode = document.getElementById('pbSubject').value;
    const strandNo = document.getElementById('pbStrand').value;
    const indicatorCode = document.getElementById('pbIndicator').value;
    const summaryTitle = document.getElementById('pbSummaryTitle').value.trim();
    const summaryText = document.getElementById('pbSummaryText').value.trim();
    const questionText = document.getElementById('pbQuestionText').value.trim();
    const choice1 = document.getElementById('pbChoice1').value.trim();
    const choice2 = document.getElementById('pbChoice2').value.trim();
    const choice3 = document.getElementById('pbChoice3').value.trim();
    const choice4 = document.getElementById('pbChoice4').value.trim();
    const correctChoice = document.getElementById('pbCorrectChoice').value;
    const explanation = document.getElementById('pbExplanation').value.trim();
    const imgUrlEl = document.getElementById('pbImageUrl');
    const imageUrl = imgUrlEl ? imgUrlEl.value.trim() : '';

    if (!summaryTitle || !questionText || !choice1 || !choice2 || !choice3 || !choice4) {
      showToast('กรุณากรอกชื่อเรื่อง คำถาม และตัวเลือก 1–4 ให้ครบถ้วนครับ', 'error');
      return;
    }

    const btn = document.getElementById('btnPbSave');
    if (btn) btn.disabled = true;
    try {
      const res = await callGas('apiSavePracticeItem', {
        authToken: STATE.authToken || '',
        itemId,
        subjectCode,
        strandNo,
        indicatorCode,
        summaryTitle,
        summaryText,
        questionText,
        choice1,
        choice2,
        choice3,
        choice4,
        correctChoice,
        explanation,
        imageUrl
      });
      if (!res || !res.ok) {
        showToast((res && res.error) || 'บันทึกโจทย์ไม่สำเร็จ', 'error');
        return;
      }
      showToast(itemId ? 'อัปเดตข้อสอบในคลังเรียบร้อยแล้วครับ' : 'เพิ่มข้อสอบใหม่เข้าคลังฝึกออนไลน์เรียบร้อยแล้วครับ', 'success');
      resetPracticeBankForm();
      await loadPracticeBankList();
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function deletePracticeBankItem(itemId) {
    const it = (STATE.practiceBankCache || []).find(x => x.itemId === itemId);
    openCustomModal({
      title: 'ลบข้อสอบออกจากคลังฝึกออนไลน์',
      subtitle: 'ข้อสอบที่ลบจะไม่แสดงในห้องเรียนนักเรียน ป.6 อีกต่อไป',
      bodyHtml: `<div class="text-xs leading-relaxed">ต้องการลบโจทย์เรื่อง <b>${escHtml(it ? it.summaryTitle : itemId)}</b> ใช่หรือไม่ครับ?</div>`,
      confirmText: 'ยืนยันลบโจทย์',
      danger: true,
      onConfirm: async () => {
        const res = await callGas('apiDeletePracticeItem', {
          authToken: STATE.authToken || '',
          itemId
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'ลบโจทย์ไม่สำเร็จ', 'error');
          return false;
        }
        if (document.getElementById('pbEditItemId').value === itemId) resetPracticeBankForm();
        showToast('ลบข้อสอบออกจากคลังเรียบร้อยแล้วครับ', 'success');
        await loadPracticeBankList();
      }
    });
  }

  /* ========================================================================
   * 7B. TAB 3: P.6 SUBJECT TEACHER / INSTRUCTOR WORKSPACE
   *     (1. DOWNLOAD 15-STRAND DOCS, 2. WEAKNESS <50%, 3. ONLINE PRACTICE)
   * ======================================================================== */
  function switchInstructorSubTab(sub) {
    ['MATERIALS', 'WEAKNESS', 'PRACTICE'].forEach(k => {
      const panel = document.getElementById('instPanel_' + k);
      if (panel) panel.classList.toggle('hidden', k !== sub);
      const btn = document.getElementById('instSub_' + k);
      if (btn) btn.classList.toggle('is-active', k === sub);
    });
    if (sub === 'MATERIALS') loadInstructorMaterials();
    if (sub === 'WEAKNESS') loadInstructorWeaknessView();
    if (sub === 'PRACTICE') loadInstructorPracticeTracking();
  }

  async function loadInstructorMaterials() {
    const res = await callGas('apiGetSubmissionsList', { authToken: STATE.authToken || '' });
    if (res && res.ok) {
      STATE.cachedSubmissions = res.submissions || [];
    }
    renderInstructorMaterialsGrid();
  }

  function filterInstructorMaterials(subCode) {
    STATE.instructorSubFilter = subCode || 'ALL';
    ['ALL', '61', '64', '65', '63'].forEach(code => {
      const btn = document.getElementById('instMatSub_' + code);
      if (btn) btn.classList.toggle('is-active', code === STATE.instructorSubFilter);
    });
    renderInstructorMaterialsGrid();
  }

  function filterInstructorMaterialCategory(cat) {
    STATE.instMatCatFilter = cat || 'ALL';
    ['ALL', 'MERGED_BOOK', 'PREPOST_EXAM', 'TUTORING_STRAND'].forEach(k => {
      const btn = document.getElementById('instMatCat_' + k);
      if (!btn) return;
      btn.className = (k === STATE.instMatCatFilter ? 'gw-btn-primary' : 'gw-btn-soft') + ' !py-1.5 !px-3 text-xs';
    });
    renderInstructorMaterialsGrid();
  }

  function renderInstructorMaterialsGrid() {
    const grid = document.getElementById('instMaterialsGrid');
    const summaryBar = document.getElementById('instMaterialsSummaryBar');
    const featuredBox = document.getElementById('instFeaturedMaterials');
    if (!grid || !summaryBar) return;

    const filterSub = STATE.instructorSubFilter || 'ALL';
    const catFilter = STATE.instMatCatFilter || 'ALL';
    const subs = (STATE.cachedSubmissions || []).map(normalizeSubMetaClient_);

    if (featuredBox) {
      const featured = subs.filter(s => {
        if (s.reviewStatus === 'ส่งแก้') return false;
        if (filterSub !== 'ALL' && String(s.subjectCode) !== filterSub) return false;
        if (catFilter === 'TUTORING_STRAND') return false;
        if (catFilter !== 'ALL' && s.docCategory !== catFilter) return false;
        return s.docCategory === 'MERGED_BOOK' || s.docCategory === 'PREPOST_EXAM';
      }).sort((a, b) => (isApprovedSubmissionStatus_(b.reviewStatus) ? 1 : 0) - (isApprovedSubmissionStatus_(a.reviewStatus) ? 1 : 0));

      if (featured.length) {
        featuredBox.classList.remove('hidden');
        featuredBox.innerHTML = `
          <div class="text-xs font-bold" style="color: var(--gw-accent);">⭐ เอกสารรวมเล่มสมบูรณ์ และ ข้อสอบคู่ขนาน Pre-Post O-NET (${featured.length} รายการ)</div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${featured.map(doc => {
              const isOk = isApprovedSubmissionStatus_(doc.reviewStatus);
              return `
                <div class="gw-subcard space-y-2 border-2" style="border-color: ${doc.targetAudience === 'STUDENT' ? 'var(--gw-accent-soft)' : '#FECACA'};">
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <span class="font-bold text-xs">${escHtml(SUBJECT_NAMES[doc.subjectCode] || doc.subjectCode)} | ${escHtml(doc.strandNo)}</span>
                    <div class="flex flex-wrap gap-1">${formatSubmissionCardBadges_(doc)} <span class="${isOk ? 'gw-badge-success' : 'gw-badge-warn'}">${escHtml(isOk ? '✓ พร้อมใช้' : (doc.reviewStatus || 'รอตรวจ'))}</span></div>
                  </div>
                  <div class="text-xs font-bold">${escHtml(doc.fileName)}</div>
                  <div class="text-[11px]" style="color: var(--gw-muted);">${escHtml(doc.subStandard || '')} | จัดทำโดย: ${escHtml(doc.teacherName)}</div>
                  <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="openSubmissionPreviewModal('${escHtml(doc.submissionId)}', 'MATERIAL')" class="gw-btn-soft !py-1.5 !px-3 text-xs !font-bold" style="color: var(--gw-accent);">👁️ พรีวิวดูเนื้อหา</button>
                    ${doc.pdfFileUrl ? `<a href="${escHtml(doc.pdfFileUrl)}" target="_blank" class="gw-btn-primary !py-1.5 !px-3 text-xs">📄 โหลด PDF (${doc.targetAudience === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู'})</a>` : ''}
                    <a href="${escHtml(doc.driveFileUrl)}" target="_blank" class="${doc.pdfFileUrl ? 'gw-btn-soft' : 'gw-btn-primary'} !py-1.5 !px-3 text-xs !font-bold">📝 โหลด Word (.docx)</a>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else {
        featuredBox.classList.add('hidden');
        featuredBox.innerHTML = '';
      }
    }

    const subjectOrder = ['64', '61', '65', '63'];
    const strandGroups = [];
    subjectOrder.forEach(subCode => {
      const bpRows = (STATE.blueprint || []).filter(r => String(r.subjectCode) === subCode);
      const mapByStrand = new Map();
      bpRows.forEach(r => {
        const key = String(r.strandNo);
        if (!mapByStrand.has(key)) {
          mapByStrand.set(key, {
            subjectCode: subCode,
            subjectName: SUBJECT_NAMES[subCode] || subCode,
            strandNo: key,
            strandName: r.strandName || '',
            indicators: []
          });
        }
        mapByStrand.get(key).indicators.push(r.indicatorCode);
      });
      mapByStrand.forEach(val => strandGroups.push(val));
    });

    let totalUploadedStrands = 0;
    let totalApprovedStrands = 0;

    strandGroups.forEach(g => {
      const matching = subs
        .filter(s => String(s.subjectCode) === g.subjectCode && String(s.strandNo) === g.strandNo && s.reviewStatus !== 'ส่งแก้' && (catFilter === 'ALL' || s.docCategory === catFilter))
        .sort((a, b) => (isApprovedSubmissionStatus_(a.reviewStatus) ? 0 : 1) - (isApprovedSubmissionStatus_(b.reviewStatus) ? 0 : 1));
      const approved = matching.filter(s => isApprovedSubmissionStatus_(s.reviewStatus));
      g.allUploads = matching;
      g.hasApproved = approved.length > 0;
      if (matching.length > 0) totalUploadedStrands++;
      if (approved.length > 0) totalApprovedStrands++;
    });

    const visibleStrands = filterSub === 'ALL'
      ? strandGroups
      : strandGroups.filter(g => g.subjectCode === filterSub);

    summaryBar.textContent =
      `สรุปคลังเอกสารติวรายสาระ: มีไฟล์เข้าระบบแล้ว ${totalUploadedStrands} / ${strandGroups.length} สาระ | ตรวจผ่านพร้อมนำไปสอนแล้ว ${totalApprovedStrands} สาระ`;

    if (!visibleStrands.length) {
      grid.innerHTML = '<div class="gw-subcard text-xs" style="color: var(--gw-muted);">กำลังโหลดโครงสร้าง 15 สาระการเรียนรู้...</div>';
      return;
    }

    grid.innerHTML = visibleStrands.map(g => {
      const uploads = g.allUploads || [];
      const indPreview = g.indicators.slice(0, 6).join(', ') + (g.indicators.length > 6 ? ` (+อีก ${g.indicators.length - 6})` : '');
      if (!uploads.length) {
        return `
          <div class="gw-subcard flex flex-col justify-between space-y-2.5 opacity-85">
            <div class="space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold" style="background: var(--gw-input-bg); border: 1px solid var(--gw-line);">
                  ${escHtml(g.subjectName)} (${escHtml(g.subjectCode)}) | สาระที่ ${escHtml(g.strandNo)}
                </span>
                <span class="text-[11px] font-bold" style="color: var(--gw-muted);">ยังไม่มีไฟล์ในหมวดนี้</span>
              </div>
              <div class="text-sm font-bold">${escHtml(g.strandName)}</div>
              <div class="text-xs" style="color: var(--gw-muted);">ตัวชี้วัด (${g.indicators.length}): ${escHtml(indPreview)}</div>
            </div>
            <div class="text-xs pt-1 border-t" style="border-color: var(--gw-line); color: var(--gw-muted);">
              เมื่อคณะกรรมการจัดทำเอกสารอัปโหลดไฟล์สาระนี้แล้ว ปุ่มดาวน์โหลดฉบับนักเรียนและฉบับครูจะแสดงที่นี่ทันทีครับ
            </div>
          </div>
        `;
      }

      const filesHtml = uploads.map(doc => {
        const isDocApproved = isApprovedSubmissionStatus_(doc.reviewStatus);
        const badgeClass = isDocApproved ? 'gw-badge-success' : 'gw-badge-warn';
        const badgeText = isDocApproved ? '✓ ผ่านพร้อมใช้สอน' : (doc.reviewStatus || 'รอตรวจ');
        const subStdLabel = doc.subStandard && doc.subStandard !== 'ALL' ? `มาตรฐาน ${doc.subStandard} • ` : '';
        const edBtnLabel = doc.targetAudience === 'STUDENT' ? '📘 ฉบับนักเรียน' : '📕 ฉบับครู (มีเฉลย)';
        return `
          <div class="pt-2 border-t space-y-2" style="border-color: var(--gw-line);">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span style="color: var(--gw-muted);">
                ${escHtml(subStdLabel)}จัดทำโดย: <b style="color: var(--gw-ink);">${escHtml(doc.teacherName)}</b> (${escHtml(getSchoolShortName(doc.schoolId))})
              </span>
              <div class="flex flex-wrap gap-1">${formatSubmissionCardBadges_(doc)} <span class="${badgeClass}">${escHtml(badgeText)}</span></div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" onclick="openSubmissionPreviewModal('${escHtml(doc.submissionId)}', 'MATERIAL')" class="gw-btn-soft !py-2 !px-3 text-xs !font-bold" style="color: var(--gw-accent);">
                <span>👁️ พรีวิวดูเนื้อหา</span>
              </button>
              ${doc.pdfFileUrl ? `
                <a href="${escHtml(doc.pdfFileUrl)}" target="_blank" class="gw-btn-primary !py-2 !px-3 text-xs">
                  <span>📄 PDF ${edBtnLabel}</span>
                </a>
              ` : ''}
              <a href="${escHtml(doc.driveFileUrl)}" target="_blank" class="${doc.pdfFileUrl ? 'gw-btn-soft' : 'gw-btn-primary'} !py-2 !px-3 text-xs !font-bold">
                <span>📝 Word (.docx) ${edBtnLabel}</span>
              </a>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="gw-subcard flex flex-col justify-between space-y-2.5" style="${g.hasApproved ? 'border-color: var(--gw-accent-soft);' : ''}">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold" style="background: var(--gw-accent-soft); color: var(--gw-accent);">
                ${escHtml(g.subjectName)} (${escHtml(g.subjectCode)}) | สาระที่ ${escHtml(g.strandNo)}
              </span>
              <span class="${g.hasApproved ? 'gw-badge-success' : 'gw-badge-warn'}">
                มี ${uploads.length} ไฟล์
              </span>
            </div>
            <div class="text-sm font-bold">${escHtml(g.strandName)}</div>
            <div class="text-xs" style="color: var(--gw-muted);">ตัวชี้วัด (${g.indicators.length}): ${escHtml(indPreview)}</div>
          </div>
          <div class="space-y-2">${filesHtml}</div>
        </div>
      `;
    }).join('');
  }

  async function loadInstructorWeaknessView() {
    const schoolEl = document.getElementById('instWeakSchoolId');
    const subEl = document.getElementById('instWeakSubjectCode');
    if (!schoolEl || !subEl) return;
    const schoolId = schoolEl.value || 'ALL';
    const subjectCode = subEl.value || '61';

    const res = await callGas('apiGetSchoolAnalytics', { schoolId, subjectCode });
    if (!res || !res.ok) return;
    const r = res.report;
    const inds = r.indicatorBreakdown || [];
    const weakCount = inds.filter(i => i.isWeak).length;

    const rAvgGain = hasFiniteNumber(r.avgGain) ? Number(r.avgGain) : 0;
    document.getElementById('instWeakKpiCards').innerHTML = `
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนเฉลี่ย Pre O-NET (<span class="gw-tabular">${r.preCount}</span> คน)</div>
        <div class="text-2xl font-bold mt-1 gw-tabular">${fmtFixed(r.preAvg, 2, '0.00')}</div>
      </div>
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนเฉลี่ย Post O-NET (<span class="gw-tabular">${r.postCount}</span> คน)</div>
        <div class="text-2xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${fmtFixed(r.postAvg, 2, '0.00')}</div>
      </div>
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">ค่าพัฒนาการเฉลี่ย (Gain)</div>
        <div class="text-2xl font-bold mt-1 gw-tabular" style="color: ${rAvgGain >= 0 ? 'var(--gw-accent)' : 'var(--gw-danger-ink)'};">${rAvgGain >= 0 ? '+' : ''}${fmtFixed(rAvgGain, 2, '0.00')}</div>
      </div>
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">ตัวชี้วัดจุดอ่อน (&lt;50%)</div>
        <div class="text-2xl font-bold mt-1 gw-tabular" style="color: ${weakCount > 0 ? 'var(--gw-danger-ink)' : 'var(--gw-accent)'};">${weakCount} / ${inds.length} ตัวชี้วัด</div>
      </div>
    `;

    const indBox = document.getElementById('instWeakIndicatorsBox');
    if (!inds.length) {
      indBox.innerHTML = '<div class="gw-subcard text-xs" style="color: var(--gw-muted);">ยังไม่มีข้อมูลผลคะแนนสอบในวิชานี้ (เมื่อครูวิชาการบันทึกกระดาษคำตอบแล้ว ระบบจะจัดลำดับตัวชี้วัดจุดอ่อนให้ทันทีครับ)</div>';
    } else {
      indBox.innerHTML = inds.map((ind, idx) => {
        const latestPct = Number((r.postCount > 0 ? ind.postMasteryPct : ind.preMasteryPct) || 0);
        const desc = getIndicatorDesc(ind.indicatorCode);
        return `
          <div class="gw-subcard space-y-1.5" style="${ind.isWeak ? 'border-color: var(--gw-danger-border);' : ''}">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-bold text-xs">
                ${idx + 1}. ${escHtml(ind.indicatorCode)}
                <span class="font-normal opacity-75">| สาระที่ ${escHtml(ind.strandNo)}</span>
              </div>
              <span class="${ind.isWeak ? 'gw-badge-danger' : 'gw-badge-success'}">
                ${ind.isWeak ? 'ควรเร่งติวเสริม (<50%)' : 'ผ่านเกณฑ์ (≥50%)'}
              </span>
            </div>
            ${desc ? `<div class="text-xs leading-relaxed" style="color: var(--gw-muted);">${escHtml(desc)}</div>` : ''}
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs gw-tabular" style="color: var(--gw-muted);">
              <span>ก่อนติว (Pre): <b style="color: var(--gw-ink);">${fmtFixed(ind.preMasteryPct, 1, '0.0')}%</b></span>
              <span>หลังติว (Post): <b style="color: var(--gw-accent);">${fmtFixed(ind.postMasteryPct, 1, '0.0')}%</b></span>
            </div>
            <div class="gw-progress-track">
              <div class="gw-progress-fill" style="width: ${Math.min(100, Math.max(0, latestPct))}%; ${ind.isWeak ? 'background: var(--gw-danger-ink);' : ''}"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    const stuBox = document.getElementById('instWeakStudentsTable');
    const stus = r.allStudents || [];
    if (!stus.length) {
      stuBox.innerHTML = '<div class="gw-subcard text-xs" style="color: var(--gw-muted);">ยังไม่มีคะแนนสอบรายบุคคลในโรงเรียนและรายวิชานี้</div>';
    } else {
      stuBox.innerHTML = `
        <table class="gw-table">
          <thead>
            <tr>
              <th class="text-center">#</th>
              <th>ชื่อ - นามสกุลนักเรียน</th>
              <th class="text-center">Pre O-NET</th>
              <th class="text-center">Post O-NET</th>
              <th class="text-center">พัฒนาการ</th>
            </tr>
          </thead>
          <tbody>
            ${stus.map((st, idx) => `
              <tr>
                <td class="text-center font-bold gw-tabular">${idx + 1}</td>
                <td class="font-semibold">${escHtml(st.studentName || st.studentId)}</td>
                <td class="text-center gw-tabular">${fmtFixed(st.preScore, 2, '-')}</td>
                <td class="text-center font-bold gw-tabular" style="color: var(--gw-accent);">${fmtFixed(st.postScore, 2, '-')}</td>
                <td class="text-center font-bold gw-tabular" style="color: ${hasFiniteNumber(st.gain) && Number(st.gain) < 0 ? 'var(--gw-danger-ink)' : 'var(--gw-accent)'};">
                  ${hasFiniteNumber(st.gain) ? ((Number(st.gain) >= 0 ? '+' : '') + fmtFixed(st.gain, 2, '0.00')) : '-'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  }

  async function loadInstructorPracticeTracking() {
    const schoolEl = document.getElementById('instPracSchoolId');
    const subEl = document.getElementById('instPracSubjectCode');
    if (!schoolEl || !subEl) return;
    const schoolId = schoolEl.value || 'ALL';
    const subjectCode = subEl.value || 'ALL';

    const res = await callGas('apiGetSchoolPracticeOverview', { schoolId, subjectCode });
    if (!res || !res.ok) return;
    const sum = res.summary || {};
    STATE.instructorPracticeCache = {
      schoolId,
      summary: sum,
      students: res.students || []
    };

    document.getElementById('instPracKpiCards').innerHTML = `
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">นักเรียน ป.6 ทั้งหมด</div>
        <div class="text-2xl font-bold mt-1 gw-tabular">${sum.totalStudents || 0} คน</div>
      </div>
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">เข้าฝึกทำโจทย์ออนไลน์แล้ว</div>
        <div class="text-2xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${sum.activeStudentsCount || 0} / ${sum.totalStudents || 0} คน</div>
      </div>
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">จำนวนครั้งที่ทำโจทย์รวม</div>
        <div class="text-2xl font-bold mt-1 gw-tabular">${sum.totalAttemptsAll || 0} ครั้ง</div>
      </div>
      <div class="gw-subcard">
        <div class="text-xs font-bold" style="color: var(--gw-muted);">ความแม่นยำเฉลี่ย</div>
        <div class="text-2xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${sum.avgAccuracyPct || 0}%</div>
      </div>
    `;

    renderInstructorPracticeTable();
  }

  function renderInstructorPracticeTable() {
    const tblBox = document.getElementById('instPracStudentsTable');
    if (!tblBox) return;
    const cache = STATE.instructorPracticeCache || { schoolId: 'ALL', students: [] };
    const schoolId = cache.schoolId || 'ALL';
    const baseStudents = cache.students || [];

    if (!baseStudents.length) {
      tblBox.innerHTML = '<div class="gw-subcard text-xs" style="color: var(--gw-muted);">ยังไม่มีรายชื่อนักเรียน ป.6 ในโรงเรียนที่เลือก (คุณครูวิชาการสามารถนำเข้ารายชื่อจากไฟล์ Excel ได้ที่เมนู 4. ครูวิชาการ)</div>';
      return;
    }

    const compFilterEl = document.getElementById('instPracCompletionFilter');
    const sortByEl = document.getElementById('instPracSortBy');
    const compMode = compFilterEl ? compFilterEl.value : 'ALL';
    const sortMode = sortByEl ? sortByEl.value : 'NO_ASC';

    let rows = baseStudents.filter(st => {
      const att = Number(st.attemptCount || 0);
      const pct = Number(st.progressPct || 0);
      if (compMode === 'NOT_STARTED' || compMode === 'NONE' || compMode === 'ZERO') return att === 0;
      if (compMode === 'ACTIVE' || compMode === 'STARTED') return att > 0;
      if (compMode === 'COMPLETE' || compMode === 'COMPLETED' || compMode === 'DONE') return pct >= 100;
      if (compMode === 'IN_PROGRESS' || compMode === 'PARTIAL') return att > 0 && pct < 100;
      return true;
    });

    rows = rows.slice().sort((a, b) => {
      if (sortMode === 'PROGRESS_DESC' || sortMode === 'PCT_DESC') {
        return (Number(b.progressPct || 0) - Number(a.progressPct || 0)) || (Number(b.accuracyPct || 0) - Number(a.accuracyPct || 0));
      }
      if (sortMode === 'PROGRESS_ASC' || sortMode === 'PCT_ASC') {
        return (Number(a.progressPct || 0) - Number(b.progressPct || 0)) || (Number(a.studentNo || 0) - Number(b.studentNo || 0));
      }
      if (sortMode === 'ACCURACY_DESC' || sortMode === 'ACC_DESC') {
        return (Number(b.accuracyPct || 0) - Number(a.accuracyPct || 0)) || (Number(b.progressPct || 0) - Number(a.progressPct || 0));
      }
      if (sortMode === 'ATTEMPTS_DESC') {
        return Number(b.attemptCount || 0) - Number(a.attemptCount || 0);
      }
      return (Number(a.studentNo || 0) - Number(b.studentNo || 0)) || String(a.fullName || '').localeCompare(String(b.fullName || ''), 'th');
    });

    if (!rows.length) {
      tblBox.innerHTML = '<div class="gw-subcard text-xs" style="color: var(--gw-muted);">ไม่พบรายชื่อนักเรียนที่ตรงกับตัวกรองสถานะการฝึกทำ</div>';
      return;
    }

    tblBox.innerHTML = `
      <table class="gw-table">
        <thead>
          <tr>
            <th class="text-center">เลขที่</th>
            <th>ชื่อ - นามสกุลนักเรียน</th>
            <th class="text-center">ห้อง</th>
            <th class="text-center">บทเรียนที่ตอบถูก</th>
            <th class="text-center">ฝึกสะสม</th>
            <th class="text-center">ตอบถูกเฉลี่ย</th>
            <th class="text-center">เข้าฝึกล่าสุด</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(st => {
            const lastStr = st.lastPracticedAt ? formatThaiDateFull(String(st.lastPracticedAt).slice(0, 10)) : 'ยังไม่เข้าฝึก';
            return `
              <tr>
                <td class="text-center font-bold gw-tabular">${escHtml(st.studentNo)}</td>
                <td class="font-semibold">
                  ${escHtml(st.fullName)}
                  ${schoolId === 'ALL' ? `<span class="text-[11px] opacity-70">(${escHtml(getSchoolShortName(st.schoolId))})</span>` : ''}
                </td>
                <td class="text-center">${escHtml(formatDisplayClass_(st.room))}</td>
                <td class="text-center font-bold gw-tabular" style="color: var(--gw-accent);">${st.doneCount} / ${st.totalItems} (${st.progressPct}%)</td>
                <td class="text-center gw-tabular">${st.attemptCount} ครั้ง</td>
                <td class="text-center font-bold gw-tabular">${st.attemptCount > 0 ? st.accuracyPct + '%' : '-'}</td>
                <td class="text-center" style="color: ${st.attemptCount > 0 ? 'var(--gw-ink)' : 'var(--gw-muted)'};">${escHtml(lastStr)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  /* ========================================================================
   * 8. TAB 3: SCHOOL ACADEMIC TEACHER (DIGITAL ANSWER SHEET, ROSTER, A4 REPORT)
   * ======================================================================== */
  function switchAcademicSubTab(sub) {
    ['GRADING', 'REPORT', 'ROSTER', 'MATERIALS'].forEach(k => {
      const panel = document.getElementById('acadPanel_' + k);
      if (panel) panel.classList.toggle('hidden', k !== sub);
      const btn = document.getElementById('acadSub_' + k);
      if (btn) btn.classList.toggle('is-active', k === sub);
    });
    if (sub === 'REPORT') loadSchoolAnalyticsReport();
    if (sub === 'ROSTER') refreshRosterTable();
    if (sub === 'MATERIALS') loadAcademicMaterials();
  }

  async function loadAcademicMaterials() {
    const res = await callGas('apiGetSubmissionsList', { authToken: STATE.authToken || '' });
    if (res && res.ok) {
      STATE.cachedSubmissions = res.submissions || [];
    }
    renderAcademicMaterialsGrid();
  }

  function filterAcademicMaterials(subCode) {
    STATE.acadSubFilter = subCode || 'ALL';
    ['ALL', '61', '64', '65', '63'].forEach(k => {
      const btn = document.getElementById('acadMatSub_' + k);
      if (btn) btn.classList.toggle('is-active', k === STATE.acadSubFilter);
    });
    renderAcademicMaterialsGrid();
  }

  function filterAcademicMaterialCategory(cat) {
    STATE.acadCatFilter = cat || 'ALL';
    ['ALL', 'MERGED_BOOK', 'PREPOST_EXAM', 'TUTORING_STRAND'].forEach(k => {
      const btn = document.getElementById('acadMatCat_' + k);
      if (!btn) return;
      btn.className = (k === STATE.acadCatFilter ? 'gw-btn-primary' : 'gw-btn-soft') + ' !py-1.5 !px-3 text-xs';
    });
    renderAcademicMaterialsGrid();
  }

  function renderAcademicMaterialsGrid() {
    const grid = document.getElementById('acadMaterialsGrid');
    const summaryBar = document.getElementById('acadMaterialsSummaryBar');
    if (!grid || !summaryBar) return;

    const subFilter = STATE.acadSubFilter || 'ALL';
    const catFilter = STATE.acadCatFilter || 'ALL';
    const allSubs = (STATE.cachedSubmissions || []).map(normalizeSubMetaClient_).filter(s => s.reviewStatus !== 'ส่งแก้');
    const rank = (x) => (x.docCategory === 'MERGED_BOOK' ? 0 : (x.docCategory === 'PREPOST_EXAM' ? 1 : 2));
    const filtered = allSubs.filter(s => {
      if (subFilter !== 'ALL' && String(s.subjectCode) !== subFilter) return false;
      if (catFilter !== 'ALL' && s.docCategory !== catFilter) return false;
      return true;
    }).sort((a, b) => {
      const aOk = isApprovedSubmissionStatus_(a.reviewStatus) ? 0 : 1;
      const bOk = isApprovedSubmissionStatus_(b.reviewStatus) ? 0 : 1;
      return aOk - bOk || rank(a) - rank(b) || Number(a.strandNo || 99) - Number(b.strandNo || 99);
    });

    const approvedCount = filtered.filter(s => isApprovedSubmissionStatus_(s.reviewStatus)).length;
    summaryBar.textContent = `พบไฟล์เอกสารในคลังกลาง ${filtered.length} รายการ (ตรวจผ่านพร้อมพิมพ์แจก/ใช้สอนแล้ว ${approvedCount} รายการ)`;

    if (!filtered.length) {
      grid.innerHTML = '<div class="gw-subcard md:col-span-2 text-xs" style="color: var(--gw-muted);">ยังไม่มีไฟล์เอกสารหรือข้อสอบ Pre-Post ในหมวดที่เลือกครับ</div>';
      return;
    }

    grid.innerHTML = filtered.map(doc => {
      const isOk = isApprovedSubmissionStatus_(doc.reviewStatus);
      const isStu = doc.targetAudience === 'STUDENT';
      const usageHint = isStu ? '📘 ใช้พิมพ์แจก/ส่งให้นักเรียน' : '📕 สำหรับครูผู้สอน (ห้ามแจกนักเรียน)';
      return `
        <div class="gw-subcard space-y-2 border" style="border-color: ${isStu ? 'var(--gw-accent-soft)' : '#FECACA'};">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <span class="font-bold text-xs">${escHtml(SUBJECT_NAMES[doc.subjectCode] || doc.subjectCode)} | สาระ ${escHtml(doc.strandNo)}</span>
            <div class="flex flex-wrap gap-1">${formatSubmissionCardBadges_(doc)} <span class="${isOk ? 'gw-badge-success' : 'gw-badge-warn'}">${escHtml(isOk ? '✓ พร้อมใช้' : (doc.reviewStatus || 'รอตรวจ'))}</span></div>
          </div>
          <div class="text-xs font-bold">${escHtml(doc.fileName)}</div>
          <div class="text-[11px]" style="color: var(--gw-muted);">${escHtml(usageHint)} | ${escHtml(doc.subStandard || '')} | ผู้จัดทำ: ${escHtml(doc.teacherName)} (${escHtml(getSchoolShortName(doc.schoolId))})</div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="openSubmissionPreviewModal('${escHtml(doc.submissionId)}', 'MATERIAL')" class="gw-btn-soft !py-1.5 !px-3 text-xs !font-bold" style="color: var(--gw-accent);">👁️ พรีวิวดูเนื้อหา</button>
            ${doc.pdfFileUrl ? `<a href="${escHtml(doc.pdfFileUrl)}" target="_blank" class="gw-btn-primary !py-1.5 !px-3 text-xs">📄 ดาวน์โหลด PDF พร้อมพิมพ์</a>` : ''}
            <a href="${escHtml(doc.driveFileUrl)}" target="_blank" class="${doc.pdfFileUrl ? 'gw-btn-soft' : 'gw-btn-primary'} !py-1.5 !px-3 text-xs !font-bold">📝 ดาวน์โหลด Word (.docx)</a>
          </div>
        </div>
      `;
    }).join('');
  }

  function applyGradingSheetInitData_(res, prevSelected = '') {
    const sel = document.getElementById('gradeStudentId');
    if (!sel || !res || !res.ok) return;
    const list = res.students || [];
    STATE.gradingStudents = list;
    STATE.gradingSavedByStudent = res.savedByStudent || {};
    STATE.gradingDirty = false;

    if (!list.length) {
      sel.innerHTML = '<option value="">-- ยังไม่มีรายชื่อนักเรียน (เพิ่มที่แท็บย่อยที่ 3) --</option>';
      STATE.gradingLastStudentId = '';
      renderDigitalAnswerSheetGrid();
      return;
    }

    sel.innerHTML = list.map(s => {
      const saved = STATE.gradingSavedByStudent[s.studentId];
      const suffix = saved ? ` — ✓ ตรวจแล้ว (${fmtFixed(saved.totalScore, 2, '0.00')})` : '';
      return `<option value="${escHtml(s.studentId)}" data-name="${escHtml(s.fullName)}">เลขที่ ${escHtml(s.studentNo)} ${escHtml(s.fullName)}${escHtml(suffix)}</option>`;
    }).join('');

    if (prevSelected && list.some(s => s.studentId === prevSelected)) {
      sel.value = prevSelected;
    } else {
      const firstUngraded = list.find(s => !STATE.gradingSavedByStudent[s.studentId]);
      sel.value = firstUngraded ? firstUngraded.studentId : list[0].studentId;
    }
    STATE.gradingLastStudentId = sel.value;
    loadSelectedStudentGradingAnswers();
  }

  async function loadGradingSheetData() {
    const schoolEl = document.getElementById('gradeSchoolId');
    const roundEl = document.getElementById('gradeRound');
    const subEl = document.getElementById('gradeSubjectCode');
    const sel = document.getElementById('gradeStudentId');
    if (!schoolEl || !roundEl || !subEl || !sel) return;
    const schoolId = schoolEl.value;
    const round = roundEl.value;
    const subjectCode = subEl.value;
    if (!schoolId) return;

    const prevSelected = sel.value;
    const res = await callGas('apiGetGradingSheetInit', {
      authToken: STATE.authToken || '',
      schoolId,
      round,
      subjectCode
    });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'โหลดข้อมูลรายชื่อกระดาษคำตอบไม่สำเร็จ', 'error');
      return;
    }
    applyGradingSheetInitData_(res, prevSelected);
  }
  const loadGradingStudentOptions = loadGradingSheetData;

  function onGradeStudentChange() {
    const sel = document.getElementById('gradeStudentId');
    if (!sel) return;
    const nextId = sel.value;
    if (STATE.gradingDirty && STATE.gradingLastStudentId && nextId !== STATE.gradingLastStudentId) {
      const prevId = STATE.gradingLastStudentId;
      sel.value = prevId;
      openCustomModal({
        title: 'พบคำตอบที่ยังไม่ได้บันทึก',
        subtitle: 'คุณครูยังไม่ได้กดบันทึกคะแนนของนักเรียนคนปัจจุบัน',
        bodyHtml: '<div class="text-xs leading-relaxed">หากเปลี่ยนไปตรวจนักเรียนคนอื่นตอนนี้ คำตอบที่กรอกค้างไว้จะไม่ถูกบันทึก ต้องการเปลี่ยนคนตรวจใช่หรือไม่ครับ?</div>',
        confirmText: 'เปลี่ยนคน (ไม่บันทึก)',
        danger: true,
        onConfirm: () => {
          STATE.gradingDirty = false;
          sel.value = nextId;
          STATE.gradingLastStudentId = nextId;
          loadSelectedStudentGradingAnswers();
        }
      });
      return;
    }
    STATE.gradingLastStudentId = nextId;
    loadSelectedStudentGradingAnswers();
  }

  function loadSelectedStudentGradingAnswers() {
    const sel = document.getElementById('gradeStudentId');
    const studentId = sel ? sel.value : '';
    const savedMap = STATE.gradingSavedByStudent || {};
    const savedRec = studentId ? savedMap[studentId] : null;
    let parsed = {};
    if (savedRec && savedRec.answers && typeof savedRec.answers === 'object') {
      parsed = { ...savedRec.answers };
    } else if (savedRec && savedRec.answersJson) {
      try {
        const obj = JSON.parse(savedRec.answersJson);
        if (obj && typeof obj === 'object') parsed = obj;
      } catch (e) {}
    }
    STATE.currentAnswers = parsed;
    STATE.gradingDirty = false;
    STATE.gradingTouchedItems = new Set();

    const badge = document.getElementById('gradeExistingBadge');
    if (badge) {
      if (savedRec) {
        badge.className = 'gw-badge-success gw-tabular';
        badge.textContent = `✓ เคยบันทึกแล้ว (${fmtFixed(savedRec.totalScore, 2, '0.00')} คะแนน — แก้ไขทับได้)`;
        badge.classList.remove('hidden');
      } else if (studentId) {
        badge.className = 'gw-badge-warn';
        badge.textContent = 'ยังไม่ได้บันทึกคะแนน';
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
    renderDigitalAnswerSheetGrid();
  }

  function renderDigitalAnswerSheetGrid() {
    const round = document.getElementById('gradeRound').value;
    const subjectCode = document.getElementById('gradeSubjectCode').value;
    const items = (STATE.examStructure || [])
      .filter(k => k.round === round && k.subjectCode === subjectCode)
      .sort((a, b) => a.itemNo - b.itemNo);
    STATE.gradingItems = items;
    if (!STATE.currentAnswers || typeof STATE.currentAnswers !== 'object') {
      STATE.currentAnswers = {};
    }

    const container = document.getElementById('digitalAnswerSheetContainer');
    const buildItemCardHtml = (it, compact = false) => {
      const savedVal = STATE.currentAnswers[it.itemNo] !== undefined && STATE.currentAnswers[it.itemNo] !== null
        ? String(STATE.currentAnswers[it.itemNo])
        : '';
      let controlHtml = '';
      if (it.itemType === 'MC4') {
        controlHtml = `<div class="flex ${compact ? 'gap-1.5' : 'gap-2'} mt-2">
          ${[1, 2, 3, 4].map(c => `<button type="button" id="bub_${it.itemNo}_${c}" onclick="selectMcBubble(${it.itemNo}, '${c}')" class="mc-bubble${compact ? ' !w-8 !h-8 !text-xs' : ''}${savedVal === String(c) ? ' active' : ''}">${c}</button>`).join('')}
        </div>`;
      } else if (it.itemType === 'NUMERIC') {
        controlHtml = `<div class="mt-2 space-y-1">
          <div class="text-[11px] font-semibold opacity-85">${subjectCode === '64' ? 'ระบายตัวเลข 0–999 (7.125 คะแนน)' : `ระบายตัวเลข 0–999 (${it.weight} คะแนน)`}</div>
          <input type="text" id="ansInp_${it.itemNo}" value="${escHtml(savedVal)}" placeholder="0-999"
            onfocus="focusGradingItem(${it.itemNo}, false)"
            oninput="onGradeTextAnswerInput(${it.itemNo}, this.value)"
            class="gw-input !py-1.5 text-sm font-bold gw-tabular">
        </div>`;
      } else if (it.itemType === 'ORDER') {
        if (subjectCode === '61' && Number(it.itemNo) === 21) {
          const ordParts = savedVal ? savedVal.split('|') : [];
          const ord1 = ordParts[0] || '';
          const ord2 = ordParts[1] || '';
          controlHtml = `<div class="mt-2 space-y-1.5 text-xs">
            <div class="px-2 py-1.5 rounded-xl border space-y-1" style="background: var(--gw-input-bg); border-color: var(--gw-line);">
              <div class="font-bold opacity-85">21.1 เรียง 10 คำ • 2 คะแนน</div>
              <input type="text" id="ansInp_21_1" value="${escHtml(ord1)}" placeholder="เช่น 5-1-4-10-8-3-2-9-6-7"
                onfocus="focusGradingItem(${it.itemNo}, false)"
                oninput="onGradeDualOrderInput(21)"
                class="gw-input !py-1 text-xs font-bold gw-tabular">
            </div>
            <div class="px-2 py-1.5 rounded-xl border space-y-1" style="background: var(--gw-input-bg); border-color: var(--gw-line);">
              <div class="font-bold opacity-85">21.2 เรียง 13 คำ • 3 คะแนน</div>
              <input type="text" id="ansInp_21_2" value="${escHtml(ord2)}" placeholder="เช่น 7-10-6-2-13-5-1-4-8-12-11-3-9"
                onfocus="focusGradingItem(${it.itemNo}, false)"
                oninput="onGradeDualOrderInput(21)"
                class="gw-input !py-1 text-xs font-bold gw-tabular">
            </div>
          </div>`;
        } else {
          controlHtml = `<input type="text" id="ansInp_${it.itemNo}" value="${escHtml(savedVal)}" placeholder="ลำดับ เช่น 3-1-4-2"
            onfocus="focusGradingItem(${it.itemNo}, false)"
            oninput="onGradeTextAnswerInput(${it.itemNo}, this.value)"
            class="gw-input mt-2 !py-1.5 text-sm font-bold gw-tabular">`;
        }
      } else if (it.itemType === 'ESSAY') {
        const curNum = savedVal !== '' && !isNaN(Number(savedVal)) ? Number(savedVal) : '';
        if (subjectCode === '61' && Number(it.itemNo) === 22) {
          const rub = (STATE.currentAnswers && STATE.currentAnswers['22_rubric']) || {};
          const rv = k => (rub[k] !== undefined && rub[k] !== null && rub[k] !== '' ? String(rub[k]) : '');
          const s1Sum = (Number(rv('c1_1') || 0) + Number(rv('c1_2') || 0));
          const s2Sum = (Number(rv('c2_1') || 0) + Number(rv('c2_2') || 0) + Number(rv('c2_3') || 0));
          const s3Sum = (Number(rv('c3_1') || 0) + Number(rv('c3_2') || 0) + Number(rv('c3_3') || 0));
          controlHtml = `<div class="mt-2 space-y-2 text-xs">
            <div class="text-[11px] font-semibold opacity-85">เกณฑ์ สทศ. แท้ 3 ด้าน 8 ข้อย่อย (1 + 7 + 7 = 15 คะแนน • เก็บแยกทุกเกณฑ์ไว้วิเคราะห์เชิงลึก)</div>

            <div class="rounded-xl border p-2 space-y-1.5" style="background: var(--gw-input-bg); border-color: var(--gw-line);">
              <div class="flex items-center justify-between font-bold text-[11px]" style="color: var(--gw-accent);">
                <span>1. เขียนตรงตามคำสั่ง (1 คะแนน)</span>
                <span id="ansEssaySub_${it.itemNo}_1" class="gw-tabular">${s1Sum}/1</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>1.1 จำนวนบรรทัด (≤ 3 บรรทัด)</span>
                <select id="ansEssay_${it.itemNo}_1_1" onfocus="focusGradingItem(${it.itemNo}, false)" onchange="onGradeEssayRubricInput(${it.itemNo})" class="gw-input !w-24 !py-1 text-center text-xs font-bold gw-tabular">
                  <option value=""${rv('c1_1') === '' ? ' selected' : ''}>--</option>
                  <option value="0.5"${rv('c1_1') === '0.5' ? ' selected' : ''}>0.5</option>
                  <option value="0"${rv('c1_1') === '0' ? ' selected' : ''}>0</option>
                </select>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>1.2 ภาษาไทยมาตรฐาน (ไม่ใช้ภาษาถิ่น)</span>
                <select id="ansEssay_${it.itemNo}_1_2" onfocus="focusGradingItem(${it.itemNo}, false)" onchange="onGradeEssayRubricInput(${it.itemNo})" class="gw-input !w-24 !py-1 text-center text-xs font-bold gw-tabular">
                  <option value=""${rv('c1_2') === '' ? ' selected' : ''}>--</option>
                  <option value="0.5"${rv('c1_2') === '0.5' ? ' selected' : ''}>0.5</option>
                  <option value="0"${rv('c1_2') === '0' ? ' selected' : ''}>0</option>
                </select>
              </div>
            </div>

            <div class="rounded-xl border p-2 space-y-1.5" style="background: var(--gw-input-bg); border-color: var(--gw-line);">
              <div class="flex items-center justify-between font-bold text-[11px]" style="color: var(--gw-accent);">
                <span>2. เนื้อหา (7 คะแนน)</span>
                <span id="ansEssaySub_${it.itemNo}_2" class="gw-tabular">${s2Sum}/7</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>2.1 ประเด็นสำคัญครบถ้วน (0–4)</span>
                <input type="number" id="ansEssay_${it.itemNo}_2_1" value="${escHtml(rv('c2_1'))}" min="0" max="4" step="0.5" placeholder="0-4"
                  onfocus="focusGradingItem(${it.itemNo}, false)" oninput="onGradeEssayRubricInput(${it.itemNo})"
                  class="gw-input !w-20 !py-1 text-center text-xs font-bold gw-tabular">
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>2.2 เรียงลำดับ/เชื่อมโยงความคิด (0–1)</span>
                <input type="number" id="ansEssay_${it.itemNo}_2_2" value="${escHtml(rv('c2_2'))}" min="0" max="1" step="0.5" placeholder="0-1"
                  onfocus="focusGradingItem(${it.itemNo}, false)" oninput="onGradeEssayRubricInput(${it.itemNo})"
                  class="gw-input !w-20 !py-1 text-center text-xs font-bold gw-tabular">
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>2.3 กลวิธีสรุปความ (0–2)</span>
                <input type="number" id="ansEssay_${it.itemNo}_2_3" value="${escHtml(rv('c2_3'))}" min="0" max="2" step="0.5" placeholder="0-2"
                  onfocus="focusGradingItem(${it.itemNo}, false)" oninput="onGradeEssayRubricInput(${it.itemNo})"
                  class="gw-input !w-20 !py-1 text-center text-xs font-bold gw-tabular">
              </div>
            </div>

            <div class="rounded-xl border p-2 space-y-1.5" style="background: var(--gw-input-bg); border-color: var(--gw-line);">
              <div class="flex items-center justify-between font-bold text-[11px]" style="color: var(--gw-accent);">
                <span>3. ภาษา (7 คะแนน)</span>
                <span id="ansEssaySub_${it.itemNo}_3" class="gw-tabular">${s3Sum}/7</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>3.1 สะกดคำ ไม้ยมก คำย่อ (0–3)</span>
                <input type="number" id="ansEssay_${it.itemNo}_3_1" value="${escHtml(rv('c3_1'))}" min="0" max="3" step="0.5" placeholder="0-3"
                  onfocus="focusGradingItem(${it.itemNo}, false)" oninput="onGradeEssayRubricInput(${it.itemNo})"
                  class="gw-input !w-20 !py-1 text-center text-xs font-bold gw-tabular">
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>3.2 การใช้คำ/ถ้อยคำสำนวน (0–2)</span>
                <input type="number" id="ansEssay_${it.itemNo}_3_2" value="${escHtml(rv('c3_2'))}" min="0" max="2" step="0.5" placeholder="0-2"
                  onfocus="focusGradingItem(${it.itemNo}, false)" oninput="onGradeEssayRubricInput(${it.itemNo})"
                  class="gw-input !w-20 !py-1 text-center text-xs font-bold gw-tabular">
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>3.3 ประโยคสมบูรณ์ชัดเจน (0–2)</span>
                <input type="number" id="ansEssay_${it.itemNo}_3_3" value="${escHtml(rv('c3_3'))}" min="0" max="2" step="0.5" placeholder="0-2"
                  onfocus="focusGradingItem(${it.itemNo}, false)" oninput="onGradeEssayRubricInput(${it.itemNo})"
                  class="gw-input !w-20 !py-1 text-center text-xs font-bold gw-tabular">
              </div>
            </div>

            <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border font-bold" style="background: var(--gw-accent-soft); border-color: var(--gw-accent); color: var(--gw-accent);">
              <span>รวมคะแนนข้อ 22 (เต็ม 15 • หรือพิมพ์รวมตรงนี้ได้):</span>
              <input type="number" id="ansInp_${it.itemNo}" value="${escHtml(curNum)}" min="0" max="${it.weight}" step="0.5" placeholder="0-15"
                onfocus="focusGradingItem(${it.itemNo}, false)"
                oninput="onGradeTextAnswerInput(${it.itemNo}, this.value)"
                class="gw-input !w-24 !py-1 text-center text-sm font-bold gw-tabular bg-white">
            </div>
          </div>`;
        } else {
          controlHtml = `<input type="number" id="ansInp_${it.itemNo}" value="${escHtml(savedVal)}" min="0" max="${it.weight}" step="0.5" placeholder="กรอกคะแนนอัตนัย 0 ถึง ${it.weight}"
            onfocus="focusGradingItem(${it.itemNo}, false)"
            oninput="onGradeTextAnswerInput(${it.itemNo}, this.value)"
            class="gw-input mt-2 !py-1.5 text-sm font-bold gw-tabular">`;
        }
      } else if (it.itemType === 'COMPLEX_MC') {
        const cmxParts = savedVal ? savedVal.split('|') : [];
        controlHtml = `<div class="mt-2 space-y-1.5 text-xs">
          <div class="text-[11px] font-semibold opacity-85">ถูก 3/3 = 5 | 2/3 = 2.5 | 0–1 = 0 คะแนน</div>
          ${[1, 2, 3].map(subIdx => {
            const subVal = cmxParts[subIdx - 1] || '';
            return `
              <div class="flex items-center justify-between px-2.5 py-1.5 rounded-xl border" style="background: var(--gw-input-bg); border-color: var(--gw-line);">
                <span>ข้อย่อย ${it.itemNo}.${subIdx}</span>
                <select onfocus="focusGradingItem(${it.itemNo}, false)" onchange="updateComplexMcAnswer(${it.itemNo})" id="cmx_${it.itemNo}_${subIdx}" class="rounded-lg border px-2 py-0.5 font-bold" style="background: var(--gw-input-bg); color: var(--gw-ink); border-color: var(--gw-line);">
                  <option value=""${subVal === '' ? ' selected' : ''}>--เลือก--</option>
                  <option value="ใช่"${subVal === 'ใช่' ? ' selected' : ''}>1 = ใช่</option>
                  <option value="ไม่ใช่"${subVal === 'ไม่ใช่' ? ' selected' : ''}>2 = ไม่ใช่</option>
                </select>
              </div>
            `;
          }).join('')}
        </div>`;
      }

      return `<div id="ansCard_${it.itemNo}" onclick="focusGradingItem(${it.itemNo}, false)" class="gw-subcard ans-item-card cursor-pointer ${compact ? '!p-2.5' : ''}">
        <div class="flex items-center justify-between gap-1 text-xs">
          <span class="font-bold truncate">ข้อ ${it.itemNo} <span class="font-normal opacity-75">(${escHtml(it.indicatorCode)})</span></span>
          <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold gw-tabular shrink-0" style="background: var(--gw-accent-soft); color: var(--gw-accent);">${it.weight}</span>
        </div>
        ${controlHtml}
      </div>`;
    };

    /* Exact NIETS Paper Answer Sheet Column-First Layout (Top-to-Bottom per Column) */
    const mcItems = items.filter(it => it.itemType === 'MC4');
    const otherItems = items.filter(it => it.itemType !== 'MC4');
    const colCfgBySub = {
      '64': { cols: 3, perCol: 4, gridClass: 'grid-cols-1 md:grid-cols-3', compact: false, p1Title: 'ตอนที่ 1 : แบบปรนัย 4 ตัวเลือก (ข้อ 1–11 • เรียงแนวตั้งตามกระดาษคำตอบ สทศ.)', p2Title: 'ตอนที่ 2 : แบบระบายตัวเลข 3 หลัก (ข้อ 12–15)', p2Grid: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' },
      '61': { cols: 5, perCol: 4, gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5', compact: true, p1Title: 'ตอนที่ 1 : แบบปรนัย 4 ตัวเลือก (ข้อ 1–20 • เรียงแนวตั้ง 5 แถวตามกระดาษคำตอบ สทศ.)', p2Title: 'ตอนที่ 2–3 : แบบเรียงลำดับ (ข้อ 21) และอัตนัยเขียนตอบ (ข้อ 22)', p2Grid: 'grid-cols-1 md:grid-cols-2' },
      '65': { cols: 3, perCol: 6, gridClass: 'grid-cols-1 md:grid-cols-3', compact: false, p1Title: 'ตอนที่ 1 : แบบปรนัย 4 ตัวเลือก (ข้อ 1–18 • เรียงแนวตั้ง 3 แถวตามกระดาษคำตอบ สทศ.)', p2Title: 'ตอนที่ 2 : แบบปรนัยเลือกตอบเชิงซ้อน (ข้อ 19–20)', p2Grid: 'grid-cols-1 md:grid-cols-2' },
      '63': { cols: 4, perCol: 8, gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4', compact: true, p1Title: 'แบบปรนัย 4 ตัวเลือก (ข้อ 1–32 • เรียงแนวตั้ง 4 แถวตามกระดาษคำตอบ สทศ.)', p2Title: '', p2Grid: 'grid-cols-1 md:grid-cols-2' }
    };
    const cfg = colCfgBySub[subjectCode] || { cols: 3, perCol: Math.ceil(mcItems.length / 3) || 4, gridClass: 'grid-cols-1 md:grid-cols-3', compact: false, p1Title: 'ตอนที่ 1 : แบบปรนัย 4 ตัวเลือก', p2Title: 'ตอนที่ 2', p2Grid: 'grid-cols-1 md:grid-cols-2' };

    const sectionsHtml = [];
    if (mcItems.length) {
      const colBuckets = [];
      for (let c = 0; c < cfg.cols; c++) {
        const slice = mcItems.slice(c * cfg.perCol, (c + 1) * cfg.perCol);
        if (slice.length) {
          const firstNo = slice[0].itemNo;
          const lastNo = slice[slice.length - 1].itemNo;
          colBuckets.push(`
            <div class="space-y-2.5">
              <div class="text-[11px] font-bold px-2.5 py-1 rounded-lg text-center" style="background: var(--gw-input-bg); color: var(--gw-muted); border: 1px solid var(--gw-line);">
                ข้อ ${firstNo} – ${lastNo}
              </div>
              ${slice.map(it => buildItemCardHtml(it, cfg.compact)).join('')}
            </div>
          `);
        }
      }
      sectionsHtml.push(`
        <div class="space-y-2.5">
          <div class="text-xs font-bold px-3 py-1.5 rounded-xl" style="background: var(--gw-accent-soft); color: var(--gw-accent);">${cfg.p1Title}</div>
          <div class="grid ${cfg.gridClass} gap-3 items-start">${colBuckets.join('')}</div>
        </div>
      `);
    }
    if (otherItems.length) {
      sectionsHtml.push(`
        <div class="space-y-2.5 pt-2 border-t" style="border-color: var(--gw-line);">
          <div class="text-xs font-bold px-3 py-1.5 rounded-xl" style="background: var(--gw-accent-soft); color: var(--gw-accent);">${cfg.p2Title || 'ตอนที่ 2'}</div>
          <div class="grid ${cfg.p2Grid} gap-3 items-start">${otherItems.map(it => buildItemCardHtml(it, false)).join('')}</div>
        </div>
      `);
    }
    container.innerHTML = sectionsHtml.join('');

    updateGradingCounters();
    if (items.length) focusGradingItem(items[0].itemNo, false);
  }

  function markGradingItemTouched_(key) {
    if (!STATE.gradingTouchedItems) STATE.gradingTouchedItems = new Set();
    STATE.gradingTouchedItems.add(String(key));
  }

  function onGradeTextAnswerInput(itemNo, val) {
    markGradingItemTouched_(itemNo);
    if (val === '' || val === null || val === undefined) {
      delete STATE.currentAnswers[itemNo];
    } else {
      STATE.currentAnswers[itemNo] = String(val);
    }
    STATE.gradingDirty = true;
    updateGradingCounters();
  }

  function onGradeEssayRubricInput(itemNo) {
    markGradingItemTouched_(itemNo);
    markGradingItemTouched_(`${itemNo}_rubric`);
    const readClamp = (suffix, maxVal) => {
      const el = document.getElementById(`ansEssay_${itemNo}_${suffix}`);
      if (!el || el.value === '') return null;
      const n = Number(el.value);
      return Number.isFinite(n) ? Math.max(0, Math.min(maxVal, n)) : null;
    };
    const c1_1 = readClamp('1_1', 0.5);
    const c1_2 = readClamp('1_2', 0.5);
    const c2_1 = readClamp('2_1', 4);
    const c2_2 = readClamp('2_2', 1);
    const c2_3 = readClamp('2_3', 2);
    const c3_1 = readClamp('3_1', 3);
    const c3_2 = readClamp('3_2', 2);
    const c3_3 = readClamp('3_3', 2);
    const vals = [c1_1, c1_2, c2_1, c2_2, c2_3, c3_1, c3_2, c3_3];
    const s1 = Math.round(((c1_1 || 0) + (c1_2 || 0)) * 100) / 100;
    const s2 = Math.round(((c2_1 || 0) + (c2_2 || 0) + (c2_3 || 0)) * 100) / 100;
    const s3 = Math.round(((c3_1 || 0) + (c3_2 || 0) + (c3_3 || 0)) * 100) / 100;

    const sub1 = document.getElementById(`ansEssaySub_${itemNo}_1`);
    const sub2 = document.getElementById(`ansEssaySub_${itemNo}_2`);
    const sub3 = document.getElementById(`ansEssaySub_${itemNo}_3`);
    if (sub1) sub1.textContent = `${s1}/1`;
    if (sub2) sub2.textContent = `${s2}/7`;
    if (sub3) sub3.textContent = `${s3}/7`;

    const totalEl = document.getElementById(`ansInp_${itemNo}`);
    if (vals.every(v => v === null)) {
      if (STATE.currentAnswers) delete STATE.currentAnswers[`${itemNo}_rubric`];
      if (totalEl) totalEl.value = '';
      onGradeTextAnswerInput(itemNo, '');
      return;
    }
    if (!STATE.currentAnswers) STATE.currentAnswers = {};
    STATE.currentAnswers[`${itemNo}_rubric`] = {
      c1_1: c1_1 ?? '', c1_2: c1_2 ?? '',
      c2_1: c2_1 ?? '', c2_2: c2_2 ?? '', c2_3: c2_3 ?? '',
      c3_1: c3_1 ?? '', c3_2: c3_2 ?? '', c3_3: c3_3 ?? '',
      s1, s2, s3
    };
    const sum = Math.min(15, Math.round((s1 + s2 + s3) * 100) / 100);
    if (totalEl) totalEl.value = String(sum);
    onGradeTextAnswerInput(itemNo, String(sum));
  }

  function onGradeDualOrderInput(itemNo) {
    markGradingItemTouched_(itemNo);
    const el1 = document.getElementById(`ansInp_${itemNo}_1`);
    const el2 = document.getElementById(`ansInp_${itemNo}_2`);
    const v1 = el1 ? String(el1.value).trim() : '';
    const v2 = el2 ? String(el2.value).trim() : '';
    if (!v1 && !v2) {
      delete STATE.currentAnswers[itemNo];
    } else {
      STATE.currentAnswers[itemNo] = `${v1}|${v2}`;
    }
    STATE.gradingDirty = true;
    updateGradingCounters();
  }

  function focusGradingItem(itemNo, shouldScroll = true) {
    STATE.gradingFocusedItemNo = Number(itemNo);
    document.querySelectorAll('.ans-item-card.is-focused').forEach(el => el.classList.remove('is-focused'));
    const card = document.getElementById('ansCard_' + itemNo);
    if (card) {
      card.classList.add('is-focused');
      if (shouldScroll && card.scrollIntoView) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  function getAdjacentGradingItem(currentItemNo, delta) {
    const items = STATE.gradingItems || [];
    if (!items.length) return null;
    const idx = items.findIndex(it => Number(it.itemNo) === Number(currentItemNo));
    const curIdx = idx >= 0 ? idx : 0;
    const nextIdx = Math.max(0, Math.min(items.length - 1, curIdx + delta));
    return items[nextIdx] || null;
  }

  function updateGradingCounters() {
    const items = STATE.gradingItems || [];
    const answers = STATE.currentAnswers || {};
    let answeredCount = 0;
    items.forEach(it => {
      const v = answers[it.itemNo];
      if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== '|' && String(v) !== '?|?|?') {
        answeredCount++;
      }
    });
    const ansEl = document.getElementById('gradeAnsweredCounter');
    if (ansEl) ansEl.textContent = `ฝนแล้ว ${answeredCount} / ${items.length} ข้อ`;

    const students = STATE.gradingStudents || [];
    const savedMap = STATE.gradingSavedByStudent || {};
    const gradedCount = students.filter(s => !!savedMap[s.studentId]).length;
    const sessEl = document.getElementById('gradeSessionCounter');
    if (sessEl) sessEl.textContent = `ตรวจแล้ว ${gradedCount} / ${students.length} คน`;
  }

  function applyMcBubbleChoice(itemNo, choice, allowToggleOff) {
    markGradingItemTouched_(itemNo);
    const currentlyActive = String(STATE.currentAnswers[itemNo] || '') === String(choice);
    if (allowToggleOff && currentlyActive) {
      delete STATE.currentAnswers[itemNo];
    } else {
      STATE.currentAnswers[itemNo] = String(choice);
    }
    STATE.gradingDirty = true;
    [1, 2, 3, 4].forEach(c => {
      const b = document.getElementById(`bub_${itemNo}_${c}`);
      if (b) b.classList.toggle('active', String(STATE.currentAnswers[itemNo] || '') === String(c));
    });
    updateGradingCounters();
  }

  function selectMcBubble(itemNo, choice) {
    applyMcBubbleChoice(itemNo, choice, true);
    focusGradingItem(itemNo, false);
  }

  function updateComplexMcAnswer(itemNo) {
    markGradingItemTouched_(itemNo);
    const parts = [1, 2, 3].map(i => {
      const el = document.getElementById(`cmx_${itemNo}_${i}`);
      return (el && el.value) ? el.value : '?';
    });
    if (parts.every(p => p === '?')) {
      delete STATE.currentAnswers[itemNo];
    } else {
      STATE.currentAnswers[itemNo] = parts.join('|');
    }
    STATE.gradingDirty = true;
    updateGradingCounters();
  }

  (function bindRapidGradingKeyboard() {
    if (window._rapidGradingBound) return;
    window._rapidGradingBound = true;
    document.addEventListener('keydown', (e) => {
      if (STATE.activeTab !== 'ACADEMIC') return;
      const gradePanel = document.getElementById('acadPanel_GRADING');
      const modal = document.getElementById('customActionModal');
      if (!gradePanel || gradePanel.classList.contains('hidden')) return;
      if (modal && !modal.classList.contains('hidden')) return;
      if (!STATE.gradingItems || !STATE.gradingItems.length) return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitAnswerSheet(true);
        return;
      }

      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      const activeId = document.activeElement ? (document.activeElement.id || '') : '';
      const isTextControl = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

      if (e.key === 'ArrowDown' || (e.key === 'ArrowRight' && !isTextControl)) {
        if (activeTag === 'SELECT' && !activeId.startsWith('cmx_')) return;
        e.preventDefault();
        const curNo = STATE.gradingFocusedItemNo || STATE.gradingItems[0].itemNo;
        const nextIt = getAdjacentGradingItem(curNo, 1);
        if (nextIt) {
          focusGradingItem(nextIt.itemNo, true);
          const nextInp = document.getElementById('ansInp_' + nextIt.itemNo) || document.getElementById('ansInp_' + nextIt.itemNo + '_1');
          if (nextInp) nextInp.focus();
          else if (isTextControl && document.activeElement.blur) document.activeElement.blur();
        }
        return;
      }

      if (e.key === 'ArrowUp' || (e.key === 'ArrowLeft' && !isTextControl)) {
        if (activeTag === 'SELECT' && !activeId.startsWith('cmx_')) return;
        e.preventDefault();
        const curNo = STATE.gradingFocusedItemNo || STATE.gradingItems[0].itemNo;
        const prevIt = getAdjacentGradingItem(curNo, -1);
        if (prevIt) {
          focusGradingItem(prevIt.itemNo, true);
          const prevInp = document.getElementById('ansInp_' + prevIt.itemNo) || document.getElementById('ansInp_' + prevIt.itemNo + '_1');
          if (prevInp) prevInp.focus();
          else if (isTextControl && document.activeElement.blur) document.activeElement.blur();
        }
        return;
      }

      if (isTextControl) return;

      if (['1', '2', '3', '4'].includes(e.key)) {
        const curNo = STATE.gradingFocusedItemNo || STATE.gradingItems[0].itemNo;
        const curIt = STATE.gradingItems.find(it => Number(it.itemNo) === Number(curNo));
        if (!curIt) return;
        if (curIt.itemType === 'MC4') {
          e.preventDefault();
          applyMcBubbleChoice(curIt.itemNo, e.key, false);
          const nextIt = getAdjacentGradingItem(curIt.itemNo, 1);
          if (nextIt) {
            focusGradingItem(nextIt.itemNo, true);
            const nextInp = document.getElementById('ansInp_' + nextIt.itemNo) || document.getElementById('ansInp_' + nextIt.itemNo + '_1');
            if (nextInp && nextIt.itemNo !== curIt.itemNo) nextInp.focus();
          }
        }
        return;
      }

      if (e.key === 'Backspace') {
        const curNo = STATE.gradingFocusedItemNo || STATE.gradingItems[0].itemNo;
        const curIt = STATE.gradingItems.find(it => Number(it.itemNo) === Number(curNo));
        if (!curIt) return;
        e.preventDefault();
        markGradingItemTouched_(curIt.itemNo);
        delete STATE.currentAnswers[curIt.itemNo];
        [1, 2, 3, 4].forEach(c => {
          const b = document.getElementById(`bub_${curIt.itemNo}_${c}`);
          if (b) b.classList.remove('active');
        });
        STATE.gradingDirty = true;
        updateGradingCounters();
        const prevIt = getAdjacentGradingItem(curIt.itemNo, -1);
        if (prevIt) focusGradingItem(prevIt.itemNo, true);
      }
    });
  })();

  async function submitAnswerSheet(goNext = false) {
    const schoolId = document.getElementById('gradeSchoolId').value;
    const stuSel = document.getElementById('gradeStudentId');
    const studentId = stuSel ? stuSel.value : '';
    if (!schoolId || !studentId) {
      showToast('กรุณาเลือกโรงเรียนและนักเรียนก่อนบันทึกคะแนน', 'error');
      return;
    }
    const curOpt = stuSel.options[stuSel.selectedIndex];
    const studentName = curOpt ? (curOpt.getAttribute('data-name') || '') : '';
    const nextBtn = document.getElementById('btnSaveAndNextStudent');
    if (nextBtn) nextBtn.disabled = true;

    try {
      const round = document.getElementById('gradeRound').value;
      const subjectCode = document.getElementById('gradeSubjectCode').value;

      /* Multi-teacher safe merge: fetch latest server answers first so another teacher's part (e.g. MC4 vs Essay) is NEVER overwritten */
      let latestServerAnswers = {};
      try {
        const freshInit = await callGas('apiGetGradingSheetInit', {
          authToken: STATE.authToken || '',
          schoolId,
          round,
          subjectCode,
          _bypassCache: true
        });
        if (freshInit && freshInit.ok && freshInit.savedByStudent) {
          STATE.gradingSavedByStudent = freshInit.savedByStudent;
          const latestRec = freshInit.savedByStudent[studentId];
          if (latestRec && latestRec.answers && typeof latestRec.answers === 'object') {
            latestServerAnswers = { ...latestRec.answers };
          } else if (latestRec && latestRec.answersJson) {
            try { latestServerAnswers = JSON.parse(latestRec.answersJson); } catch (e) {}
          }
        }
      } catch (mergeFetchErr) {
        const fallbackRec = (STATE.gradingSavedByStudent && STATE.gradingSavedByStudent[studentId]) || null;
        if (fallbackRec && fallbackRec.answers && typeof fallbackRec.answers === 'object') {
          latestServerAnswers = { ...fallbackRec.answers };
        }
      }

      const mergedAnswers = { ...latestServerAnswers };
      const touched = STATE.gradingTouchedItems || new Set();
      const isEmptyVal = v => v === undefined || v === null || v === '' || v === '|' || v === '?|?|?';

      touched.forEach(k => {
        const v = STATE.currentAnswers[k];
        if (isEmptyVal(v)) delete mergedAnswers[k];
        else mergedAnswers[k] = v;
      });
      Object.keys(STATE.currentAnswers || {}).forEach(k => {
        const v = STATE.currentAnswers[k];
        if (!isEmptyVal(v) && mergedAnswers[k] === undefined) {
          mergedAnswers[k] = v;
        }
      });

      const res = await callGas('apiSubmitDigitalAnswerSheet', {
        authToken: STATE.authToken || '',
        round,
        subjectCode,
        schoolId,
        studentId,
        studentName,
        answers: mergedAnswers,
        gradedBy: STATE.currentTeacher ? STATE.currentTeacher.fullName : ''
      });
      if (!res || !res.ok) { showToast((res && res.error) || 'บันทึกไม่สำเร็จ', 'error'); return; }

      STATE.currentAnswers = mergedAnswers;
      STATE.gradingDirty = false;
      STATE.gradingTouchedItems = new Set();
      if (!STATE.gradingSavedByStudent) STATE.gradingSavedByStudent = {};
      STATE.gradingSavedByStudent[studentId] = res.savedRecord || {
        studentId,
        totalScore: res.totalScore,
        maxScore: res.maxScore,
        answers: mergedAnswers,
        answersJson: JSON.stringify(mergedAnswers)
      };
      if (!goNext) renderDigitalAnswerSheetGrid();

      const stuObj = (STATE.gradingStudents || []).find(s => s.studentId === studentId);
      if (curOpt) {
        const noTxt = stuObj ? `เลขที่ ${stuObj.studentNo} ` : '';
        curOpt.textContent = `${noTxt}${studentName} — ✓ ตรวจแล้ว (${fmtFixed(res.totalScore, 2, '0.00')})`;
      }
      const badge = document.getElementById('gradeExistingBadge');
      if (badge) {
        badge.className = 'gw-badge-success gw-tabular';
        badge.textContent = `✓ บันทึกแล้ว (${fmtFixed(res.totalScore, 2, '0.00')} คะแนน)`;
        badge.classList.remove('hidden');
      }
      updateGradingCounters();

      const msg = `บันทึกสำเร็จ! ${studentName} ได้คะแนนรวม ${res.totalScore} / ${res.maxScore} คะแนน`;
      const banner = document.getElementById('lastGradedScoreBanner');
      if (banner) banner.textContent = msg;
      showToast(msg, 'success');

      if (goNext && stuSel.options.length > 1) {
        const curIdx = stuSel.selectedIndex;
        let targetIdx = -1;
        for (let i = curIdx + 1; i < stuSel.options.length; i++) {
          const sid = stuSel.options[i].value;
          if (sid && !STATE.gradingSavedByStudent[sid]) { targetIdx = i; break; }
        }
        if (targetIdx === -1 && curIdx + 1 < stuSel.options.length) {
          targetIdx = curIdx + 1;
        }
        if (targetIdx === -1) {
          for (let i = 0; i < curIdx; i++) {
            const sid = stuSel.options[i].value;
            if (sid && !STATE.gradingSavedByStudent[sid]) { targetIdx = i; break; }
          }
        }
        if (targetIdx >= 0 && targetIdx !== curIdx) {
          stuSel.selectedIndex = targetIdx;
          STATE.gradingLastStudentId = stuSel.value;
          loadSelectedStudentGradingAnswers();
          const gradeGrid = document.getElementById('digitalAnswerSheetContainer');
          if (gradeGrid && gradeGrid.scrollIntoView) {
            gradeGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        } else {
          showToast('🎉 ตรวจกระดาษคำตอบครบทุกคนในรายชื่อนี้แล้วครับ!', 'success');
        }
      }
    } finally {
      if (nextBtn) nextBtn.disabled = false;
    }
  }

  const VERIFIED_DIAG_KEYS_2569 = {
    PRE_61:  { 1:'1',2:'1',3:'1',4:'2',5:'2',6:'2',7:'2',8:'2',9:'2',10:'3',11:'3',12:'1',13:'2',14:'3',15:'4',16:'2',17:'1',18:'2',19:'2',20:'1',21:'5-1-4-10-8-3-2-9-6-7|7-10-6-2-13-5-1-4-8-12-11-3-9',22:'15' },
    POST_61: { 1:'3',2:'4',3:'2',4:'1',5:'3',6:'1',7:'4',8:'2',9:'3',10:'1',11:'4',12:'2',13:'3',14:'1',15:'2',16:'4',17:'3',18:'1',19:'4',20:'2',21:'10-4-6-1-5-7-9-2-3-8|6-10-4-11-7-12-2-1-8-9-5-13-3',22:'15' },
    PRE_64:  { 1:'3',2:'2',3:'2',4:'3',5:'1',6:'1',7:'4',8:'1',9:'3',10:'1',11:'1',12:'18',13:'500',14:'154',15:'224' },
    POST_64: { 1:'3',2:'2',3:'1',4:'3',5:'4',6:'3',7:'2',8:'1',9:'2',10:'4',11:'1',12:'192',13:'600',14:'616',15:'125' },
    PRE_65:  { 1:'2',2:'1',3:'1',4:'2',5:'4',6:'4',7:'4',8:'2',9:'2',10:'4',11:'3',12:'2',13:'2',14:'1',15:'2',16:'3',17:'2',18:'3',19:'ใช่|ไม่ใช่|ใช่',20:'ไม่ใช่|ใช่|ใช่' },
    POST_65: { 1:'2',2:'2',3:'3',4:'2',5:'2',6:'1',7:'4',8:'1',9:'2',10:'3',11:'3',12:'2',13:'3',14:'4',15:'4',16:'4',17:'1',18:'2',19:'ใช่|ไม่ใช่|ใช่',20:'ใช่|ใช่|ไม่ใช่' },
    PRE_63:  { 1:'1',2:'1',3:'1',4:'3',5:'2',6:'4',7:'3',8:'1',9:'2',10:'3',11:'3',12:'2',13:'2',14:'3',15:'2',16:'3',17:'3',18:'2',19:'4',20:'2',21:'2',22:'3',23:'2',24:'3',25:'3',26:'2',27:'1',28:'2',29:'2',30:'3',31:'1',32:'4' },
    POST_63: { 1:'2',2:'4',3:'3',4:'1',5:'4',6:'2',7:'1',8:'3',9:'4',10:'2',11:'1',12:'3',13:'4',14:'1',15:'3',16:'2',17:'4',18:'1',19:'3',20:'4',21:'1',22:'2',23:'4',24:'2',25:'1',26:'3',27:'2',28:'4',29:'3',30:'1',31:'2',32:'3' }
  };

  function gradeItemClientForDiag_(it, rawAns, keyVal) {
    const weight = Number(it.weight || 0);
    const ansStr = String(rawAns == null ? '' : rawAns).trim();
    const keyStr = String(keyVal == null ? '' : keyVal).trim();
    const t = String(it.itemType || 'MC4').toUpperCase();
    let earned = 0;
    if (t === 'MC4') {
      if (ansStr !== '' && ansStr.toUpperCase() === keyStr.toUpperCase()) earned = weight;
    } else if (t === 'NUMERIC') {
      const a = Number(ansStr.replace(/,/g, ''));
      const k = Number(keyStr.replace(/,/g, ''));
      if (ansStr !== '' && Number.isFinite(a) && Number.isFinite(k) && Math.abs(a - k) < 1e-6) earned = weight;
    } else if (t === 'ESSAY') {
      const a = Number(ansStr);
      if (ansStr !== '' && Number.isFinite(a)) earned = Math.max(0, Math.min(weight, a));
    } else if (t === 'ORDER') {
      const normSeq = s => (String(s || '').match(/[0-9A-Za-zก-ฮ]+/g) || []).join('-');
      const kParts = keyStr.split('|').map(normSeq).filter(Boolean);
      const aParts = ansStr.split('|').map(normSeq);
      if (kParts.length >= 2) {
        const w1 = Math.round(weight * 0.4 * 100) / 100;
        const w2 = Math.round((weight - w1) * 100) / 100;
        earned = (aParts[0] === kParts[0] ? w1 : 0) + (aParts[1] === kParts[1] ? w2 : 0);
      } else if (normSeq(ansStr) && normSeq(ansStr) === normSeq(keyStr)) {
        earned = weight;
      }
    } else if (t === 'COMPLEX_MC') {
      const normC = s => String(s || '').split(/[|,;/]+/).map(p => {
        const x = p.trim().toUpperCase();
        if (['ใช่','Y','YES','T','TRUE','1','ถูก'].includes(x)) return 'Y';
        if (['ไม่ใช่','N','NO','F','FALSE','2','0','ผิด'].includes(x)) return 'N';
        return x;
      }).filter(Boolean);
      const ap = normC(ansStr);
      const kp = normC(keyStr);
      if (kp.length === 3 && ap.length === 3) {
        let m = 0;
        for (let i = 0; i < 3; i++) if (ap[i] === kp[i]) m++;
        earned = m === 3 ? weight : (m === 2 ? Math.round(weight * 0.5 * 100) / 100 : 0);
      }
    }
    const isCorrect = weight > 0 && earned >= weight * 0.5;
    return {
      itemNo: Number(it.itemNo),
      indicatorCode: String(it.indicatorCode || '').trim(),
      strandNo: it.strandNo || '',
      itemType: t,
      studentAns: ansStr || '-',
      correctKey: keyStr || '-',
      earned: Math.round(earned * 1000) / 1000,
      max: weight,
      isCorrect
    };
  }

  function computeStudentDiagnosticsFromSaved_(savedRec, fallbackItems, round, subjectCode) {
    if (!savedRec) return { strong: [], weak: [], itemDetails: [], hasDetail: false };
    let answersObj = savedRec.answers || null;
    if (!answersObj && savedRec.answersJson) {
      try { answersObj = JSON.parse(savedRec.answersJson); } catch (e) {}
    }
    const keyTable = VERIFIED_DIAG_KEYS_2569[`${round}_${subjectCode}`] || {};
    const items = (fallbackItems || []).slice().sort((a, b) => Number(a.itemNo) - Number(b.itemNo));
    if (!answersObj || !items.length) {
      return { strong: [], weak: [], itemDetails: [], hasDetail: false };
    }

    const itemDetails = items.map(it => {
      const rawAns = answersObj[it.itemNo] !== undefined ? answersObj[it.itemNo] : answersObj[String(it.itemNo)];
      const kVal = it.correctKey || keyTable[it.itemNo] || '';
      return gradeItemClientForDiag_(it, rawAns, kVal);
    });

    const indAcc = {};
    itemDetails.forEach(ir => {
      const code = ir.indicatorCode;
      if (!code) return;
      if (!indAcc[code]) indAcc[code] = { code, strandNo: ir.strandNo, earned: 0, max: 0, items: [] };
      indAcc[code].earned += Number(ir.earned || 0);
      indAcc[code].max += Number(ir.max || 0);
      indAcc[code].items.push(ir.itemNo);
    });
    const strong = [];
    const weak = [];
    Object.values(indAcc).forEach(v => {
      const pct = v.max > 0 ? (v.earned / v.max) * 100 : 0;
      if (pct >= 50) strong.push(v.code);
      else weak.push(v.code);
    });
    return { strong, weak, itemDetails, hasDetail: true };
  }

  function openStudentDiagnosticCardModal_(studentId) {
    const p = STATE.lastAnalyticsPayload;
    if (!p || !p.r || !Array.isArray(p.r.allStudents)) return;
    const st = p.r.allStudents.find(x => String(x.studentId) === String(studentId));
    if (!st) return;

    const mode = p.reportMode || 'PRE_ONLY';
    const isPost = mode === 'POST_ONLY';
    const roundLabel = isPost ? 'Post O-NET (หลังติว)' : 'Pre O-NET (ก่อนติว)';
    const scoreVal = isPost ? st.postScore : st.preScore;
    const numScore = hasFiniteNumber(scoreVal) ? Number(scoreVal) : null;
    const levelTxt = numScore === null ? 'ยังไม่ได้สอบ' : (numScore >= 70 ? 'ดีมาก (≥70)' : (numScore >= 50 ? 'ผ่านเกณฑ์ (50–69.99)' : 'ควรเสริมเข้ม (<50)'));
    const levelColor = numScore === null ? '#475569' : (numScore >= 70 ? '#047857' : (numScore >= 50 ? '#0369a1' : '#be123c'));

    const indDesc = code => {
      const hit = (STATE.blueprint || []).find(b => String(b.subjectCode) === String(p.subjectCode) && String(b.indicatorCode || '').trim() === String(code || '').trim());
      return hit && hit.indicatorDesc ? hit.indicatorDesc : '';
    };

    const strongListHtml = (st.strongIndicators && st.strongIndicators.length)
      ? st.strongIndicators.map(c => `<div class="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs"><b class="text-emerald-800">✓ ${escHtml(c)}</b>${indDesc(c) ? `<div class="text-[11px] text-emerald-900/80 mt-0.5">${escHtml(indDesc(c))}</div>` : ''}</div>`).join('')
      : '<div class="text-xs opacity-70">ยังไม่มีตัวชี้วัดที่ผ่านเกณฑ์ ≥50%</div>';

    const weakListHtml = (st.weakIndicators && st.weakIndicators.length)
      ? st.weakIndicators.map(c => `<div class="p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs"><b class="text-rose-800">! ${escHtml(c)}</b>${indDesc(c) ? `<div class="text-[11px] text-rose-900/80 mt-0.5">${escHtml(indDesc(c))}</div>` : ''}</div>`).join('')
      : (st.hasDiagDetail ? '<div class="text-xs font-bold text-emerald-700">ผ่านครบทุกตัวชี้วัด ✓</div>' : '<div class="text-xs opacity-70">ไม่มีข้อมูลคำตอบรายข้อ</div>');

    const itemRowsHtml = (st.itemDetails || []).map(d => `
      <tr class="border-b border-slate-200">
        <td class="py-1.5 px-2 text-center font-bold">${d.itemNo}</td>
        <td class="py-1.5 px-2 font-semibold">${escHtml(d.indicatorCode)}</td>
        <td class="py-1.5 px-2 text-center font-bold">${escHtml(d.studentAns)}</td>
        <td class="py-1.5 px-2 text-center font-bold text-emerald-700">${escHtml(d.correctKey)}</td>
        <td class="py-1.5 px-2 text-center font-bold" style="color:${d.isCorrect ? '#047857' : '#be123c'};">${d.isCorrect ? '✓' : '✗'} ${fmtFixed(d.earned, 2)}/${d.max}</td>
      </tr>
    `).join('');

    const fmtShortNum_ = v => {
      const n = Number(v);
      if (!Number.isFinite(n)) return '0';
      return Number(n.toFixed(2)).toString();
    };
    const allDetails = st.itemDetails || [];
    const isLongDiagItem_ = d => String(d.correctKey || '').length > 10 || String(d.studentAns || '').length > 10;
    const normalDetails = allDetails.filter(d => !isLongDiagItem_(d));
    const longDetails = allDetails.filter(d => isLongDiagItem_(d));
    const halfCount = Math.ceil(normalDetails.length / 2);
    const renderHalfCells_ = (d, isRight) => {
      const sepCls = isRight ? ' class="diag-mid-sep"' : '';
      if (!d) {
        return `<td${sepCls}></td><td></td><td></td><td></td><td></td>`;
      }
      const resColor = d.isCorrect ? '#047857' : '#be123c';
      const resMark = d.isCorrect ? '✓' : '✗';
      return `
        <td${sepCls} style="text-align:center;font-weight:700;">${d.itemNo}</td>
        <td style="text-align:left;">${escHtml(d.indicatorCode || '-')}</td>
        <td style="text-align:center;">${escHtml(d.studentAns)}</td>
        <td style="text-align:center;font-weight:700;">${escHtml(d.correctKey)}</td>
        <td style="text-align:center;font-weight:700;color:${resColor};">${resMark} ${fmtShortNum_(d.earned)}/${fmtShortNum_(d.max)}</td>
      `;
    };
    const twoColRowsHtml = normalDetails.length
      ? Array.from({ length: halfCount }, (_, idx) => {
          const leftItem = normalDetails[idx] || null;
          const rightItem = normalDetails[idx + halfCount] || null;
          return `<tr>${renderHalfCells_(leftItem, false)}${renderHalfCells_(rightItem, true)}</tr>`;
        }).join('')
      : '<tr><td colspan="10" style="text-align:center;">ไม่มีข้อมูลรายข้อ</td></tr>';

    const longItemsTableHtml = longDetails.length
      ? `
        <table style="margin-top:3pt;">
          <thead>
            <tr>
              <th style="width:6%;">ข้อ</th>
              <th style="width:15%;">ตัวชี้วัด</th>
              <th style="width:32%;">คำตอบนักเรียน</th>
              <th style="width:32%;">เฉลย</th>
              <th style="width:15%;">ผลคะแนน</th>
            </tr>
          </thead>
          <tbody>
            ${longDetails.map(d => {
              const resColor = d.isCorrect ? '#047857' : '#be123c';
              const resMark = d.isCorrect ? '✓' : '✗';
              return `<tr>
                <td style="text-align:center;font-weight:700;">${d.itemNo}</td>
                <td>${escHtml(d.indicatorCode || '-')}</td>
                <td style="text-align:center;font-size:10.5pt;word-break:break-all;line-height:1.08;">${escHtml(d.studentAns)}</td>
                <td style="text-align:center;font-size:10.5pt;font-weight:700;word-break:break-all;line-height:1.08;">${escHtml(d.correctKey)}</td>
                <td style="text-align:center;font-weight:700;color:${resColor};">${resMark} ${fmtShortNum_(d.earned)}/${fmtShortNum_(d.max)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      `
      : '';

    const printDateTxt = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
    const printCardHtml = `
      <div class="diag-1page">
        <div style="text-align:center;font-size:16.5pt;font-weight:700;line-height:1.15;">บัตรวิเคราะห์ผลสัมฤทธิ์รายบุคคล (${escHtml(roundLabel)})</div>
        <div style="text-align:center;font-size:13.5pt;font-weight:700;margin-bottom:4pt;line-height:1.15;">รายวิชา${escHtml(p.subjectName)} (${escHtml(p.subjectCode)}) | ${escHtml(p.schoolTitle)}</div>
        <table>
          <tbody>
            <tr>
              <td style="font-weight:700;width:18%;background:#f8fafc;">เลขที่ / ชื่อ-สกุล</td>
              <td style="font-weight:700;width:40%;">เลขที่ ${escHtml(st.studentNo || '-')} ${escHtml(st.studentName || st.studentId)}</td>
              <td style="font-weight:700;width:16%;background:#f8fafc;">คะแนน / ระดับ</td>
              <td style="font-weight:700;width:26%;color:${levelColor};">${fmtFixed(scoreVal, 2, '-')} / 100 (${escHtml(levelTxt)})</td>
            </tr>
            <tr>
              <td style="font-weight:700;background:#ecfdf5;">จุดเด่น (≥50%)</td>
              <td colspan="3">${(st.strongIndicators && st.strongIndicators.length) ? escHtml(st.strongIndicators.join(', ')) : 'ยังไม่มีตัวชี้วัดที่ผ่านเกณฑ์'}</td>
            </tr>
            <tr>
              <td style="font-weight:700;background:#fff1f2;">จุดควรพัฒนา (&lt;50%)</td>
              <td colspan="3">${(st.weakIndicators && st.weakIndicators.length) ? escHtml(st.weakIndicators.join(', ')) : (st.hasDiagDetail ? 'ผ่านครบทุกตัวชี้วัด ✓' : '-')}</td>
            </tr>
          </tbody>
        </table>
        <div class="print3x-heading" style="font-size:13.5pt;font-weight:700;margin:4pt 0 2pt;">รายละเอียดผลการตรวจรายข้อ (${allDetails.length} ข้อ)</div>
        <table class="diag-2col">
          <thead>
            <tr>
              <th style="width:5.5%;">ข้อ</th>
              <th style="width:16.5%;">ตัวชี้วัด</th>
              <th style="width:7%;">ตอบ</th>
              <th style="width:7%;">เฉลย</th>
              <th style="width:14%;">ผลคะแนน</th>
              <th class="diag-mid-sep" style="width:5.5%;">ข้อ</th>
              <th style="width:16.5%;">ตัวชี้วัด</th>
              <th style="width:7%;">ตอบ</th>
              <th style="width:7%;">เฉลย</th>
              <th style="width:14%;">ผลคะแนน</th>
            </tr>
          </thead>
          <tbody>${twoColRowsHtml}</tbody>
        </table>
        ${longItemsTableHtml}
        <div class="print3x-signature-block" style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:8pt;font-size:12.5pt;">
          <div>หมายเหตุ: ✓ = ถูก/ได้คะแนน, ✗ = ผิด/ควรเสริม &nbsp;|&nbsp; พิมพ์เมื่อ ${escHtml(printDateTxt)}</div>
          <div style="text-align:center;">ลงชื่อ .................................................... ครูผู้สอน / ผู้ปกครองรับทราบ</div>
        </div>
      </div>
    `;
    STATE.lastStudentDiagPrintHtml = printCardHtml;
    STATE.lastStudentDiagPrintTitle = `บัตรวิเคราะห์รายบุคคล_${st.studentName || st.studentId}_${p.subjectName}`;

    let ov = document.getElementById('studentDiagCardOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'studentDiagCardOverlay';
      ov.className = 'no-print fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/75 p-4 pb-16 flex flex-col items-center';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `
      <div class="w-full max-w-3xl shrink-0 bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div class="px-5 py-3.5 bg-emerald-900 text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="text-xs opacity-80">บัตรวิเคราะห์ผลรายบุคคล • ${escHtml(p.subjectName)} (${escHtml(roundLabel)})</div>
            <div class="text-base sm:text-lg font-bold">เลขที่ ${escHtml(st.studentNo || '-')} ${escHtml(st.studentName || st.studentId)}</div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="exportStudentDiagCardAsPng_(this)" class="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold">🖼️ บันทึกรูป (.png)</button>
            <button type="button" onclick="print3xPopoutA4_(STATE.lastStudentDiagPrintTitle, STATE.lastStudentDiagPrintHtml, 'compact')" class="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold">🖨️ พิมพ์การ์ด 1 หน้า A4</button>
            <button type="button" onclick="document.getElementById('studentDiagCardOverlay').remove()" class="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold">✕ ปิด</button>
          </div>
        </div>
        <div class="p-5 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <div class="text-[11px] font-bold text-slate-500">คะแนนรวม (${escHtml(roundLabel)})</div>
              <div class="text-2xl font-bold mt-0.5" style="color:${levelColor};">${fmtFixed(scoreVal, 2, '-')} <span class="text-sm font-normal text-slate-500">/ 100</span></div>
            </div>
            <div class="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <div class="text-[11px] font-bold text-slate-500">ระดับผลการประเมิน</div>
              <div class="text-base font-bold mt-1" style="color:${levelColor};">${escHtml(levelTxt)}</div>
            </div>
            <div class="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <div class="text-[11px] font-bold text-slate-500">สรุปตัวชี้วัด (ทำได้ / ควรเสริม)</div>
              <div class="text-lg font-bold mt-0.5"><span class="text-emerald-700">${(st.strongIndicators || []).length}</span> / <span class="text-rose-700">${(st.weakIndicators || []).length}</span> ตัวชี้วัด</div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <div class="text-xs font-bold text-emerald-800">🟢 จุดเด่น — ตัวชี้วัดที่ทำได้ (≥50%)</div>
              <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">${strongListHtml}</div>
            </div>
            <div class="space-y-1.5">
              <div class="text-xs font-bold text-rose-800">🔴 จุดควรพัฒนา — ตัวชี้วัดที่ควรติวเสริม (&lt;50%)</div>
              <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">${weakListHtml}</div>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-bold text-slate-700">📋 ผลการตรวจรายข้อ (คำตอบนักเรียน เทียบ เฉลยจริง)</div>
            <div class="overflow-x-auto max-h-64 overflow-y-auto border border-slate-200 rounded-xl">
              <table class="w-full text-xs border-collapse">
                <thead class="sticky top-0 bg-slate-100">
                  <tr>
                    <th class="py-1.5 px-2 text-center w-12">ข้อ</th>
                    <th class="py-1.5 px-2 text-left">ตัวชี้วัด</th>
                    <th class="py-1.5 px-2 text-center">นักเรียนตอบ</th>
                    <th class="py-1.5 px-2 text-center">เฉลย</th>
                    <th class="py-1.5 px-2 text-center">ผล / คะแนน</th>
                  </tr>
                </thead>
                <tbody>${itemRowsHtml || '<tr><td colspan="5" class="py-4 text-center opacity-70">ยังไม่มีรายละเอียดคำตอบรายข้อ</td></tr>'}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAnalyticsIndividualPanel_(studentsSorted, mode, roundTitle, schoolId = '', cohortMode = 'ALL') {
    const panel = document.getElementById('analyticsIndividualPanel');
    if (!panel) return;
    if (!studentsSorted || !studentsSorted.length) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }
    panel.classList.remove('hidden');
    const isRegOnly = cohortMode === 'REGULAR_ONLY';
    const specialCnt = studentsSorted.filter(s => s.isSpecial).length;
    const regularCnt = studentsSorted.length - specialCnt;
    const scoreColLabel = mode === 'POST_ONLY' ? 'คะแนน Post' : (mode === 'PRE_ONLY' ? 'คะแนน Pre' : 'Pre / Post');
    const rowsHtml = studentsSorted.map((st, idx) => {
      const seatTxt = st.studentNo ? String(st.studentNo) : String(idx + 1);
      const scoreVal = mode === 'POST_ONLY' ? st.postScore : st.preScore;
      const scoreDisplay = mode === 'COMPARE'
        ? `${fmtFixed(st.preScore, 2, '-')} / ${fmtFixed(st.postScore, 2, '-')}`
        : fmtFixed(scoreVal, 2, '-');
      const numScore = hasFiniteNumber(scoreVal) ? Number(scoreVal) : null;
      const excludedCls = (isRegOnly && st.isSpecial) ? 'opacity-45 bg-amber-50/50' : (st.isSpecial ? 'bg-amber-50/35' : '');
      const specialChk = `<label onclick="event.stopPropagation()" class="inline-flex items-center justify-center gap-1 cursor-pointer select-none" title="ติ๊กเพื่อระบุว่าเป็นนักเรียนพิเศษ/เรียนรวม (LD)"><input type="checkbox" ${st.isSpecial ? 'checked' : ''} onchange="toggleStudentSpecialNeeds_('${escHtml(schoolId)}','${escHtml(st.studentId)}')" class="w-4 h-4 accent-amber-600 cursor-pointer"><span class="text-[11px] font-bold ${st.isSpecial ? 'text-amber-700' : 'text-slate-400'}">${st.isSpecial ? 'พิเศษ' : 'ปกติ'}</span></label>`;
      const nameBadge = st.isSpecial ? ' <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">พิเศษ</span>' : '';
      const levelBadge = (isRegOnly && st.isSpecial)
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">ไม่คิดค่าเฉลี่ย</span>'
        : (numScore === null
          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">รอสอบ</span>'
          : (numScore >= 70
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">ดีมาก</span>'
            : (numScore >= 50
              ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">ผ่านเกณฑ์</span>'
              : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">ควรเสริมเข้ม</span>')));
      const strongHtml = (st.strongIndicators && st.strongIndicators.length)
        ? st.strongIndicators.map(c => `<span class="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10.5px] font-bold mr-1 mb-1">${escHtml(c)}</span>`).join('')
        : (st.hasDiagDetail ? '<span class="text-[11px] opacity-60">ยังไม่มีข้อที่ผ่าน</span>' : '<span class="text-[11px] opacity-60">-</span>');
      const weakHtml = (st.weakIndicators && st.weakIndicators.length)
        ? st.weakIndicators.map(c => `<span class="inline-block px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[10.5px] font-bold mr-1 mb-1">${escHtml(c)}</span>`).join('')
        : (st.hasDiagDetail ? '<span class="text-[11px] text-emerald-700 font-bold">ผ่านครบทุกตัวชี้วัด ✓</span>' : '<span class="text-[11px] opacity-60">เลือกดูรายโรงเรียน</span>');
      return `
        <tr onclick="openStudentDiagnosticCardModal_('${escHtml(st.studentId)}')" class="border-b cursor-pointer hover:bg-emerald-50/50 transition ${excludedCls}" style="border-color: var(--gw-line);">
          <td class="py-2 px-2 text-center font-bold gw-tabular">${escHtml(seatTxt)}</td>
          <td class="py-2 px-2 font-bold">${escHtml(st.studentName || st.studentId)}${nameBadge}</td>
          <td class="py-2 px-2 text-center" onclick="event.stopPropagation()">${specialChk}</td>
          <td class="py-2 px-2 text-center font-bold gw-tabular">${scoreDisplay}</td>
          <td class="py-2 px-2 text-center">${levelBadge}</td>
          <td class="py-2 px-2">${strongHtml}</td>
          <td class="py-2 px-2">${weakHtml}</td>
          <td class="py-2 px-2 text-center">
            <button type="button" onclick="event.stopPropagation(); openStudentDiagnosticCardModal_('${escHtml(st.studentId)}')" class="px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap" style="border-color: var(--gw-accent); color: var(--gw-accent); background: var(--gw-accent-soft);">🔍 ดูการ์ด</button>
          </td>
        </tr>
      `;
    }).join('');

    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style="border-color: var(--gw-line);">
        <div>
          <h3 class="text-sm sm:text-base font-bold">วิเคราะห์ผลรายบุคคล — เก่งตรงไหน / อ่อนตรงไหน (${escHtml(roundTitle)})</h3>
          <p class="text-[11px]" style="color: var(--gw-muted);">เรียงตามเลขที่นักเรียน • <b>คลิกชื่อเพื่อดูการ์ดรายบุคคล</b> หรือติ๊กช่อง <b>"ประเภท"</b> เพื่อระบุเด็กพิเศษ/เรียนรวม</p>
        </div>
        <span class="px-2.5 py-1 rounded-full text-xs font-bold" style="background: var(--gw-accent-soft); color: var(--gw-accent);">ทั้งหมด ${studentsSorted.length} คน</span>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-bold text-slate-600 mr-1">กลุ่มที่คิดคะแนน:</span>
          <button type="button" onclick="setRepCohortMode_('ALL')" class="px-3 py-1 rounded-lg text-xs font-bold transition ${!isRegOnly ? 'bg-emerald-700 text-white shadow-sm' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'}">รวมทั้งหมด (${studentsSorted.length} คน)</button>
          <button type="button" onclick="setRepCohortMode_('REGULAR_ONLY')" class="px-3 py-1 rounded-lg text-xs font-bold transition ${isRegOnly ? 'bg-emerald-700 text-white shadow-sm' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'}">เฉพาะนักเรียนปกติ (${regularCnt} คน)</button>
        </div>
        <div class="text-xs font-semibold ${specialCnt > 0 ? 'text-amber-700' : 'text-slate-500'}">
          ${specialCnt > 0 ? `★ ระบุเด็กพิเศษ/เรียนรวมแล้ว ${specialCnt} คน (ใช้ร่วมกันทุกวิชา)` : 'ติ๊กช่อง "ประเภท" หน้าชื่อนักเรียนเพื่อระบุเด็กพิเศษ/เรียนรวม'}
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs border-collapse">
          <thead>
            <tr style="background: var(--gw-input-bg); border-bottom: 1.5px solid var(--gw-line);">
              <th class="py-2 px-2 text-center w-12">เลขที่</th>
              <th class="py-2 px-2 text-left min-w-[155px]">ชื่อ - นามสกุล</th>
              <th class="py-2 px-2 text-center w-20">ประเภท</th>
              <th class="py-2 px-2 text-center w-24">${scoreColLabel}</th>
              <th class="py-2 px-2 text-center w-24">ระดับผล</th>
              <th class="py-2 px-2 text-left">🟢 เก่ง / ทำได้ (≥50%)</th>
              <th class="py-2 px-2 text-left">🔴 อ่อน / ควรเสริม (&lt;50%)</th>
              <th class="py-2 px-2 text-center w-20">รายละเอียด</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  const COMBINED_4_SUBJECTS_ = [
    { code: '64', short: 'คณิต (64)', name: 'คณิตศาสตร์' },
    { code: '61', short: 'ไทย (61)', name: 'ภาษาไทย' },
    { code: '65', short: 'วิทย์ (65)', name: 'วิทยาศาสตร์และเทคโนโลยี' },
    { code: '63', short: 'อังกฤษ (63)', name: 'ภาษาอังกฤษ' }
  ];

  function getSpecialNeedsStorageKey_(schoolId) {
    return `onet2569_special_students_${String(schoolId || 'ALL').trim()}`;
  }

  function getSpecialNeedsSet_(schoolId) {
    try {
      const raw = localStorage.getItem(getSpecialNeedsStorageKey_(schoolId));
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (e) {
      return new Set();
    }
  }

  function toggleStudentSpecialNeeds_(schoolId, studentId) {
    const sid = String(studentId || '').trim();
    if (!sid) return;
    const set = getSpecialNeedsSet_(schoolId);
    if (set.has(sid)) set.delete(sid);
    else set.add(sid);
    try {
      localStorage.setItem(getSpecialNeedsStorageKey_(schoolId), JSON.stringify(Array.from(set)));
    } catch (e) {}
    loadSchoolAnalyticsReport();
  }

  function setRepCohortMode_(mode) {
    const el = document.getElementById('repStudentCohort');
    if (el) el.value = mode === 'REGULAR_ONLY' ? 'REGULAR_ONLY' : 'ALL';
    loadSchoolAnalyticsReport();
  }

  function computeCohort4Stats_(studentsList) {
    const subjectSummaries = COMBINED_4_SUBJECTS_.map(sub => {
      const preVals = studentsList.map(st => st.pre[sub.code]).filter(v => hasFiniteNumber(v)).map(Number);
      const postVals = studentsList.map(st => st.post[sub.code]).filter(v => hasFiniteNumber(v)).map(Number);
      const preAvg = preVals.length ? (preVals.reduce((a, b) => a + b, 0) / preVals.length) : null;
      const postAvg = postVals.length ? (postVals.reduce((a, b) => a + b, 0) / postVals.length) : null;
      return {
        code: sub.code,
        short: sub.short,
        name: sub.name,
        preCount: preVals.length,
        preAvg,
        preMax: preVals.length ? Math.max(...preVals) : null,
        preMin: preVals.length ? Math.min(...preVals) : null,
        postCount: postVals.length,
        postAvg,
        postMax: postVals.length ? Math.max(...postVals) : null,
        postMin: postVals.length ? Math.min(...postVals) : null,
        avgGain: (preAvg !== null && postAvg !== null) ? (postAvg - preAvg) : null
      };
    });
    const validPreSubs = subjectSummaries.filter(s => s.preAvg !== null);
    const validPostSubs = subjectSummaries.filter(s => s.postAvg !== null);
    const overallPreAvg = validPreSubs.length ? (validPreSubs.reduce((a, s) => a + s.preAvg, 0) / validPreSubs.length) : null;
    const overallPostAvg = validPostSubs.length ? (validPostSubs.reduce((a, s) => a + s.postAvg, 0) / validPostSubs.length) : null;
    const overallPreSumAvg = validPreSubs.length ? validPreSubs.reduce((a, s) => a + s.preAvg, 0) : null;
    const overallPostSumAvg = validPostSubs.length ? validPostSubs.reduce((a, s) => a + s.postAvg, 0) : null;
    const overallGain = (overallPreAvg !== null && overallPostAvg !== null) ? (overallPostAvg - overallPreAvg) : null;
    return {
      subjectSummaries,
      overallPreAvg,
      overallPostAvg,
      overallPreSumAvg,
      overallPostSumAvg,
      overallGain,
      preSubsWithData: validPreSubs.length,
      postSubsWithData: validPostSubs.length,
      totalStudents: studentsList.length
    };
  }

  async function loadCombined4SchoolAnalyticsReport_(schoolId, reportMode) {
    const kpiEl = document.getElementById('analyticsKpiCards');
    const previewEl = document.getElementById('liveReportPaperPreview');
    const cohortEl = document.getElementById('repStudentCohort');
    const cohortMode = (cohortEl && cohortEl.value) || 'ALL';
    if (kpiEl) {
      kpiEl.innerHTML = '<div class="gw-subcard sm:col-span-3 text-center text-sm opacity-75 py-4">กำลังรวมข้อมูลคะแนนทั้ง 4 รายวิชา...</div>';
    }

    const detailRound = reportMode === 'POST_ONLY' ? 'POST' : 'PRE';
    const subPromises = COMBINED_4_SUBJECTS_.map(sub =>
      callGas('apiGetSchoolAnalytics', { schoolId, subjectCode: sub.code }).catch(() => null)
    );
    const seatPromise = (schoolId && schoolId !== 'ALL')
      ? callGas('apiGetGradingSheetInit', {
          authToken: STATE.authToken || '',
          schoolId,
          round: detailRound,
          subjectCode: '64'
        }).catch(() => null)
      : Promise.resolve(null);

    const results = await Promise.all([...subPromises, seatPromise]);
    const subResults = results.slice(0, 4);
    const seatInit = results[4];

    const schoolObj = STATE.schools.find(s => s.schoolId === schoolId);
    const schoolTitle = schoolId === 'ALL'
      ? 'กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 (รวมทั้ง 8 โรงเรียน)'
      : schoolObj ? schoolObj.schoolName : schoolId;

    const seatById = {};
    if (seatInit && seatInit.ok && Array.isArray(seatInit.students)) {
      seatInit.students.forEach(s => {
        seatById[String(s.studentId)] = Number(s.studentNo || 0);
      });
    }

    const specialSet = getSpecialNeedsSet_(schoolId);
    const studentMap = {};
    COMBINED_4_SUBJECTS_.forEach((sub, idx) => {
      const res = subResults[idx];
      const r = (res && res.ok && res.report) ? res.report : { allStudents: [] };
      (r.allStudents || []).forEach((st, sIdx) => {
        const sid = String(st.studentId || st.studentName || `S_${sIdx}`);
        if (!studentMap[sid]) {
          studentMap[sid] = {
            studentId: sid,
            studentName: st.studentName || sid,
            studentNo: seatById[sid] || Number(st.studentNo || 0) || (sIdx + 1),
            isSpecial: specialSet.has(sid),
            pre: {},
            post: {}
          };
        }
        if (hasFiniteNumber(st.preScore)) {
          studentMap[sid].pre[sub.code] = Number(st.preScore);
        }
        if (hasFiniteNumber(st.postScore)) {
          studentMap[sid].post[sub.code] = Number(st.postScore);
        }
      });
    });

    const allStudentsList = Object.values(studentMap).map(st => {
      const preScores = COMBINED_4_SUBJECTS_.map(s => st.pre[s.code]).filter(v => hasFiniteNumber(v)).map(Number);
      const postScores = COMBINED_4_SUBJECTS_.map(s => st.post[s.code]).filter(v => hasFiniteNumber(v)).map(Number);
      const preSum = preScores.length ? preScores.reduce((a, b) => a + b, 0) : null;
      const preAvg = preScores.length ? (preSum / preScores.length) : null;
      const postSum = postScores.length ? postScores.reduce((a, b) => a + b, 0) : null;
      const postAvg = postScores.length ? (postSum / postScores.length) : null;
      const avgGain = (preAvg !== null && postAvg !== null) ? (postAvg - preAvg) : null;
      return {
        ...st,
        preSubCount: preScores.length,
        preSum,
        preAvg,
        postSubCount: postScores.length,
        postSum,
        postAvg,
        avgGain
      };
    }).sort((a, b) => (Number(a.studentNo || 9999) - Number(b.studentNo || 9999)) || String(a.studentName || '').localeCompare(String(b.studentName || ''), 'th'));

    const regularStudentsList = allStudentsList.filter(s => !s.isSpecial);
    const specialCount = allStudentsList.length - regularStudentsList.length;
    const displayedStudents = cohortMode === 'REGULAR_ONLY' ? regularStudentsList : allStudentsList;

    const allStats = computeCohort4Stats_(allStudentsList);
    const regStats = computeCohort4Stats_(regularStudentsList);
    const activeStats = cohortMode === 'REGULAR_ONLY' ? regStats : allStats;
    const cohortLabel = cohortMode === 'REGULAR_ONLY'
      ? `เฉพาะนักเรียนปกติ (${regularStudentsList.length} คน — ไม่รวมนักเรียนพิเศษ ${specialCount} คน)`
      : (specialCount > 0
        ? `รวมนักเรียนทั้งหมด ${allStudentsList.length} คน (นักเรียนปกติ ${regularStudentsList.length} คน + นักเรียนพิเศษ ${specialCount} คน)`
        : `รวมนักเรียนทั้งหมด ${allStudentsList.length} คน`);

    const rCombined = {
      isCombined4: true,
      schoolId,
      reportMode,
      cohortMode,
      cohortLabel,
      specialCount,
      regularCount: regularStudentsList.length,
      allTotalCount: allStudentsList.length,
      ...activeStats,
      allStats,
      regStats,
      combinedStudents: displayedStudents,
      allStudentsList
    };
    STATE.lastAnalyticsPayload = {
      schoolTitle,
      subjectName: 'รวมทั้ง 4 รายวิชา (คณิตศาสตร์ ภาษาไทย วิทยาศาสตร์ฯ ภาษาอังกฤษ)',
      subjectCode: 'ALL_4',
      r: rCombined,
      reportMode
    };

    if (reportMode === 'PRE_ONLY' || reportMode === 'POST_ONLY') {
      const isPost = reportMode === 'POST_ONLY';
      const roundName = isPost ? 'Post O-NET (หลังติว)' : 'Pre O-NET (ก่อนติว)';
      const ovAvg = isPost ? activeStats.overallPostAvg : activeStats.overallPreAvg;
      const ovSum = isPost ? activeStats.overallPostSumAvg : activeStats.overallPreSumAvg;
      const subCnt = isPost ? activeStats.postSubsWithData : activeStats.preSubsWithData;
      const stuAvgs = displayedStudents.map(s => isPost ? s.postAvg : s.preAvg).filter(v => v !== null);
      const regCompareHint = (cohortMode === 'ALL' && specialCount > 0)
        ? `<div class="text-[11px] font-bold text-emerald-700 mt-0.5">เฉพาะเด็กปกติ (${regularStudentsList.length} คน): ${fmtFixed(isPost ? regStats.overallPostAvg : regStats.overallPreAvg, 2, '-')}</div>`
        : `<div class="text-[11px] opacity-75 mt-0.5">${escHtml(cohortLabel)}</div>`;
      kpiEl.innerHTML = `
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนเฉลี่ยรวม 4 วิชา (${roundName})</div>
          <div class="text-3xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${ovAvg !== null ? fmtFixed(ovAvg, 2) : '-'} <span class="text-base font-normal">/ 100</span></div>
          ${regCompareHint}
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนรวมเฉลี่ย (${subCnt > 0 ? `เต็ม ${subCnt * 100}` : 'เต็ม 400'})</div>
          <div class="text-3xl font-bold mt-1 gw-tabular">${ovSum !== null ? fmtFixed(ovSum, 2) : '-'}</div>
          <div class="text-[11px] opacity-75 mt-0.5">ผลรวมค่าเฉลี่ยทุกวิชาที่สอบแล้ว (${subCnt}/4 วิชา)</div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">ผู้เข้าสอบ / เฉลี่ยสูงสุด–ต่ำสุด</div>
          <div class="text-2xl font-bold mt-1.5 gw-tabular">${stuAvgs.length} คน ${stuAvgs.length ? `(${fmtFixed(Math.max(...stuAvgs), 2)} / ${fmtFixed(Math.min(...stuAvgs), 2)})` : ''}</div>
          <div class="text-[11px] opacity-75 mt-0.5">${specialCount > 0 ? `ทำเครื่องหมายเด็กพิเศษไว้ ${specialCount} คน` : 'ติ๊กเด็กพิเศษ/เรียนรวมได้ในตารางด้านล่าง'}</div>
        </div>
      `;
    } else {
      kpiEl.innerHTML = `
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">เฉลี่ยรวม 4 วิชา (Pre O-NET)</div>
          <div class="text-3xl font-bold mt-1 gw-tabular">${activeStats.overallPreAvg !== null ? fmtFixed(activeStats.overallPreAvg, 2) : '-'} <span class="text-base font-normal">/ 100</span></div>
          <div class="text-[11px] opacity-75 mt-0.5">${escHtml(cohortLabel)}</div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">เฉลี่ยรวม 4 วิชา (Post O-NET)</div>
          <div class="text-3xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${activeStats.overallPostAvg !== null ? fmtFixed(activeStats.overallPostAvg, 2) : 'รอสอบ'}</div>
          <div class="text-[11px] opacity-75 mt-0.5">มีผลสอบ ${activeStats.postSubsWithData}/4 วิชา</div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">ค่าพัฒนาการเฉลี่ยรวม 4 วิชา (Gain)</div>
          <div class="text-3xl font-bold mt-1 gw-tabular" style="color: ${activeStats.overallGain === null ? 'var(--gw-muted)' : (activeStats.overallGain >= 0 ? 'var(--gw-accent)' : 'var(--gw-danger-ink)')};">${activeStats.overallGain !== null ? `${activeStats.overallGain >= 0 ? '+' : ''}${fmtFixed(activeStats.overallGain, 2)}` : 'รอสอบ Post'}</div>
        </div>
      `;
    }

    renderCombined4AnalyticsPanel_(rCombined);
    const reportHtml = buildOfficialA4Combined4Html_(schoolTitle, rCombined);
    if (previewEl) previewEl.innerHTML = reportHtml;
    const printArea = document.getElementById('printArea');
    if (printArea) printArea.innerHTML = reportHtml;
  }

  function renderCombined4AnalyticsPanel_(rC) {
    const panel = document.getElementById('analyticsIndividualPanel');
    if (!panel) return;
    panel.classList.remove('hidden');
    const mode = rC.reportMode || 'PRE_ONLY';
    const isPost = mode === 'POST_ONLY';
    const isCompare = mode === 'COMPARE';
    const isRegOnly = rC.cohortMode === 'REGULAR_ONLY';
    const roundLabel = isCompare ? 'เปรียบเทียบ Pre vs Post' : (isPost ? 'Post O-NET (หลังติว)' : 'Pre O-NET (ก่อนติว)');

    const subCardsHtml = rC.subjectSummaries.map(s => {
      const avgVal = isPost ? s.postAvg : s.preAvg;
      const cntVal = isPost ? s.postCount : s.preCount;
      const valText = isCompare
        ? `${s.preAvg !== null ? fmtFixed(s.preAvg, 2) : '-'} → ${s.postAvg !== null ? fmtFixed(s.postAvg, 2) : '-'}`
        : (avgVal !== null ? fmtFixed(avgVal, 2) : 'ยังไม่มีคะแนน');
      return `
        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/80">
          <div class="text-xs font-bold text-slate-600">${escHtml(s.short)}</div>
          <div class="text-lg font-bold mt-0.5 gw-tabular" style="color:${avgVal !== null ? 'var(--gw-accent)' : '#64748b'};">${valText}</div>
          <div class="text-[11px] text-slate-500">สอบแล้ว ${isCompare ? `Pre ${s.preCount} / Post ${s.postCount}` : `${cntVal} คน`}</div>
        </div>
      `;
    }).join('');

    /* Always show all students in the screen table so teachers can easily tick/untick special-needs status; gray out excluded special students in REGULAR_ONLY mode */
    const rowsHtml = (rC.allStudentsList || rC.combinedStudents).map((st, idx) => {
      const excludedCls = (isRegOnly && st.isSpecial) ? 'opacity-45 bg-amber-50/50' : (st.isSpecial ? 'bg-amber-50/40' : '');
      const specialChk = `<label class="inline-flex items-center justify-center gap-1 cursor-pointer select-none" title="ติ๊กเพื่อระบุว่าเป็นนักเรียนพิเศษ/เรียนรวม (LD)"><input type="checkbox" ${st.isSpecial ? 'checked' : ''} onchange="toggleStudentSpecialNeeds_('${escHtml(rC.schoolId)}','${escHtml(st.studentId)}')" class="w-4 h-4 accent-amber-600 cursor-pointer"><span class="text-[11px] font-bold ${st.isSpecial ? 'text-amber-700' : 'text-slate-400'}">${st.isSpecial ? 'พิเศษ' : 'ปกติ'}</span></label>`;
      const nameBadge = st.isSpecial ? ' <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">พิเศษ/เรียนรวม</span>' : '';
      if (isCompare) {
        const gTxt = st.avgGain !== null ? `${st.avgGain >= 0 ? '+' : ''}${fmtFixed(st.avgGain, 2)}` : '-';
        const gColor = st.avgGain === null ? '#64748b' : (st.avgGain >= 0 ? '#047857' : '#be123c');
        return `
          <tr class="border-b border-slate-200/70 ${excludedCls}">
            <td class="py-2 px-2 text-center font-bold gw-tabular">${escHtml(st.studentNo || (idx + 1))}</td>
            <td class="py-2 px-2 font-semibold">${escHtml(st.studentName)}${nameBadge}</td>
            <td class="py-2 px-2 text-center">${specialChk}</td>
            <td class="py-2 px-2 text-center gw-tabular">${st.preAvg !== null ? fmtFixed(st.preAvg, 2) : '-'}</td>
            <td class="py-2 px-2 text-center gw-tabular font-bold" style="color:var(--gw-accent);">${st.postAvg !== null ? fmtFixed(st.postAvg, 2) : '-'}</td>
            <td class="py-2 px-2 text-center gw-tabular font-bold" style="color:${gColor};">${gTxt}</td>
          </tr>
        `;
      }
      const mapObj = isPost ? st.post : st.pre;
      const sumVal = isPost ? st.postSum : st.preSum;
      const avgVal = isPost ? st.postAvg : st.preAvg;
      const subCnt = isPost ? st.postSubCount : st.preSubCount;
      const lvlBadge = (isRegOnly && st.isSpecial)
        ? '<span class="px-2 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-800 font-bold">ไม่นำมาคิดค่าเฉลี่ย</span>'
        : (avgVal === null
          ? '<span class="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-600">ยังไม่ได้สอบ</span>'
          : (avgVal >= 70
            ? '<span class="px-2 py-0.5 rounded-full text-[11px] bg-emerald-100 text-emerald-800 font-bold">ดีมาก (≥70)</span>'
            : (avgVal >= 50
              ? '<span class="px-2 py-0.5 rounded-full text-[11px] bg-sky-100 text-sky-800 font-bold">ผ่านเกณฑ์</span>'
              : '<span class="px-2 py-0.5 rounded-full text-[11px] bg-rose-100 text-rose-800 font-bold">ควรเสริมเข้ม</span>')));
      return `
        <tr class="border-b border-slate-200/70 ${excludedCls}">
          <td class="py-2 px-2 text-center font-bold gw-tabular">${escHtml(st.studentNo || (idx + 1))}</td>
          <td class="py-2 px-2 font-semibold">${escHtml(st.studentName)}${nameBadge}</td>
          <td class="py-2 px-2 text-center">${specialChk}</td>
          ${COMBINED_4_SUBJECTS_.map(s => `<td class="py-2 px-2 text-center gw-tabular">${hasFiniteNumber(mapObj[s.code]) ? fmtFixed(mapObj[s.code], 2) : '-'}</td>`).join('')}
          <td class="py-2 px-2 text-center font-bold gw-tabular">${sumVal !== null ? fmtFixed(sumVal, 2) : '-'}${subCnt > 0 && subCnt < 4 ? `<span class="text-[10px] opacity-60"> (${subCnt}ว.)</span>` : ''}</td>
          <td class="py-2 px-2 text-center font-bold gw-tabular" style="color:var(--gw-accent);">${avgVal !== null ? fmtFixed(avgVal, 2) : '-'}</td>
          <td class="py-2 px-2 text-center">${lvlBadge}</td>
        </tr>
      `;
    }).join('');

    const buildScreenFooterRow_ = (label, statsObj, rowCls) => {
      if (isCompare) {
        return `
          <tr class="${rowCls} font-bold border-t border-slate-300">
            <td colspan="3" class="py-2 px-2 text-right">${escHtml(label)}</td>
            <td class="py-2 px-2 text-center gw-tabular">${statsObj.overallPreAvg !== null ? fmtFixed(statsObj.overallPreAvg, 2) : '-'}</td>
            <td class="py-2 px-2 text-center gw-tabular" style="color:var(--gw-accent);">${statsObj.overallPostAvg !== null ? fmtFixed(statsObj.overallPostAvg, 2) : '-'}</td>
            <td class="py-2 px-2 text-center gw-tabular">${statsObj.overallGain !== null ? `${statsObj.overallGain >= 0 ? '+' : ''}${fmtFixed(statsObj.overallGain, 2)}` : '-'}</td>
          </tr>
        `;
      }
      const sumV = isPost ? statsObj.overallPostSumAvg : statsObj.overallPreSumAvg;
      const avgV = isPost ? statsObj.overallPostAvg : statsObj.overallPreAvg;
      return `
        <tr class="${rowCls} font-bold border-t border-slate-300">
          <td colspan="3" class="py-2 px-2 text-right">${escHtml(label)}</td>
          ${statsObj.subjectSummaries.map(s => {
            const v = isPost ? s.postAvg : s.preAvg;
            return `<td class="py-2 px-2 text-center gw-tabular">${v !== null ? fmtFixed(v, 2) : '-'}</td>`;
          }).join('')}
          <td class="py-2 px-2 text-center gw-tabular">${sumV !== null ? fmtFixed(sumV, 2) : '-'}</td>
          <td class="py-2 px-2 text-center gw-tabular" style="color:var(--gw-accent);">${avgV !== null ? fmtFixed(avgV, 2) : '-'}</td>
          <td class="py-2 px-2 text-center text-xs">เฉลี่ย 4 วิชา</td>
        </tr>
      `;
    };

    let footerRowsHtml = '';
    if ((rC.allStudentsList || []).length) {
      if (isRegOnly) {
        footerRowsHtml = buildScreenFooterRow_(`ค่าเฉลี่ยเฉพาะนักเรียนปกติ (${rC.regularCount} คน)`, rC.regStats, 'bg-emerald-50/90');
      } else {
        footerRowsHtml = buildScreenFooterRow_(`ค่าเฉลี่ยรวมนักเรียนทั้งหมด (${rC.allTotalCount} คน)`, rC.allStats, 'bg-emerald-50/90');
        if (rC.specialCount > 0) {
          footerRowsHtml += buildScreenFooterRow_(`ค่าเฉลี่ยเฉพาะนักเรียนปกติ (${rC.regularCount} คน — ไม่รวมเด็กพิเศษ ${rC.specialCount} คน)`, rC.regStats, 'bg-sky-50/90');
        }
      }
    }

    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-base font-bold">📊 สรุปผลรวมทั้ง 4 รายวิชา และคะแนนเฉลี่ยรายบุคคล — ${escHtml(roundLabel)}</div>
          <div class="text-xs opacity-75">เรียงตามเลขที่นักเรียน • ติ๊กช่อง <b>"พิเศษ/เรียนรวม"</b> เพื่อแยกคิดค่าเฉลี่ยเด็กปกติเสนอ ผอ. ได้ทันที</div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="exportCurrentReportAsPng_(this)" class="gw-btn-soft text-xs !py-1.5 !px-3 !font-bold">🖼️ ส่งออกรูป (.png)</button>
          <button type="button" onclick="triggerPrintA4Report()" class="gw-btn-primary text-xs !py-1.5 !px-3">🖨️ พิมพ์รายงาน 4 วิชา (A4)</button>
          <button type="button" onclick="exportOfficialAnalyticsDocx()" class="gw-btn-soft text-xs !py-1.5 !px-3 !font-bold">📄 Word (.docx)</button>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-bold text-slate-600 mr-1">กลุ่มที่คิดคะแนน:</span>
          <button type="button" onclick="setRepCohortMode_('ALL')" class="px-3 py-1 rounded-lg text-xs font-bold transition ${!isRegOnly ? 'bg-emerald-700 text-white shadow-sm' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'}">รวมทั้งหมด (${rC.allTotalCount} คน)</button>
          <button type="button" onclick="setRepCohortMode_('REGULAR_ONLY')" class="px-3 py-1 rounded-lg text-xs font-bold transition ${isRegOnly ? 'bg-emerald-700 text-white shadow-sm' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'}">เฉพาะนักเรียนปกติ (${rC.regularCount} คน)</button>
        </div>
        <div class="text-xs font-semibold ${rC.specialCount > 0 ? 'text-amber-700' : 'text-slate-500'}">
          ${rC.specialCount > 0 ? `★ ระบุนักเรียนพิเศษ/เรียนรวมแล้ว ${rC.specialCount} คน (จำค่าให้อัตโนมัติ)` : 'ยังไม่ได้ระบุนักเรียนพิเศษ (ติ๊กในคอลัมน์ "ประเภท" ได้เลย)'}
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">${subCardsHtml}</div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr class="border-b-2 border-slate-300 text-left">
              <th class="py-2 px-2 text-center w-12">เลขที่</th>
              <th class="py-2 px-2">ชื่อ - นามสกุล</th>
              <th class="py-2 px-2 text-center w-20">ประเภท</th>
              ${isCompare
                ? '<th class="py-2 px-2 text-center">เฉลี่ย 4 วิชา (Pre)</th><th class="py-2 px-2 text-center">เฉลี่ย 4 วิชา (Post)</th><th class="py-2 px-2 text-center">พัฒนาการ (Gain)</th>'
                : '<th class="py-2 px-2 text-center">คณิต (64)</th><th class="py-2 px-2 text-center">ไทย (61)</th><th class="py-2 px-2 text-center">วิทย์ (65)</th><th class="py-2 px-2 text-center">อังกฤษ (63)</th><th class="py-2 px-2 text-center">รวม (/400)</th><th class="py-2 px-2 text-center">เฉลี่ย (/100)</th><th class="py-2 px-2 text-center">ระดับผล</th>'}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="10" class="py-4 text-center opacity-70">ยังไม่มีข้อมูลคะแนน</td></tr>'}
            ${footerRowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  function buildOfficialA4Combined4Html_(schoolTitle, rC) {
    const mode = rC.reportMode || 'PRE_ONLY';
    const isPreOnly = mode === 'PRE_ONLY';
    const isPostOnly = mode === 'POST_ONLY';
    const isSingle = isPreOnly || isPostOnly;
    const isRegOnly = rC.cohortMode === 'REGULAR_ONLY';
    const roundTitle = isPreOnly
      ? 'รายงานสรุปผลคะแนนรวม 4 รายวิชา ก่อนติว (Pre O-NET) ปีการศึกษา 2569'
      : (isPostOnly
        ? 'รายงานสรุปผลคะแนนรวม 4 รายวิชา หลังติว (Post O-NET) ปีการศึกษา 2569'
        : 'รายงานสรุปผลคะแนนรวม 4 รายวิชา เปรียบเทียบ Pre O-NET และ Post O-NET ปีการศึกษา 2569');
    const roundShort = isPostOnly ? 'Post O-NET' : 'Pre O-NET';

    const subSummaryRows = rC.subjectSummaries.map((s, idx) => {
      if (isSingle) {
        const cnt = isPostOnly ? s.postCount : s.preCount;
        const avg = isPostOnly ? s.postAvg : s.preAvg;
        const mx = isPostOnly ? s.postMax : s.preMax;
        const mn = isPostOnly ? s.postMin : s.preMin;
        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escHtml(s.name)} (${escHtml(s.code)})</td>
            <td style="text-align:center;">${cnt}</td>
            <td style="text-align:center;font-weight:700;">${avg !== null ? fmtFixed(avg, 2) : '-'}</td>
            <td style="text-align:center;">${mx !== null ? `${fmtFixed(mx, 2)} / ${fmtFixed(mn, 2)}` : '-'}</td>
          </tr>
        `;
      }
      const gTxt = s.avgGain !== null ? `${s.avgGain >= 0 ? '+' : ''}${fmtFixed(s.avgGain, 2)}` : '-';
      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>${escHtml(s.name)} (${escHtml(s.code)})</td>
          <td style="text-align:center;">${s.preAvg !== null ? `${fmtFixed(s.preAvg, 2)} (${s.preCount} คน)` : '-'}</td>
          <td style="text-align:center;">${s.postAvg !== null ? `${fmtFixed(s.postAvg, 2)} (${s.postCount} คน)` : '-'}</td>
          <td style="text-align:center;font-weight:700;">${gTxt}</td>
        </tr>
      `;
    }).join('');

    const ovAvgSingle = isPostOnly ? rC.overallPostAvg : rC.overallPreAvg;
    const ovSumSingle = isPostOnly ? rC.overallPostSumAvg : rC.overallPreSumAvg;
    const subCntSingle = isPostOnly ? rC.postSubsWithData : rC.preSubsWithData;

    const buildA4SubFooter_ = (label, stObj, bgHex) => {
      if (isSingle) {
        const avgS = isPostOnly ? stObj.overallPostAvg : stObj.overallPreAvg;
        const sumS = isPostOnly ? stObj.overallPostSumAvg : stObj.overallPreSumAvg;
        return `
          <tr style="background:${bgHex};font-weight:700;">
            <td colspan="2" style="text-align:right;">${escHtml(label)}</td>
            <td style="text-align:center;">${stObj.totalStudents}</td>
            <td style="text-align:center;">${avgS !== null ? fmtFixed(avgS, 2) : '-'}</td>
            <td style="text-align:center;">รวมเฉลี่ย ${sumS !== null ? fmtFixed(sumS, 2) : '-'}</td>
          </tr>
        `;
      }
      return `
        <tr style="background:${bgHex};font-weight:700;">
          <td colspan="2" style="text-align:right;">${escHtml(label)}</td>
          <td style="text-align:center;">${stObj.overallPreAvg !== null ? fmtFixed(stObj.overallPreAvg, 2) : '-'}</td>
          <td style="text-align:center;">${stObj.overallPostAvg !== null ? fmtFixed(stObj.overallPostAvg, 2) : '-'}</td>
          <td style="text-align:center;">${stObj.overallGain !== null ? `${stObj.overallGain >= 0 ? '+' : ''}${fmtFixed(stObj.overallGain, 2)}` : '-'}</td>
        </tr>
      `;
    };

    let subFooterRows = isRegOnly
      ? buildA4SubFooter_(`เฉลี่ยเฉพาะเด็กปกติ (${rC.regularCount} คน)`, rC.regStats, '#f1f5f9')
      : buildA4SubFooter_(`เฉลี่ยรวมทั้งหมด (${rC.allTotalCount} คน | ${subCntSingle}/4 วิชา)`, rC.allStats, '#f1f5f9');
    if (!isRegOnly && rC.specialCount > 0) {
      subFooterRows += buildA4SubFooter_(`เฉลี่ยเฉพาะเด็กปกติ (${rC.regularCount} คน / ไม่รวมพิเศษ ${rC.specialCount} คน)`, rC.regStats, '#ecfdf5');
    }

    const stuRows = rC.combinedStudents.map((st, idx) => {
      const seatNo = st.studentNo || (idx + 1);
      const spMark = st.isSpecial ? ' (พิเศษ)' : '';
      if (isSingle) {
        const m = isPostOnly ? st.post : st.pre;
        const sumV = isPostOnly ? st.postSum : st.preSum;
        const avgV = isPostOnly ? st.postAvg : st.preAvg;
        return `
          <tr>
            <td style="text-align:center;font-weight:700;">${escHtml(seatNo)}</td>
            <td>${escHtml(st.studentName)}${escHtml(spMark)}</td>
            ${COMBINED_4_SUBJECTS_.map(s => `<td style="text-align:center;">${hasFiniteNumber(m[s.code]) ? fmtFixed(m[s.code], 2) : '-'}</td>`).join('')}
            <td style="text-align:center;font-weight:700;">${sumV !== null ? fmtFixed(sumV, 2) : '-'}</td>
            <td style="text-align:center;font-weight:700;">${avgV !== null ? fmtFixed(avgV, 2) : '-'}</td>
          </tr>
        `;
      }
      return `
        <tr>
          <td style="text-align:center;font-weight:700;">${escHtml(seatNo)}</td>
          <td>${escHtml(st.studentName)}${escHtml(spMark)}</td>
          <td style="text-align:center;">${st.preSum !== null ? fmtFixed(st.preSum, 2) : '-'}</td>
          <td style="text-align:center;font-weight:700;">${st.preAvg !== null ? fmtFixed(st.preAvg, 2) : '-'}</td>
          <td style="text-align:center;">${st.postSum !== null ? fmtFixed(st.postSum, 2) : '-'}</td>
          <td style="text-align:center;font-weight:700;">${st.postAvg !== null ? fmtFixed(st.postAvg, 2) : '-'}</td>
          <td style="text-align:center;font-weight:700;">${st.avgGain !== null ? `${st.avgGain >= 0 ? '+' : ''}${fmtFixed(st.avgGain, 2)}` : '-'}</td>
        </tr>
      `;
    }).join('');

    const buildA4StuFooter_ = (label, stObj, bgHex) => {
      if (isSingle) {
        const sumS = isPostOnly ? stObj.overallPostSumAvg : stObj.overallPreSumAvg;
        const avgS = isPostOnly ? stObj.overallPostAvg : stObj.overallPreAvg;
        return `
          <tr style="background:${bgHex};font-weight:700;">
            <td colspan="2" style="text-align:right;">${escHtml(label)}</td>
            ${stObj.subjectSummaries.map(s => `<td style="text-align:center;">${(isPostOnly ? s.postAvg : s.preAvg) !== null ? fmtFixed(isPostOnly ? s.postAvg : s.preAvg, 2) : '-'}</td>`).join('')}
            <td style="text-align:center;">${sumS !== null ? fmtFixed(sumS, 2) : '-'}</td>
            <td style="text-align:center;">${avgS !== null ? fmtFixed(avgS, 2) : '-'}</td>
          </tr>
        `;
      }
      return `
        <tr style="background:${bgHex};font-weight:700;">
          <td colspan="2" style="text-align:right;">${escHtml(label)}</td>
          <td style="text-align:center;">${stObj.overallPreSumAvg !== null ? fmtFixed(stObj.overallPreSumAvg, 2) : '-'}</td>
          <td style="text-align:center;">${stObj.overallPreAvg !== null ? fmtFixed(stObj.overallPreAvg, 2) : '-'}</td>
          <td style="text-align:center;">${stObj.overallPostSumAvg !== null ? fmtFixed(stObj.overallPostSumAvg, 2) : '-'}</td>
          <td style="text-align:center;">${stObj.overallPostAvg !== null ? fmtFixed(stObj.overallPostAvg, 2) : '-'}</td>
          <td style="text-align:center;">${stObj.overallGain !== null ? `${stObj.overallGain >= 0 ? '+' : ''}${fmtFixed(stObj.overallGain, 2)}` : '-'}</td>
        </tr>
      `;
    };

    let stuFooterRows = '';
    if (rC.combinedStudents.length) {
      if (isRegOnly) {
        stuFooterRows = buildA4StuFooter_(`ค่าเฉลี่ยเฉพาะเด็กปกติ (${rC.regularCount} คน)`, rC.regStats, '#f1f5f9');
      } else {
        stuFooterRows = buildA4StuFooter_(`ค่าเฉลี่ยรวมทั้งหมด (${rC.allTotalCount} คน)`, rC.allStats, '#f1f5f9');
        if (rC.specialCount > 0) {
          stuFooterRows += buildA4StuFooter_(`ค่าเฉลี่ยเฉพาะเด็กปกติ (${rC.regularCount} คน / ไม่รวมพิเศษ ${rC.specialCount} คน)`, rC.regStats, '#ecfdf5');
        }
      }
    }

    const reporterName = (STATE.user && STATE.user.name) ? STATE.user.name : '......................................................';
    const reportDateTxt = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

    return `
      <div class="diag-1page">
        <div style="text-align:center;font-weight:700;font-size:17pt;line-height:1.18;">${escHtml(roundTitle)}</div>
        <div style="text-align:center;font-weight:700;font-size:14pt;line-height:1.18;">${escHtml(schoolTitle)} | กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2</div>
        <div style="text-align:center;font-size:13pt;margin-bottom:5pt;color:#1e293b;">ขอบข่ายข้อมูล: ${escHtml(rC.cohortLabel)}</div>

        <div class="print3x-heading" style="font-weight:700;font-size:14pt;margin-top:3pt;">1. สรุปคะแนนเฉลี่ยจำแนกรายวิชาทั้ง 4 วิชา และคะแนนเฉลี่ยรวม (${isSingle ? escHtml(roundShort) : 'Pre vs Post'})</div>
        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:7%;">ที่</th>
              <th style="width:37%;">รายวิชา</th>
              ${isSingle
                ? '<th style="width:14%;">เข้าสอบ (คน)</th><th style="width:20%;">คะแนนเฉลี่ย (/100)</th><th style="width:22%;">สูงสุด / ต่ำสุด</th>'
                : '<th style="width:20%;">เฉลี่ย Pre O-NET</th><th style="width:20%;">เฉลี่ย Post O-NET</th><th style="width:16%;">พัฒนาการ (Gain)</th>'}
            </tr>
          </thead>
          <tbody>
            ${subSummaryRows}
            ${subFooterRows}
          </tbody>
        </table>

        <div class="print3x-heading" style="font-weight:700;font-size:14pt;margin-top:6pt;">2. สรุปคะแนนรวม 4 วิชา และคะแนนเฉลี่ยรายบุคคล เรียงตามเลขที่ (${isSingle ? escHtml(roundShort) : 'Pre vs Post'})</div>
        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:6.5%;">เลขที่</th>
              <th style="width:${isSingle ? '29.5%' : '33.5%'};">ชื่อ - นามสกุลนักเรียน</th>
              ${isSingle
                ? '<th style="width:9.5%;">คณิต (64)</th><th style="width:9.5%;">ไทย (61)</th><th style="width:9.5%;">วิทย์ (65)</th><th style="width:11.5%;">อังกฤษ (63)</th><th style="width:12%;">รวม (/400)</th><th style="width:12%;">เฉลี่ย (/100)</th>'
                : '<th style="width:12%;">รวม Pre</th><th style="width:12%;">เฉลี่ย Pre</th><th style="width:12%;">รวม Post</th><th style="width:12%;">เฉลี่ย Post</th><th style="width:12%;">Gain</th>'}
            </tr>
          </thead>
          <tbody>
            ${stuRows || `<tr><td colspan="${isSingle ? 8 : 7}" style="text-align:center;">ยังไม่มีข้อมูลคะแนนรายบุคคล</td></tr>`}
            ${stuFooterRows}
          </tbody>
        </table>

        <div class="print3x-signature-block" style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:12pt;font-size:13pt;">
          <div>
            <div>ลงชื่อ ...................................................... ผู้รายงานผล</div>
            <div style="text-align:center;">(${escHtml(reporterName)})</div>
            <div style="text-align:center;">วันที่พิมพ์รายงาน: ${escHtml(reportDateTxt)}</div>
          </div>
          <div>
            <div>ลงชื่อ ...................................................... ผู้อำนวยการโรงเรียน</div>
            <div style="text-align:center;">(......................................................)</div>
            <div style="text-align:center;">ทราบ / เห็นควรดำเนินการ</div>
          </div>
        </div>
      </div>
    `;
  }

  async function loadSchoolAnalyticsReport() {
    const schoolId = document.getElementById('repSchoolId').value;
    const subjectCode = document.getElementById('repSubjectCode').value;
    const modeEl = document.getElementById('repReportMode');
    const reportMode = (modeEl && modeEl.value) || 'PRE_ONLY';
    if (subjectCode === 'ALL_4') {
      return loadCombined4SchoolAnalyticsReport_(schoolId, reportMode);
    }
    const cohortEl = document.getElementById('repStudentCohort');
    const cohortMode = (cohortEl && cohortEl.value) || 'ALL';
    const detailRound = reportMode === 'POST_ONLY' ? 'POST' : 'PRE';

    const promises = [callGas('apiGetSchoolAnalytics', { schoolId, subjectCode })];
    if (schoolId && schoolId !== 'ALL') {
      promises.push(
        callGas('apiGetGradingSheetInit', {
          authToken: STATE.authToken || '',
          schoolId,
          round: detailRound,
          subjectCode
        }).catch(() => null)
      );
    }

    const [res, sheetInit] = await Promise.all(promises);
    if (!res || !res.ok) return;

    const r = res.report;
    const schoolObj = STATE.schools.find(s => s.schoolId === schoolId);
    const schoolTitle = schoolId === 'ALL'
      ? 'กลุ่มโรงเรียนศรีเสาวภาค สพป.สระบุรี เขต 2 (รวมทั้ง 8 โรงเรียน)'
      : schoolObj ? schoolObj.schoolName : schoolId;

    /* Attach studentNo (เลขที่) & per-student strengths/weaknesses, then sort strictly by เลขที่ */
    const seatById = {};
    const savedById = (sheetInit && sheetInit.ok && sheetInit.savedByStudent) ? sheetInit.savedByStudent : {};
    const fallbackItems = (STATE.examStructure || []).filter(k => k.round === detailRound && k.subjectCode === subjectCode);
    if (sheetInit && sheetInit.ok && Array.isArray(sheetInit.students)) {
      sheetInit.students.forEach(s => {
        seatById[String(s.studentId)] = Number(s.studentNo || 0);
      });
    }
    const specialSet = getSpecialNeedsSet_(schoolId);
    const allEnrichedStudents = (r.allStudents || []).map((st, idx) => {
      const seatNo = seatById[String(st.studentId)] || Number(st.studentNo || 0) || (idx + 1);
      const diag = computeStudentDiagnosticsFromSaved_(savedById[String(st.studentId)], fallbackItems, detailRound, subjectCode);
      return {
        ...st,
        studentNo: seatNo,
        isSpecial: specialSet.has(String(st.studentId)),
        strongIndicators: diag.strong,
        weakIndicators: diag.weak,
        itemDetails: diag.itemDetails,
        hasDiagDetail: diag.hasDetail
      };
    }).sort((a, b) => (Number(a.studentNo || 9999) - Number(b.studentNo || 9999)) || String(a.studentName || '').localeCompare(String(b.studentName || ''), 'th'));

    const enrichedStudents = cohortMode === 'REGULAR_ONLY'
      ? allEnrichedStudents.filter(s => !s.isSpecial)
      : allEnrichedStudents;

    /* Recalculate summary metrics when filtered to REGULAR_ONLY */
    let preCountEff = Number(r.preCount || 0);
    let preAvgEff = r.preAvg;
    let postCountEff = Number(r.postCount || 0);
    let postAvgEff = r.postAvg;
    let avgGainEff = r.avgGain;
    if (cohortMode === 'REGULAR_ONLY') {
      const preVals = enrichedStudents.map(s => s.preScore).filter(v => hasFiniteNumber(v)).map(Number);
      const postVals = enrichedStudents.map(s => s.postScore).filter(v => hasFiniteNumber(v)).map(Number);
      preCountEff = preVals.length;
      preAvgEff = preVals.length ? (preVals.reduce((a, b) => a + b, 0) / preVals.length) : 0;
      postCountEff = postVals.length;
      postAvgEff = postVals.length ? (postVals.reduce((a, b) => a + b, 0) / postVals.length) : 0;
      avgGainEff = (preVals.length && postVals.length) ? (postAvgEff - preAvgEff) : 0;
    }

    const rEnhanced = {
      ...r,
      preCount: preCountEff,
      preAvg: preAvgEff,
      postCount: postCountEff,
      postAvg: postAvgEff,
      avgGain: avgGainEff,
      allStudents: enrichedStudents,
      reportMode,
      cohortMode
    };
    const specialCntSingle = allEnrichedStudents.length - allEnrichedStudents.filter(s => !s.isSpecial).length;
    const schoolTitleWithCohort = (cohortMode === 'REGULAR_ONLY' && specialCntSingle > 0)
      ? `${schoolTitle} (เฉพาะนักเรียนปกติ — ไม่รวมพิเศษ ${specialCntSingle} คน)`
      : schoolTitle;
    STATE.lastAnalyticsPayload = { schoolTitle: schoolTitleWithCohort, subjectName: res.subjectName, subjectCode, r: rEnhanced, reportMode };

    const kpiEl = document.getElementById('analyticsKpiCards');
    if (reportMode === 'PRE_ONLY' || reportMode === 'POST_ONLY') {
      const isPost = reportMode === 'POST_ONLY';
      const roundName = isPost ? 'Post O-NET (หลังติว)' : 'Pre O-NET (ก่อนติว)';
      const cnt = isPost ? postCountEff : preCountEff;
      const avgVal = isPost ? postAvgEff : preAvgEff;
      const validScores = enrichedStudents
        .map(s => isPost ? s.postScore : s.preScore)
        .filter(v => hasFiniteNumber(v))
        .map(Number);
      const maxVal = validScores.length ? Math.max(...validScores) : null;
      const minVal = validScores.length ? Math.min(...validScores) : null;
      kpiEl.innerHTML = `
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">จำนวนผู้เข้าสอบ ${roundName}</div>
          <div class="text-3xl font-bold mt-1 gw-tabular">${cnt} <span class="text-base font-normal">คน</span></div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนเฉลี่ย ${roundName}</div>
          <div class="text-3xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${cnt > 0 ? fmtFixed(avgVal, 2, '0.00') : '-'}</div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนสูงสุด / ต่ำสุด</div>
          <div class="text-2xl font-bold mt-1.5 gw-tabular">${maxVal !== null ? `${fmtFixed(maxVal, 2)} / ${fmtFixed(minVal, 2)}` : '-'}</div>
        </div>
      `;
      renderAnalyticsIndividualPanel_(allEnrichedStudents, reportMode, roundName, schoolId, cohortMode);
    } else {
      const kpiGain = hasFiniteNumber(avgGainEff) ? Number(avgGainEff) : 0;
      const hasPost = postCountEff > 0;
      kpiEl.innerHTML = `
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนเฉลี่ย Pre O-NET (<span class="gw-tabular">${preCountEff}</span> คน)</div>
          <div class="text-3xl font-bold mt-1 gw-tabular">${fmtFixed(preAvgEff, 2, '0.00')}</div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">คะแนนเฉลี่ย Post O-NET (<span class="gw-tabular">${postCountEff}</span> คน)</div>
          <div class="text-3xl font-bold mt-1 gw-tabular" style="color: var(--gw-accent);">${hasPost ? fmtFixed(postAvgEff, 2, '0.00') : 'รอสอบ'}</div>
        </div>
        <div class="gw-subcard">
          <div class="text-xs font-bold" style="color: var(--gw-muted);">ค่าพัฒนาการเฉลี่ย (Gain Score)</div>
          <div class="text-3xl font-bold mt-1 gw-tabular" style="color: ${!hasPost ? 'var(--gw-muted)' : (kpiGain >= 0 ? 'var(--gw-accent)' : 'var(--gw-danger-ink)')};">${hasPost ? `${kpiGain >= 0 ? '+' : ''}${fmtFixed(kpiGain, 2, '0.00')}` : 'รอสอบ Post'}</div>
        </div>
      `;
      renderAnalyticsIndividualPanel_(allEnrichedStudents, 'COMPARE', 'เปรียบเทียบ Pre vs Post', schoolId, cohortMode);
    }

    const reportHtml = buildOfficialA4AnalyticsHtml(schoolTitleWithCohort, res.subjectName, subjectCode, rEnhanced, reportMode);
    document.getElementById('liveReportPaperPreview').innerHTML = reportHtml;
    document.getElementById('printArea').innerHTML = reportHtml;
  }

  function buildOfficialA4AnalyticsHtml(schoolTitle, subjectName, subjectCode, r, reportMode = 'PRE_ONLY') {
    const mode = reportMode || r.reportMode || 'PRE_ONLY';
    const isPreOnly = mode === 'PRE_ONLY';
    const isPostOnly = mode === 'POST_ONLY';
    const isSingle = isPreOnly || isPostOnly;
    const singleRoundLabel = isPostOnly ? 'หลังติว (Post O-NET)' : 'ก่อนติว (Pre O-NET)';
    const singleRoundShort = isPostOnly ? 'Post O-NET' : 'Pre O-NET';

    const titleMain = isPreOnly
      ? 'รายงานผลการวิเคราะห์คะแนนทดสอบก่อนติว (Pre O-NET) ปีการศึกษา 2569'
      : (isPostOnly
        ? 'รายงานผลการวิเคราะห์คะแนนทดสอบหลังติว (Post O-NET) ปีการศึกษา 2569'
        : 'รายงานผลการวิเคราะห์คะแนนทดสอบคู่ขนาน Pre O-NET และ Post O-NET ปีการศึกษา 2569');

    const introText = isSingle
      ? `ตามที่${schoolTitle} กลุ่มโรงเรียนศรีเสาวภาค สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสระบุรี เขต 2 ได้ดำเนินการจัดสอบวัดผล${singleRoundLabel} รายวิชา${subjectName} (รหัสวิชา ${subjectCode}) ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569 เพื่อวิเคราะห์จุดเด่นและจุดควรพัฒนารายตัวชี้วัดและรายบุคคลตามผังการสร้างข้อสอบของสถาบันทดสอบทางการศึกษาแห่งชาติ (องค์การมหาชน) นั้น สรุปผลการวิเคราะห์ได้ดังต่อไปนี้`
      : `ตามที่${schoolTitle} กลุ่มโรงเรียนศรีเสาวภาค สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสระบุรี เขต 2 ได้ดำเนินการจัดสอบวัดผลก่อนติว (Pre O-NET) และหลังติว (Post O-NET) รายวิชา${subjectName} (รหัสวิชา ${subjectCode}) ชั้นประถมศึกษาปีที่ 6 ปีการศึกษา 2569 เพื่อวิเคราะห์จุดควรพัฒนารายตัวชี้วัดตามผังการสร้างข้อสอบของสถาบันทดสอบทางการศึกษาแห่งชาติ (องค์การมหาชน) นั้น สรุปผลการวิเคราะห์ได้ดังต่อไปนี้`;

    const indRows = (r.indicatorBreakdown || []).slice(0, 20).map((ind, idx) => {
      if (isSingle) {
        const pctVal = isPostOnly ? ind.postMasteryPct : ind.preMasteryPct;
        const weakFlag = Number(pctVal || 0) < 50;
        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td style="text-align:center; font-weight:700;">${escHtml(ind.indicatorCode)}</td>
            <td style="text-align:center;">สาระที่ ${escHtml(ind.strandNo)}</td>
            <td style="text-align:center; font-weight:700;">${fmtFixed(pctVal, 2, '0.00')}%</td>
            <td style="text-align:center; font-weight:700;">${weakFlag ? 'ควรเร่งเสริมเข้ม (<50%)' : 'ผ่านเกณฑ์ (≥50%)'}</td>
          </tr>
        `;
      }
      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="text-align:center; font-weight:700;">${escHtml(ind.indicatorCode)}</td>
          <td style="text-align:center;">สาระที่ ${escHtml(ind.strandNo)}</td>
          <td style="text-align:center;">${fmtFixed(ind.preMasteryPct, 2, '0.00')}%</td>
          <td style="text-align:center;">${fmtFixed(ind.postMasteryPct, 2, '0.00')}%</td>
          <td style="text-align:center; font-weight:700;">${ind.isWeak ? 'ควรเร่งเสริมเข้ม (<50%)' : 'ผ่านเกณฑ์'}</td>
        </tr>
      `;
    }).join('');

    const stuRows = (r.allStudents || []).map((st, idx) => {
      const seatNo = st.studentNo || (idx + 1);
      if (isSingle) {
        const sc = isPostOnly ? st.postScore : st.preScore;
        const strongTxt = (st.strongIndicators && st.strongIndicators.length) ? st.strongIndicators.join(', ') : (st.hasDiagDetail ? 'ยังไม่มีข้อที่ผ่าน' : '-');
        const weakTxt = (st.weakIndicators && st.weakIndicators.length) ? st.weakIndicators.join(', ') : (st.hasDiagDetail ? 'ผ่านครบทุกตัวชี้วัด' : '-');
        return `
          <tr>
            <td style="text-align:center; font-weight:700;">${escHtml(seatNo)}</td>
            <td>${escHtml(st.studentName || st.studentId)}</td>
            <td style="text-align:center; font-weight:700;">${fmtFixed(sc, 2, '-')}</td>
            <td style="font-size:13.5pt;">${escHtml(strongTxt)}</td>
            <td style="font-size:13.5pt;">${escHtml(weakTxt)}</td>
          </tr>
        `;
      }
      return `
        <tr>
          <td style="text-align:center; font-weight:700;">${escHtml(seatNo)}</td>
          <td>${escHtml(st.studentName || st.studentId)}</td>
          <td style="text-align:center;">${fmtFixed(st.preScore, 2, '-')}</td>
          <td style="text-align:center;">${fmtFixed(st.postScore, 2, '-')}</td>
          <td style="text-align:center; font-weight:700;">${hasFiniteNumber(st.gain) ? ((Number(st.gain) >= 0 ? '+' : '') + fmtFixed(st.gain, 2, '0.00')) : '-'}</td>
        </tr>
      `;
    }).join('');

    const a4AvgGain = hasFiniteNumber(r.avgGain) ? Number(r.avgGain) : 0;
    const hasPostScores = Number(r.postCount || 0) > 0;
    const gainDisplayTxt = hasPostScores ? `${a4AvgGain >= 0 ? '+' : ''}${fmtFixed(a4AvgGain, 2, '0.00')}` : 'รอสอบ Post';

    let summaryTableHtml = '';
    if (isSingle) {
      const cnt = isPostOnly ? Number(r.postCount || 0) : Number(r.preCount || 0);
      const avgVal = isPostOnly ? r.postAvg : r.preAvg;
      const validScores = (r.allStudents || []).map(s => isPostOnly ? s.postScore : s.preScore).filter(v => hasFiniteNumber(v)).map(Number);
      const maxVal = validScores.length ? fmtFixed(Math.max(...validScores), 2) : '-';
      const minVal = validScores.length ? fmtFixed(Math.min(...validScores), 2) : '-';
      summaryTableHtml = `
        <table>
          <thead>
            <tr>
              <th>จำนวนผู้เข้าสอบ ${singleRoundShort}</th>
              <th>คะแนนเฉลี่ย ${singleRoundShort}</th>
              <th>คะแนนสูงสุด</th>
              <th>คะแนนต่ำสุด</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">${cnt} คน</td>
              <td style="text-align:center; font-weight:700;">${cnt > 0 ? fmtFixed(avgVal, 2, '0.00') : '-'}</td>
              <td style="text-align:center; font-weight:700;">${maxVal}</td>
              <td style="text-align:center; font-weight:700;">${minVal}</td>
            </tr>
          </tbody>
        </table>
      `;
    } else {
      summaryTableHtml = `
        <table>
          <thead>
            <tr>
              <th>จำนวนผู้เข้าสอบ Pre O-NET</th>
              <th>คะแนนเฉลี่ย Pre O-NET</th>
              <th>จำนวนผู้เข้าสอบ Post O-NET</th>
              <th>คะแนนเฉลี่ย Post O-NET</th>
              <th>ค่าพัฒนาการเฉลี่ย (Gain)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">${r.preCount} คน</td>
              <td style="text-align:center; font-weight:700;">${fmtFixed(r.preAvg, 2, '0.00')}</td>
              <td style="text-align:center;">${r.postCount} คน</td>
              <td style="text-align:center; font-weight:700;">${hasPostScores ? fmtFixed(r.postAvg, 2, '0.00') : '-'}</td>
              <td style="text-align:center; font-weight:700;">${gainDisplayTxt}</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    return `
      <div style="text-align:center; font-size:18pt; font-weight:700; line-height:1.28;">
        ${titleMain}
      </div>
      <div style="text-align:center; font-size:15.5pt; font-weight:700; line-height:1.3;">
        โครงการยกระดับผลสัมฤทธิ์ผลการทดสอบทางการศึกษาระดับชาติขั้นพื้นฐาน (O-NET)
      </div>
      <div style="text-align:center; font-size:16.5pt; font-weight:700; margin-bottom:8pt;">
        รายวิชา${escHtml(subjectName)} (รหัสวิชา ${escHtml(subjectCode)}) | ${escHtml(schoolTitle)}
      </div>
      <p style="text-indent:2.5cm; text-align:justify; margin:6pt 0;">
        ${thaiDistributeHtml(introText)}
      </p>
      ${summaryTableHtml}

      <div class="print3x-heading" style="font-size:16pt; font-weight:700; margin-top:8pt;">1. ลำดับตัวชี้วัดที่ต้องเร่งยกระดับผลสัมฤทธิ์ (เรียงจากจุดอ่อนสูงสุด)</div>
      <table>
        <thead>
          ${isSingle
            ? `<tr><th style="width:8%;">ลำดับ</th><th style="width:22%;">รหัสตัวชี้วัด</th><th style="width:16%;">สาระ</th><th style="width:22%;">ร้อยละความรอบรู้ (${singleRoundShort})</th><th style="width:32%;">การแปลผล</th></tr>`
            : `<tr><th style="width:8%;">ลำดับ</th><th style="width:20%;">รหัสตัวชี้วัด</th><th style="width:14%;">สาระ</th><th style="width:18%;">ร้อยละก่อนติว</th><th style="width:18%;">ร้อยละหลังติว</th><th style="width:22%;">การแปลผล</th></tr>`}
        </thead>
        <tbody>${indRows || `<tr><td colspan="${isSingle ? 5 : 6}" style="text-align:center;">ยังไม่มีข้อมูลการตรวจกระดาษคำตอบ</td></tr>`}</tbody>
      </table>

      <div class="print3x-heading" style="font-size:16pt; font-weight:700; margin-top:8pt;">${isSingle ? `2. ผลการวิเคราะห์คะแนนรายบุคคล เรียงตามเลขที่ (${singleRoundShort})` : '2. ตารางเปรียบเทียบคะแนนรายบุคคล เรียงตามเลขที่ (Pre O-NET vs Post O-NET)'}</div>
      <table>
        <thead>
          ${isSingle
            ? `<tr><th style="width:8%;">เลขที่</th><th style="width:26%;">ชื่อ - นามสกุลนักเรียน</th><th style="width:12%;">คะแนน</th><th style="width:27%;">จุดเด่น (ตัวชี้วัดที่ทำได้)</th><th style="width:27%;">จุดควรพัฒนา (ควรเสริม)</th></tr>`
            : `<tr><th style="width:10%;">เลขที่</th><th style="width:42%;">ชื่อ - นามสกุลนักเรียน</th><th style="width:16%;">Pre O-NET</th><th style="width:16%;">Post O-NET</th><th style="width:16%;">พัฒนาการ</th></tr>`}
        </thead>
        <tbody>${stuRows || '<tr><td colspan="5" style="text-align:center;">ยังไม่มีข้อมูลคะแนนรายบุคคล</td></tr>'}</tbody>
      </table>

      <div class="print3x-signature-block" style="margin-top:22pt; text-align:right; padding-right:1.5cm;">
        <div>ลงชื่อ .......................................................... ผู้รายงานผล</div>
        <div>(${escHtml(STATE.currentTeacher ? STATE.currentTeacher.fullName : '..........................................................')})</div>
        <div>วันที่พิมพ์รายงาน: ${escHtml(formatThaiDateFull(new Date().toISOString().slice(0, 10)))}</div>
      </div>
    `;
  }

  async function exportOfficialAnalyticsDocx() {
    const btn = document.getElementById('btnExportAnalyticsDocx');
    if (btn) btn.disabled = true;
    try {
      if (!STATE.lastAnalyticsPayload) {
        await loadSchoolAnalyticsReport();
      }
      const p = STATE.lastAnalyticsPayload;
      if (!p) {
        showToast('ยังไม่มีข้อมูลรายงานให้ส่งออก กรุณาเลือกโรงเรียนและรายวิชาครับ', 'error');
        return;
      }
      if (typeof JSZip === 'undefined') {
        showToast('ไม่สามารถโหลด JSZip สำหรับสร้างไฟล์ .docx ได้ กรุณาลองรีเฟรชหน้าเว็บครับ', 'error');
        return;
      }

      const indDescMap = {};
      (STATE.blueprint || []).forEach(row => {
        if (row.indicatorCode && row.indicatorDesc) {
          indDescMap[String(row.indicatorCode).trim()] = String(row.indicatorDesc).trim();
        }
      });

      const bodyXml = buildOfficialReportDocumentXml({
        schoolTitle: p.schoolTitle,
        subjectName: p.subjectName,
        subjectCode: p.subjectCode,
        report: p.r,
        reporterName: STATE.currentTeacher ? STATE.currentTeacher.fullName : '..........................................................',
        reportDateText: formatThaiDateFull(new Date().toISOString().slice(0, 10)),
        indicatorDescriptions: indDescMap
      });

      const binStr = atob(REPORT_DOCX_SKELETON_B64.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

      const zip = await JSZip.loadAsync(bytes);
      const docFile = zip.file('word/document.xml');
      if (!docFile) throw new Error('ไม่พบโครงสร้าง word/document.xml ในเทมเพลต');

      let docXml = await docFile.async('string');
      const placeholderRx = /<w:p\b[\s\S]*?__SKELETON_BODY__[\s\S]*?<\/w:p>/;
      if (!placeholderRx.test(docXml)) throw new Error('ไม่พบตำแหน่งวางเนื้อหา __SKELETON_BODY__');
      docXml = docXml.replace(placeholderRx, bodyXml);
      zip.file('word/document.xml', docXml);

      const outBlob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        compression: 'DEFLATE'
      });

      const safeSchool = String(p.schoolTitle || 'กลุ่มศรีเสาวภาค').replace(/[^\u0E00-\u0E7FA-Za-z0-9_-]+/g, '_').slice(0, 40);
      const fileName = `รายงานผล_ONET_วิชา${p.subjectCode}_${safeSchool}_2569.docx`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(outBlob);
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      showToast('ส่งออกรายงานวิเคราะห์ผลฉบับ Word (.docx) มาตรฐานราชการเรียบร้อยแล้วครับ!', 'success');
    } catch (err) {
      showToast('ส่งออกไฟล์ Word ไม่สำเร็จ: ' + err.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function triggerPrintA4Report() {
    const printArea = document.getElementById('printArea');
    const html = printArea ? printArea.innerHTML : '';
    const isCombined4 = !!(STATE.lastAnalyticsPayload && STATE.lastAnalyticsPayload.subjectCode === 'ALL_4');
    if (html && typeof print3xPopoutA4_ === 'function') {
      const title = isCombined4 ? 'รายงานสรุปผลรวม 4 วิชา O-NET ป.6 ศรีเสาวภาค 2569' : 'รายงานผลยกระดับ O-NET ป.6 ศรีเสาวภาค 2569';
      print3xPopoutA4_(title, html, isCombined4 ? 'compact' : 'officialReport');
      return;
    }
    window.print();
  }

  let _htmlToImagePromise = null;
  function ensureHtmlToImage_() {
    if (window.htmlToImage && typeof window.htmlToImage.toBlob === 'function') {
      return Promise.resolve(window.htmlToImage);
    }
    if (_htmlToImagePromise) return _htmlToImagePromise;
    const urls = [
      'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js',
      'https://unpkg.com/html-to-image@1.11.11/dist/html-to-image.js'
    ];
    _htmlToImagePromise = new Promise((resolve, reject) => {
      const tryLoad = idx => {
        if (idx >= urls.length) {
          _htmlToImagePromise = null;
          return reject(new Error('ไม่สามารถโหลดตัวสร้างรูปภาพ (html-to-image) ได้'));
        }
        const s = document.createElement('script');
        s.src = urls[idx];
        s.async = true;
        s.onload = () => {
          if (window.htmlToImage && typeof window.htmlToImage.toBlob === 'function') resolve(window.htmlToImage);
          else tryLoad(idx + 1);
        };
        s.onerror = () => tryLoad(idx + 1);
        document.head.appendChild(s);
      };
      tryLoad(0);
    });
    return _htmlToImagePromise;
  }

  let _html2canvasPromise = null;
  function ensureHtml2Canvas_() {
    if (typeof window.html2canvas === 'function') return Promise.resolve(window.html2canvas);
    if (_html2canvasPromise) return _html2canvasPromise;
    const urls = [
      'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
      'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
    ];
    _html2canvasPromise = new Promise((resolve, reject) => {
      const tryLoad = idx => {
        if (idx >= urls.length) {
          _html2canvasPromise = null;
          return reject(new Error('ไม่สามารถโหลดตัวสร้างรูปภาพ (html2canvas) ได้'));
        }
        const s = document.createElement('script');
        s.src = urls[idx];
        s.async = true;
        s.onload = () => {
          if (typeof window.html2canvas === 'function') resolve(window.html2canvas);
          else tryLoad(idx + 1);
        };
        s.onerror = () => tryLoad(idx + 1);
        document.head.appendChild(s);
      };
      tryLoad(0);
    });
    return _html2canvasPromise;
  }

  async function buildEmbeddedThSarabunCss_() {
    if (STATE._embeddedThSarabunCss) return STATE._embeddedThSarabunCss;
    const baseHref = (window.location && window.location.href) ? window.location.href.replace(/[^/]*$/, '') : '';
    const fontUrlReg = baseHref ? (baseHref + 'fonts/THSarabun.ttf') : './fonts/THSarabun.ttf';
    const fontUrlBold = baseHref ? (baseHref + 'fonts/THSarabun-Bold.ttf') : './fonts/THSarabun-Bold.ttf';
    const toDataUrl = async url => {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('font fetch failed');
      const blob = await resp.blob();
      return await new Promise((res, rej) => {
        const rd = new FileReader();
        rd.onload = () => res(rd.result);
        rd.onerror = rej;
        rd.readAsDataURL(blob);
      });
    };
    try {
      const [regB64, boldB64] = await Promise.all([toDataUrl(fontUrlReg), toDataUrl(fontUrlBold)]);
      STATE._embeddedThSarabunCss =
        `@font-face { font-family: 'TH SarabunPSK'; src: url('${regB64}') format('truetype'); font-weight: 400; font-style: normal; font-display: block; }\n` +
        `@font-face { font-family: 'TH SarabunPSK'; src: url('${boldB64}') format('truetype'); font-weight: 700; font-style: normal; font-display: block; }`;
    } catch (e) {
      STATE._embeddedThSarabunCss =
        `@font-face { font-family: 'TH SarabunPSK'; src: url('${fontUrlReg}') format('truetype'); font-weight: 400; font-style: normal; font-display: block; }\n` +
        `@font-face { font-family: 'TH SarabunPSK'; src: url('${fontUrlBold}') format('truetype'); font-weight: 700; font-style: normal; font-display: block; }`;
    }
    return STATE._embeddedThSarabunCss;
  }

  async function exportHtmlAsPng_(filename, bodyHtml, triggerBtn) {
    if (!bodyHtml || !String(bodyHtml).trim()) {
      if (typeof showToast === 'function') showToast('ยังไม่มีข้อมูลรายงานสำหรับส่งออกเป็นรูปภาพ', 'error');
      return;
    }
    const origBtnHtml = triggerBtn ? triggerBtn.innerHTML : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.innerHTML = '⏳ กำลังสร้างรูป...';
    }
    let stage = null;
    try {
      const fontEmbedCss = await buildEmbeddedThSarabunCss_();
      if (!document.getElementById('pngExportFontStyle_')) {
        const fStyle = document.createElement('style');
        fStyle.id = 'pngExportFontStyle_';
        fStyle.textContent = [
          fontEmbedCss,
          `.png-a4-stage { width: 794px; background: #ffffff; color: #000000; padding: 30px 36px 36px; box-sizing: border-box; font-family: 'TH SarabunPSK', Tahoma, sans-serif !important; font-synthesis: none !important; font-size: 16pt; line-height: 1.42; transform: none !important; zoom: 1 !important; }`,
          `.png-a4-stage * { box-sizing: border-box; font-family: 'TH SarabunPSK', Tahoma, sans-serif !important; font-synthesis: none !important; }`,
          `.png-a4-stage p { margin: 5pt 0; line-height: 1.44; }`,
          `.png-a4-stage .th-word { display: inline; white-space: nowrap; }`,
          `.png-a4-stage .th-cj { display: inline; font-size: 0px; line-height: 0; white-space: nowrap; }`,
          `.png-a4-stage .th-wj { display: inline; font-size: 0px; line-height: 0; white-space: normal; }`,
          `.png-a4-stage table { width: 100%; border-collapse: collapse; margin: 5pt 0 9pt; table-layout: auto; }`,
          `.png-a4-stage table.doc-table { table-layout: fixed; }`,
          `.png-a4-stage table th, .png-a4-stage table td { border: 1px solid #1e293b; padding: 4pt 5.5pt; font-size: 15pt; line-height: 1.38; vertical-align: middle; color: #000000; word-wrap: break-word; overflow-wrap: break-word; }`,
          `.png-a4-stage table th { background: #e2e8f0; font-weight: 700; text-align: center; }`,
          `.png-a4-stage .diag-1page { font-size: 13.5pt; line-height: 1.3; }`,
          `.png-a4-stage .diag-1page table { margin: 4pt 0 7pt; table-layout: fixed; }`,
          `.png-a4-stage .diag-1page table th, .png-a4-stage .diag-1page table td { padding: 3pt 4.5pt; font-size: 13pt; line-height: 1.28; }`,
          `.png-a4-stage .diag-1page table.diag-2col th, .png-a4-stage .diag-1page table.diag-2col td { padding: 2pt 3.5pt; font-size: 12.5pt; line-height: 1.22; }`,
          `.png-a4-stage .diag-1page .diag-mid-sep { border-left: 2px solid #334155 !important; }`,
          `.png-a4-stage .print3x-heading { margin-top: 7pt !important; margin-bottom: 3pt !important; line-height: 1.35 !important; }`
        ].join('\n');
        document.head.appendChild(fStyle);
      }

      /* print-3x Stage 3: Outer off-screen sandbox + clean inner targetNode (no left:-10000px on captured node!) */
      stage = document.createElement('div');
      stage.id = 'print3x-png-sandbox';
      stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;z-index:-1;pointer-events:none;overflow:visible;';
      const targetNode = document.createElement('div');
      targetNode.className = 'png-a4-stage';
      targetNode.innerHTML = bodyHtml;
      stage.appendChild(targetNode);
      document.body.appendChild(stage);

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const imgs = Array.from(targetNode.querySelectorAll('img'));
      await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => {
        img.addEventListener('load', r, { once: true });
        img.addEventListener('error', r, { once: true });
      })));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

      const capH = targetNode.scrollHeight;
      let pngBlob = null;
      try {
        const hti = await ensureHtmlToImage_();
        pngBlob = await hti.toBlob(targetNode, {
          pixelRatio: 2.5,
          backgroundColor: '#ffffff',
          cacheBust: false,
          fontEmbedCSS: fontEmbedCss,
          width: 794,
          height: capH
        });
      } catch (htiErr) {
        console.warn('html-to-image fallback to html2canvas:', htiErr);
        const h2c = await ensureHtml2Canvas_();
        const canvas = await h2c(targetNode, {
          scale: 2.5,
          backgroundColor: '#ffffff',
          useCORS: true,
          allowTaint: false,
          width: 794,
          height: capH,
          windowWidth: 794,
          windowHeight: capH,
          scrollX: 0,
          scrollY: 0,
          logging: false
        });
        pngBlob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      }

      if (!pngBlob) throw new Error('ไม่สามารถสร้างไฟล์รูปภาพ PNG ได้');
      const safeName = String(filename || 'รายงานผล_ONET_2569')
        .replace(/[^\u0E00-\u0E7Fa-zA-Z0-9._ -]+/g, ' ')
        .replace(/\s+/g, '_')
        .trim()
        .slice(0, 120) || 'รายงานผล_ONET_2569';
      const dlName = safeName.endsWith('.png') ? safeName : `${safeName}.png`;
      const blobUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = dlName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 15000);

      if (typeof showToast === 'function') showToast(`บันทึกรูปภาพ ${dlName} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      console.error('exportHtmlAsPng_ error:', err);
      if (typeof showToast === 'function') showToast('ส่งออกรูปภาพไม่สำเร็จ: ' + (err && err.message ? err.message : err), 'error');
    } finally {
      if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.innerHTML = origBtnHtml;
      }
    }
  }

  function exportCurrentReportAsPng_(triggerBtn) {
    const printArea = document.getElementById('printArea');
    const html = printArea ? printArea.innerHTML : '';
    const p = STATE.lastAnalyticsPayload || {};
    const modeTag = p.reportMode === 'POST_ONLY' ? 'Post' : (p.reportMode === 'COMPARE' ? 'Pre_vs_Post' : 'Pre');
    const cohortTag = (p.r && p.r.cohortMode === 'REGULAR_ONLY') ? 'เฉพาะเด็กปกติ' : 'รวมทั้งหมด';
    const subTag = p.subjectCode === 'ALL_4' ? 'รวม4วิชา' : (p.subjectName || p.subjectCode || 'รายงาน');
    const schoolTag = (p.schoolTitle || 'โรงเรียน').replace(/\(.*?\)/g, '').trim();
    const fname = `รายงาน_${subTag}_${modeTag}_${cohortTag}_${schoolTag}`;
    return exportHtmlAsPng_(fname, html, triggerBtn);
  }

  function exportStudentDiagCardAsPng_(triggerBtn) {
    const html = STATE.lastStudentDiagPrintHtml || '';
    const title = STATE.lastStudentDiagPrintTitle || 'บัตรวิเคราะห์รายบุคคล';
    return exportHtmlAsPng_(title, html, triggerBtn);
  }

  function normalizeClientThaiPrefix(rawPrefix) {
    const p = String(rawPrefix || '').trim();
    if (/^(ด\.?\s*ช\.?|เด็กชาย)$/i.test(p)) return 'เด็กชาย';
    if (/^(ด\.?\s*ญ\.?|เด็กหญิง)$/i.test(p)) return 'เด็กหญิง';
    if (/^นาย$/.test(p)) return 'นาย';
    if (/^(น\.?\s*ส\.?|นางสาว)$/i.test(p)) return 'นางสาว';
    return p;
  }

  function splitCombinedThaiStudentName(rawText) {
    const s = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    const m = s.match(/^(เด็กชาย|เด็กหญิง|ด\.?\s*ช\.?|ด\.?\s*ญ\.?|นางสาว|น\.?\s*ส\.?|นาย)\s*([^\s]+)(?:\s+(.+))?$/i);
    if (m) {
      return {
        prefix: normalizeClientThaiPrefix(m[1]),
        firstName: String(m[2] || '').trim(),
        lastName: String(m[3] || '').trim()
      };
    }
    const parts = s.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return {
        prefix: '',
        firstName: parts[0],
        lastName: parts.slice(1).join(' ')
      };
    }
    return { prefix: '', firstName: s, lastName: '' };
  }

  function formatDisplayClass_(rawRoom) {
    const r = String(rawRoom || '').trim();
    if (!r || /^ป\.?\s*6(\/\d+)?$/i.test(r) || /^6\/\d+$/.test(r) || /^\d+$/.test(r)) return 'ป.6';
    return r;
  }

  function normalizeClientRoom(rawRoom) {
    const r = String(rawRoom || '').trim();
    if (!r) return 'ป.6';
    if (/^\d+$/.test(r)) return 'ป.6';
    if (/^6\/\d+$/.test(r)) return 'ป.6';
    if (/^ป\.?\s*6(\/\d+)?$/i.test(r)) return 'ป.6';
    return r;
  }

  function parseSmartStudentRows(rows2D) {
    if (!Array.isArray(rows2D)) return [];
    let colMap = null;
    const results = [];

    for (let rIdx = 0; rIdx < rows2D.length; rIdx++) {
      const rawRow = (rows2D[rIdx] || []).map(c => String(c == null ? '' : c).trim());
      const nonEmpty = rawRow.filter(Boolean);
      if (!nonEmpty.length) continue;

      const joinedLower = nonEmpty.join(' ').toLowerCase();
      /* Detect header row from standard template, DMC, or school register */
      const hasHeaderKeywords =
        (joinedLower.includes('คำนำหน้า') || joinedLower.includes('นามสกุล') || joinedLower.includes('ชื่อ-สกุล') || joinedLower.includes('ชื่อ - นามสกุล') || joinedLower.includes('เลขประจำตัว')) ||
        (nonEmpty.some(c => /^(ลำดับ|ลำดับที่|เลขที่|no\.?)$/i.test(c)) && nonEmpty.some(c => /ชื่อ/.test(c)));

      if (hasHeaderKeywords) {
        colMap = { no: -1, prefix: -1, first: -1, last: -1, full: -1, room: -1 };
        rawRow.forEach((cell, idx) => {
          const cl = cell.replace(/\s+/g, '');
          if (colMap.no === -1 && /^(ลำดับ|ลำดับที่|เลขที่|no\.?)$/i.test(cl)) colMap.no = idx;
          else if (colMap.prefix === -1 && /คำนำหน้า/.test(cl)) colMap.prefix = idx;
          else if (colMap.full === -1 && /(ชื่อ-สกุล|ชื่อ-นามสกุล|ชื่อสกุล)/.test(cl)) colMap.full = idx;
          else if (colMap.first === -1 && /^(ชื่อ|ชื่อตัว|ชื่อนักเรียน)$/.test(cl)) colMap.first = idx;
          else if (colMap.last === -1 && /(นามสกุล|สกุล)/.test(cl)) colMap.last = idx;
          else if (colMap.room === -1 && /(ห้อง|ชั้น)/.test(cl)) colMap.room = idx;
        });
        continue;
      }

      /* Skip summary or title rows (e.g. "รายชื่อนักเรียนชั้น ป.6...", "รวมทั้งสิ้น 25 คน") */
      if (/^(รายชื่อนักเรียน|ข้อมูลนักเรียน|โรงเรียน|ปีการศึกษา|รวมทั้งสิ้น|สรุปจำนวน)/.test(nonEmpty[0]) && nonEmpty.length <= 2) {
        continue;
      }

      let studentNo = '';
      let prefix = '';
      let firstName = '';
      let lastName = '';
      let room = 'ป.6';

      if (colMap && (colMap.first !== -1 || colMap.full !== -1)) {
        if (colMap.no !== -1 && rawRow[colMap.no]) studentNo = rawRow[colMap.no].replace(/[^\d]/g, '');
        if (colMap.room !== -1 && rawRow[colMap.room]) room = normalizeClientRoom(rawRow[colMap.room]);

        if (colMap.full !== -1 && rawRow[colMap.full]) {
          const sp = splitCombinedThaiStudentName(rawRow[colMap.full]);
          if (sp) {
            prefix = colMap.prefix !== -1 && rawRow[colMap.prefix] ? normalizeClientThaiPrefix(rawRow[colMap.prefix]) : sp.prefix;
            firstName = sp.firstName;
            lastName = colMap.last !== -1 && rawRow[colMap.last] ? rawRow[colMap.last] : sp.lastName;
          }
        } else {
          const rawFirst = rawRow[colMap.first] || '';
          const rawLast = colMap.last !== -1 ? (rawRow[colMap.last] || '') : '';
          const rawPref = colMap.prefix !== -1 ? (rawRow[colMap.prefix] || '') : '';
          const spFirst = splitCombinedThaiStudentName(rawFirst);
          if (!rawPref && spFirst && spFirst.prefix) {
            prefix = spFirst.prefix;
            firstName = spFirst.firstName;
            lastName = rawLast || spFirst.lastName;
          } else {
            prefix = normalizeClientThaiPrefix(rawPref);
            firstName = rawFirst;
            lastName = rawLast;
          }
        }
      } else {
        /* Headerless smart row parsing (Excel copy-paste, CSV, or DMC snippet) */
        let tokens = rawRow.filter(Boolean);
        /* Strip leading student number (1..200) if present */
        if (tokens.length >= 2 && /^\d{1,3}$/.test(tokens[0])) {
          studentNo = tokens[0];
          tokens = tokens.slice(1);
        }
        /* Strip 5-13 digit DMC student code / citizen ID columns if present before prefix/name */
        while (tokens.length >= 2 && /^\d{4,13}$/.test(tokens[0].replace(/-/g, ''))) {
          tokens = tokens.slice(1);
        }
        /* Check trailing room token (e.g. ป.6/1, ป.6/2, 6/1) */
        if (tokens.length >= 2 && /^(ป\.?\s*6(\/\d+)?|6\/\d+)$/i.test(tokens[tokens.length - 1])) {
          room = normalizeClientRoom(tokens[tokens.length - 1]);
          tokens = tokens.slice(0, -1);
        }

        if (tokens.length >= 3 && /^(เด็กชาย|เด็กหญิง|ด\.?\s*ช\.?|ด\.?\s*ญ\.?|นางสาว|น\.?\s*ส\.?|นาย)$/i.test(tokens[0])) {
          prefix = normalizeClientThaiPrefix(tokens[0]);
          firstName = tokens[1];
          lastName = tokens.slice(2).join(' ');
        } else if (tokens.length === 2) {
          const sp0 = splitCombinedThaiStudentName(tokens[0]);
          if (sp0 && sp0.prefix && !sp0.lastName) {
            prefix = sp0.prefix;
            firstName = sp0.firstName;
            lastName = tokens[1];
          } else if (sp0 && sp0.prefix && sp0.lastName) {
            prefix = sp0.prefix;
            firstName = sp0.firstName;
            lastName = sp0.lastName;
            room = normalizeClientRoom(tokens[1]);
          } else {
            firstName = tokens[0];
            lastName = tokens[1];
          }
        } else if (tokens.length === 1) {
          const sp = splitCombinedThaiStudentName(tokens[0]);
          if (sp) {
            prefix = sp.prefix;
            firstName = sp.firstName;
            lastName = sp.lastName;
          }
        } else if (tokens.length > 3) {
          const prefIdx = tokens.findIndex(t => /^(เด็กชาย|เด็กหญิง|ด\.?\s*ช\.?|ด\.?\s*ญ\.?|นางสาว|น\.?\s*ส\.?|นาย)/i.test(t));
          if (prefIdx !== -1) {
            const spP = splitCombinedThaiStudentName(tokens[prefIdx]);
            if (spP && spP.prefix && spP.firstName && tokens[prefIdx] !== spP.prefix) {
              prefix = spP.prefix;
              firstName = spP.firstName;
              lastName = spP.lastName || tokens[prefIdx + 1] || '';
            } else {
              prefix = normalizeClientThaiPrefix(tokens[prefIdx]);
              firstName = tokens[prefIdx + 1] || '';
              lastName = tokens[prefIdx + 2] || '';
            }
          }
        }
      }

      firstName = String(firstName || '').trim();
      lastName = String(lastName || '').trim();
      if (!firstName || /^\d+$/.test(firstName)) continue;

      results.push({
        studentNo: studentNo || String(results.length + 1),
        prefix: normalizeClientThaiPrefix(prefix),
        firstName,
        lastName,
        room: normalizeClientRoom(room)
      });
    }
    return results;
  }

  function renderRosterPreviewUI(parsedList, sourceLabel) {
    STATE.parsedRosterPreview = parsedList || [];
    const wrap = document.getElementById('rosterPreviewWrap');
    const titleEl = document.getElementById('rosterPreviewTitle');
    const tableEl = document.getElementById('rosterPreviewTable');
    if (!wrap || !titleEl || !tableEl) return;

    if (!parsedList || !parsedList.length) {
      wrap.classList.add('hidden');
      tableEl.innerHTML = '';
      return;
    }

    titleEl.textContent = `✓ ตรวจสอบรูปแบบมาตรฐานสำเร็จ: พร้อมนำเข้า ${parsedList.length} คน ${sourceLabel ? '(' + sourceLabel + ')' : ''}`;
    tableEl.innerHTML = `<table class="gw-table text-xs">
      <thead><tr>
        <th>เลขที่</th>
        <th>คำนำหน้า (มาตรฐาน)</th>
        <th class="text-left">ชื่อ</th>
        <th class="text-left">นามสกุล</th>
        <th>ชั้น/ห้อง</th>
      </tr></thead>
      <tbody>${parsedList.map(st => `
        <tr>
          <td class="text-center font-bold">${escHtml(st.studentNo)}</td>
          <td class="text-center">${escHtml(st.prefix || '-')}</td>
          <td class="font-bold">${escHtml(st.firstName)}</td>
          <td class="font-bold">${escHtml(st.lastName)}</td>
          <td class="text-center">${escHtml(formatDisplayClass_(st.room))}</td>
        </tr>
      `).join('')}</tbody>
    </table>`;
    wrap.classList.remove('hidden');
  }

  function excelColToIndex(colLetters) {
    let idx = 0;
    const s = String(colLetters || '').toUpperCase();
    for (let i = 0; i < s.length; i++) {
      idx = idx * 26 + (s.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
  }

  async function readXlsxBufferViaJsZip(buf) {
    const zip = await JSZip.loadAsync(buf);
    const sharedStrings = [];
    const ssFile = zip.file('xl/sharedStrings.xml');
    if (ssFile) {
      const ssXml = await ssFile.async('string');
      const ssDoc = new DOMParser().parseFromString(ssXml, 'application/xml');
      const siNodes = ssDoc.getElementsByTagName('si');
      for (let i = 0; i < siNodes.length; i++) {
        const tNodes = siNodes[i].getElementsByTagName('t');
        let txt = '';
        for (let j = 0; j < tNodes.length; j++) txt += tNodes[j].textContent || '';
        sharedStrings.push(txt);
      }
    }
    const sheetNames = Object.keys(zip.files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k)).sort();
    if (!sheetNames.length) return [];
    const wsXml = await zip.file(sheetNames[0]).async('string');
    const wsDoc = new DOMParser().parseFromString(wsXml, 'application/xml');
    const rowNodes = wsDoc.getElementsByTagName('row');
    const rows2D = [];
    for (let r = 0; r < rowNodes.length; r++) {
      const rowArr = [];
      const cNodes = rowNodes[r].getElementsByTagName('c');
      for (let c = 0; c < cNodes.length; c++) {
        const cell = cNodes[c];
        const ref = cell.getAttribute('r') || '';
        const colMatch = ref.match(/^[A-Z]+/i);
        const colIdx = colMatch ? excelColToIndex(colMatch[0]) : c;
        const type = cell.getAttribute('t') || '';
        let val = '';
        if (type === 's') {
          const vNode = cell.getElementsByTagName('v')[0];
          const sIdx = vNode ? parseInt(vNode.textContent || '0', 10) : 0;
          val = sharedStrings[sIdx] != null ? sharedStrings[sIdx] : '';
        } else if (type === 'inlineStr') {
          const tNodes = cell.getElementsByTagName('t');
          for (let k = 0; k < tNodes.length; k++) val += tNodes[k].textContent || '';
        } else {
          const vNode = cell.getElementsByTagName('v')[0];
          val = vNode ? (vNode.textContent || '') : '';
        }
        rowArr[colIdx] = val;
      }
      for (let i = 0; i < rowArr.length; i++) {
        if (rowArr[i] == null) rowArr[i] = '';
      }
      rows2D.push(rowArr);
    }
    return rows2D;
  }

  async function downloadStandardRosterExcelTemplate() {
    const schoolId = document.getElementById('rosterSchoolId').value || 'SCH01';
    const schoolShort = getSchoolShortName(schoolId);
    const aoa = [
      ['เลขที่', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'ระดับชั้น'],
      ['1', 'เด็กชาย', 'กิตติ', 'ใจดี', 'ป.6'],
      ['2', 'เด็กหญิง', 'มานี', 'มีสุข', 'ป.6']
    ];
    if (typeof JSZip !== 'undefined') {
      const zip = new JSZip();
      const colLetters = ['A', 'B', 'C', 'D', 'E'];
      const rowsXml = aoa.map((row, rIdx) => {
        const rNum = rIdx + 1;
        const cellsXml = row.map((val, cIdx) => {
          const ref = colLetters[cIdx] + rNum;
          if (rIdx > 0 && cIdx === 0) {
            return `<c r="${ref}"><v>${escHtml(String(val))}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escHtml(String(val))}</t></is></c>`;
        }).join('');
        return `<row r="${rNum}">${cellsXml}</row>`;
      }).join('');

      const xmlDecl = '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?' + '>';
      zip.file('[Content_Types].xml',
        xmlDecl +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>');
      zip.file('_rels/.rels',
        xmlDecl +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>');
      zip.file('xl/workbook.xml',
        xmlDecl +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets><sheet name="รายชื่อนักเรียน_ป6" sheetId="1" r:id="rId1"/></sheets>' +
        '</workbook>');
      zip.file('xl/_rels/workbook.xml.rels',
        xmlDecl +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>');
      zip.file('xl/worksheets/sheet1.xml',
        xmlDecl +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<cols><col min="1" max="1" width="10" customWidth="1"/><col min="2" max="2" width="15" customWidth="1"/><col min="3" max="4" width="22" customWidth="1"/><col min="5" max="5" width="14" customWidth="1"/></cols>' +
        `<sheetData>${rowsXml}</sheetData>` +
        '</worksheet>');

      const blob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        compression: 'DEFLATE'
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `แม่แบบรายชื่อนักเรียน_ป6_${schoolShort}_2569.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      showToast('ดาวน์โหลดแม่แบบ Excel (.xlsx) มาตรฐานเรียบร้อยแล้วครับ', 'success');
    }
  }

  function decodeThaiTextBuffer(buf) {
    let txt = new TextDecoder('utf-8').decode(buf);
    if (txt.includes('\uFFFD')) {
      try { txt = new TextDecoder('windows-874').decode(buf); } catch (e) {}
    }
    return txt;
  }

  function parseCsvLineSmart(line) {
    if (line.includes('\t')) return line.split('\t').map(s => s.replace(/^"|"$/g, '').trim());
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  async function handleRosterExcelUpload() {
    const inp = document.getElementById('rosterExcelFile');
    if (!inp || !inp.files || !inp.files.length) return;
    const file = inp.files[0];
    try {
      const buf = await file.arrayBuffer();
      const headBytes = new Uint8Array(buf.slice(0, 8));
      const isZip = headBytes.length >= 2 && headBytes[0] === 0x50 && headBytes[1] === 0x4B;
      const isOldBiffXls = headBytes.length >= 4 && headBytes[0] === 0xD0 && headBytes[1] === 0xCF && headBytes[2] === 0x11 && headBytes[3] === 0xE0;

      if (isOldBiffXls) {
        showToast('ไฟล์นี้เป็น Excel รุ่นเก่า (.xls 97-2003) กรุณาบันทึกเป็น .xlsx / .csv หรือคัดลอกตารางมาวางในช่องด้านขวาได้เลยครับ', 'error');
        return;
      }

      let rows2D = [];
      if (isZip) {
        rows2D = await readXlsxBufferViaJsZip(buf);
      } else {
        const txt = decodeThaiTextBuffer(buf).trim();
        if (/^<\s*(!doctype|html|table|meta|xml)/i.test(txt)) {
          const doc = new DOMParser().parseFromString(txt, 'text/html');
          const trs = doc.querySelectorAll('tr');
          trs.forEach(tr => {
            const cells = Array.from(tr.querySelectorAll('th, td')).map(td => (td.textContent || '').trim());
            if (cells.some(Boolean)) rows2D.push(cells);
          });
        } else {
          rows2D = txt.split(/\r?\n/).map(parseCsvLineSmart);
        }
      }

      const parsed = parseSmartStudentRows(rows2D);
      if (!parsed.length) {
        showToast('ไม่พบแถวรายชื่อนักเรียนในไฟล์ กรุณาตรวจสอบคอลัมน์ชื่อ-นามสกุล', 'error');
        return;
      }
      const textarea = document.getElementById('bulkStudentsTextarea');
      if (textarea) {
        textarea.value = parsed.map(s => `${s.studentNo}\t${s.prefix}\t${s.firstName}\t${s.lastName}\t${s.room}`).join('\n');
      }
      renderRosterPreviewUI(parsed, `จากไฟล์ ${file.name}`);
      showToast(`อ่านไฟล์ ${file.name} สำเร็จ! จัดรูปแบบตรงกัน ${parsed.length} คน (ตรวจตารางตัวอย่างก่อนกดบันทึกได้เลยครับ)`, 'success');
    } catch (err) {
      showToast('อ่านไฟล์ Excel ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  function previewBulkStudents() {
    const raw = (document.getElementById('bulkStudentsTextarea').value || '').trim();
    if (!raw) {
      renderRosterPreviewUI([], '');
      return;
    }
    const rows2D = raw.split(/\r?\n/).map(line =>
      line.includes('\t') ? line.split('\t') : (line.includes(',') ? line.split(',') : line.trim().split(/\s{2,}|\s+/))
    );
    const parsed = parseSmartStudentRows(rows2D);
    renderRosterPreviewUI(parsed, 'จากการวางข้อความ');
  }

  function clearRosterImportPreview() {
    STATE.parsedRosterPreview = [];
    const inp = document.getElementById('rosterExcelFile');
    if (inp) inp.value = '';
    const ta = document.getElementById('bulkStudentsTextarea');
    if (ta) ta.value = '';
    renderRosterPreviewUI([], '');
  }

  async function submitBulkStudents() {
    const schoolId = document.getElementById('rosterSchoolId').value;
    let list = STATE.parsedRosterPreview && STATE.parsedRosterPreview.length ? STATE.parsedRosterPreview : [];
    if (!list.length) {
      const raw = (document.getElementById('bulkStudentsTextarea').value || '').trim();
      if (!raw) {
        showToast('กรุณาอัปโหลดไฟล์ Excel (.xlsx/.csv) หรือวางรายชื่อนักเรียนก่อนกดบันทึก', 'error');
        return;
      }
      const rows2D = raw.split(/\r?\n/).map(line =>
        line.includes('\t') ? line.split('\t') : (line.includes(',') ? line.split(',') : line.trim().split(/\s{2,}|\s+/))
      );
      list = parseSmartStudentRows(rows2D);
    }
    if (!list.length) {
      showToast('ไม่สามารถแปลงรายชื่อนักเรียนได้ กรุณาตรวจสอบรูปแบบข้อมูล', 'error');
      return;
    }

    const chkUpdate = document.getElementById('chkUpdateExistingRoom');
    const updateExistingRoomNo = !!(chkUpdate && chkUpdate.checked);

    const res = await callGas('apiBulkAddStudents', {
      authToken: STATE.authToken || '',
      schoolId,
      studentsList: list,
      updateExistingRoomNo
    });
    if (!res || !res.ok) { showToast((res && res.error) || 'นำเข้ารายชื่อไม่สำเร็จ', 'error'); return; }
    const updNote = res.updatedCount > 0 ? ` | อัปเดตห้อง/เลขที่เดิม ${res.updatedCount} คน` : '';
    const dupNote = res.skippedCount > 0 ? ` | ข้ามชื่อซ้ำ ${res.skippedCount} คน` : '';
    showToast(`นำเข้ารายชื่อนักเรียนสำเร็จ ${res.addedCount} คน${updNote}${dupNote}`, 'success');
    clearRosterImportPreview();
    refreshRosterTable();
    loadGradingSheetData();
  }

  function applyAcademicRosterList_(schoolId, list) {
    if (!schoolId) return;
    const safeList = Array.isArray(list) ? list : [];
    STATE.studentListCache[schoolId] = safeList;
    STATE.students = (STATE.students || []).filter(s => s.schoolId !== schoolId).concat(safeList);
    STATE.rosterCache = { schoolId, list: safeList };
    const badge = document.getElementById('rosterCountBadge');
    if (badge) badge.textContent = `รวม ${safeList.length} คน`;
    filterAcademicRosterTable();
  }

  async function refreshRosterTable() {
    const schoolEl = document.getElementById('rosterSchoolId');
    if (!schoolEl) return;
    const schoolId = schoolEl.value;
    if (!schoolId) return;
    const list = (await callGas('apiListStudentsBySchool', schoolId)) || [];
    applyAcademicRosterList_(schoolId, list);
  }

  function filterAcademicRosterTable() {
    const box = document.getElementById('rosterTableContainer');
    if (!box) return;
    const cache = STATE.rosterCache || { schoolId: '', list: [] };
    const schoolId = cache.schoolId || (document.getElementById('rosterSchoolId') ? document.getElementById('rosterSchoolId').value : '');
    const list = cache.list || [];

    if (!list.length) {
      box.innerHTML = '<div class="text-xs py-4" style="color: var(--gw-muted);">ยังไม่มีรายชื่อนักเรียนในโรงเรียนนี้</div>';
      return;
    }

    const qEl = document.getElementById('acadRosterSearch');
    const q = qEl ? qEl.value.trim().toLowerCase() : '';
    const filtered = !q
      ? list
      : list.filter(s =>
          String(s.fullName || '').toLowerCase().includes(q) ||
          String(s.studentNo || '').includes(q) ||
          String(s.room || '').toLowerCase().includes(q)
        );

    if (!filtered.length) {
      box.innerHTML = '<div class="text-xs py-4" style="color: var(--gw-muted);">ไม่พบชื่อนักเรียนที่ค้นหา</div>';
      return;
    }

    box.innerHTML = `<table class="gw-table">
      <thead><tr>
        <th>เลขที่</th>
        <th class="text-left">ชื่อ-นามสกุล</th>
        <th>ห้อง</th>
        <th>สถานะรหัสผ่าน</th>
        <th>จัดการรายชื่อ</th>
      </tr></thead>
      <tbody>${filtered.map(s => `
        <tr>
          <td class="text-center gw-tabular">${escHtml(s.studentNo)}</td>
          <td class="font-bold">${escHtml(s.fullName)}</td>
          <td class="text-center">${escHtml(formatDisplayClass_(s.room))}</td>
          <td class="text-center">${s.needsPasswordSetup ? '<span class="gw-badge-warn">ยังไม่ตั้งรหัส</span>' : '<span class="gw-badge-success">ตั้งรหัสแล้ว</span>'}</td>
          <td class="text-center">
            <div class="flex flex-wrap justify-center gap-1.5">
              <button type="button" onclick="openEditStudentModal('${escHtml(schoolId)}', '${escHtml(s.studentId)}')"
                class="gw-btn-soft !py-1 !px-2.5 text-xs">
                แก้ไข
              </button>
              <button type="button" onclick="resetStudentPass('${escHtml(schoolId)}', '${escHtml(s.studentId)}')"
                class="gw-btn-soft !py-1 !px-2.5 text-xs">
                รีเซ็ตรหัส
              </button>
              <button type="button" onclick="confirmDeleteStudent('${escHtml(schoolId)}', '${escHtml(s.studentId)}')"
                class="gw-btn-soft !py-1 !px-2.5 text-xs" style="color: var(--gw-danger-ink);">
                ลบ
              </button>
            </div>
          </td>
        </tr>
      `).join('')}</tbody>
    </table>`;
  }

  function openEditStudentModal(schoolId, studentId) {
    const list = STATE.studentListCache[schoolId] || (STATE.rosterCache && STATE.rosterCache.list) || [];
    const stu = list.find(s => s.studentId === studentId);
    if (!stu) return;

    const prefixes = ['เด็กชาย', 'เด็กหญิง', 'ด.ช.', 'ด.ญ.', 'นาย', 'นางสาว', ''];
    const curPrefix = String(stu.prefix || '').trim();
    const prefixOptions = (prefixes.includes(curPrefix) ? prefixes : [curPrefix].concat(prefixes))
      .map(p => `<option value="${escHtml(p)}"${p === curPrefix ? ' selected' : ''}>${p || '(ไม่ระบุคำนำหน้า)'}</option>`)
      .join('');

    openCustomModal({
      title: 'แก้ไขข้อมูลนักเรียน ป.6',
      subtitle: `${stu.fullName} | ${getSchoolShortName(schoolId)}`,
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="font-bold block mb-1">เลขที่</label>
              <input type="text" data-field="studentNo" value="${escHtml(stu.studentNo)}" class="gw-input !py-1.5 text-xs gw-tabular">
            </div>
            <div>
              <label class="font-bold block mb-1">ระดับชั้น</label>
              <input type="text" data-field="room" value="${escHtml(formatDisplayClass_(stu.room))}" class="gw-input !py-1.5 text-xs">
            </div>
          </div>
          <div>
            <label class="font-bold block mb-1">คำนำหน้า</label>
            <select data-field="prefix" class="gw-input !py-1.5 text-xs">${prefixOptions}</select>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="font-bold block mb-1">ชื่อ</label>
              <input type="text" data-field="firstName" value="${escHtml(stu.firstName || '')}" class="gw-input !py-1.5 text-xs">
            </div>
            <div>
              <label class="font-bold block mb-1">นามสกุล</label>
              <input type="text" data-field="lastName" value="${escHtml(stu.lastName || '')}" class="gw-input !py-1.5 text-xs">
            </div>
          </div>
        </div>
      `,
      confirmText: 'บันทึกการแก้ไข',
      onConfirm: async (modal) => {
        const studentNo = modal.querySelector('[data-field="studentNo"]').value.trim();
        const room = modal.querySelector('[data-field="room"]').value.trim();
        const prefix = modal.querySelector('[data-field="prefix"]').value;
        const firstName = modal.querySelector('[data-field="firstName"]').value.trim();
        const lastName = modal.querySelector('[data-field="lastName"]').value.trim();
        if (!firstName) {
          showToast('กรุณาระบุชื่อจริงของนักเรียนครับ', 'error');
          return false;
        }
        const res = await callGas('apiUpdateStudent', {
          authToken: STATE.authToken || '',
          schoolId,
          studentId,
          studentNo,
          prefix,
          firstName,
          lastName,
          room
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'อัปเดตข้อมูลนักเรียนไม่สำเร็จ', 'error');
          return false;
        }
        showToast('บันทึกข้อมูลนักเรียนเรียบร้อยแล้วครับ', 'success');
        await refreshRosterTable();
        loadGradingSheetData();
      }
    });
  }

  function resetStudentPass(schoolId, studentId) {
    const list = STATE.studentListCache[schoolId] || [];
    const stu = list.find(s => s.studentId === studentId);
    openCustomModal({
      title: 'ยืนยันรีเซ็ตรหัสผ่านนักเรียน',
      subtitle: 'รหัสผ่านเดิมจะถูกล้างออกเพื่อให้นักเรียนตั้งรหัสใหม่ได้ทันที',
      bodyHtml: `<div class="text-xs leading-relaxed">ต้องการรีเซ็ตรหัสผ่านของ <b>${escHtml(stu ? stu.fullName : studentId)}</b> ใช่หรือไม่ครับ? (ครั้งต่อไปที่นักเรียนเข้าสู่ระบบจะสามารถตั้งรหัสผ่านใหม่ได้เอง)</div>`,
      confirmText: 'รีเซ็ตรหัสผ่าน',
      onConfirm: async () => {
        const res = await callGas('apiResetStudentPassword', {
          authToken: STATE.authToken || '',
          schoolId,
          studentId
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'รีเซ็ตรหัสผ่านไม่สำเร็จ', 'error');
          return false;
        }
        showToast(res.message || 'รีเซ็ตรหัสผ่านเรียบร้อยแล้วครับ', 'success');
        refreshRosterTable();
      }
    });
  }

  function confirmDeleteStudent(schoolId, studentId) {
    const list = STATE.studentListCache[schoolId] || [];
    const stu = list.find(s => s.studentId === studentId);
    openCustomModal({
      title: 'ยืนยันลบรายชื่อนักเรียน',
      subtitle: 'ใช้เฉพาะกรณีรายชื่อซ้ำหรือย้ายออก',
      bodyHtml: `<div class="text-xs leading-relaxed">ต้องการลบรายชื่อ <b>${escHtml(stu ? stu.fullName : studentId)}</b> ออกจากทะเบียนโรงเรียนใช่หรือไม่ครับ?</div>`,
      confirmText: 'ยืนยันลบรายชื่อ',
      danger: true,
      onConfirm: async () => {
        const res = await callGas('apiDeleteStudent', {
          authToken: STATE.authToken || '',
          schoolId,
          studentId
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'ลบรายชื่อไม่สำเร็จ', 'error');
          return false;
        }
        showToast('ลบรายชื่อนักเรียนออกจากระบบเรียบร้อยแล้วครับ', 'success');
        await refreshRosterTable();
        loadGradingSheetData();
      }
    });
  }

  /* ========================================================================
   * 9. TAB 5: SUPER ADMIN PORTAL
   * ======================================================================== */
  async function refreshSuperAdminDashboard(preloadedRes = null) {
    if (!STATE.currentTeacher || STATE.currentTeacher.role !== 'SUPER_ADMIN') return;
    const subFilterEl = document.getElementById('adminNetSubjectFilter');
    const subjectFilter = subFilterEl ? subFilterEl.value : 'ALL';
    const curIocRound = (document.getElementById('adminIocRound') && document.getElementById('adminIocRound').value) || 'PRE';
    const curIocSub = (document.getElementById('adminIocSubject') && document.getElementById('adminIocSubject').value) || '61';
    const res = (preloadedRes && preloadedRes.ok)
      ? preloadedRes
      : await callGas('apiGetSuperAdminData', {
          authToken: STATE.authToken || '',
          adminId: STATE.currentTeacher.teacherId,
          subjectFilter,
          iocRound: curIocRound,
          iocSubject: curIocSub
        });
    if (!res || !res.ok) { showToast((res && res.error) || 'โหลดข้อมูลผู้ดูแลไม่สำเร็จ', 'error'); return; }
    STATE.adminData = res;
    if (res.submissions) STATE.cachedSubmissions = res.submissions;

    document.getElementById('adminDriveFolderInput').value = res.config.DRIVE_ROOT_FOLDER_ID || '';
    if (res.config.DRIVE_ROOT_FOLDER_ID) {
      document.getElementById('driveSubfoldersStatus').textContent = '✓ เชื่อมต่อโฟลเดอร์รับงาน Google Drive เรียบร้อยแล้ว';
    }

    document.getElementById('adminNetworkTable').innerHTML = `<table class="gw-table">
      <thead><tr>
        <th>รหัส</th>
        <th class="text-left">โรงเรียน (8 โรงเรียนกลุ่มศรีเสาวภาค)</th>
        <th>จำนวน นร. ป.6</th>
        <th>ส่งผล Pre (ชุด)</th>
        <th>เฉลี่ย Pre</th>
        <th>ส่งผล Post (ชุด)</th>
        <th>เฉลี่ย Post</th>
        <th>พัฒนาการ (Gain)</th>
      </tr></thead>
      <tbody>${(res.networkSummary || []).map(s => {
        const gNum = hasFiniteNumber(s.gain) ? Number(s.gain) : 0;
        return `
        <tr>
          <td class="text-center font-bold gw-tabular">${escHtml(s.schoolId)}</td>
          <td class="font-bold">${escHtml(s.schoolName)}</td>
          <td class="text-center gw-tabular">${s.studentCountP6}</td>
          <td class="text-center gw-tabular">${s.preSubmissions}</td>
          <td class="text-center font-bold gw-tabular">${fmtFixed(s.preAvg, 2, '0.00')}</td>
          <td class="text-center gw-tabular">${s.postSubmissions}</td>
          <td class="text-center font-bold gw-tabular" style="color: var(--gw-accent);">${fmtFixed(s.postAvg, 2, '0.00')}</td>
          <td class="text-center font-bold gw-tabular" style="color: ${gNum >= 0 ? 'var(--gw-accent)' : 'var(--gw-danger-ink)'};">${gNum >= 0 ? '+' : ''}${fmtFixed(gNum, 2, '0.00')}</td>
        </tr>
      `;
      }).join('')}</tbody>
    </table>`;

    const sortedTeachers = (res.teachers || []).slice().sort((a, b) => {
      const aP = a.status !== 'APPROVED' ? 0 : 1;
      const bP = b.status !== 'APPROVED' ? 0 : 1;
      return aP - bP;
    });
    STATE.adminTeachersCache = sortedTeachers;

    const pendingTeachersCount = sortedTeachers.filter(t => t.status !== 'APPROVED').length;
    const btnAll = document.getElementById('btnApproveAllPending');
    if (btnAll) {
      if (pendingTeachersCount > 0) {
        btnAll.textContent = `✓ อนุมัติที่รอทั้งหมด (${pendingTeachersCount} คน)`;
        btnAll.classList.remove('hidden');
      } else {
        btnAll.classList.add('hidden');
      }
    }

    /* Keep STATE.teachers in sync so quick-select chips & dropdowns reflect latest status immediately */
    STATE.teachers = (res.teachers || []).map(t => ({
      teacherId: t.teacherId,
      usernameOrEmail: t.usernameOrEmail,
      fullName: t.fullName,
      schoolId: t.schoolId,
      role: t.role,
      subjectCode: t.subjectCode,
      status: t.status
    }));
    renderRoleTeacherSelect('COMMITTEE');
    renderRoleTeacherSelect('INSTRUCTOR');
    renderRoleTeacherSelect('ACADEMIC');
    renderNotificationsPopover();

    document.getElementById('adminTeachersApprovalList').innerHTML = sortedTeachers.map(t => {
      const roleTh = formatTeacherRolesTh(t);
      const subTh = t.subjectCode === 'ALL' ? 'ครบ 4 วิชา' : (SUBJECT_NAMES[t.subjectCode] || t.subjectCode);
      const isPending = t.status !== 'APPROVED';
      const isSelfAdmin = t.teacherId === STATE.currentTeacher.teacherId || teacherHasRole(t, 'SUPER_ADMIN');
      return `
      <div class="${isPending ? 'gw-alert-warn' : 'gw-subcard'} flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="font-bold text-xs">
            ${escHtml(t.fullName)} (${escHtml(getSchoolShortName(t.schoolId))})
            ${isPending ? '<span class="ml-1 gw-badge-warn">รอครูเกียรติศักดิ์อนุมัติ</span>' : ''}
          </div>
          <div class="text-xs" style="color: var(--gw-muted);">${escHtml(roleTh)} | วิชา: ${escHtml(subTh)} | ${escHtml(t.usernameOrEmail)}</div>
        </div>
        <div class="flex flex-wrap gap-1.5 items-center">
          ${isPending
            ? `<button type="button" onclick="approveTeacher('${escHtml(t.teacherId)}', 'APPROVED')" class="gw-btn-primary !py-1.5 !px-3 text-xs">✓ อนุมัติให้เข้าใช้งาน</button>`
            : `<span class="gw-badge-success">อนุมัติแล้ว</span>`}
          ${!isSelfAdmin ? `
            <button type="button" onclick="openEditTeacherModal('${escHtml(t.teacherId)}')" class="gw-btn-soft !py-1 !px-2.5 text-xs">แก้ไข</button>
            <button type="button" onclick="openResetTeacherPassModal('${escHtml(t.teacherId)}')" class="gw-btn-soft !py-1 !px-2.5 text-xs">เปลี่ยนรหัส</button>
            <button type="button" onclick="confirmDeleteTeacher('${escHtml(t.teacherId)}')" class="gw-btn-soft !py-1 !px-2.5 text-xs" style="color: var(--gw-danger-ink);">ลบ</button>
          ` : ''}
        </div>
      </div>
    `;
    }).join('');

    const chkAllowEl = document.getElementById('chkAllowStudentPrePost');
    const lblAllowEl = document.getElementById('lblAllowStudentPrePost');
    const allowStuPrePost = String((res.config && res.config.ALLOW_STUDENT_PREPOST_DOWNLOAD) || 'FALSE').toUpperCase() === 'TRUE';
    if (chkAllowEl) chkAllowEl.checked = allowStuPrePost;
    if (lblAllowEl) {
      lblAllowEl.textContent = allowStuPrePost ? 'เปิดให้นักเรียนโหลด Pre-Post แล้ว' : 'ปิดไว้ (เห็นเฉพาะครู/วิชาการ)';
      lblAllowEl.className = allowStuPrePost
        ? 'px-2.5 py-0.5 rounded-full text-[11px] font-bold gw-badge-success'
        : 'px-2.5 py-0.5 rounded-full text-[11px] font-bold gw-badge-warn';
    }

    renderAdminReviewList();
    renderAdminBookCoveragePanel();
    refreshAdminMergeReadiness();
    renderAdminIocOverview();
    const curRound = (document.getElementById('adminIocRound') && document.getElementById('adminIocRound').value) || 'PRE';
    const curSub = (document.getElementById('adminIocSubject') && document.getElementById('adminIocSubject').value) || '61';
    if (
      res.initialIocDetail &&
      res.initialIocDetail.ok &&
      String(res.initialIocDetail.round || 'PRE').toUpperCase() === curRound.toUpperCase() &&
      String(res.initialIocDetail.subjectCode || '61') === String(curSub)
    ) {
      renderAdminIocDetailData_(res.initialIocDetail);
    } else {
      loadAdminIocDetail();
    }
    renderAdminKeyEditor();
    if (STATE.activePreviewSubId && typeof syncActivePreviewModalStatus_ === 'function') {
      syncActivePreviewModalStatus_();
    }
  }

  function renderAdminIocOverview() {
    const grid = document.getElementById('adminIocOverviewGrid');
    if (!grid) return;
    const rows = (STATE.adminData && STATE.adminData.iocOverview) || [];
    if (!rows.length) {
      grid.innerHTML = '<div class="col-span-full text-xs opacity-75">ยังไม่มีข้อมูลสรุป IOC (กำลังรอคณะกรรมการตรวจประเมิน หรือคลิกเลือกวิชาเพื่อเปิดตรวจ)</div>';
      return;
    }
    const selRound = (document.getElementById('adminIocRound') && document.getElementById('adminIocRound').value) || 'PRE';
    const selSub = (document.getElementById('adminIocSubject') && document.getElementById('adminIocSubject').value) || '61';
    grid.innerHTML = rows.map(r => {
      const subName = SUBJECT_NAMES[r.subjectCode] || r.subjectCode;
      const isActiveCard = String(r.round || '').toUpperCase() === selRound.toUpperCase() && String(r.subjectCode || '') === String(selSub);
      const badge = r.allItemsPass && r.quorumMet
        ? '<span class="gw-badge-success whitespace-nowrap shrink-0">พร้อมรวมเล่ม</span>'
        : `<span class="gw-badge-warn whitespace-nowrap shrink-0">${r.quorumMet ? 'รอปรับปรุง' : 'รอตรวจ'}</span>`;
      const avgLabel = Number(r.evaluatedCount || 0) > 0
        ? fmtFixed(r.overallAvgIoc, 2, '0.00')
        : '- (รอตรวจ)';
      const revWarn = (r.needsRevisionItems && r.needsRevisionItems.length)
        ? `<div class="text-[10px] text-rose-600 font-bold">ข้อควรแก้: ${escHtml(r.needsRevisionItems.join(', '))}</div>`
        : '';
      return `
        <button type="button" onclick="selectAdminIocCard('${escHtml(r.round)}', '${escHtml(r.subjectCode)}')" class="gw-subcard text-left space-y-1.5 hover:opacity-95 transition cursor-pointer" style="${isActiveCard ? 'border-color: var(--gw-accent); box-shadow: 0 0 0 2px var(--gw-accent-soft);' : ''}">
          <div class="flex items-start justify-between gap-2">
            <span class="font-bold text-xs min-w-0 leading-snug">${escHtml(r.round)} • ${escHtml(subName)}</span>
            ${badge}
          </div>
          <div class="text-[11px] opacity-85">กรรมการ: <b class="gw-tabular">${r.evaluatedCount}/${r.totalCommitteeCount}</b> | ผ่าน: <b class="gw-tabular">${r.passingItemsCount}/${r.totalItems}</b></div>
          <div class="text-[11px]">IOC เฉลี่ย: <b class="gw-tabular" style="color:${Number(r.evaluatedCount || 0) > 0 ? 'var(--gw-accent)' : 'var(--gw-muted)'};">${escHtml(avgLabel)}</b></div>
          ${revWarn}
        </button>
      `;
    }).join('');
  }

  function selectAdminIocCard(round, subjectCode) {
    const rEl = document.getElementById('adminIocRound');
    const sEl = document.getElementById('adminIocSubject');
    if (rEl) rEl.value = round === 'POST' ? 'POST' : 'PRE';
    if (sEl) sEl.value = String(subjectCode || '61');
    renderAdminIocOverview();
    loadAdminIocDetail();
  }

  function renderAdminIocDetailData_(res) {
    const box = document.getElementById('adminIocDetailBox');
    if (!box) return;
    if (!res || !res.ok) {
      box.innerHTML = `<div class="text-xs text-rose-500">${escHtml((res && res.error) || 'โหลดข้อมูล IOC ไม่สำเร็จ')}</div>`;
      return;
    }
    STATE.adminIocCurrentData = res;
    const summary = res.iocSummary || { totalItems: 0, passingItemsCount: 0, overallAvgIoc: 0, evaluatedCount: 0, totalCommitteeCount: 0, needsRevisionItems: [], items: [] };
    const reviews = res.reviews || [];
    const revItems = (summary.items || []).filter(it => hasFiniteNumber(it.ioc) && (!it.passed || it.minusOneCount > 0));
    const avgIocTxt = Number(summary.evaluatedCount || 0) > 0
      ? fmtFixed(summary.overallAvgIoc, 2, '0.00')
      : '- (รอตรวจ)';
    const schoolMap = {};
    (STATE.schools || []).forEach(s => { schoolMap[s.schoolId] = s.schoolName; });

    const statusNoticeHtml = revItems.length
      ? `<div class="rounded-lg px-2.5 py-1.5 bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-600">⚠️ พบข้อสอบที่มีทักท้วงหรือ IOC &lt; 0.50: ${revItems.map(x => `ข้อ ${x.itemNo} (IOC=${fmtFixed(x.ioc, 2, '-')})`).join(', ')}</div>`
      : (Number(summary.evaluatedCount || 0) > 0
          ? '<div class="text-xs font-bold text-emerald-600">✓ ไม่มีข้อสอบที่ต่ำกว่าเกณฑ์ในรายการที่ประเมินแล้ว</div>'
          : '<div class="text-xs font-semibold" style="color: var(--gw-muted);">⏳ ยังไม่มีคณะกรรมการบันทึกผลประเมิน IOC ในชุดวิชานี้ (รอคณะกรรมการเข้าตรวจที่แท็บ 2)</div>');

    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style="border-color:var(--gw-line);">
        <div class="font-bold">
          สรุปผล ${escHtml(res.subjectName)} (${escHtml(res.round)}) — องค์ประชุม <span class="gw-tabular">${summary.evaluatedCount}/${summary.totalCommitteeCount}</span> ท่าน | ผ่านเกณฑ์ <span class="gw-tabular">${summary.passingItemsCount}/${summary.totalItems}</span> ข้อ | ค่าเฉลี่ย IOC = <span class="gw-tabular" style="color:var(--gw-accent);">${escHtml(avgIocTxt)}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" onclick="openSplitScreenIocFromAdmin('${escHtml(res.round)}', '${escHtml(res.subjectCode)}')" class="gw-btn-soft text-xs !py-1.5 !px-3 font-bold" style="color:var(--gw-accent);">🔍 เปิดตรวจ 2 หน้าจอคู่ขนาน</button>
          <button type="button" onclick="previewAndPrintIocA4Report('ADMIN')" class="gw-btn-soft text-xs !py-1.5 !px-3 font-bold">🖨️ พิมพ์รายงาน IOC (A4)</button>
          <button type="button" onclick="exportOfficialIocDocx('ADMIN')" class="gw-btn-soft text-xs !py-1.5 !px-3 font-bold">📄 ดาวน์โหลดรายงาน IOC (.docx)</button>
          <button type="button" id="btnBulkApproveIoc" onclick="bulkApproveExamSetAfterIoc()" class="gw-btn-primary text-xs !py-1.5 !px-3">✅ อนุมัติชุดข้อสอบเข้าพร้อมรวมเล่ม (Bulk Approve หลังผ่าน IOC)</button>
        </div>
      </div>
      ${statusNoticeHtml}
      <div class="text-xs">
        <b>ผู้ตรวจประเมินที่บันทึกผลแล้ว (${reviews.length} ท่าน):</b>
        ${reviews.length ? reviews.map(rv => `${escHtml(rv.teacherName)} (${escHtml(schoolMap[rv.schoolId] || rv.schoolId || '-')})${rv.summaryNote ? ` — "${escHtml(rv.summaryNote)}"` : ''}`).join(' | ') : '<span class="opacity-70">ยังไม่มีผู้บันทึกผล</span>'}
      </div>
      <div class="overflow-x-auto max-h-[260px]">
        <table class="gw-table text-xs">
          <thead><tr>
            <th>ข้อ</th>
            <th class="text-left">ตัวชี้วัด</th>
            <th>ผู้ตรวจ</th>
            <th>+1 / 0 / -1</th>
            <th>ค่า IOC</th>
            <th class="text-left">ข้อเสนอแนะ</th>
          </tr></thead>
          <tbody>
            ${(summary.items || []).map(it => {
              const hasIoc = hasFiniteNumber(it.ioc);
              const iocTxt = fmtFixed(it.ioc, 2, '-');
              const iocColorCls = !hasIoc ? 'opacity-65' : (!it.passed ? 'text-rose-600' : 'text-emerald-600');
              const cmtTxt = (it.comments || []).map(c => `${c.teacherName}: ${c.comment}`).join(' ; ') || '-';
              return `<tr>
                <td class="text-center font-bold gw-tabular">${it.itemNo}</td>
                <td>${escHtml(it.indicatorCode || '-')}</td>
                <td class="text-center gw-tabular">${it.evaluatorCount}</td>
                <td class="text-center gw-tabular">${it.plusOneCount} / ${it.zeroCount} / ${it.minusOneCount}</td>
                <td class="text-center font-bold gw-tabular ${iocColorCls}">${iocTxt}</td>
                <td>${escHtml(cmtTxt)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function openSplitScreenIocFromAdmin(round, subjectCode) {
    switchMainTab('COMMITTEE');
    const rSel = document.getElementById('iocRound');
    const sSel = document.getElementById('iocSubject');
    if (rSel && round) rSel.value = String(round).toUpperCase();
    if (sSel && subjectCode) sSel.value = String(subjectCode);
    switchCommSubtab('IOC');
    await loadExamIocData();
  }

  async function loadAdminIocDetail() {
    const box = document.getElementById('adminIocDetailBox');
    if (!box) return;
    const round = (document.getElementById('adminIocRound') && document.getElementById('adminIocRound').value) || 'PRE';
    const subjectCode = (document.getElementById('adminIocSubject') && document.getElementById('adminIocSubject').value) || '61';
    renderAdminIocOverview();
    box.innerHTML = '<div class="text-xs opacity-75">กำลังโหลดรายละเอียดผลการประเมิน IOC...</div>';
    try {
      const res = await callGas('apiGetExamIocData', {
        authToken: STATE.authToken || '',
        teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
        round,
        subjectCode
      });
      renderAdminIocDetailData_(res);
    } catch (err) {
      box.innerHTML = `<div class="text-xs text-rose-500">โหลดผล IOC ผิดพลาด: ${escHtml(err.message)}</div>`;
    }
  }

  async function bulkApproveExamSetAfterIoc() {
    const round = (document.getElementById('adminIocRound') && document.getElementById('adminIocRound').value) || 'PRE';
    const subjectCode = (document.getElementById('adminIocSubject') && document.getElementById('adminIocSubject').value) || '61';
    const btn = document.getElementById('btnBulkApproveIoc');
    if (btn) btn.disabled = true;
    try {
      const res = await callGas('apiBulkApproveExamSetAfterIoc', {
        authToken: STATE.authToken || '',
        teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
        subjectCode,
        round
      });
      if (!res || !res.ok) {
        showToast((res && res.error) || 'อนุมัติชุดข้อสอบไม่สำเร็จ', 'error');
        return;
      }
      showToast(`อนุมัติข้อสอบเข้าพร้อมรวมเล่มเรียบร้อยแล้ว จำนวน ${res.approvedCount || 0} ไฟล์!`, 'success');
      refreshSuperAdminDashboard();
    } catch (err) {
      showToast('เกิดข้อผิดพลาดในการอนุมัติชุดข้อสอบ: ' + err.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function matchesAdminRevDocTab_(s, tabKey) {
    if (!tabKey || tabKey === 'ALL') return true;
    const isPre = !s.examRound || s.examRound === 'PRE' || s.examRound === 'PRE_POST';
    const isPost = s.examRound === 'POST' || s.examRound === 'PRE_POST';
    if (tabKey === 'EXAM_PRE_STUDENT') return s.docCategory === 'PREPOST_EXAM' && s.targetAudience === 'STUDENT' && isPre;
    if (tabKey === 'EXAM_PRE_TEACHER') return s.docCategory === 'PREPOST_EXAM' && s.targetAudience === 'TEACHER' && isPre;
    if (tabKey === 'TUTOR_STUDENT') return s.docCategory === 'TUTORING_STRAND' && s.targetAudience === 'STUDENT';
    if (tabKey === 'TUTOR_TEACHER') return s.docCategory === 'TUTORING_STRAND' && s.targetAudience === 'TEACHER';
    if (tabKey === 'EXAM_POST_STUDENT') return s.docCategory === 'PREPOST_EXAM' && s.targetAudience === 'STUDENT' && isPost;
    if (tabKey === 'EXAM_POST_TEACHER') return s.docCategory === 'PREPOST_EXAM' && s.targetAudience === 'TEACHER' && isPost;
    if (tabKey === 'MERGED_BOOK') return s.docCategory === 'MERGED_BOOK';
    return true;
  }

  function setAdminRevSubject(subKey) {
    STATE.adminRevSubject = subKey || 'ALL';
    renderAdminReviewList();
  }

  function setAdminRevDocTab(tabKey) {
    STATE.adminRevDocTab = tabKey || 'ALL';
    renderAdminReviewList();
  }

  function formatShortThaiDateTime_(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} ${hh}:${mi} น.`;
  }

  function renderSingleAdminSubmissionCardHtml_(s, dupCount = 1) {
    const isOk = isApprovedSubmissionStatus_(s.reviewStatus);
    const badgeCls = isOk ? 'gw-badge-success' : (s.reviewStatus === 'ส่งแก้' ? 'gw-badge-danger' : 'gw-badge-warn');
    const isPrePostKeyCandidate = s.docCategory === 'PREPOST_EXAM' && s.targetAudience === 'TEACHER';
    const isPrePostExam = s.docCategory === 'PREPOST_EXAM';
    const subTag = s.subStandard && s.subStandard !== 'ALL' ? s.subStandard : 'ครบทั้งสาระ';
    const timeStr = formatShortThaiDateTime_(s.submittedAt);
    const isDup = Number(dupCount) > 1 && s.reviewStatus !== 'ส่งแก้';
    return `
      <div class="gw-subcard space-y-1.5 border${isDup ? ' border-2' : ''}" style="border-color: ${isDup ? '#f59e0b' : 'var(--gw-line)'};${isDup ? ' background: rgba(254,243,199,0.28);' : ''}">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="space-y-0.5 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold border" style="background: var(--gw-accent-soft); color: var(--gw-accent); border-color: rgba(16,185,129,0.28);">สาระที่ ${escHtml(s.strandNo || '-')} • ${escHtml(subTag)}</span>
              ${formatSubmissionCardBadges_(s)}
              <span class="${badgeCls}">${escHtml(s.reviewStatus || 'รอตรวจ')}</span>
              ${isDup ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-400">⚠️ ส่งซ้ำ (${dupCount} ไฟล์ในช่องเดียวกัน)</span>` : ''}
            </div>
            <a href="${escHtml(s.driveFileUrl)}" target="_blank" class="font-bold underline break-all inline-block pt-0.5" style="color: var(--gw-accent);">${escHtml(s.fileName)}</a>
          </div>
        </div>
        ${s.pdfFileUrl ? `<div><a href="${escHtml(s.pdfFileUrl)}" target="_blank" class="text-xs font-bold underline" style="color: var(--gw-info-ink);">📄 เปิดไฟล์ PDF ล็อกหน้าคู่ขนาน</a></div>` : ''}
        <div class="text-xs" style="color: var(--gw-muted);">👤 <b>${escHtml(s.teacherName)}</b> (${escHtml(getSchoolShortName(s.schoolId))})${timeStr ? ` • 🕒 <b>${escHtml(timeStr)}</b>` : ''} | ${escHtml(s.preCheckSummary)}</div>
        ${s.adminComment ? `<div class="text-xs gw-text-danger font-bold">หมายเหตุ: ${escHtml(s.adminComment)}</div>` : ''}
        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1">
          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="openSubmissionPreviewModal('${escHtml(s.submissionId)}', 'ADMIN')" class="gw-btn-soft !py-1 !px-3 text-xs !font-bold border" style="border-color: var(--gw-accent); color: var(--gw-accent);">👁️ พรีวิวดูเนื้อหา</button>
            <button type="button" onclick="reviewSubmissionStatus('${escHtml(s.submissionId)}', 'ผ่านพร้อมรวมเล่ม')" class="gw-btn-primary !py-1 !px-3 text-xs">✓ ผ่านพร้อมรวมเล่ม</button>
            ${isPrePostExam ? `<button type="button" onclick="reviewSubmissionStatus('${escHtml(s.submissionId)}', 'รอกรรมการตรวจ IOC')" class="gw-btn-soft !py-1 !px-2.5 text-xs" style="color: var(--gw-accent);">ส่งตรวจ IOC</button>` : ''}
            <button type="button" onclick="reviewSubmissionStatus('${escHtml(s.submissionId)}', 'ส่งแก้')" class="gw-btn-soft !py-1 !px-3 text-xs" style="color: var(--gw-danger-ink);">ส่งแก้</button>
            ${isPrePostKeyCandidate ? `<button type="button" onclick="jumpToAdminKeyEditor('${escHtml(s.subjectCode)}', '${escHtml(s.examRound || 'PRE')}')" class="gw-btn-soft !py-1 !px-2.5 text-xs">🔑 ตั้งค่าผังเฉลยดิจิทัล</button>` : ''}
          </div>
          <button type="button" onclick="adminDeleteSubmission('${escHtml(s.submissionId)}')" class="gw-btn-soft !py-1 !px-2.5 text-[11px]" style="color: var(--gw-danger-ink);">🗑️ ลบไฟล์ซ้ำ</button>
        </div>
      </div>
    `;
  }

  function renderAdminReviewList() {
    const box = document.getElementById('adminSubmissionsReviewList');
    if (!box) return;
    const rawSubs = ((STATE.adminData && STATE.adminData.submissions) || []).map(normalizeSubMetaClient_);
    const activeSubject = STATE.adminRevSubject || 'ALL';
    const activeDocTab = STATE.adminRevDocTab || 'ALL';

    const subTabsEl = document.getElementById('adminRevSubjectTabs');
    const subOrderDefs = [
      { key: 'ALL', label: 'รวมครบ 4 วิชา' },
      { key: '61', label: '📖 ภาษาไทย (61)' },
      { key: '64', label: '📐 คณิตศาสตร์ (64)' },
      { key: '65', label: '🔬 วิทยาศาสตร์ฯ (65)' },
      { key: '63', label: '🌐 ภาษาอังกฤษ (63)' }
    ];
    if (subTabsEl) {
      subTabsEl.innerHTML = subOrderDefs.map(sd => {
        const listForSub = sd.key === 'ALL' ? rawSubs : rawSubs.filter(s => String(s.subjectCode) === sd.key);
        const pendingCnt = listForSub.filter(s => (s.reviewStatus || 'รอตรวจ') === 'รอตรวจ').length;
        const isAct = activeSubject === sd.key;
        const pendingBadge = pendingCnt > 0 ? ` • รอตรวจ ${pendingCnt}` : '';
        return `<button type="button" role="tab" aria-selected="${isAct ? 'true' : 'false'}" class="${isAct ? 'is-active' : ''}" onclick="setAdminRevSubject('${sd.key}')">${escHtml(sd.label)} (${listForSub.length}${escHtml(pendingBadge)})</button>`;
      }).join('');
    }

    const subjectScopedSubs = activeSubject === 'ALL'
      ? rawSubs
      : rawSubs.filter(s => String(s.subjectCode) === activeSubject);

    const tabsEl = document.getElementById('adminRevDocTabs');
    if (tabsEl) {
      const tabDefs = [
        { key: 'ALL', label: 'ทั้งหมด' },
        { key: 'EXAM_PRE_STUDENT', label: '1. ข้อสอบ Pre นักเรียน' },
        { key: 'EXAM_PRE_TEACHER', label: '2. ข้อสอบ Pre ครู' },
        { key: 'TUTOR_STUDENT', label: '3. เอกสารติว นักเรียน' },
        { key: 'TUTOR_TEACHER', label: '4. เอกสารติว ครู' },
        { key: 'EXAM_POST_STUDENT', label: '5. ข้อสอบ Post นักเรียน' },
        { key: 'EXAM_POST_TEACHER', label: '6. ข้อสอบ Post ครู' },
        { key: 'MERGED_BOOK', label: 'เล่มรวมแล้ว' }
      ];
      tabsEl.innerHTML = tabDefs.map(t => {
        const cnt = subjectScopedSubs.filter(s => matchesAdminRevDocTab_(s, t.key)).length;
        const isAct = activeDocTab === t.key;
        return `<button type="button" role="tab" aria-selected="${isAct ? 'true' : 'false'}" class="gw-school-chip${isAct ? ' is-active' : ''}" onclick="setAdminRevDocTab('${t.key}')">${escHtml(t.label)} (${cnt})</button>`;
      }).join('');
    }

    const filterEl = document.getElementById('adminRevFilter');
    const fVal = filterEl ? filterEl.value : 'ALL';
    const filtered = subjectScopedSubs.filter(s => {
      if (!matchesAdminRevDocTab_(s, activeDocTab)) return false;
      if (fVal === 'ALL') return true;
      if (fVal === 'รอตรวจ' || fVal === 'รอกรรมการตรวจ IOC' || fVal === 'ผ่านพร้อมรวมเล่ม' || fVal === 'ส่งแก้') return s.reviewStatus === fVal;
      return true;
    });

    const pendingInFiltered = filtered.filter(s => (s.reviewStatus || 'รอตรวจ') === 'รอตรวจ');
    const btnBatchApprove = document.getElementById('btnApproveFilteredSubs');
    if (btnBatchApprove) {
      btnBatchApprove.classList.toggle('hidden', pendingInFiltered.length === 0);
      if (pendingInFiltered.length > 0) {
        btnBatchApprove.textContent = `✓ อนุมัติ "รอตรวจ" ในหมวดนี้ทั้งหมด (${pendingInFiltered.length} ไฟล์)`;
      }
    }

    const summaryEl = document.getElementById('adminRevSummaryStrip');
    if (summaryEl) {
      const okCnt = filtered.filter(s => isApprovedSubmissionStatus_(s.reviewStatus)).length;
      const waitCnt = pendingInFiltered.length;
      const revCnt = filtered.filter(s => s.reviewStatus === 'ส่งแก้').length;
      const subTitle = activeSubject === 'ALL' ? 'ครบทั้ง 4 วิชา' : (SUBJECT_NAMES[activeSubject] || activeSubject);
      summaryEl.innerHTML = `📌 กำลังแสดง: <b>${escHtml(subTitle)}</b> — พบ <b>${filtered.length}</b> ไฟล์ (ผ่านแล้ว ${okCnt} • รอตรวจ ${waitCnt}${revCnt > 0 ? ' • ส่งแก้ ' + revCnt : ''})`;
    }

    if (!filtered.length) {
      STATE.adminFilteredSubmissionIds = [];
      box.innerHTML = '<div class="gw-subcard text-center py-6" style="color: var(--gw-muted);">ยังไม่มีรายการไฟล์ที่ตรงกับรายวิชาและตัวกรองที่เลือกครับ</div>';
      return;
    }

    const sortByStrandAndSub = (a, b) => {
      const sa = Number(a.strandNo) || 99;
      const sb = Number(b.strandNo) || 99;
      if (sa !== sb) return sa - sb;
      return String(a.subStandard || '').localeCompare(String(b.subStandard || ''), 'th');
    };

    const dupCountMap = new Map();
    const makeDupKey_ = (x) => [x.subjectCode, x.docCategory, x.targetAudience, x.examRound || '', x.strandNo || '', x.subStandard || 'ALL'].join('|');
    rawSubs.forEach(x => {
      if (x.reviewStatus === 'ส่งแก้' || x.docCategory === 'MERGED_BOOK') return;
      const k = makeDupKey_(x);
      dupCountMap.set(k, (dupCountMap.get(k) || 0) + 1);
    });

    const visualOrderIds = [];
    if (activeSubject === 'ALL') {
      const subjectGroups = ['64', '61', '65', '63'].map(code => ({
        code,
        name: SUBJECT_NAMES[code] || code,
        items: filtered.filter(s => String(s.subjectCode) === code).sort(sortByStrandAndSub)
      })).filter(g => g.items.length > 0);

      box.innerHTML = subjectGroups.map(g => {
        const gWait = g.items.filter(x => (x.reviewStatus || 'รอตรวจ') === 'รอตรวจ').length;
        const gOk = g.items.filter(x => isApprovedSubmissionStatus_(x.reviewStatus)).length;
        g.items.forEach(it => visualOrderIds.push(it.submissionId));
        return `
          <div class="rounded-2xl border p-3 space-y-2.5" style="background: var(--gw-surface); border-color: var(--gw-line-strong);">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b" style="border-color: var(--gw-line);">
              <div class="font-extrabold text-sm">📚 วิชา${escHtml(g.name)} (รหัส ${escHtml(g.code)}) — รวม ${g.items.length} ไฟล์</div>
              <div class="flex items-center gap-1.5 text-[11px] font-bold">
                <span class="px-2 py-0.5 rounded-full gw-badge-success">ผ่านแล้ว ${gOk}</span>
                ${gWait > 0 ? `<span class="px-2 py-0.5 rounded-full gw-badge-warn">รอตรวจ ${gWait}</span>` : ''}
                <button type="button" onclick="setAdminRevSubject('${escHtml(g.code)}')" class="gw-btn-soft !py-0.5 !px-2 text-[11px]">เจาะดูเฉพาะวิชานี้ →</button>
              </div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              ${g.items.map(it => renderSingleAdminSubmissionCardHtml_(it, dupCountMap.get(makeDupKey_(it)) || 1)).join('')}
            </div>
          </div>
        `;
      }).join('');
    } else {
      const bpSub = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(activeSubject));
      const strandKeys = Array.from(new Set(filtered.map(s => String(s.strandNo || '1')))).sort((a, b) => (Number(a) || 99) - (Number(b) || 99));
      box.innerHTML = strandKeys.map(stNo => {
        const bpHit = bpSub.find(r => String(r.strandNo) === stNo);
        const stTitle = stNo === 'ทั้งวิชา'
          ? 'ชุดรวมครบทั้งรายวิชา'
          : `สาระที่ ${stNo}${bpHit && bpHit.strandName ? ' — ' + bpHit.strandName : ''}`;
        const itemsInStrand = filtered.filter(s => String(s.strandNo || '1') === stNo).sort(sortByStrandAndSub);
        itemsInStrand.forEach(it => visualOrderIds.push(it.submissionId));
        return `
          <div class="rounded-2xl border p-3 space-y-2.5" style="background: var(--gw-surface); border-color: var(--gw-line-strong);">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b" style="border-color: var(--gw-line);">
              <div class="font-extrabold text-sm" style="color: var(--gw-accent);">📂 ${escHtml(stTitle)} (${itemsInStrand.length} ไฟล์)</div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              ${itemsInStrand.map(it => renderSingleAdminSubmissionCardHtml_(it, dupCountMap.get(makeDupKey_(it)) || 1)).join('')}
            </div>
          </div>
        `;
      }).join('');
    }
    STATE.adminFilteredSubmissionIds = visualOrderIds;
  }

  function approveAllFilteredAdminSubmissions() {
    const rawSubs = ((STATE.adminData && STATE.adminData.submissions) || []).map(normalizeSubMetaClient_);
    const activeSubject = STATE.adminRevSubject || 'ALL';
    const activeDocTab = STATE.adminRevDocTab || 'ALL';
    const pendingList = rawSubs.filter(s => {
      if (activeSubject !== 'ALL' && String(s.subjectCode) !== activeSubject) return false;
      if (!matchesAdminRevDocTab_(s, activeDocTab)) return false;
      return (s.reviewStatus || 'รอตรวจ') === 'รอตรวจ';
    });
    if (!pendingList.length) return;
    const subLabel = activeSubject === 'ALL' ? 'ครบทั้ง 4 วิชา' : (SUBJECT_NAMES[activeSubject] || activeSubject);
    openCustomModal({
      title: 'อนุมัติ "ผ่านพร้อมรวมเล่ม" ทั้งหมวด',
      subtitle: `${subLabel} • จำนวน ${pendingList.length} ไฟล์ที่รอตรวจ`,
      bodyHtml: `
        <div class="text-xs leading-relaxed">ต้องการอนุมัติไฟล์สถานะ <b>"รอตรวจ"</b> ในหมวดนี้ทั้งหมด <b>${pendingList.length} ไฟล์</b> ให้เป็น <b>"ผ่านพร้อมรวมเล่ม"</b> ในคลิกเดียวใช่หรือไม่ครับ?</div>
        <div id="batchApproveProgressWrap" class="hidden space-y-1.5 pt-2">
          <div class="flex items-center justify-between text-xs font-bold" style="color: var(--gw-accent);">
            <span id="batchApproveProgressText">⏳ กำลังอนุมัติ 0/${pendingList.length} ไฟล์...</span>
            <span id="batchApproveProgressPct" class="gw-tabular">0%</span>
          </div>
          <div class="w-full h-2.5 rounded-full overflow-hidden" style="background: var(--gw-input-bg);">
            <div id="batchApproveProgressBar" class="h-full rounded-full transition-all" style="width: 0%; background: var(--gw-accent);"></div>
          </div>
        </div>
      `,
      confirmText: `ยืนยันอนุมัติทั้ง ${pendingList.length} ไฟล์`,
      onConfirm: async () => {
        const total = pendingList.length;
        const wrap = document.getElementById('batchApproveProgressWrap');
        const txtEl = document.getElementById('batchApproveProgressText');
        const pctEl = document.getElementById('batchApproveProgressPct');
        const barEl = document.getElementById('batchApproveProgressBar');
        const btnConfirm = document.getElementById('customModalConfirmBtn');
        if (wrap) wrap.classList.remove('hidden');

        let doneCount = 0;
        let okCount = 0;
        const updateUi = () => {
          const pct = total > 0 ? Math.round((doneCount / total) * 100) : 100;
          if (txtEl) txtEl.textContent = `⏳ กำลังอนุมัติ ${doneCount}/${total} ไฟล์ (สำเร็จ ${okCount} ไฟล์)...`;
          if (pctEl) pctEl.textContent = `${pct}%`;
          if (barEl) barEl.style.width = `${pct}%`;
          if (btnConfirm) btnConfirm.textContent = `⏳ กำลังอนุมัติ ${doneCount}/${total}...`;
        };
        updateUi();

        let nextIdx = 0;
        const worker = async () => {
          while (nextIdx < total) {
            const curIdx = nextIdx++;
            const item = pendingList[curIdx];
            try {
              const res = await callGas('apiReviewSubmission', {
                authToken: STATE.authToken || '',
                adminId: STATE.currentTeacher.teacherId,
                submissionId: item.submissionId,
                reviewStatus: 'ผ่านพร้อมรวมเล่ม',
                adminComment: 'ตรวจผ่านเรียบร้อย พร้อมนำมารวมเล่ม'
              });
              if (res && res.ok) okCount++;
            } catch (_err) {}
            doneCount++;
            updateUi();
          }
        };

        const poolSize = Math.min(4, total);
        await Promise.all(Array.from({ length: poolSize }, () => worker()));

        if (txtEl) txtEl.textContent = `✓ เสร็จสิ้น! กำลังรีเฟรชตารางหน้าผู้ดูแล...`;
        showToast(`อนุมัติผ่านพร้อมรวมเล่มสำเร็จ ${okCount}/${total} ไฟล์!`, okCount > 0 ? 'success' : 'error');
        await refreshSuperAdminDashboard();
      }
    });
  }

  function adminDeleteSubmission(submissionId) {
    const sub = ((STATE.adminData && STATE.adminData.submissions) || []).find(s => s.submissionId === submissionId);
    const label = sub ? `${sub.fileName} (${sub.teacherName})` : submissionId;
    openCustomModal({
      title: 'ยืนยันลบไฟล์ต้นฉบับ (สำหรับแอดมิน)',
      subtitle: 'ใช้กรณีครูส่งไฟล์ซ้ำหรือส่งผิดรุ่น',
      bodyHtml: `<div class="text-xs leading-relaxed">ต้องการลบรายการ <b>${escHtml(label)}</b> ออกจากระบบและย้ายไฟล์ใน Drive ลงถังขยะใช่หรือไม่ครับ?</div>`,
      confirmText: 'ยืนยันลบไฟล์นี้',
      danger: true,
      onConfirm: async () => {
        const res = await callGas('apiDeleteSubmission', {
          authToken: STATE.authToken || '',
          submissionId
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'ลบไฟล์ไม่สำเร็จ', 'error');
          return false;
        }
        showToast('ลบไฟล์ซ้ำออกจากระบบเรียบร้อยแล้วครับ', 'success');
        refreshSuperAdminDashboard();
      }
    });
  }

  async function toggleStudentPrePostVisibility(allow) {
    const res = await callGas('apiSetStudentPrePostVisibility', {
      authToken: STATE.authToken || '',
      allowStudentPrePost: Boolean(allow)
    });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'อัปเดตสิทธิ์การเห็นข้อสอบไม่สำเร็จ', 'error');
      const chk = document.getElementById('chkAllowStudentPrePost');
      if (chk) chk.checked = !allow;
      return;
    }
    const lbl = document.getElementById('lblAllowStudentPrePost');
    if (lbl) {
      lbl.textContent = res.allowStudentPrePost ? 'เปิดให้นักเรียนโหลด Pre-Post แล้ว' : 'ปิดไว้ (เห็นเฉพาะครู/วิชาการ)';
      lbl.className = res.allowStudentPrePost
        ? 'px-2.5 py-0.5 rounded-full text-[11px] font-bold gw-badge-success'
        : 'px-2.5 py-0.5 rounded-full text-[11px] font-bold gw-badge-warn';
    }
    showToast(res.allowStudentPrePost ? 'เปิดให้นักเรียนดาวน์โหลด Pre-Post ฉบับนักเรียนแล้ว' : 'ปิดการแสดงข้อสอบ Pre-Post ในหน้าของนักเรียนแล้ว', 'success');
  }

  function jumpToAdminKeyEditor(subjectCode, examRound) {
    const roundEl = document.getElementById('adminKeyRound');
    const subEl = document.getElementById('adminKeySubject');
    if (roundEl) roundEl.value = examRound === 'POST' ? 'POST' : 'PRE';
    if (subEl && subjectCode) subEl.value = String(subjectCode);
    renderAdminKeyEditor();
    if (subEl) subEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('เปิดผังเฉลยดิจิทัลของวิชานี้เรียบร้อย (กรอกจากตารางผังในไฟล์ฉบับครูได้เลย)', 'info');
  }

  function refreshAdminMergeReadiness() {
    const box = document.getElementById('adminMergeReadinessBox');
    if (!box) return;
    const subCode = (document.getElementById('mergeSubjectCode') && document.getElementById('mergeSubjectCode').value) || '61';
    const docGroup = (document.getElementById('mergeDocGroup') && document.getElementById('mergeDocGroup').value) || 'TUTORING_STRAND';
    const aud = (document.getElementById('mergeTargetAudience') && document.getElementById('mergeTargetAudience').value) || 'STUDENT';
    const roundWrap = document.getElementById('mergeExamRoundWrap');
    const roundEl = document.getElementById('mergeExamRound');
    if (roundWrap) roundWrap.classList.toggle('hidden', docGroup !== 'PREPOST_EXAM');
    const examRound = docGroup === 'PREPOST_EXAM' ? ((roundEl && roundEl.value) || 'PRE') : 'ALL';

    const sortMergeParts_ = (a, b) => {
      const sDiff = (Number(a.strandNo || 99) || 99) - (Number(b.strandNo || 99) || 99);
      if (sDiff !== 0) return sDiff;
      const aAll = !a.subStandard || /ครบทั้งสาระ|ALL/i.test(String(a.subStandard));
      const bAll = !b.subStandard || /ครบทั้งสาระ|ALL/i.test(String(b.subStandard));
      if (aAll !== bAll) return aAll ? -1 : 1;
      return String(a.subStandard || a.fileName || '').localeCompare(String(b.subStandard || b.fileName || ''), 'th', { numeric: true });
    };

    const allSubs = ((STATE.adminData && STATE.adminData.submissions) || []).map(normalizeSubMetaClient_);
    const approved = allSubs.filter(s =>
      String(s.subjectCode) === subCode &&
      isApprovedSubmissionStatus_(s.reviewStatus) &&
      s.docCategory === docGroup &&
      s.targetAudience === aud &&
      (docGroup !== 'PREPOST_EXAM' || examRound === 'ALL' || !s.examRound || s.examRound === examRound || s.examRound === 'PRE_POST')
    ).sort(sortMergeParts_);

    const bpStrands = new Map();
    (STATE.blueprint || []).filter(r => String(r.subjectCode) === subCode).forEach(r => {
      if (!bpStrands.has(String(r.strandNo))) bpStrands.set(String(r.strandNo), r.strandName);
    });

    const strandPills = Array.from(bpStrands.entries()).map(([no, name]) => {
      const count = approved.filter(a => String(a.strandNo) === no || a.strandNo === 'ทั้งวิชา').length;
      return `<span class="inline-block rounded-lg px-2 py-1 mr-1 mb-1 font-bold ${count > 0 ? 'gw-badge-success' : 'gw-badge-warn'}">${count > 0 ? '✓' : '⏳'} สาระที่ ${escHtml(no)} (${count})</span>`;
    }).join('');

    const approvedIds = new Set(approved.map(a => a.submissionId));
    const sameSubjectOther = allSubs.filter(s =>
      String(s.subjectCode) === subCode &&
      s.docCategory !== 'MERGED_BOOK' &&
      !approvedIds.has(s.submissionId) &&
      s.targetAudience === aud &&
      (s.docCategory === docGroup || (docGroup === 'PREPOST_EXAM' && /ข้อสอบ|ฉบับที่\s*[12]|PRE|POST/i.test(s.fileName)))
    );
    const diagHtml = sameSubjectOther.length
      ? `<div class="mt-2 pt-2 text-[11px] space-y-1" style="border-top: 1px dashed var(--gw-line-strong); color: #92400e;">
          <div class="font-bold">⚠️ พบไฟล์ในวิชานี้ที่ส่งเข้ามาแล้ว แต่ยังไม่ถูกรวม (${sameSubjectOther.length} ไฟล์) — สาเหตุ:</div>
          ${sameSubjectOther.slice(0, 6).map(x => {
            const reasons = [];
            if (!isApprovedSubmissionStatus_(x.reviewStatus)) reasons.push(`สถานะคือ "${x.reviewStatus || 'รอตรวจ'}" (ต้องกด "ผ่านพร้อมรวมเล่ม" ก่อน)`);
            if (x.docCategory !== docGroup) reasons.push(`ถูกบันทึกเป็น "${x.docCategory === 'PREPOST_EXAM' ? 'ข้อสอบ Pre-Post' : 'เอกสารตามสาระฯ'}"`);
            if (docGroup === 'PREPOST_EXAM' && examRound !== 'ALL' && x.examRound && x.examRound !== examRound && x.examRound !== 'PRE_POST') {
              reasons.push(`ถูกบันทึกเป็นรอบ "${x.examRound}"`);
            }
            return `<div>• <b>${escHtml(x.fileName)}</b> (${escHtml(x.teacherName || '-')}) → ${escHtml(reasons.join(' | ') || 'ไม่ตรงเงื่อนไขตัวกรอง')}</div>`;
          }).join('')}
        </div>`
      : '';

    const roundLabel = docGroup === 'PREPOST_EXAM' ? ` • ชุด ${examRound === 'ALL' ? 'ทุกรอบ' : examRound}` : '';
    box.innerHTML = `
      <div class="font-bold">ความพร้อมสำหรับการรวมเล่ม (${escHtml(SUBJECT_NAMES[subCode] || subCode)}${escHtml(roundLabel)} • ${aud === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู'} • อนุมัติแล้ว ${approved.length} ไฟล์)</div>
      <div>${strandPills || 'กำลังโหลดโครงสร้างสาระ...'}</div>
      ${approved.length ? `<div class="text-[11px]" style="color: var(--gw-muted);">ลำดับไฟล์ที่จะถูกรวม: ${approved.map((x, i) => `${i + 1}) ${escHtml(x.fileName)}`).join(' → ')}</div>` : '<div class="text-[11px]" style="color: var(--gw-muted);">ยังไม่มีไฟล์ที่อนุมัติแล้วในหมวดนี้ — คุณครูสามารถกดปุ่ม "🧪 ทดลองสร้างไฟล์ตัวอย่าง & รวมเล่มจำลอง" ด้านขวาบนเพื่อดูผลจริงทันทีครับ</div>'}
      ${diagHtml}
    `;
  }

  async function assembleMergedDocxBlob_({ subjectCode, subjectName, sourceCategory, targetAudience, examRound = 'PRE', fileName, parts }) {
    if (typeof JSZip === 'undefined') throw new Error('ไลบรารี JSZip ยังไม่พร้อมทำงาน กรุณารีเฟรชหน้าเว็บ');
    const bpRowsForSubject = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(subjectCode));

    parts = Array.from(parts || []).map((rawPart) => {
      const p = normalizeSubMetaClient_(rawPart);
      const inferred = inferPartScopeFromXml_(p, subjectCode, sourceCategory, bpRowsForSubject);
      return Object.assign({}, p, {
        isCompanionRescue: Boolean(rawPart.isCompanionRescue),
        strandNo: inferred.strandNo || p.strandNo,
        scopeSummary: inferred.scopeSummary || p.subStandard || p.fileName
      });
    }).sort((a, b) => {
      if (Boolean(a.isCompanionRescue) !== Boolean(b.isCompanionRescue)) {
        return a.isCompanionRescue ? 1 : -1;
      }
      const sDiff = (Number(a.strandNo || 99) || 99) - (Number(b.strandNo || 99) || 99);
      if (sDiff !== 0) return sDiff;
      const aAll = !a.subStandard || /ครบทั้งสาระ|ALL/i.test(String(a.subStandard));
      const bAll = !b.subStandard || /ครบทั้งสาระ|ALL/i.test(String(b.subStandard));
      if (aAll !== bAll) return aAll ? -1 : 1;
      return String(a.scopeSummary || a.subStandard || a.fileName || '').localeCompare(String(b.scopeSummary || b.subStandard || b.fileName || ''), 'th', { numeric: true });
    });

    const binStr = atob(REPORT_DOCX_SKELETON_B64.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

    const outZip = await JSZip.loadAsync(bytes);
    let baseRels = await outZip.file('word/_rels/document.xml.rels').async('string');
    let contentTypes = await outZip.file('[Content_Types].xml').async('string');

    const catLabel = sourceCategory === 'PREPOST_EXAM' ? 'ข้อสอบคู่ขนาน Pre-Post O-NET' : 'เอกสารยกระดับผลสัมฤทธิ์ตามสาระและตัวชี้วัด';
    const edLabel = targetAudience === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู (มีเฉลยและวิธีคิดละเอียด)';
    const companionScopeByAuthor = new Map();
    parts.filter(p => p.isCompanionRescue).forEach(p => {
      const k = `${p.teacherId || p.teacherName || ''}__${p.schoolId || ''}`;
      if (p.scopeSummary && !/ยังไม่พบข้อสอบ/.test(p.scopeSummary)) {
        companionScopeByAuthor.set(k, p.scopeSummary);
      }
    });
    const seenPrimaryAuthors = new Set();
    const chapters = [];
    parts.forEach(p => {
      const authKey = `${p.teacherId || p.teacherName || ''}__${p.schoolId || ''}`;
      if (!p.isCompanionRescue) {
        seenPrimaryAuthors.add(authKey);
        const effScope = (/ยังไม่พบข้อสอบ/.test(String(p.scopeSummary || '')) && companionScopeByAuthor.has(authKey))
          ? companionScopeByAuthor.get(authKey)
          : (p.scopeSummary || p.subStandard || p.fileName);
        chapters.push({
          strandNo: p.strandNo,
          strandLabel: p.strandNo === 'ทั้งวิชา' ? 'แบบทดสอบครบชุดทั้งรายวิชา' : `สาระที่ ${p.strandNo}`,
          scopeSummary: effScope,
          subStandard: p.subStandard || p.fileName,
          fileName: p.fileName,
          authorSchool: `${p.teacherName || 'คณะกรรมการ'}${p.schoolId ? ' (' + getSchoolShortName(p.schoolId) + ')' : ''}`
        });
      } else if (!seenPrimaryAuthors.has(authKey)) {
        seenPrimaryAuthors.add(authKey);
        chapters.push({
          strandNo: p.strandNo,
          strandLabel: p.strandNo === 'ทั้งวิชา' ? 'แบบทดสอบครบชุดทั้งรายวิชา' : `สาระที่ ${p.strandNo}`,
          scopeSummary: p.scopeSummary || p.subStandard || p.fileName,
          subStandard: p.subStandard || p.fileName,
          fileName: p.fileName,
          authorSchool: `${p.teacherName || 'คณะกรรมการ'}${p.schoolId ? ' (' + getSchoolShortName(p.schoolId) + ')' : ''}`
        });
      }
    });

    const isExam = sourceCategory === 'PREPOST_EXAM';
    const roundKey = String(examRound || 'PRE').toUpperCase() === 'POST' ? 'POST' : 'PRE';

    let nextRId = 20;
    const allNewRels = [];
    const remappedParts = [];
    let mediaCount = 0;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const remapped = sanitizeAndRemapDocxBodyForMerge(part.documentXml, part.relsXml || '', i + 1, nextRId);
      nextRId = remapped.nextRId;
      allNewRels.push(...remapped.newRelationships);

      for (const m of remapped.mediaToCopy) {
        if (!part.zip) continue;
        let mediaEntry = part.zip.file(m.oldZipPath) || part.zip.file(m.oldTarget) || part.zip.file('word/' + m.oldTarget);
        if (!mediaEntry) {
          const baseName = m.oldTarget.split('/').pop();
          const candidates = part.zip.file(new RegExp('media/' + baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'));
          if (candidates && candidates.length) mediaEntry = candidates[0];
        }
        if (mediaEntry) {
          const mediaBytes = await mediaEntry.async('uint8array');
          outZip.file(m.newZipPath, mediaBytes);
          mediaCount++;
          const ext = (m.newZipPath.split('.').pop() || '').toLowerCase();
          if (ext === 'emf' && !contentTypes.includes('Extension="emf"')) {
            contentTypes = contentTypes.replace('</Types>', '<Default ContentType="image/x-emf" Extension="emf"/></Types>');
          } else if (ext === 'wmf' && !contentTypes.includes('Extension="wmf"')) {
            contentTypes = contentTypes.replace('</Types>', '<Default ContentType="image/x-wmf" Extension="wmf"/></Types>');
          } else if (ext === 'webp' && !contentTypes.includes('Extension="webp"')) {
            contentTypes = contentTypes.replace('</Types>', '<Default ContentType="image/webp" Extension="webp"/></Types>');
          }
        }
      }

      remappedParts.push({
        isCompanionRescue: Boolean(part.isCompanionRescue),
        strandNo: part.strandNo,
        subStandard: part.subStandard,
        scopeSummary: part.scopeSummary,
        fileName: part.fileName,
        teacherName: part.teacherName,
        schoolId: part.schoolId,
        authorSchool: `${part.teacherName || 'คณะกรรมการ'}${part.schoolId ? ' (' + getSchoolShortName(part.schoolId) + ')' : ''}`,
        bodyXml: remapped.bodyXml
      });
    }

    let frontMatterXml = '';
    let compiledBodyXml = '';
    let smartSummary = null;

    if (isExam) {
      const smartRes = assembleSmartExamBodyXml(remappedParts, { subjectCode, targetAudience });
      frontMatterXml = buildNietsExamBookletFrontMatterXml({
        subjectCode,
        subjectName,
        examRound: roundKey,
        editionLabel: edLabel,
        targetAudience,
        chapters,
        examChecklist: smartRes.examChecklist
      });
      compiledBodyXml = smartRes.bodyXml;
      const bpExpected = (NIETS_2569_EXAM_ITEMS[String(subjectCode)] || []).map(x => Number(x.itemNo));
      const missingItemNos = Array.isArray(smartRes.missingItemNos)
        ? smartRes.missingItemNos
        : bpExpected.filter(n => !(smartRes.sortedItemNos || []).includes(n));
      smartSummary = {
        mode: smartRes.usedFallback ? 'RAW_FALLBACK' : 'SMART_SORTED',
        usedFallback: !!smartRes.usedFallback,
        itemCount: smartRes.itemCount || 0,
        authoredCount: smartRes.authoredCount != null ? smartRes.authoredCount : (smartRes.itemCount || 0),
        totalBlueprintItems: bpExpected.length,
        sortedItemNos: smartRes.sortedItemNos || [],
        rescuedItemNos: smartRes.rescuedItemNos || [],
        missingItemNos
      };
    } else {
      const smartTutorRes = assembleSmartTutoringBodyXml(remappedParts, {
        subjectCode,
        targetAudience,
        blueprintRows: bpRowsForSubject
      });
      frontMatterXml = buildMergedBookFrontMatterXml({
        subjectName,
        docCategoryLabel: catLabel,
        editionLabel: edLabel,
        targetAudience,
        academicYearBE: '2569',
        chapters,
        blueprintChecklist: smartTutorRes.blueprintChecklist
      });
      compiledBodyXml = smartTutorRes.bodyXml;
      smartSummary = {
        mode: smartTutorRes.usedFallback ? 'RAW_FALLBACK' : 'SMART_TUTORING',
        usedFallback: !!smartTutorRes.usedFallback,
        coveredCount: smartTutorRes.coveredCount || 0,
        totalBlueprintCount: smartTutorRes.totalBlueprintCount || 0,
        coveredIndicators: smartTutorRes.coveredIndicators || [],
        missingIndicators: smartTutorRes.missingIndicators || []
      };
    }

    const bodySections = [frontMatterXml, compiledBodyXml];

    const extraRelsXml = allNewRels.map(rel => {
      const modeAttr = rel.targetMode ? ` TargetMode="${escapeDocxXmlText(rel.targetMode)}"` : '';
      return `<Relationship Id="${escapeDocxXmlText(rel.rId)}" Type="${escapeDocxXmlText(rel.type)}" Target="${escapeDocxXmlText(rel.target)}"${modeAttr}/>`;
    }).join('');
    baseRels = baseRels.replace('</Relationships>', `${extraRelsXml}</Relationships>`);

    const mergedDocXml = [
      '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<w:document xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" ',
      'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ',
      'xmlns:o="urn:schemas-microsoft-com:office:office" ',
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
      'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ',
      'xmlns:v="urn:schemas-microsoft-com:vml" ',
      'xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" ',
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ',
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ',
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ',
      'xmlns:w10="urn:schemas-microsoft-com:office:word" ',
      'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ',
      'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" ',
      'xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup" ',
      'xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk" ',
      'xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml" ',
      'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" mc:Ignorable="w14 wp14">',
      '<w:body>',
      bodySections.join(''),
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2160" w:right="1440" w:bottom="1440" w:left="2160" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>',
      '</w:body></w:document>'
    ].join('');

    outZip.file('word/document.xml', mergedDocXml);
    outZip.file('word/_rels/document.xml.rels', baseRels);
    outZip.file('[Content_Types].xml', contentTypes);

    const outBytes = await outZip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    const outBlob = new Blob([outBytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    return {
      blob: outBlob,
      base64Data: uint8ToBase64_(outBytes),
      partCount: parts.filter(p => !p.isCompanionRescue).length || parts.length,
      mediaCount,
      fileName,
      smartSummary
    };
  }

  function formatSmartMergeSummaryHtml_(smartSummary) {
    if (!smartSummary) return '';
    if (smartSummary.mode === 'SMART_TUTORING') {
      const cov = Number(smartSummary.coveredCount || 0);
      const tot = Number(smartSummary.totalBlueprintCount || 0);
      const pct = tot > 0 ? Math.round((cov * 100) / tot) : 100;
      const miss = Array.isArray(smartSummary.missingIndicators) ? smartSummary.missingIndicators : [];
      const missHtml = miss.length > 0
        ? ` <span class="gw-text-warn font-bold">| รอต้นฉบับเพิ่มอีก ${miss.length} ตัวชี้วัด (${escHtml(miss.slice(0, 5).join(', '))}${miss.length > 5 ? ' ...' : ''})</span>`
        : ' <span class="gw-text-success font-bold">| ครบ 100% ทุกตัวชี้วัดตามผัง สทศ.!</span>';
      return `<div>• โหมดจัดรูปเล่มเอกสารยกระดับฯ: <b>SMART_TUTORING (แยกและเรียงตามสาระ + ลำดับตัวชี้วัด สทศ. ตัดกล่องซ้ำ/เทมเพลตว่างออกอัตโนมัติ)</b> — บรรจุพร้อมติวแล้ว <b>${cov}${tot ? '/' + tot : ''} ตัวชี้วัด (${pct}%)</b>${missHtml}</div>`;
    }
    if (smartSummary.usedFallback) {
      return '<div>• โหมดจัดรูปเล่ม: <b>RAW_FALLBACK</b> (ไม่พบรหัสตัวชี้วัดหรือเลขข้อชัดเจน จึงคงลำดับหน้าตามไฟล์ต้นฉบับ)</div>';
    }
    const totEx = Number(smartSummary.totalBlueprintItems || smartSummary.itemCount || 0);
    const authEx = Number(smartSummary.authoredCount != null ? smartSummary.authoredCount : smartSummary.itemCount);
    const rescuedHtml = (smartSummary.rescuedItemNos && smartSummary.rescuedItemNos.length)
      ? ` <span class="gw-text-success font-bold">| ✨ กู้ข้อสอบที่ขาดจากไฟล์คู่ขนานอัตโนมัติ (ตัดเฉลย/ตัวชี้วัดออก 100%): ข้อ ${escHtml(smartSummary.rescuedItemNos.join(', '))}</span>`
      : '';
    const missHtml = (smartSummary.missingItemNos && smartSummary.missingItemNos.length)
      ? ` <span class="gw-text-warn font-bold">| ยังรอต้นฉบับข้อสอบข้อที่: ${escHtml(smartSummary.missingItemNos.join(', '))}</span>`
      : ' <span class="gw-text-success font-bold">| ครบ 100% ทุกข้อตามผัง สทศ.</span>';
    return `<div>• โหมดจัดรูปเล่มข้อสอบ: <b>SMART_SORTED v2 (ปก สทศ. + ตัดโจทย์ว่าง/ข้อซ้ำ + จัดแนวตัวเลือก 1–4 และกล่องระบายตัวเลขอัตโนมัติ)</b> — บรรจุข้อสอบจริงแล้ว <b>${authEx}${totEx ? '/' + totEx : ''}</b> ข้อ${missHtml}${rescuedHtml}</div>`;
  }

  async function runAdminAutoMergeDocx(publishToDrive = false) {
    const subCode = (document.getElementById('mergeSubjectCode') && document.getElementById('mergeSubjectCode').value) || '61';
    const docCategory = (document.getElementById('mergeDocGroup') && document.getElementById('mergeDocGroup').value) || 'TUTORING_STRAND';
    const targetAudience = (document.getElementById('mergeTargetAudience') && document.getElementById('mergeTargetAudience').value) || 'STUDENT';
    const examRound = docCategory === 'PREPOST_EXAM'
      ? ((document.getElementById('mergeExamRound') && document.getElementById('mergeExamRound').value) || 'PRE')
      : 'ALL';
    const logEl = document.getElementById('adminMergeLog');
    const btnLocal = document.getElementById('btnMergeDownloadLocal');
    const btnPub = document.getElementById('btnMergePublishDrive');

    const setLog = (cls, msg) => {
      if (!logEl) return;
      logEl.className = `${cls} rounded-xl border p-3 text-xs space-y-1`;
      logEl.innerHTML = msg;
      logEl.classList.remove('hidden');
    };

    if (btnLocal) btnLocal.disabled = true;
    if (btnPub) btnPub.disabled = true;
    setLog('gw-alert-warn', 'กำลังดึงไฟล์ .docx ที่อนุมัติแล้วจาก Google Drive เพื่อจัดเรียงตามสาระและตัวชี้วัดอัตโนมัติ...');

    try {
      const oppCategory = docCategory === 'PREPOST_EXAM' ? 'TUTORING_STRAND' : 'PREPOST_EXAM';
      const allNormalizedSubs = ((STATE.adminData && STATE.adminData.submissions) || []).map(normalizeSubMetaClient_);
      const rescuedIds = new Set(
        allNormalizedSubs
          .filter(s =>
            String(s.subjectCode) === String(subCode) &&
            isApprovedSubmissionStatus_(s.reviewStatus) &&
            s.docCategory === docCategory &&
            s.targetAudience === targetAudience &&
            s._rawDocCategory &&
            s._rawDocCategory !== docCategory &&
            (docCategory !== 'PREPOST_EXAM' || examRound === 'ALL' || !s.examRound || s.examRound === examRound || s.examRound === 'PRE_POST')
          )
          .map(s => String(s.submissionId || '').trim())
          .filter(Boolean)
      );

      const fetchRes = await callGas('apiGetApprovedDocsForMerge', {
        authToken: STATE.authToken || '',
        subjectCode: subCode,
        docCategory,
        targetAudience,
        examRound
      });
      if (!fetchRes || !fetchRes.ok) {
        setLog('gw-alert-danger', `ดึงไฟล์ไม่สำเร็จ: ${escHtml((fetchRes && fetchRes.error) || 'ไม่ทราบสาเหตุ')}`);
        return;
      }

      const rawDocsMap = new Map();
      (fetchRes.docs || []).forEach(d => {
        const key = String(d.submissionId || d.fileName || Math.random());
        if (!rawDocsMap.has(key)) rawDocsMap.set(key, d);
      });

      if (rescuedIds.size > 0) {
        const oppRes = await callGas('apiGetApprovedDocsForMerge', {
          authToken: STATE.authToken || '',
          subjectCode: subCode,
          docCategory: oppCategory,
          targetAudience,
          examRound: oppCategory === 'PREPOST_EXAM' ? 'ALL' : 'ALL'
        });
        if (oppRes && oppRes.ok && Array.isArray(oppRes.docs)) {
          oppRes.docs.forEach(d => {
            const sid = String(d.submissionId || '').trim();
            if (sid && rescuedIds.has(sid) && !rawDocsMap.has(sid)) {
              rawDocsMap.set(sid, d);
            }
          });
        }
      }

      const combinedDocs = Array.from(rawDocsMap.values());
      const validDocs = combinedDocs.filter(d => d.base64Data || d.base64);
      const skipped = combinedDocs.filter(d => !d.base64Data && !d.base64);
      if (!validDocs.length) {
        const skipHint = skipped.length
          ? `<div class="pt-1">💡 <b>พบไฟล์ขนาดใหญ่เกิน 12 MB จำนวน ${skipped.length} ไฟล์:</b> ${skipped.map(s => escHtml(s.fileName)).join(', ')} — คุณแอดมินสามารถดาวน์โหลดไฟล์จากลิงก์ Drive ลงเครื่อง แล้วกดปุ่ม <b>"📂 รวมเล่มจากไฟล์ .docx ในเครื่องโดยตรง (ไม่จำกัด MB)"</b> ด้านบนเพื่อรวมเล่มได้ทันทีโดยไม่ติดลิมิตครับ!</div>`
          : '';
        setLog('gw-alert-warn', `ไม่พบไฟล์ .docx ที่ดึงผ่านเซิร์ฟเวอร์ได้ในหมวดและฉบับนี้ (แนะนำอนุมัติไฟล์ก่อน หรือใช้ปุ่มรวมเล่มจากไฟล์ในเครื่องครับ)${skipHint}`);
        return;
      }

      setLog('gw-alert-warn', `กำลังถอดรหัส ${validDocs.length} ไฟล์ ตรวจจับรหัสตัวชี้วัด จัดเรียงตามผัง สทศ. และล็อกภาพประกอบใน Word...`);
      const parsedParts = [];
      const skippedMismatch = [];
      const bpRowsForSub = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(subCode));
      for (const doc of validDocs) {
        const binStr = atob(doc.base64Data || doc.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const z = await JSZip.loadAsync(bytes);
        const docXml = z.file('word/document.xml') ? await z.file('word/document.xml').async('string') : '';
        const relsXml = z.file('word/_rels/document.xml.rels') ? await z.file('word/_rels/document.xml.rels').async('string') : '';
        const cls = typeof classifyCommitteeDocxEdition === 'function'
          ? classifyCommitteeDocxEdition(doc.fileName || '', docXml, {
              docCategory,
              targetAudience,
              examRound,
              subjectCode: subCode,
              strandNo: doc.strandNo,
              blueprintRows: bpRowsForSub
            })
          : null;
        if (cls && ((cls.categoryConfidence === 'HIGH' && cls.docCategory !== docCategory) || (cls.audienceConfidence === 'HIGH' && cls.targetAudience !== targetAudience))) {
          skippedMismatch.push(`${doc.fileName} (ตรวจพบเป็น ${cls.editionTitle || cls.docCategory})`);
          continue;
        }
        parsedParts.push(Object.assign({}, doc, {
          strandNo: (cls && cls.detectedStrandNo) || doc.strandNo,
          examRound: (cls && cls.examRound) || doc.examRound,
          zip: z,
          documentXml: docXml,
          relsXml
        }));
      }
      if (!parsedParts.length) {
        setLog('gw-alert-warn', `ไฟล์ที่ดึงมา (${validDocs.length} ไฟล์) อยู่คนละหมวด/คนละฉบับกับที่เลือกไว้จึงถูกข้าม: ${escHtml(skippedMismatch.join(', '))}`);
        return;
      }

      // Cross-edition item rescue for PREPOST_EXAM: if any blueprint items are still missing in this edition (e.g. teacher uploaded blank Student template while typing items in Teacher edition, or vice versa), rescue ONLY the missing items from approved companion edition files and sanitize 100%!
      if (docCategory === 'PREPOST_EXAM' && typeof assembleSmartExamBodyXml === 'function') {
        const primaryMeta = assembleSmartExamBodyXml(
          parsedParts.map(p => {
            const bm = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(String(p.documentXml || ''));
            return { bodyXml: convertFloatingAnchorsToInline_(bm ? bm[1] : String(p.documentXml || '')) };
          }),
          { subjectCode: subCode, targetAudience, onlyExtractMeta: true }
        );
        const missingSet = new Set((primaryMeta && primaryMeta.missingItemNos) || []);
        if (missingSet.size > 0) {
          const companionAudience = targetAudience === 'STUDENT' ? 'TEACHER' : 'STUDENT';
          setLog('gw-alert-warn', `พบข้อสอบขาดหาย ${missingSet.size} ข้อ (ข้อ ${Array.from(missingSet).join(', ')}) ในฉบับนี้ — กำลังค้นหาและกู้ต้นฉบับจากไฟล์คู่ขนานที่อนุมัติแล้วให้อัตโนมัติ...`);
          const compRes = await callGas('apiGetApprovedDocsForMerge', {
            authToken: STATE.authToken || '',
            subjectCode: subCode,
            docCategory: 'PREPOST_EXAM',
            targetAudience: companionAudience,
            examRound
          });
          const compDocsList = (compRes && compRes.ok && Array.isArray(compRes.docs)) ? compRes.docs.slice() : [];

          const compRescuedIds = new Set(
            allNormalizedSubs
              .filter(s =>
                String(s.subjectCode) === String(subCode) &&
                isApprovedSubmissionStatus_(s.reviewStatus) &&
                s.docCategory === 'PREPOST_EXAM' &&
                s.targetAudience === companionAudience &&
                s._rawDocCategory &&
                s._rawDocCategory !== 'PREPOST_EXAM' &&
                (examRound === 'ALL' || !s.examRound || s.examRound === examRound || s.examRound === 'PRE_POST')
              )
              .map(s => String(s.submissionId || '').trim())
              .filter(Boolean)
          );
          if (compRescuedIds.size > 0) {
            const compOppRes = await callGas('apiGetApprovedDocsForMerge', {
              authToken: STATE.authToken || '',
              subjectCode: subCode,
              docCategory: 'TUTORING_STRAND',
              targetAudience: companionAudience,
              examRound: 'ALL'
            });
            if (compOppRes && compOppRes.ok && Array.isArray(compOppRes.docs)) {
              compOppRes.docs.forEach(d => {
                if (compRescuedIds.has(String(d.submissionId || '').trim())) compDocsList.push(d);
              });
            }
          }

          for (const cDoc of compDocsList) {
            if (!cDoc.base64Data && !cDoc.base64) continue;
            const binStr = atob(cDoc.base64Data || cDoc.base64);
            const bytes = new Uint8Array(binStr.length);
            for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
            const cz = await JSZip.loadAsync(bytes);
            const cDocXml = cz.file('word/document.xml') ? await cz.file('word/document.xml').async('string') : '';
            const cRelsXml = cz.file('word/_rels/document.xml.rels') ? await cz.file('word/_rels/document.xml.rels').async('string') : '';
            const cInf = inferPartScopeFromXml_(
              { fileName: cDoc.fileName || '', strandNo: cDoc.strandNo, subStandard: cDoc.subStandard, bodyXml: cDocXml },
              subCode,
              'PREPOST_EXAM',
              bpRowsForSub
            );
            if (cInf && Array.isArray(cInf.authoredItemNos) && cInf.authoredItemNos.some(n => missingSet.has(Number(n)))) {
              parsedParts.push(Object.assign({}, cDoc, {
                isCompanionRescue: true,
                strandNo: cInf.strandNo || cDoc.strandNo,
                zip: cz,
                documentXml: cDocXml,
                relsXml: cRelsXml
              }));
            }
          }
        }
      }

      const subName = SUBJECT_NAMES[subCode] || subCode;
      const catSlug = docCategory === 'PREPOST_EXAM' ? `ข้อสอบ_${examRound}` : 'เอกสารยกระดับ';
      const edSlug = targetAudience === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู_มีเฉลย';
      const outName = `รวมเล่ม_${catSlug}_${subName}_${edSlug}_ศรีเสาวภาค2569.docx`;

      const merged = await assembleMergedDocxBlob_({
        subjectCode: subCode,
        subjectName: subName,
        sourceCategory: docCategory,
        targetAudience,
        examRound,
        fileName: outName,
        parts: parsedParts
      });

      const a = document.createElement('a');
      a.href = URL.createObjectURL(merged.blob);
      a.download = merged.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);

      let pubInfo = '';
      if (publishToDrive) {
        setLog('gw-alert-warn', 'สร้างไฟล์รวมเล่มเสร็จแล้ว กำลังบันทึกขึ้น Google Drive เพื่อเผยแพร่ให้โรงเรียนในกลุ่ม...');
        const chapterDesc = (merged.smartSummary && merged.smartSummary.mode === 'SMART_TUTORING')
          ? `พร้อมติว ${merged.smartSummary.coveredCount}/${merged.smartSummary.totalBlueprintCount} ตัวชี้วัด (จาก ${merged.partCount} ไฟล์ + ${merged.mediaCount} ภาพ)`
          : `รวม ${merged.partCount} ตอน + ภาพประกอบ ${merged.mediaCount} ภาพ`;
        const pubRes = await callGas('apiSaveMergedBookToDrive', {
          authToken: STATE.authToken || '',
          subjectCode: subCode,
          sourceCategory: docCategory,
          targetAudience,
          fileName: merged.fileName,
          base64Data: merged.base64Data,
          chapterSummary: chapterDesc
        });
        if (!pubRes || !pubRes.ok) {
          setLog('gw-alert-warn', `ดาวน์โหลดลงเครื่องแล้ว แต่บันทึกขึ้น Drive ไม่สำเร็จ: ${escHtml((pubRes && pubRes.error) || '')}`);
          return;
        }
        pubInfo = `<div>• เผยแพร่ขึ้น Google Drive แล้ว: <a href="${escHtml(pubRes.driveFileUrl)}" target="_blank" class="underline font-bold">เปิดดูไฟล์บน Drive</a></div>`;
        refreshSuperAdminDashboard();
      }

      const skipMsg = skipped.length
        ? `<div class="gw-text-danger">• ข้าม ${skipped.length} ไฟล์ที่เกิน 12 MB: ${skipped.map(s => escHtml(s.fileName + ' (' + s.error + ')')).join(', ')} — <b>แนะนำดาวน์โหลดไฟล์ดังกล่าวลงเครื่อง แล้วกดปุ่ม "📂 รวมเล่มจากไฟล์ .docx ในเครื่องโดยตรง" เพื่อรวมครบทุกไฟล์โดยไม่จำกัดขนาดครับ</b></div>`
        : '';
      const smartInfo = formatSmartMergeSummaryHtml_(merged.smartSummary);
      setLog('gw-alert-success', `
        <div class="font-bold">✅ รวมเล่มอัจฉริยะสำเร็จ (จากต้นฉบับ ${merged.partCount} ไฟล์ + ภาพประกอบ ${merged.mediaCount} ภาพ)!</div>
        ${smartInfo}
        <div>• ดาวน์โหลดไฟล์แล้ว: <b>${escHtml(merged.fileName)}</b></div>
        ${pubInfo}${skipMsg}
      `);
      showToast('รวมเล่มเอกสาร .docx เสร็จสมบูรณ์แล้วครับ!', 'success');
    } catch (err) {
      setLog('gw-alert-danger', 'เกิดข้อผิดพลาดขณะรวมเล่ม: ' + escHtml(err.message || String(err)));
    } finally {
      if (btnLocal) btnLocal.disabled = false;
      if (btnPub) btnPub.disabled = false;
    }
  }

  function guessPartAuthorMetaFromFilename_(fileName = '', subCode = '61') {
    const fn = String(fileName || '');
    const schM = /\b(SCH0[1-8])\b/i.exec(fn);
    const schoolId = schM ? schM[1].toUpperCase() : '';
    let teacherName = '';
    const knownSub = (STATE.adminSubmissionsCache || []).find((s) => {
      const cleanS = String(s.fileName || '').replace(/^\[[^\]]+\]_?/, '');
      const cleanF = fn.replace(/^\[[^\]]+\]_?/, '');
      return s.fileName === fn || (cleanS && cleanF && cleanS === cleanF);
    });
    if (knownSub) {
      return {
        teacherName: knownSub.teacherName || 'คณะกรรมการ',
        schoolId: knownSub.schoolId || schoolId,
        strandNo: knownSub.strandNo || '1',
        subStandard: knownSub.subStandard || 'ครบทั้งสาระ'
      };
    }
    if (schoolId) {
      const tMatch = (STATE.adminTeachersCache || []).filter((t) => t.schoolId === schoolId && (String(t.subjectCode) === String(subCode) || t.subjectCode === 'ALL'));
      if (tMatch.length === 1) teacherName = tMatch[0].fullName || '';
    }
    const strandM = /สาระ(?:ที่)?\s*([1-5])(?![0-9])/i.exec(normalizeThaiDigits(fn));
    return {
      teacherName: teacherName || (schoolId ? 'ครูผู้จัดทำ' : fn.replace(/\.docx$/i, '').slice(0, 32)),
      schoolId,
      strandNo: strandM ? strandM[1] : '1',
      subStandard: 'ครบทั้งสาระ'
    };
  }

  function triggerLocalFilesSmartMergePicker() {
    const inp = document.getElementById('adminLocalMergeInput');
    if (inp) inp.click();
  }

  async function runLocalFilesSmartMergeDocx(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files.length) return;
    const files = Array.from(inputEl.files).filter((f) => /\.docx$/i.test(f.name));
    inputEl.value = '';
    if (!files.length) {
      showToast('กรุณาเลือกไฟล์นามสกุล .docx อย่างน้อย 1 ไฟล์ครับ', 'error');
      return;
    }

    const subCode = (document.getElementById('mergeSubjectCode') && document.getElementById('mergeSubjectCode').value) || '61';
    const docCategory = (document.getElementById('mergeDocGroup') && document.getElementById('mergeDocGroup').value) || 'TUTORING_STRAND';
    const targetAudience = (document.getElementById('mergeTargetAudience') && document.getElementById('mergeTargetAudience').value) || 'STUDENT';
    const examRound = docCategory === 'PREPOST_EXAM'
      ? ((document.getElementById('mergeExamRound') && document.getElementById('mergeExamRound').value) || 'PRE')
      : 'ALL';
    const logEl = document.getElementById('adminMergeLog');
    const setLog = (cls, msg) => {
      if (!logEl) return;
      logEl.className = `${cls} rounded-xl border p-3 text-xs space-y-1`;
      logEl.innerHTML = msg;
      logEl.classList.remove('hidden');
    };

    try {
      setLog('gw-alert-warn', `กำลังอ่านและย่อขนาดภาพจากไฟล์ในเครื่อง ${files.length} ไฟล์ (ไม่จำกัดขนาด MB) เพื่อจัดเรียงตามสาระและตัวชี้วัดอัตโนมัติ...`);
      const parsedParts = [];
      let totalCompressedImgs = 0;

      for (const f of files) {
        const rawBuf = await f.arrayBuffer();
        const opt = await optimizeDocxImagesInBrowser_(rawBuf);
        totalCompressedImgs += (opt.compressedCount || 0);
        const z = await JSZip.loadAsync(opt.arrayBuffer);
        const docXml = z.file('word/document.xml') ? await z.file('word/document.xml').async('string') : '';
        const relsXml = z.file('word/_rels/document.xml.rels') ? await z.file('word/_rels/document.xml.rels').async('string') : '';
        const meta = guessPartAuthorMetaFromFilename_(f.name, subCode);
        parsedParts.push({
          fileName: f.name,
          teacherName: meta.teacherName,
          schoolId: meta.schoolId,
          strandNo: meta.strandNo,
          subStandard: meta.subStandard,
          zip: z,
          documentXml: docXml,
          relsXml
        });
      }

      const subName = SUBJECT_NAMES[subCode] || subCode;
      const catSlug = docCategory === 'PREPOST_EXAM' ? `ข้อสอบ_${examRound}` : 'เอกสารยกระดับ';
      const edSlug = targetAudience === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู_มีเฉลย';
      const outName = `รวมเล่ม_${catSlug}_${subName}_${edSlug}_ศรีเสาวภาค2569.docx`;

      const merged = await assembleMergedDocxBlob_({
        subjectCode: subCode,
        subjectName: subName,
        sourceCategory: docCategory,
        targetAudience,
        examRound,
        fileName: outName,
        parts: parsedParts
      });

      const a = document.createElement('a');
      a.href = URL.createObjectURL(merged.blob);
      a.download = merged.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);

      const mergedMb = merged.blob.size / (1024 * 1024);
      STATE.lastLocalMergedBook = mergedMb <= 24 ? {
        subjectCode: subCode,
        sourceCategory: docCategory,
        targetAudience,
        fileName: merged.fileName,
        base64Data: merged.base64Data,
        chapterSummary: (merged.smartSummary && merged.smartSummary.mode === 'SMART_TUTORING')
          ? `พร้อมติว ${merged.smartSummary.coveredCount}/${merged.smartSummary.totalBlueprintCount} ตัวชี้วัด (จาก ${merged.partCount} ไฟล์)`
          : `รวม ${merged.partCount} ตอน + ภาพประกอบ ${merged.mediaCount} ภาพ`
      } : null;

      const optLine = totalCompressedImgs > 0
        ? `<div style="color: var(--gw-accent);">• ย่อขนาดรูปภาพความละเอียดสูงอัตโนมัติรวม <b>${totalCompressedImgs} ภาพ</b> (ขนาดไฟล์รวมเล่มสุทธิ <b>${mergedMb.toFixed(2)} MB</b>)</div>`
        : `<div>• ขนาดไฟล์รวมเล่มสุทธิ: <b>${mergedMb.toFixed(2)} MB</b></div>`;
      const pubBtnHtml = STATE.lastLocalMergedBook
        ? `<div class="pt-1.5"><button type="button" onclick="publishLastLocalMergedBookToDrive()" class="gw-btn-primary text-xs !py-1.5 !px-3"><i data-lucide="cloud-upload" class="w-3.5 h-3.5"></i><span>อัปโหลดเล่มที่รวมเสร็จนี้ขึ้นเผยแพร่บน Google Drive ทันที</span></button></div>`
        : '';

      setLog('gw-alert-success', `
        <div class="font-bold">✅ รวมเล่มจากไฟล์ในเครื่องสำเร็จ (${merged.partCount} ไฟล์ + ภาพประกอบ ${merged.mediaCount} ภาพ)!</div>
        ${formatSmartMergeSummaryHtml_(merged.smartSummary)}
        ${optLine}
        <div>• ดาวน์โหลดไฟล์แล้ว: <b>${escHtml(merged.fileName)}</b></div>
        ${pubBtnHtml}
      `);
      if (window.lucide) lucide.createIcons();
      showToast('รวมเล่มจากไฟล์ในเครื่องเสร็จสมบูรณ์แล้วครับ!', 'success');
    } catch (err) {
      setLog('gw-alert-danger', 'เกิดข้อผิดพลาดขณะรวมเล่มจากไฟล์ในเครื่อง: ' + escHtml(err.message || String(err)));
    }
  }

  async function publishLastLocalMergedBookToDrive() {
    const payload = STATE.lastLocalMergedBook;
    if (!payload) {
      showToast('ยังไม่มีไฟล์รวมเล่มล่าสุดในหน่วยความจำครับ', 'error');
      return;
    }
    const logEl = document.getElementById('adminMergeLog');
    showToast('กำลังบันทึกไฟล์รวมเล่มขึ้น Google Drive...', 'info');
    try {
      const pubRes = await callGas('apiSaveMergedBookToDrive', Object.assign({ authToken: STATE.authToken || '' }, payload));
      if (!pubRes || !pubRes.ok) {
        showToast('บันทึกขึ้น Drive ไม่สำเร็จ: ' + ((pubRes && pubRes.error) || ''), 'error');
        return;
      }
      if (logEl) {
        logEl.insertAdjacentHTML('beforeend', `<div class="font-bold pt-1" style="color: var(--gw-accent);">☁️ เผยแพร่ขึ้น Google Drive เรียบร้อยแล้ว: <a href="${escHtml(pubRes.driveFileUrl)}" target="_blank" class="underline">เปิดดูไฟล์บน Drive</a></div>`);
      }
      refreshSuperAdminDashboard();
      showToast('เผยแพร่ไฟล์รวมเล่มขึ้น Google Drive สำเร็จแล้วครับ!', 'success');
    } catch (err) {
      showToast('เกิดข้อผิดพลาด: ' + (err.message || String(err)), 'error');
    }
  }

  async function runSampleDemoAutoMergeDocx() {
    const subCode = (document.getElementById('mergeSubjectCode') && document.getElementById('mergeSubjectCode').value) || '61';
    const docCategory = (document.getElementById('mergeDocGroup') && document.getElementById('mergeDocGroup').value) || 'TUTORING_STRAND';
    const targetAudience = (document.getElementById('mergeTargetAudience') && document.getElementById('mergeTargetAudience').value) || 'STUDENT';
    const examRound = docCategory === 'PREPOST_EXAM'
      ? ((document.getElementById('mergeExamRound') && document.getElementById('mergeExamRound').value) || 'PRE')
      : 'PRE';
    const roundKey = examRound === 'POST' ? 'POST' : 'PRE';
    const demoExamItems = (STATE.examStructure || []).filter(k => String(k.subjectCode) === subCode && k.round === roundKey);
    const subName = SUBJECT_NAMES[subCode] || subCode;
    const bpRows = (STATE.blueprint || []).filter(r => String(r.subjectCode) === subCode);
    const s1Rows = bpRows.filter(r => String(r.strandNo) === '1');
    const s2Rows = bpRows.filter(r => String(r.strandNo) === '2');

    let part1Xml = buildManuscriptTemplateDocumentXml({
      subjectCode: subCode,
      subjectName: subName,
      strandNo: '1',
      strandName: (s1Rows[0] && s1Rows[0].strandName) || 'สาระที่ 1',
      subStandard: 'ครบทั้งสาระ',
      expectedIndicators: (s1Rows.length ? s1Rows : bpRows).slice(0, 2).map(r => r.indicatorCode),
      docCategory,
      targetAudience,
      examRound: roundKey,
      examScope: 'BY_STRAND',
      examItems: demoExamItems
    });
    let part2Xml = buildManuscriptTemplateDocumentXml({
      subjectCode: subCode,
      subjectName: subName,
      strandNo: s2Rows.length ? '2' : '1',
      strandName: (s2Rows[0] && s2Rows[0].strandName) || 'สาระที่ 2',
      subStandard: 'ครบทั้งสาระ',
      expectedIndicators: (s2Rows.length ? s2Rows : bpRows.slice(2)).slice(0, 2).map(r => r.indicatorCode),
      docCategory,
      targetAudience,
      examRound: roundKey,
      examScope: 'BY_STRAND',
      examItems: demoExamItems
    });

    if (docCategory === 'TUTORING_STRAND') {
      const fillSampleAuthoring = (xmlStr, label) => String(xmlStr)
        .replace(/พิมพ์สรุปเนื้อหาสำคัญ[^<]*/g, `สรุปหลักการสำคัญและเทคนิควิเคราะห์โจทย์ (${label}) กระชับเข้าใจง่ายสำหรับทบทวนก่อนสอบ O-NET ป.6`)
        .replace(/\[พิมพ์โจทย์ข้อที่ 1[^\]]*\]/g, `โจทย์ตัวอย่างทบทวนความเข้าใจข้อที่ 1 (${label}) ข้อใดกล่าวถูกต้องตามหลักการของตัวชี้วัดนี้?`)
        .replace(/\[พิมพ์โจทย์ข้อที่ 2[^\]]*\]/g, `โจทย์ตัวอย่างประยุกต์ข้อที่ 2 (${label}) จากสถานการณ์ที่กำหนด คำตอบในข้อใดสอดคล้องที่สุด?`);
      part1Xml = fillSampleAuthoring(part1Xml, 'ชุดจำลองครู ก.');
      part2Xml = fillSampleAuthoring(part2Xml, 'ชุดจำลองครู ข.');
    }

    const edSlug = targetAudience === 'STUDENT' ? 'ฉบับนักเรียน' : 'ฉบับครู';
    const catSlug = docCategory === 'PREPOST_EXAM' ? `ข้อสอบ_${roundKey}` : 'เอกสารยกระดับ';
    const outName = `ตัวอย่างรวมเล่มจำลอง_${catSlug}_${subName}_${edSlug}_2569.docx`;
    const merged = await assembleMergedDocxBlob_({
      subjectCode: subCode,
      subjectName: subName,
      sourceCategory: docCategory,
      targetAudience,
      examRound: roundKey,
      fileName: outName,
      parts: [
        { strandNo: '1', subStandard: 'ALL', fileName: 'ตัวอย่างส่วนที่_2_ส่งสลับลำดับ.docx', teacherName: 'ครูจำลอง ข.', schoolId: 'SCH02', documentXml: part2Xml, relsXml: '' },
        { strandNo: '1', subStandard: 'ALL', fileName: 'ตัวอย่างส่วนที่_1.docx', teacherName: 'ครูจำลอง ก.', schoolId: 'SCH01', documentXml: part1Xml, relsXml: '' }
      ]
    });

    const a = document.createElement('a');
    a.href = URL.createObjectURL(merged.blob);
    a.download = merged.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);

    const logEl = document.getElementById('adminMergeLog');
    if (logEl) {
      logEl.className = 'gw-alert-success rounded-xl border p-3 text-xs space-y-1';
      logEl.innerHTML = `<div class="font-bold">🧪 สร้างไฟล์รวมเล่มจำลองสำเร็จ: ${escHtml(merged.fileName)}</div>${formatSmartMergeSummaryHtml_(merged.smartSummary)}<div>เปิดดูใน Microsoft Word ได้ทันที (ประกอบด้วย หน้าปก + ผังตรวจสอบตัวชี้วัดประจำเล่ม + เนื้อหาแยกสาระและตัวชี้วัดอัตโนมัติ ฟอนต์ TH SarabunPSK ขนาด A4 ไม่เคลื่อน)</div>`;
      logEl.classList.remove('hidden');
    }
    showToast('ดาวน์โหลดไฟล์รวมเล่มจำลอง (.docx) เพื่อทดลองเปิดดูเรียบร้อยแล้วครับ!', 'success');
  }

  function openEditTeacherModal(teacherId) {
    const t = (STATE.adminTeachersCache || []).find(x => x.teacherId === teacherId);
    if (!t) return;
    const roleCheckboxes = ['COMMITTEE_TEACHER', 'SUBJECT_TEACHER', 'SCHOOL_ACADEMIC']
      .map(r => `
        <label class="inline-flex items-center gap-2 font-semibold cursor-pointer select-none p-2 rounded-xl border" style="border-color: var(--gw-line); background: var(--gw-surface);">
          <input type="checkbox" data-role-chk="${r}" value="${r}"${teacherHasRole(t, r) ? ' checked' : ''} class="w-4 h-4 rounded cursor-pointer" style="accent-color: var(--gw-accent);">
          <span>${escHtml(ROLE_LABELS_TH[r] || r)}</span>
        </label>
      `)
      .join('');
    const schoolOpts = (STATE.schools || [])
      .map(s => `<option value="${escHtml(s.schoolId)}"${t.schoolId === s.schoolId ? ' selected' : ''}>${escHtml(s.schoolNo)}. ${escHtml(s.schoolName)}</option>`)
      .join('');
    const subOpts = ['ALL', '61', '64', '65', '63']
      .map(c => `<option value="${c}"${String(t.subjectCode || 'ALL') === c ? ' selected' : ''}>${c === 'ALL' ? 'ครบทั้ง 4 วิชา' : escHtml(SUBJECT_NAMES[c])}</option>`)
      .join('');
    const statusOpts = ['APPROVED', 'PENDING', 'SUSPENDED']
      .map(st => `<option value="${st}"${t.status === st ? ' selected' : ''}>${st === 'APPROVED' ? 'อนุมัติแล้ว (ใช้งานได้)' : (st === 'PENDING' ? 'รออนุมัติ' : 'ระงับชั่วคราว')}</option>`)
      .join('');

    openCustomModal({
      title: 'แก้ไขสิทธิ์ & บทบาทควบของครู',
      subtitle: `${t.fullName} (${t.usernameOrEmail})`,
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div>
            <label class="font-bold block mb-1">สถานะบัญชี</label>
            <select data-field="newStatus" class="gw-input !py-1.5 text-xs">${statusOpts}</select>
          </div>
          <div>
            <label class="font-bold block mb-1">บทบาทหน้าที่ (ติ๊กควบได้หลายบทบาท — ล็อกอินครั้งเดียวเข้าได้ทุกเมนูที่ติ๊ก)</label>
            <div class="grid grid-cols-1 gap-1.5">${roleCheckboxes}</div>
          </div>
          <div>
            <label class="font-bold block mb-1">สังกัดโรงเรียน</label>
            <select data-field="newSchoolId" class="gw-input !py-1.5 text-xs">${schoolOpts}</select>
          </div>
          <div>
            <label class="font-bold block mb-1">รายวิชาที่รับผิดชอบ / สอน</label>
            <select data-field="newSubjectCode" class="gw-input !py-1.5 text-xs">${subOpts}</select>
          </div>
        </div>
      `,
      confirmText: 'บันทึกการแก้ไข',
      onConfirm: async (modal) => {
        const pickedRoles = Array.from(modal.querySelectorAll('[data-role-chk]:checked')).map(el => el.value);
        if (!pickedRoles.length) {
          showToast('กรุณาติ๊กเลือกบทบาทอย่างน้อย 1 บทบาทครับ', 'error');
          return false;
        }
        const res = await callGas('apiApproveOrUpdateTeacher', {
          authToken: STATE.authToken || '',
          adminId: STATE.currentTeacher.teacherId,
          targetTeacherId: teacherId,
          newStatus: modal.querySelector('[data-field="newStatus"]').value,
          newRoles: pickedRoles,
          newRole: pickedRoles.join(','),
          newSchoolId: modal.querySelector('[data-field="newSchoolId"]').value,
          newSubjectCode: modal.querySelector('[data-field="newSubjectCode"]').value
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'บันทึกการแก้ไขไม่สำเร็จ', 'error');
          return false;
        }
        showToast('อัปเดตข้อมูลสิทธิ์และบทบาทคุณครูเรียบร้อยแล้วครับ', 'success');
        refreshSuperAdminDashboard();
      }
    });
  }

  function openResetTeacherPassModal(teacherId) {
    const t = (STATE.adminTeachersCache || []).find(x => x.teacherId === teacherId);
    if (!t) return;
    openCustomModal({
      title: 'ตั้งรหัสผ่านใหม่ให้บัญชีครู',
      subtitle: `${t.fullName} (${t.usernameOrEmail})`,
      bodyHtml: `
        <div class="space-y-2 text-xs">
          <label class="font-bold block">รหัสผ่านใหม่ (อย่างน้อย 4 ตัวอักษร)</label>
          <input type="password" data-field="newPassword" placeholder="ระบุรหัสผ่านใหม่" class="gw-input !py-2 text-xs">
        </div>
      `,
      confirmText: 'บันทึกรหัสผ่านใหม่',
      onConfirm: async (modal) => {
        const newPassword = modal.querySelector('[data-field="newPassword"]').value;
        if (!newPassword || newPassword.length < 4) {
          showToast('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษรครับ', 'error');
          return false;
        }
        const res = await callGas('apiAdminResetTeacherPassword', {
          authToken: STATE.authToken || '',
          adminId: STATE.currentTeacher.teacherId,
          targetTeacherId: teacherId,
          newPassword
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'เปลี่ยนรหัสผ่านไม่สำเร็จ', 'error');
          return false;
        }
        showToast(res.message || 'เปลี่ยนรหัสผ่านเรียบร้อยแล้วครับ', 'success');
      }
    });
  }

  function confirmDeleteTeacher(teacherId) {
    const t = (STATE.adminTeachersCache || []).find(x => x.teacherId === teacherId);
    if (!t) return;
    openCustomModal({
      title: 'ยืนยันลบบัญชีครู',
      subtitle: 'ใช้สำหรับลบรายชื่อซ้ำหรือบัญชีที่ไม่ได้ใช้งาน',
      bodyHtml: `<div class="text-xs leading-relaxed">ต้องการลบบัญชีของ <b>${escHtml(t.fullName)}</b> (${escHtml(getSchoolShortName(t.schoolId))}) ออกจากระบบใช่หรือไม่ครับ?</div>`,
      confirmText: 'ยืนยันลบบัญชี',
      danger: true,
      onConfirm: async () => {
        const res = await callGas('apiDeleteTeacher', {
          authToken: STATE.authToken || '',
          adminId: STATE.currentTeacher.teacherId,
          targetTeacherId: teacherId
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'ลบบัญชีไม่สำเร็จ', 'error');
          return false;
        }
        showToast('ลบบัญชีครูเรียบร้อยแล้วครับ', 'success');
        refreshSuperAdminDashboard();
      }
    });
  }

  async function approveTeacher(targetTeacherId, newStatus) {
    const res = await callGas('apiApproveOrUpdateTeacher', {
      authToken: STATE.authToken || '',
      adminId: STATE.currentTeacher.teacherId,
      targetTeacherId,
      newStatus
    });
    if (res && res.ok) {
      showToast('อนุมัติสิทธิ์บัญชีครูเรียบร้อยแล้ว! ครูสามารถเข้าใช้งานได้ทันทีครับ', 'success');
      refreshSuperAdminDashboard();
    } else if (res && res.error) {
      showToast(res.error, 'error');
    }
  }

  async function approveAllPendingTeachers() {
    const res = await callGas('apiApproveAllPendingTeachers', {
      authToken: STATE.authToken || '',
      adminId: STATE.currentTeacher.teacherId
    });
    if (!res || !res.ok) { showToast((res && res.error) || 'อนุมัติไม่สำเร็จ', 'error'); return; }
    showToast(`อนุมัติบัญชีครูที่รอทั้งหมด ${res.approvedCount} คนเรียบร้อยแล้วครับ!`, 'success');
    refreshSuperAdminDashboard();
  }

  async function connectDriveFolders() {
    const rootFolderId = document.getElementById('adminDriveFolderInput').value;
    const res = await callGas('apiConnectAndSetupDriveFolders', {
      authToken: STATE.authToken || '',
      adminId: STATE.currentTeacher.teacherId,
      rootFolderId
    });
    if (!res || !res.ok) { showToast((res && res.error) || 'เชื่อม Drive ไม่สำเร็จ', 'error'); return; }
    showToast(`เชื่อมต่อโฟลเดอร์ "${res.rootFolderName}" และสร้างโฟลเดอร์ย่อย 4 วิชาเรียบร้อย!`, 'success');
    document.getElementById('driveSubfoldersStatus').innerHTML =
      `✓ เชื่อมต่อ <b>${escHtml(res.rootFolderName)}</b> สำเร็จ พร้อมโฟลเดอร์ย่อยครบทั้ง 4 วิชา!`;
  }

  function reviewSubmissionStatus(submissionId, reviewStatus) {
    const sub = (STATE.adminData && STATE.adminData.submissions || []).find(s => s.submissionId === submissionId);
    const isRevision = reviewStatus === 'ส่งแก้';
    const isIocWait = reviewStatus === 'รอกรรมการตรวจ IOC';
    const modalTitle = isRevision
      ? 'ส่งแก้ไขต้นฉบับ (.docx)'
      : (isIocWait ? 'ส่งต่อเข้าสู่ขั้นตอน "รอกรรมการตรวจ IOC"' : 'อนุมัติต้นฉบับ "ผ่านพร้อมรวมเล่ม"');
    const modalBody = isRevision
      ? `
          <div class="space-y-2 text-xs">
            <label class="font-bold block">ข้อเสนอแนะสำหรับคณะกรรมการนำไปปรับปรุง</label>
            <textarea rows="3" data-field="adminComment" placeholder="ระบุจุดที่ควรแก้ไข เช่น ฟอนต์ ข้อสอบ หรือเลขตัวชี้วัด..." class="gw-input text-xs"></textarea>
          </div>
        `
      : (isIocWait
          ? `
            <div class="space-y-2 text-xs">
              <div class="leading-relaxed">ยืนยันปรับสถานะข้อสอบชุดนี้เป็น <b>"รอกรรมการตรวจ IOC"</b> เพื่อให้คณะกรรมการรายวิชาร่วมให้คะแนนความสอดคล้อง (+1 / 0 / -1) ที่เมนู <b>ตรวจประเมิน IOC</b> ก่อนอนุมัติรวมเล่มใช่หรือไม่ครับ?</div>
              <input type="text" data-field="adminComment" value="ส่งต่อคณะกรรมการประจำวิชาตรวจประเมินค่า IOC (+1 / 0 / -1)" class="gw-input !py-1.5 text-xs">
            </div>
          `
          : `
            <div class="space-y-2 text-xs">
              <div class="leading-relaxed">ยืนยันปรับสถานะเอกสารชุดนี้เป็น <b>"ผ่านพร้อมรวมเล่ม"</b> เพื่อให้ครูผู้สอน ป.6 ทั้ง 8 โรงเรียนนำไปสอนได้ทันทีใช่หรือไม่ครับ?</div>
              <input type="text" data-field="adminComment" value="ตรวจผ่านเรียบร้อย พร้อมนำมารวมเล่ม" class="gw-input !py-1.5 text-xs">
            </div>
          `);
    const confirmLabel = isRevision ? 'ยืนยันส่งกลับแก้ไข' : (isIocWait ? 'ยืนยันส่งตรวจ IOC' : 'อนุมัติผ่านพร้อมรวมเล่ม');

    openCustomModal({
      title: modalTitle,
      subtitle: sub ? `${sub.fileName} (${sub.teacherName})` : submissionId,
      bodyHtml: modalBody,
      confirmText: confirmLabel,
      danger: isRevision,
      onConfirm: async (modal) => {
        const comment = modal.querySelector('[data-field="adminComment"]').value.trim();
        if (isRevision && !comment) {
          showToast('กรุณาระบุข้อเสนอแนะสิ่งที่ต้องการให้แก้ไขก่อนกดยืนยันครับ', 'error');
          return false;
        }
        const res = await callGas('apiReviewSubmission', {
          authToken: STATE.authToken || '',
          adminId: STATE.currentTeacher.teacherId,
          submissionId,
          reviewStatus,
          adminComment: comment || (isIocWait ? 'รอกรรมการตรวจประเมิน IOC' : 'ตรวจผ่านเรียบร้อย พร้อมนำมารวมเล่ม')
        });
        if (!res || !res.ok) {
          showToast((res && res.error) || 'บันทึกผลไม่สำเร็จ', 'error');
          return false;
        }
        showToast('บันทึกผลการตรวจต้นฉบับเรียบร้อยแล้วครับ', 'success');
        refreshSuperAdminDashboard();
      }
    });
  }

  function renderAdminKeyEditor() {
    if (!STATE.adminData) return;
    const round = document.getElementById('adminKeyRound').value;
    const subCode = document.getElementById('adminKeySubject').value;
    const items = (STATE.adminData.examKeys || [])
      .filter(k => k.round === round && k.subjectCode === subCode)
      .sort((a, b) => Number(a.itemNo) - Number(b.itemNo));

    document.getElementById('adminKeyEditorGrid').innerHTML = items.map(it => {
      if (subCode === '61' && Number(it.itemNo) === 21 && it.itemType === 'ORDER') {
        const parts = String(it.correctKey || '').split('|');
        const p1 = parts[0] || '';
        const p2 = parts[1] || '';
        return `
          <div class="gw-subcard !p-2.5 text-xs col-span-2 sm:col-span-2">
            <div class="font-bold">ข้อ 21 (ORDER แยก 21.1 และ 21.2)</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-1">
              <div>
                <label class="text-[10px] font-bold opacity-80">21.1 (10 คำ • 2 คะแนน)</label>
                <input type="text" id="admKey_21_1" value="${escHtml(p1)}" placeholder="1-2-3-4-5-6-7-8-9-10" class="gw-input mt-0.5 !py-1 !px-2 text-xs font-bold gw-tabular">
              </div>
              <div>
                <label class="text-[10px] font-bold opacity-80">21.2 (13 คำ • 3 คะแนน)</label>
                <input type="text" id="admKey_21_2" value="${escHtml(p2)}" placeholder="1-2-3-4-5-6-7-8-9-10-11-12-13" class="gw-input mt-0.5 !py-1 !px-2 text-xs font-bold gw-tabular">
              </div>
            </div>
          </div>
        `;
      }
      const placeholder = it.itemType === 'NUMERIC' && subCode === '64'
        ? '0-999'
        : (it.itemType === 'COMPLEX_MC' ? 'ใช่|ไม่ใช่|ใช่' : '');
      return `
        <div class="gw-subcard !p-2.5 text-xs">
          <div class="font-bold">ข้อ ${escHtml(it.itemNo)} (${escHtml(it.itemType)})</div>
          <input type="text" id="admKey_${escHtml(it.itemNo)}" data-itemtype="${escHtml(it.itemType)}" value="${escHtml(it.correctKey)}" placeholder="${escHtml(placeholder)}"
            class="gw-input mt-1 !py-1 !px-2 font-bold gw-tabular">
        </div>
      `;
    }).join('');
  }

  async function importAnswerKeysFromTeacherDocx() {
    const roundEl = document.getElementById('adminKeyRound');
    const subEl = document.getElementById('adminKeySubject');
    const round = roundEl ? roundEl.value : 'PRE';
    const subjectCode = subEl ? subEl.value : '61';
    const btn = document.getElementById('btnImportKeysFromTeacherDocx');
    if (btn) btn.disabled = true;
    try {
      if (typeof JSZip === 'undefined') {
        showToast('ไลบรารี JSZip ยังไม่พร้อมทำงาน กรุณารีเฟรชหน้าเว็บ', 'error');
        return;
      }
      const res = await callGas('apiGetApprovedDocsForMerge', {
        authToken: STATE.authToken || '',
        teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
        subjectCode,
        docCategory: 'PREPOST_EXAM',
        targetAudience: 'TEACHER',
        examRound: round,
        includeDraftForKeyImport: true
      });
      if (!res || !res.ok) {
        showToast((res && res.error) || 'ดึงไฟล์ฉบับครูไม่สำเร็จ', 'error');
        return;
      }
      const teacherDocs = (res.docs || []).filter(d => d.base64Data || d.base64);
      if (!teacherDocs.length) {
        showToast('ยังไม่มีไฟล์ข้อสอบฉบับครู (TEACHER) ในรอบและรายวิชานี้ครับ', 'error');
        return;
      }

      const mergedKeys = {};
      const allWarnings = [];
      for (const doc of teacherDocs) {
        const binStr = atob(doc.base64Data || doc.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const zip = await JSZip.loadAsync(bytes);
        const docXml = zip.file('word/document.xml') ? await zip.file('word/document.xml').async('string') : '';
        const extRes = extractAnswerKeysFromTeacherDocxXml(docXml, subjectCode);
        Object.keys(extRes.keys || {}).forEach(kNo => {
          mergedKeys[kNo] = extRes.keys[kNo];
        });
        if (extRes.warnings && extRes.warnings.length) {
          allWarnings.push(...extRes.warnings);
        }
      }

      let filledCount = 0;
      Object.keys(mergedKeys).forEach(kNo => {
        const val = mergedKeys[kNo];
        if (subjectCode === '61' && Number(kNo) === 21) {
          const el1 = document.getElementById('admKey_21_1');
          const el2 = document.getElementById('admKey_21_2');
          const parts = String(val || '').split('|');
          if (el1) {
            el1.value = parts[0] || '';
            el1.style.borderColor = 'var(--gw-accent)';
          }
          if (el2) {
            el2.value = parts[1] || '';
            el2.style.borderColor = 'var(--gw-accent)';
          }
          if (el1 || el2) filledCount++;
        } else {
          const el = document.getElementById('admKey_' + kNo);
          if (el) {
            el.value = val;
            el.style.borderColor = 'var(--gw-accent)';
            filledCount++;
          }
        }
      });

      if (filledCount === 0) {
        showToast('ไม่พบบรรทัด "เฉลย ข้อ ..." ที่อ่านค่าได้ในไฟล์ฉบับครู (แนะนำตรวจสอบรูปแบบตามแม่แบบ สทศ.)', 'error');
      } else {
        showToast(`ดึงเฉลยจากไฟล์ฉบับครูสำเร็จ ${filledCount} ข้อ (จาก ${teacherDocs.length} ไฟล์) กรุณาตรวจทานแล้วกด "บันทึกเฉลยชุดนี้"`, 'success');
      }
    } catch (err) {
      showToast('ดึงเฉลยจากไฟล์ Word ไม่สำเร็จ: ' + err.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function saveAdminExamKeys() {
    if (!STATE.adminData) return;
    const round = document.getElementById('adminKeyRound').value;
    const subjectCode = document.getElementById('adminKeySubject').value;
    const items = (STATE.adminData.examKeys || []).filter(k => k.round === round && k.subjectCode === subjectCode);
    const keysMap = {};
    const errors = [];

    items.forEach(it => {
      if (subjectCode === '61' && Number(it.itemNo) === 21 && it.itemType === 'ORDER') {
        const el1 = document.getElementById('admKey_21_1');
        const el2 = document.getElementById('admKey_21_2');
        if (!el1 && !el2) return;
        const v1 = el1 ? el1.value.trim() : '';
        const v2 = el2 ? el2.value.trim() : '';
        if (el1) el1.style.borderColor = '';
        if (el2) el2.style.borderColor = '';
        let combined = '';
        if (v1 && v2) combined = `${v1}|${v2}`;
        else if (v1 || v2) combined = v1 || v2;
        if (combined) {
          const chk = validateExamKeyByType(it.itemType, combined, subjectCode);
          if (!chk.ok) {
            errors.push(`ข้อ 21 (${chk.reason})`);
            if (el1) el1.style.borderColor = 'var(--gw-danger-ink)';
            if (el2) el2.style.borderColor = 'var(--gw-danger-ink)';
          } else {
            keysMap[it.itemNo] = chk.normalized;
            return;
          }
        }
        keysMap[it.itemNo] = combined;
        return;
      }

      const el = document.getElementById('admKey_' + it.itemNo);
      if (!el) return;
      const val = el.value.trim();
      el.style.borderColor = '';
      if (val) {
        const chk = validateExamKeyByType(it.itemType, val, subjectCode);
        if (!chk.ok) {
          errors.push(`ข้อ ${it.itemNo} (${chk.reason})`);
          el.style.borderColor = 'var(--gw-danger-ink)';
        } else {
          keysMap[it.itemNo] = chk.normalized;
          return;
        }
      }
      keysMap[it.itemNo] = val;
    });

    if (errors.length) {
      showToast('รูปแบบเฉลยไม่ถูกต้อง: ' + errors.slice(0, 3).join(', '), 'error');
      return;
    }

    const res = await callGas('apiSaveExamAnswerKeys', {
      authToken: STATE.authToken || '',
      adminId: STATE.currentTeacher.teacherId,
      round,
      subjectCode,
      keysMap
    });
    if (!res || !res.ok) { showToast((res && res.error) || 'บันทึกเฉลยไม่สำเร็จ', 'error'); return; }
    const regradeNote = res.regradedCount > 0 ? ` และคำนวณคะแนนนักเรียนใหม่ ${res.regradedCount} รายการ` : '';
    showToast(`บันทึกเฉลยสำเร็จ ${res.updatedCount} ข้อ${regradeNote}`, 'success');
    refreshSuperAdminDashboard();
  }

  /* ============================================================================
     TIER-1 RETROSPECTIVE & UPLOAD EXAM + SOLUTION AUDITOR UI CONTROLLERS
     ============================================================================ */
  function renderExamAuditItemsListHtml_(items = [], compact = false) {
    if (!items || !items.length) {
      return '<div class="p-3 text-center opacity-70">ไม่มีรายการข้อสอบในหมวดตัวกรองนี้ครับ</div>';
    }
    return items.map((it) => {
      let badgeCls = 'gw-badge-success';
      let badgeTxt = '✓ ผ่านครบถ้วน';
      let borderStyle = 'border-color: rgba(16,185,129,0.35);';
      if (it.status === 'ERROR') {
        badgeCls = 'gw-badge-danger';
        badgeTxt = '✗ ต้องแก้ไขด่วน';
        borderStyle = 'border-color: rgba(225,29,72,0.55); background: rgba(254,242,242,0.55);';
      } else if (it.status === 'WARN') {
        badgeCls = 'gw-badge-warn';
        badgeTxt = '⚠ มีข้อสังเกต';
        borderStyle = 'border-color: rgba(245,158,11,0.45); background: rgba(255,251,235,0.5);';
      } else if (it.status === 'MISSING') {
        badgeCls = 'gw-badge-warn';
        badgeTxt = '⏳ รอส่งไฟล์';
        borderStyle = 'border-color: var(--gw-line); opacity: 0.85;';
      }

      const indTag = it.indicatorCode ? ` • <span class="opacity-80">${escHtml(it.indicatorCode)}</span>` : '';
      const authorTag = it.authorLabel ? ` • <span class="opacity-80">ผู้จัดทำ: ${escHtml(it.authorLabel)}</span>` : '';
      const keyTag = it.effectiveKey ? `<span class="px-2 py-0.5 rounded font-bold border" style="background: var(--gw-input-bg); border-color: var(--gw-line);">เฉลย: ${escHtml(it.effectiveKey)}</span>` : '';

      return `
        <div class="rounded-xl border p-2.5 space-y-1 text-xs" style="${borderStyle}">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="font-bold">ข้อที่ ${escHtml(it.itemNo)} <span class="opacity-75">(${escHtml(it.itemType)})</span>${indTag}${!compact ? authorTag : ''}</div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${keyTag}
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}">${badgeTxt}</span>
            </div>
          </div>
          ${it.stemPreview ? `<div class="text-[11px] opacity-85">โจทย์: ${escHtml(it.stemPreview)}</div>` : ''}
          ${(it.errors || []).map(e => `<div class="font-bold text-rose-700">🚨 ${escHtml(e)}</div>`).join('')}
          ${(it.warnings || []).map(w => `<div class="text-amber-800">⚠️ ${escHtml(w)}</div>`).join('')}
          ${(!compact || it.status === 'PASS') ? (it.verifiedNotes || []).map(v => `<div class="text-emerald-700 text-[11px]">✅ ${escHtml(v)}</div>`).join('') : ''}
        </div>
      `;
    }).join('');
  }

  function renderExamAuditReportHtml_(auditRes, titleLabel, boxId, activeFilter = 'ISSUES_FIRST') {
    if (!STATE.examAuditCacheByBox) STATE.examAuditCacheByBox = {};
    STATE.examAuditCacheByBox[boxId] = { auditRes, titleLabel, activeFilter };

    const allItems = auditRes.items || [];
    const issueItems = allItems.filter(i => i.status === 'ERROR' || i.status === 'WARN');
    const presentItems = allItems.filter(i => i.status !== 'MISSING');
    const passItems = allItems.filter(i => i.status === 'PASS');

    let shownItems = allItems;
    let effFilter = activeFilter;
    if (effFilter === 'ISSUES_FIRST') {
      effFilter = issueItems.length > 0 ? 'ISSUES' : 'ALL';
    }
    if (effFilter === 'ISSUES') shownItems = issueItems;
    else if (effFilter === 'PRESENT') shownItems = presentItems;
    else if (effFilter === 'PASS') shownItems = passItems;

    const filterBtns = [
      { id: 'ALL', lbl: `ครบผัง สทศ. (${allItems.length})` },
      { id: 'ISSUES', lbl: `เฉพาะข้อที่พบปัญหา/ข้อสังเกต (${issueItems.length})` },
      { id: 'PASS', lbl: `ผ่านสมบูรณ์ (${passItems.length})` }
    ].map(f => {
      const isAct = effFilter === f.id;
      return `<button type="button" onclick="filterExamAuditReportView('${escHtml(boxId)}', '${f.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${isAct ? 'gw-btn-primary !py-1 !px-2.5' : 'gw-btn-soft !py-1 !px-2.5'}">${escHtml(f.lbl)}</button>`;
    }).join('');

    const headerBannerCls = auditRes.errorCount > 0
      ? 'gw-alert-danger'
      : (auditRes.warnCount > 0 ? 'gw-alert-warn' : 'gw-alert-success');

    return `
      <div class="${headerBannerCls} rounded-2xl border-2 p-3.5 space-y-3 text-xs">
        <div class="flex flex-wrap items-start justify-between gap-2 pb-2 border-b" style="border-color: var(--gw-line);">
          <div>
            <div class="text-sm font-bold">🔍 รายงานรีเช็กความถูกต้องข้อสอบ • คำตอบเฉลย • วิธีคิด (${escHtml(titleLabel)})</div>
            <div class="text-[11px] opacity-85">ตรวจด้วยกฎเกณฑ์รูปแบบข้อสอบ สทศ. + เครื่องคิดเลขตรวจสมการในวิธีคิด + เทียบความตรงกัน 3 จุด (ตารางสรุป / เฉลยท้ายข้อ / ตัวเลือก)</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="printExamAuditReportA4('${escHtml(boxId)}')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold">
              🖨️ พิมพ์สรุปผลรีเช็ก (A4)
            </button>
            <button type="button" onclick="closeExamAuditReportBox('${escHtml(boxId)}')" class="gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold">
              ✕ ปิดหน้าต่างผลตรวจ
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="rounded-xl p-2 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
            <div class="text-[11px] opacity-75">ผ่านสมบูรณ์</div>
            <div class="text-base font-extrabold text-emerald-700 gw-tabular">${auditRes.passCount} / ${auditRes.totalItems}</div>
          </div>
          <div class="rounded-xl p-2 border" style="background: var(--gw-surface); border-color: rgba(225,29,72,0.4);">
            <div class="text-[11px] opacity-75">ผิดกติกา / คำนวณไม่ตรง</div>
            <div class="text-base font-extrabold text-rose-700 gw-tabular">${auditRes.errorCount} ข้อ</div>
          </div>
          <div class="rounded-xl p-2 border" style="background: var(--gw-surface); border-color: rgba(245,158,11,0.4);">
            <div class="text-[11px] opacity-75">ข้อสังเกต / ตารางไม่ตรง</div>
            <div class="text-base font-extrabold text-amber-700 gw-tabular">${auditRes.warnCount} ข้อ</div>
          </div>
          <div class="rounded-xl p-2 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
            <div class="text-[11px] opacity-75">รอส่งไฟล์ต้นฉบับ</div>
            <div class="text-base font-extrabold gw-tabular">${auditRes.missingCount} ข้อ</div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-[11px] opacity-80">กรองดูรายการ:</span>
          ${filterBtns}
        </div>

        <div class="space-y-2 max-h-[480px] overflow-y-auto pr-1" style="background: var(--gw-surface); border-radius: 0.75rem; padding: 0.65rem;">
          ${renderExamAuditItemsListHtml_(shownItems, false)}
        </div>
      </div>
    `;
  }

  function filterExamAuditReportView(boxId, filterMode) {
    const cached = STATE.examAuditCacheByBox && STATE.examAuditCacheByBox[boxId];
    const box = document.getElementById(boxId);
    if (!cached || !box) return;
    box.innerHTML = renderExamAuditReportHtml_(cached.auditRes, cached.titleLabel, boxId, filterMode);
    refreshIcons();
  }

  function closeExamAuditReportBox(boxId) {
    const box = document.getElementById(boxId);
    if (box) {
      box.classList.add('hidden');
      box.innerHTML = '';
    }
  }

  function printExamAuditReportA4(boxId) {
    const cached = STATE.examAuditCacheByBox && STATE.examAuditCacheByBox[boxId];
    if (!cached || !cached.auditRes) return;
    const r = cached.auditRes;
    const rowsHtml = (r.items || []).map(it => {
      const stTxt = it.status === 'ERROR' ? 'ต้องแก้ไขด่วน' : (it.status === 'WARN' ? 'มีข้อสังเกต' : (it.status === 'MISSING' ? 'รอส่งไฟล์' : 'ผ่านสมบูรณ์'));
      const stColor = it.status === 'ERROR' ? '#be123c' : (it.status === 'WARN' ? '#b45309' : (it.status === 'MISSING' ? '#6b7280' : '#047857'));
      const notes = []
        .concat((it.errors || []).map(e => `<div style="color:#be123c;font-weight:bold;">• [ต้องแก้] ${escHtml(e)}</div>`))
        .concat((it.warnings || []).map(w => `<div style="color:#b45309;">• [สังเกต] ${escHtml(w)}</div>`))
        .concat((it.verifiedNotes || []).map(v => `<div style="color:#047857;">• ${escHtml(v)}</div>`))
        .join('');
      return `
        <tr>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;font-weight:bold;">${escHtml(it.itemNo)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${escHtml(it.indicatorCode || '-')} (${escHtml(it.itemType)})<br><span style="font-size:13px;color:#475569;">${escHtml(it.authorLabel || '-')}</span></td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;font-weight:bold;">${escHtml(it.effectiveKey || '-')}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;font-weight:bold;color:${stColor};">${stTxt}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${notes || '-'}</td>
        </tr>
      `;
    }).join('');

    const auditBodyHtml = `
      <div style="text-align:center;font-size:19pt;font-weight:700;line-height:1.25;margin-bottom:4pt;">รายงานผลการรีเช็กความถูกต้องข้อสอบ คำตอบเฉลย และวิธีคิด</div>
      <div style="font-size:15pt;margin-bottom:8pt;color:#334155;"><b>ชุดข้อสอบ:</b> ${escHtml(cached.titleLabel)} | <b>สรุปผล:</b> ผ่านสมบูรณ์ ${r.passCount}/${r.totalItems} ข้อ • ต้องแก้ไขด่วน ${r.errorCount} ข้อ • ข้อสังเกต ${r.warnCount} ข้อ • รอส่งไฟล์ ${r.missingCount} ข้อ</div>
      <table>
        <thead><tr><th style="width:7%;">ข้อ</th><th style="width:20%;">ตัวชี้วัด / ผู้จัดทำ</th><th style="width:14%;">เฉลยที่ตรวจพบ</th><th style="width:13%;">สถานะ</th><th>รายละเอียดผลการตรวจสมการวิธีคิดและกติกา สทศ.</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
    print3xPopoutA4_(`รายงานรีเช็กข้อสอบและเฉลย — ${cached.titleLabel}`, auditBodyHtml, 'officialReport');
  }

  function triggerLocalExamAuditPicker(mode) {
    STATE.localExamAuditContext = String(mode || 'ADMIN').toUpperCase();
    const inpId = STATE.localExamAuditContext === 'COMM' ? 'commLocalExamAuditInput' : 'adminLocalExamAuditInput';
    const inp = document.getElementById(inpId);
    if (inp) inp.click();
  }

  async function handleLocalExamAuditFiles(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files.length) return;
    const files = Array.from(inputEl.files).filter(f => /\.docx$/i.test(f.name));
    inputEl.value = '';
    if (!files.length) {
      showToast('กรุณาเลือกไฟล์นามสกุล .docx เท่านั้นครับ', 'error');
      return;
    }

    const mode = STATE.localExamAuditContext || (inputEl.id === 'commLocalExamAuditInput' ? 'COMM' : 'ADMIN');
    const subjectCode = mode === 'COMM'
      ? ((document.getElementById('iocSubject') && document.getElementById('iocSubject').value) || '64')
      : ((document.getElementById('mergeSubjectCode') && document.getElementById('mergeSubjectCode').value) || '64');
    const roundRaw = mode === 'COMM'
      ? ((document.getElementById('iocRound') && document.getElementById('iocRound').value) || 'PRE')
      : ((document.getElementById('mergeExamRound') && document.getElementById('mergeExamRound').value) || 'PRE');
    const round = roundRaw === 'POST' ? 'POST' : 'PRE';
    const boxId = mode === 'COMM' ? 'commExamAuditReportBox' : 'adminExamAuditReportBox';
    const box = document.getElementById(boxId);

    if (box) {
      box.classList.remove('hidden');
      box.innerHTML = `<div class="gw-subcard text-xs font-bold">⏳ กำลังแตกไฟล์ .docx จากเครื่อง (${files.length} ไฟล์) และตรวจสมการวิธีคิดรายข้อ...</div>`;
    }

    try {
      const parts = [];
      let detectedSub = '';
      for (const f of files) {
        const ab = await f.arrayBuffer();
        const zip = await JSZip.loadAsync(ab);
        const docXml = zip.file('word/document.xml') ? await zip.file('word/document.xml').async('string') : '';
        if (!docXml) continue;
        const cls = classifyCommitteeDocxEdition(f.name, docXml, {
          docCategory: 'PREPOST_EXAM',
          targetAudience: 'TEACHER',
          examRound: round,
          subjectCode,
          blueprintRows: STATE.blueprint || []
        });
        if (!detectedSub && cls.detectedSubjectCode) detectedSub = cls.detectedSubjectCode;
        parts.push({
          fileName: f.name,
          teacherName: f.name.replace(/\.docx$/i, ''),
          targetAudience: cls.targetAudience || 'TEACHER',
          documentXml: docXml
        });
      }

      const effSub = detectedSub || subjectCode;
      const singleMode = files.length <= 2;
      const auditRes = auditExamAnswerKeyAndSolutions(parts, {
        subjectCode: effSub,
        examRound: round,
        singleFileMode: singleMode
      });
      const subLabel = SUBJECT_NAMES[effSub] || effSub;
      if (box) {
        box.innerHTML = renderExamAuditReportHtml_(
          auditRes,
          `${subLabel} • ตรวจจากไฟล์ในเครื่อง ${files.length} ไฟล์`,
          boxId,
          'ISSUES_FIRST'
        );
        box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      refreshIcons();
      showToast(`รีเช็กไฟล์จากเครื่องสำเร็จ (${auditRes.totalItems} ข้อ | ต้องแก้ ${auditRes.errorCount} | สังเกต ${auditRes.warnCount})`, auditRes.errorCount > 0 ? 'error' : 'success');
    } catch (err) {
      if (box) box.innerHTML = `<div class="gw-alert-danger rounded-xl border p-3 text-xs font-bold">ตรวจไฟล์ไม่สำเร็จ: ${escHtml(err.message || String(err))}</div>`;
    }
  }

  async function runSubjectExamKeyAndSolutionAudit(contextMode = 'ADMIN_MERGE') {
    const mode = String(contextMode || 'ADMIN_MERGE').toUpperCase();
    let subjectCode = '64';
    let round = 'PRE';
    let boxId = 'adminExamAuditReportBox';
    let btnId = 'btnAdminMergeExamAudit';

    if (mode === 'COMM') {
      subjectCode = (document.getElementById('iocSubject') && document.getElementById('iocSubject').value) || '64';
      round = (document.getElementById('iocRound') && document.getElementById('iocRound').value) || 'PRE';
      boxId = 'commExamAuditReportBox';
      btnId = 'btnCommRunExamAudit';
    } else if (mode === 'ADMIN_KEY') {
      subjectCode = (document.getElementById('adminKeySubject') && document.getElementById('adminKeySubject').value) || '64';
      round = (document.getElementById('adminKeyRound') && document.getElementById('adminKeyRound').value) || 'PRE';
      boxId = 'adminKeyExamAuditReportBox';
      btnId = 'btnAdminKeyExamAudit';
    } else {
      subjectCode = (document.getElementById('mergeSubjectCode') && document.getElementById('mergeSubjectCode').value) || '64';
      const rawR = (document.getElementById('mergeExamRound') && document.getElementById('mergeExamRound').value) || 'PRE';
      round = rawR === 'POST' ? 'POST' : 'PRE';
      boxId = 'adminExamAuditReportBox';
      btnId = 'btnAdminMergeExamAudit';
    }

    const box = document.getElementById(boxId);
    const subLabel = SUBJECT_NAMES[subjectCode] || subjectCode;

    return withButtonBusy(btnId, 'กำลังดึงไฟล์และรีเช็กวิธีคิด...', async () => {
      if (typeof JSZip === 'undefined') {
        showToast('ไลบรารี JSZip ยังไม่พร้อมทำงาน กรุณารีเฟรชหน้าเว็บครับ', 'error');
        return;
      }
      if (box) {
        box.classList.remove('hidden');
        box.innerHTML = `<div class="gw-subcard text-xs font-bold">⏳ กำลังดึงไฟล์ข้อสอบวิชา "${escHtml(subLabel)}" (รอบ ${escHtml(round)}) ทั้งฉบับครูและฉบับนักเรียนมาตรวจคำนวณวิธีคิดรายข้อ...</div>`;
        box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }

      try {
        const rawDocs = [];
        const seenSubmissionIds = new Set();
        const isSuperAdmin = Boolean(STATE.currentTeacher && String(STATE.currentTeacher.role || '').includes('SUPER_ADMIN'));

        if (isSuperAdmin || mode.startsWith('ADMIN')) {
          const [resT, resS] = await Promise.all([
            callGas('apiGetApprovedDocsForMerge', {
              authToken: STATE.authToken || '',
              teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
              subjectCode,
              docCategory: 'PREPOST_EXAM',
              targetAudience: 'TEACHER',
              examRound: round,
              includeDraftForKeyImport: true
            }),
            callGas('apiGetApprovedDocsForMerge', {
              authToken: STATE.authToken || '',
              teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
              subjectCode,
              docCategory: 'PREPOST_EXAM',
              targetAudience: 'STUDENT',
              examRound: round,
              includeDraftForKeyImport: true
            })
          ]);

          [(resT && resT.docs) || [], (resS && resS.docs) || []].forEach((arr) => {
            arr.forEach((d) => {
              const sid = d.submissionId || d.fileId || d.fileName;
              if (sid && !seenSubmissionIds.has(sid) && (d.base64Data || d.base64)) {
                seenSubmissionIds.add(sid);
                rawDocs.push(d);
              }
            });
          });

          // Also rescue any misclassified exam files sitting in TUTORING_STRAND
          const allSubs = (STATE.adminData && STATE.adminData.submissions) || [];
          const rescueIds = allSubs
            .filter(s => String(s.subjectCode) === String(subjectCode) && !seenSubmissionIds.has(s.submissionId))
            .filter(s => /ข้อสอบ|ฉบับที่\s*[12]|PRE|POST/i.test(String(s.fileName || '')))
            .map(s => s.submissionId)
            .filter(Boolean);
          if (rescueIds.length > 0) {
            const resRescue = await callGas('apiGetApprovedDocsForMerge', {
              authToken: STATE.authToken || '',
              teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
              subjectCode,
              docCategory: 'TUTORING_STRAND',
              targetAudience: 'ALL',
              selectedIds: rescueIds,
              includeDraftForKeyImport: true
            });
            ((resRescue && resRescue.docs) || []).forEach((d) => {
              const sid = d.submissionId || d.fileId || d.fileName;
              if (sid && !seenSubmissionIds.has(sid) && (d.base64Data || d.base64)) {
                seenSubmissionIds.add(sid);
                rawDocs.push(d);
              }
            });
          }
        } else {
          const iocRes = await callGas('apiGetExamDocsForIocPreview', {
            authToken: STATE.authToken || '',
            teacherId: STATE.currentTeacher && STATE.currentTeacher.teacherId,
            round,
            subjectCode
          });
          if (!iocRes || !iocRes.ok) {
            throw new Error((iocRes && iocRes.error) || 'ดึงไฟล์ข้อสอบจากระบบไม่สำเร็จ');
          }
          ((iocRes && iocRes.docs) || []).forEach((d) => {
            if (d.base64Data || d.base64) rawDocs.push(d);
          });
        }

        if (!rawDocs.length) {
          if (box) {
            box.innerHTML = `<div class="gw-alert-warn rounded-xl border p-3 text-xs font-bold">ยังไม่มีไฟล์ข้อสอบคู่ขนาน (${escHtml(round)}) ของวิชา ${escHtml(subLabel)} ส่งเข้ามาในระบบครับ (หรือสามารถกดปุ่ม "เลือกไฟล์ .docx จากเครื่องมาตรวจเฉลย" ข้าง ๆ ได้ทันทีครับ)</div>`;
          }
          return;
        }

        const parts = [];
        for (const d of rawDocs) {
          const b64 = d.base64Data || d.base64 || '';
          if (!b64) continue;
          const binStr = atob(b64);
          const bytes = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
          const zip = await JSZip.loadAsync(bytes);
          const docXml = zip.file('word/document.xml') ? await zip.file('word/document.xml').async('string') : '';
          if (!docXml) continue;

          const cls = classifyCommitteeDocxEdition(d.fileName || '', docXml, {
            docCategory: d.docCategory || 'PREPOST_EXAM',
            targetAudience: d.targetAudience || 'TEACHER',
            examRound: d.examRound || round,
            subjectCode,
            blueprintRows: STATE.blueprint || []
          });
          if (cls.docCategory !== 'PREPOST_EXAM') continue;

          parts.push({
            fileName: d.fileName || '',
            schoolId: d.schoolId || '',
            teacherName: d.teacherName || 'คณะกรรมการ',
            authorLabel: `${d.teacherName || 'คณะกรรมการ'}${d.schoolId ? ' (' + getSchoolShortName(d.schoolId) + ')' : ''}`,
            targetAudience: cls.targetAudience || d.targetAudience || 'TEACHER',
            documentXml: docXml
          });
        }

        const auditRes = auditExamAnswerKeyAndSolutions(parts, {
          subjectCode,
          examRound: round,
          singleFileMode: false
        });

        if (box) {
          box.innerHTML = renderExamAuditReportHtml_(
            auditRes,
            `${subLabel} • รอบ ${round} (ตรวจจาก ${parts.length} ไฟล์ในระบบ)`,
            boxId,
            'ISSUES_FIRST'
          );
          box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        refreshIcons();

        if (auditRes.errorCount > 0) {
          showToast(`พบจุดที่ต้องแก้ไขด่วน ${auditRes.errorCount} ข้อ และข้อสังเกต ${auditRes.warnCount} ข้อ ดูรายการด้านล่างครับ`, 'error');
        } else if (auditRes.warnCount > 0) {
          showToast(`ตรวจครบ ${auditRes.totalItems} ข้อ (ไม่พบสมการผิด • มีข้อสังเกต ${auditRes.warnCount} ข้อ)`, 'info');
        } else {
          showToast(`สุดยอด! รีเช็กข้อสอบและวิธีคิดวิชา${subLabel} ผ่านสมบูรณ์ครบ ${auditRes.passCount} ข้อ`, 'success');
        }
      } catch (err) {
        if (box) {
          box.innerHTML = `<div class="gw-alert-danger rounded-xl border p-3 text-xs font-bold">เกิดข้อผิดพลาดขณะรีเช็กข้อสอบ: ${escHtml(err.message || String(err))}</div>`;
        }
        showToast('รีเช็กข้อสอบไม่สำเร็จ: ' + (err.message || String(err)), 'error');
      }
    });
  }

  /* ============================================================================
     IN-APP SUBMITTED DOCUMENT (.DOCX / GOOGLE DRIVE) PREVIEW STUDIO
     ============================================================================ */
  function extractBalancedXmlTags_(xml = '', tagName = 'w:tr') {
    const s = String(xml || '');
    const out = [];
    const escTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const openRe = new RegExp(`<${escTag}(?=[\\s>\\/])[^>]*>`, 'gi');
    const tokenRe = new RegExp(`<(?:(\\/))?${escTag}(?=[\\s>\\/])[^>]*>`, 'gi');
    let idx = 0;

    while (idx < s.length) {
      openRe.lastIndex = idx;
      const om = openRe.exec(s);
      if (!om) break;
      if (/\/\s*>$/.test(om[0])) {
        out.push(om[0]);
        idx = om.index + om[0].length;
        continue;
      }
      tokenRe.lastIndex = om.index;
      let depth = 0;
      let endPos = -1;
      let tm;
      while ((tm = tokenRe.exec(s)) !== null) {
        const isClosing = Boolean(tm[1]);
        const isSelfClosing = !isClosing && /\/\s*>$/.test(tm[0]);
        if (isSelfClosing) continue;
        depth += isClosing ? -1 : 1;
        if (depth === 0) {
          endPos = tm.index + tm[0].length;
          break;
        }
      }
      if (endPos === -1) break;
      out.push(s.slice(om.index, endPos));
      idx = endPos;
    }
    return out;
  }

  function decodeXmlEntitiesSimple_(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }

  function renderOmmlMathHtml_(mathXml = '') {
    let s = String(mathXml || '');
    // Render fractions inside-out
    const renderChildrenText = (frag) => {
      let cur = String(frag || '');
      let guard = 0;
      while (/<m:(?:f|sSup|sSub|rad)\b/i.test(cur) && guard++ < 8) {
        cur = cur.replace(/<m:f\b[^>]*>(?:(?!<m:f\b)[\s\S])*?<\/m:f>/gi, (fXml) => {
          const numM = /<m:num\b[^>]*>([\s\S]*?)<\/m:num>/i.exec(fXml);
          const denM = /<m:den\b[^>]*>([\s\S]*?)<\/m:den>/i.exec(fXml);
          const nHtml = numM ? renderChildrenText(numM[1]) : '';
          const dHtml = denM ? renderChildrenText(denM[1]) : '';
          return `<!--FRAC_START-->${nHtml}<!--FRAC_MID-->${dHtml}<!--FRAC_END-->`;
        });
        cur = cur.replace(/<m:sSup\b[^>]*>(?:(?!<m:sSup\b)[\s\S])*?<\/m:sSup>/gi, (sXml) => {
          const eM = /<m:e\b[^>]*>([\s\S]*?)<\/m:e>/i.exec(sXml);
          const supM = /<m:sup\b[^>]*>([\s\S]*?)<\/m:sup>/i.exec(sXml);
          return `${eM ? renderChildrenText(eM[1]) : ''}<!--SUP_S-->${supM ? renderChildrenText(supM[1]) : ''}<!--SUP_E-->`;
        });
        cur = cur.replace(/<m:sSub\b[^>]*>(?:(?!<m:sSub\b)[\s\S])*?<\/m:sSub>/gi, (sXml) => {
          const eM = /<m:e\b[^>]*>([\s\S]*?)<\/m:e>/i.exec(sXml);
          const subM = /<m:sub\b[^>]*>([\s\S]*?)<\/m:sub>/i.exec(sXml);
          return `${eM ? renderChildrenText(eM[1]) : ''}<!--SUB_S-->${subM ? renderChildrenText(subM[1]) : ''}<!--SUB_E-->`;
        });
        cur = cur.replace(/<m:rad\b[^>]*>(?:(?!<m:rad\b)[\s\S])*?<\/m:rad>/gi, (rXml) => {
          const eM = /<m:e\b[^>]*>([\s\S]*?)<\/m:e>/i.exec(rXml);
          return `√(${eM ? renderChildrenText(eM[1]) : ''})`;
        });
      }

      const parts = cur.split(/(<!--FRAC_START-->|<!--FRAC_MID-->|<!--FRAC_END-->|<!--SUP_S-->|<!--SUP_E-->|<!--SUB_S-->|<!--SUB_E-->)/);
      return parts.map((p) => {
        if (p === '<!--FRAC_START-->') return '<span class="docx-math-frac"><span class="num">';
        if (p === '<!--FRAC_MID-->') return '</span><span class="den">';
        if (p === '<!--FRAC_END-->') return '</span></span>';
        if (p === '<!--SUP_S-->') return '<sup>';
        if (p === '<!--SUP_E-->') return '</sup>';
        if (p === '<!--SUB_S-->') return '<sub>';
        if (p === '<!--SUB_E-->') return '</sub>';
        let txt = '';
        const tRe = /<(?:m:t|w:t)(?:\s[^>]*)?>([\s\S]*?)<\/(?:m:t|w:t)>/gi;
        let tm;
        while ((tm = tRe.exec(p)) !== null) {
          txt += decodeXmlEntitiesSimple_(tm[1]);
        }
        if (!txt && !/</.test(p)) txt = p;
        return escHtml(txt);
      }).join('');
    };

    const innerHtml = renderChildrenText(s);
    return `<span class="inline-block font-semibold px-0.5">${innerHtml}</span>`;
  }

  function renderRunXmlHtml_(runXml = '', rIdLookup = {}) {
    let out = '';
    const rPrM = /<w:rPr\b[^>]*>([\s\S]*?)<\/w:rPr>/i.exec(runXml);
    const rPr = rPrM ? rPrM[1] : '';

    const styles = [];
    const isBold = /<w:b(?:\s*\/>|\s+w:val\s*=\s*"(?!0|false)[^"]*"\s*\/>)/i.test(rPr);
    const isItalic = /<w:i(?:\s*\/>|\s+w:val\s*=\s*"(?!0|false)[^"]*"\s*\/>)/i.test(rPr);
    const isUnderline = /<w:u\b[^>]*\bw:val\s*=\s*"(?!none)[^"]+"/i.test(rPr);
    if (isBold) styles.push('font-weight:700');
    if (isItalic) styles.push('font-style:italic');
    if (isUnderline) styles.push('text-decoration:underline');

    const colorM = /<w:color\b[^>]*\bw:val\s*=\s*"([0-9A-Fa-f]{6})"/i.exec(rPr);
    if (colorM && colorM[1].toUpperCase() !== '000000') {
      styles.push(`color:#${colorM[1].toUpperCase()}`);
    }
    const hlM = /<w:highlight\b[^>]*\bw:val\s*=\s*"([a-zA-Z]+)"/i.exec(rPr);
    if (hlM && hlM[1].toLowerCase() !== 'none') {
      const hlPalette = {
        yellow: '#fef08a',
        green: '#bbf7d0',
        cyan: '#a5f3fc',
        magenta: '#fbcfe8',
        red: '#fecaca',
        lightgray: '#e2e8f0'
      };
      const bg = hlPalette[hlM[1].toLowerCase()] || '#fef9c3';
      styles.push(`background-color:${bg};padding:0 2px;border-radius:3px`);
    }
    const szM = /<w:sz\b[^>]*\bw:val\s*=\s*"(\d+)"/i.exec(rPr);
    if (szM && Number(szM[1]) >= 36) {
      styles.push('font-size:1.14em');
    }

    const vertM = /<w:vertAlign\b[^>]*\bw:val\s*=\s*"(superscript|subscript)"/i.exec(rPr);
    const imgs = extractImagesFromBlockXml_(runXml, rIdLookup);
    const imgHtml = imgs.map(u =>
      `<img src="${u}" alt="" class="max-w-full h-auto rounded-lg my-2 mx-auto border block" style="max-height:440px;border-color:#cbd5e1;">`
    ).join('');

    const runBody = runXml.replace(/<w:rPr\b[^>]*>[\s\S]*?<\/w:rPr>/gi, '');
    const partRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>|<w:cr\b[^>]*\/>/gi;
    let pm;
    let textHtml = '';
    while ((pm = partRe.exec(runBody)) !== null) {
      if (pm[1] !== undefined) {
        textHtml += escHtml(decodeXmlEntitiesSimple_(pm[1]));
      } else if (/^<w:tab\b/i.test(pm[0])) {
        textHtml += '&emsp;';
      } else {
        textHtml += '<br>';
      }
    }

    if (textHtml) {
      if (vertM) {
        textHtml = vertM[1].toLowerCase() === 'superscript' ? `<sup>${textHtml}</sup>` : `<sub>${textHtml}</sub>`;
      }
      if (styles.length) {
        textHtml = `<span style="${styles.join(';')}">${textHtml}</span>`;
      }
    }

    out = textHtml + imgHtml;
    return out;
  }

  function renderParagraphXmlHtml_(pXml = '', rIdLookup = {}, listState = null) {
    const pPrM = /<w:pPr\b[^>]*>([\s\S]*?)<\/w:pPr>/i.exec(pXml);
    const pPr = pPrM ? pPrM[1] : '';
    const inner = pXml
      .replace(/^<w:p\b[^>]*>/i, '')
      .replace(/<\/w:p>\s*$/i, '')
      .replace(/<w:pPr\b[^>]*>[\s\S]*?<\/w:pPr>/gi, '')
      .replace(/<\/?(?:w:ins|w:smartTag|w:sdt|w:sdtContent|w:bookmarkStart|w:bookmarkEnd|w:proofErr)\b[^>]*>/gi, '');

    const jcM = /<w:jc\b[^>]*\bw:val\s*=\s*"(center|right|both|left|thaiDistribute)"/i.exec(pPr);
    let alignCss = 'text-align:left;';
    if (jcM) {
      const aVal = jcM[1].toLowerCase();
      if (aVal === 'center') alignCss = 'text-align:center;';
      else if (aVal === 'right') alignCss = 'text-align:right;';
    }

    let shdCss = '';
    const pShdM = /<w:shd\b[^>]*\bw:fill\s*=\s*"([0-9A-Fa-f]{6})"/i.exec(pPr);
    if (pShdM && pShdM[1].toUpperCase() !== 'FFFFFF') {
      shdCss = `background-color:#${pShdM[1].toUpperCase()};padding:5px 9px;border-radius:6px;`;
    }

    let listPrefix = '';
    const numPrM = /<w:numPr\b[^>]*>([\s\S]*?)<\/w:numPr>/i.exec(pPr);
    const plainCheck = normalizeThaiDigits(extractPlainTextFromDocxXml(pXml)).trim();
    if (numPrM && listState) {
      const ilvlM = /<w:ilvl\b[^>]*\bw:val\s*=\s*"(\d+)"/i.exec(numPrM[1]);
      const numIdM = /<w:numId\b[^>]*\bw:val\s*=\s*"(\d+)"/i.exec(numPrM[1]);
      const numId = numIdM ? numIdM[1] : '1';
      if (numId !== '0') {
        const key = `${numId}:${ilvlM ? ilvlM[1] : '0'}`;
        if (listState.lastKey !== key && /^ข้อ\s*\d+/.test(listState.prevPlain || '')) {
          listState.counters[key] = 0;
        }
        listState.counters[key] = (listState.counters[key] || 0) + 1;
        listState.lastKey = key;
        const indentPx = (ilvlM ? Number(ilvlM[1]) : 0) * 18 + 14;
        listPrefix = `<span style="font-weight:700;margin-left:${indentPx}px;">${listState.counters[key]}. </span>`;
      }
    } else if (listState && /^ข้อ\s*\d+/.test(plainCheck)) {
      listState.counters = {};
      listState.lastKey = '';
    }
    if (listState) listState.prevPlain = plainCheck;

    // Walk top-level math / hyperlink / run tokens sequentially
    let contentHtml = '';
    const tokenRe = /<(m:oMathPara|m:oMath|w:hyperlink|w:r)(?=[\s>\/])[^>]*>/gi;
    let cursor = 0;
    while (cursor < inner.length) {
      tokenRe.lastIndex = cursor;
      const m = tokenRe.exec(inner);
      if (!m) break;
      const tag = m[1];
      const tagLow = tag.toLowerCase();
      if (/\/\s*>$/.test(m[0])) {
        cursor = m.index + m[0].length;
        continue;
      }
      const closeRe = new RegExp(`<(?:(\\/))?${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s>\\/])[^>]*>`, 'gi');
      closeRe.lastIndex = m.index;
      let depth = 0;
      let endIdx = -1;
      let cm;
      while ((cm = closeRe.exec(inner)) !== null) {
        const isCl = Boolean(cm[1]);
        const isSc = !isCl && /\/\s*>$/.test(cm[0]);
        if (isSc) continue;
        depth += isCl ? -1 : 1;
        if (depth === 0) {
          endIdx = cm.index + cm[0].length;
          break;
        }
      }
      if (endIdx === -1) break;
      const chunk = inner.slice(m.index, endIdx);
      cursor = endIdx;

      if (tagLow === 'm:omathpara' || tagLow === 'm:omath') {
        contentHtml += renderOmmlMathHtml_(chunk);
      } else if (tagLow === 'w:hyperlink') {
        const subRuns = extractBalancedXmlTags_(chunk, 'w:r');
        const linkInner = subRuns.map(r => renderRunXmlHtml_(r, rIdLookup)).join('');
        contentHtml += `<span class="underline" style="color:#0369a1;">${linkInner}</span>`;
      } else {
        contentHtml += renderRunXmlHtml_(chunk, rIdLookup);
      }
    }

    if (!contentHtml.trim()) {
      return '<div style="height:0.55em;"></div>';
    }
    return `<p style="margin:3px 0;${alignCss}${shdCss}">${listPrefix}${contentHtml}</p>`;
  }

  function renderTableXmlHtml_(tblXml = '', rIdLookup = {}) {
    const rows = extractBalancedXmlTags_(tblXml, 'w:tr');
    if (!rows.length) return '';
    const rowsHtml = rows.map((trXml, rIdx) => {
      const cells = extractBalancedXmlTags_(trXml, 'w:tc');
      const cellsHtml = cells.map((tcXml) => {
        const tcPrM = /<w:tcPr\b[^>]*>([\s\S]*?)<\/w:tcPr>/i.exec(tcXml);
        const tcPr = tcPrM ? tcPrM[1] : '';
        const spanM = /<w:gridSpan\b[^>]*\bw:val\s*=\s*"(\d+)"/i.exec(tcPr);
        const colspanAttr = spanM && Number(spanM[1]) > 1 ? ` colspan="${Number(spanM[1])}"` : '';
        const shdM = /<w:shd\b[^>]*\bw:fill\s*=\s*"([0-9A-Fa-f]{6})"/i.exec(tcPr);
        let bgStyle = '';
        if (shdM && shdM[1].toUpperCase() !== 'FFFFFF') {
          bgStyle = `background-color:#${shdM[1].toUpperCase()};`;
        } else if (rIdx === 0 && /<w:tblHeader\b/i.test(trXml)) {
          bgStyle = 'background-color:#f1f5f9;font-weight:700;';
        }

        const tcInner = tcXml
          .replace(/^<w:tc\b[^>]*>/i, '')
          .replace(/<\/w:tc>\s*$/i, '')
          .replace(/<w:tcPr\b[^>]*>[\s\S]*?<\/w:tcPr>/i, '');
        const innerBlocks = extractWordTopLevelBlocks_(tcInner);
        const cellBodyHtml = innerBlocks.map((b) => {
          if (b.tag === 'w:tbl') return renderTableXmlHtml_(b.xml, rIdLookup);
          return renderParagraphXmlHtml_(b.xml, rIdLookup, { counters: {}, lastKey: '', prevPlain: '' });
        }).join('');
        return `<td${colspanAttr} style="${bgStyle}">${cellBodyHtml || '&nbsp;'}</td>`;
      }).join('');
      return `<tr>${cellsHtml}</tr>`;
    }).join('');
    return `<div class="overflow-x-auto my-2"><table><tbody>${rowsHtml}</tbody></table></div>`;
  }

  function renderDocxXmlToRichHtml_(documentXml = '', relsXml = '', mediaMap = {}) {
    if (!documentXml) return '<div class="p-6 text-center opacity-70">ไม่พบเนื้อหาเอกสารในไฟล์ .docx นี้</div>';
    const rIdLookup = buildRelsImageLookup_(relsXml || '', mediaMap || {});
    const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i.exec(String(documentXml));
    const bodyXml = convertFloatingAnchorsToInline_(bodyMatch ? bodyMatch[1] : String(documentXml));
    const blocks = extractWordTopLevelBlocks_(bodyXml);
    const listState = { counters: {}, lastKey: '', prevPlain: '' };
    return blocks.map((blk) => {
      if (blk.tag === 'w:tbl') {
        return renderTableXmlHtml_(blk.xml, rIdLookup);
      }
      return renderParagraphXmlHtml_(blk.xml, rIdLookup, listState);
    }).join('');
  }

  function findSubmissionObjectsById_(submissionId) {
    const idStr = String(submissionId || '').trim();
    const adminList = (STATE.adminData && STATE.adminData.submissions) || [];
    const cachedList = STATE.cachedSubmissions || [];
    const rawSub = adminList.find(s => String(s.submissionId || '').trim() === idStr) ||
      cachedList.find(s => String(s.submissionId || '').trim() === idStr) ||
      null;
    const normSub = rawSub ? normalizeSubMetaClient_(rawSub) : null;
    return { rawSub, normSub };
  }

  function cacheDocxDocsArray_(docs = []) {
    if (!STATE.docxPreviewB64Cache) STATE.docxPreviewB64Cache = {};
    (docs || []).forEach((d) => {
      const b64 = d && (d.base64Data || d.base64);
      if (!b64) return;
      if (d.submissionId) STATE.docxPreviewB64Cache[String(d.submissionId).trim()] = b64;
      if (d.fileName) STATE.docxPreviewB64Cache['FN:' + String(d.fileName).trim()] = b64;
    });
  }

  async function safePreviewGasCall_(action, payload, timeoutMs = 22000) {
    let timerId = null;
    try {
      const timeoutPromise = new Promise((_, reject) => {
        timerId = setTimeout(() => reject(new Error('หมดเวลารอการเชื่อมต่อจาก Google Apps Script')), timeoutMs);
      });
      return await Promise.race([callGas(action, payload), timeoutPromise]);
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    } finally {
      if (timerId) clearTimeout(timerId);
    }
  }

  async function fetchSubmissionBase64ForPreview_(submissionId) {
    if (!STATE.docxPreviewB64Cache) STATE.docxPreviewB64Cache = {};
    const idStr = String(submissionId || '').trim();
    const { rawSub, normSub } = findSubmissionObjectsById_(idStr);
    if (STATE.docxPreviewB64Cache[idStr]) {
      return { ok: true, base64Data: STATE.docxPreviewB64Cache[idStr] };
    }
    if (rawSub && rawSub.fileName && STATE.docxPreviewB64Cache['FN:' + String(rawSub.fileName).trim()]) {
      return { ok: true, base64Data: STATE.docxPreviewB64Cache['FN:' + String(rawSub.fileName).trim()] };
    }

    // Tier A: Dedicated Single-File RPC (works once GAS Code.gs is updated)
    if (STATE.gasSupportsSinglePreviewRpc !== false) {
      const resA = await safePreviewGasCall_('apiGetSubmissionDocxPreview', {
        authToken: STATE.authToken || '',
        submissionId: idStr
      }, 15000);
      if (resA && resA.ok && resA.base64Data) {
        STATE.docxPreviewB64Cache[idStr] = resA.base64Data;
        return { ok: true, base64Data: resA.base64Data };
      }
      if (resA && resA.tooLargeForRpc) {
        return { ok: false, tooLarge: true, reason: 'ไฟล์มีขนาดใหญ่เกิน 18 MB สำหรับพรีวิวผ่านเครือข่ายโดยตรง' };
      }
      if (resA && /Unsupported API action|Unknown action/i.test(String(resA.error || ''))) {
        STATE.gasSupportsSinglePreviewRpc = false;
      }
    }

    if (!rawSub || !normSub) {
      return { ok: false, reason: 'ไม่พบข้อมูลรายการไฟล์ในหน่วยความจำ' };
    }

    const isSuperAdmin = Boolean(STATE.currentTeacher && String(STATE.currentTeacher.role || '').includes('SUPER_ADMIN'));
    const rawCat = String(rawSub.docCategory || normSub.docCategory || 'TUTORING_STRAND').toUpperCase();
    const rawAud = String(rawSub.targetAudience || normSub.targetAudience || 'STUDENT').toUpperCase();

    // Tier B1: Fast single-file RPC for TUTORING_STRAND on current live GAS
    if (rawCat === 'TUTORING_STRAND' || normSub.docCategory === 'TUTORING_STRAND') {
      const resTut = await safePreviewGasCall_('apiGetTutoringDocsForPracticeSync', {
        authToken: STATE.authToken || '',
        subjectCode: rawSub.subjectCode,
        submissionIds: [idStr]
      }, 20000);
      if (resTut && resTut.ok && Array.isArray(resTut.docs)) {
        cacheDocxDocsArray_(resTut.docs);
        if (STATE.docxPreviewB64Cache[idStr]) {
          return { ok: true, base64Data: STATE.docxPreviewB64Cache[idStr] };
        }
      }
    }

    // Tier B2: Live-Backend-Compatible Admin Merge Fallback (scoped round first, then ALL)
    if (isSuperAdmin) {
      const pairs = [{ docCategory: rawCat, targetAudience: rawAud }];
      if (normSub.docCategory !== rawCat || normSub.targetAudience !== rawAud) {
        pairs.push({ docCategory: normSub.docCategory, targetAudience: normSub.targetAudience });
      }
      for (const pair of pairs) {
        const scopedRound = (pair.docCategory === 'PREPOST_EXAM' && normSub.examRound) ? normSub.examRound : 'ALL';
        const roundsToTry = scopedRound !== 'ALL' ? [scopedRound, 'ALL'] : ['ALL'];
        for (const rVal of roundsToTry) {
          const resMerge = await safePreviewGasCall_('apiGetApprovedDocsForMerge', {
            authToken: STATE.authToken || '',
            teacherId: STATE.currentTeacher.teacherId,
            subjectCode: rawSub.subjectCode,
            docCategory: pair.docCategory,
            targetAudience: pair.targetAudience,
            examRound: rVal,
            includeDraftForKeyImport: true
          }, 25000);
          if (resMerge && resMerge.ok && Array.isArray(resMerge.docs)) {
            cacheDocxDocsArray_(resMerge.docs);
            if (STATE.docxPreviewB64Cache[idStr]) {
              return { ok: true, base64Data: STATE.docxPreviewB64Cache[idStr] };
            }
          }
        }
      }
    }

    // Tier B3: Exam IOC Preview Fallback
    if (rawCat === 'PREPOST_EXAM' || normSub.docCategory === 'PREPOST_EXAM') {
      const roundKey = normSub.examRound === 'POST' ? 'POST' : 'PRE';
      const resIoc = await safePreviewGasCall_('apiGetExamDocsForIocPreview', {
        authToken: STATE.authToken || '',
        round: roundKey,
        subjectCode: rawSub.subjectCode
      }, 22000);
      if (resIoc && resIoc.ok && Array.isArray(resIoc.docs)) {
        cacheDocxDocsArray_(resIoc.docs);
        if (STATE.docxPreviewB64Cache[idStr]) {
          return { ok: true, base64Data: STATE.docxPreviewB64Cache[idStr] };
        }
        if (rawSub.fileName && STATE.docxPreviewB64Cache['FN:' + String(rawSub.fileName).trim()]) {
          return { ok: true, base64Data: STATE.docxPreviewB64Cache['FN:' + String(rawSub.fileName).trim()] };
        }
      }
    }

    return { ok: false, reason: 'ไฟล์นี้อาจมีขนาดเกิน 12 MB หรืออยู่ระหว่างส่งแก้ไข (กำลังเปิดมุมมอง Google Drive แทนให้ครับ)' };
  }

  function renderPreviewAuditSummaryBar_(documentXml, normSub) {
    const bar = document.getElementById('docxPreviewAuditBar');
    if (!bar) return;
    if (!documentXml || !normSub) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }

    if (normSub.docCategory === 'PREPOST_EXAM') {
      const res = auditExamAnswerKeyAndSolutions([{
        fileName: normSub.fileName,
        teacherName: normSub.teacherName || 'ครูผู้จัดทำ',
        schoolId: normSub.schoolId || '',
        targetAudience: normSub.targetAudience || 'TEACHER',
        documentXml
      }], {
        subjectCode: normSub.subjectCode || '61',
        examRound: normSub.examRound || 'PRE',
        singleFileMode: true
      });
      if (!res.totalItems) {
        bar.innerHTML = '<div class="font-bold text-amber-800">⚠️ ยังไม่พบข้อสอบที่พิมพ์ลงในข้อใด ๆ ของไฟล์นี้ (อาจเป็นแม่แบบว่างเปล่าหรือจัดรูปแบบข้อแตกต่าง)</div>';
        bar.className = 'px-4 py-2 border-b text-xs gw-alert-warn';
        bar.classList.remove('hidden');
        return;
      }
      const cls = res.errorCount > 0 ? 'gw-alert-danger' : (res.warnCount > 0 ? 'gw-alert-warn' : 'gw-alert-success');
      const issueLines = (res.items || []).filter(i => i.errors.length || i.warnings.length).map(it => {
        const msgs = it.errors.map(e => `🚨 ข้อ ${it.itemNo}: ${escHtml(e)}`).concat(it.warnings.map(w => `⚠️ ข้อ ${it.itemNo}: ${escHtml(w)}`));
        return msgs.join(' | ');
      }).join('<br>');
      bar.className = `px-4 py-2 border-b text-xs ${cls}`;
      bar.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 font-bold">
          <span>🧮 ผลรีเช็กอัตโนมัติ (ชั้นที่ 1): พบ ${res.totalItems} ข้อ • ✓ ผ่าน ${res.passCount} • ⚠ สังเกต ${res.warnCount} • 🚨 ต้องแก้ ${res.errorCount}</span>
        </div>
        ${issueLines ? `<div class="mt-1 text-[11px] leading-snug max-h-[84px] overflow-y-auto">${issueLines}</div>` : ''}
      `;
      bar.classList.remove('hidden');
      return;
    }

    if (normSub.docCategory === 'TUTORING_STRAND' && normSub.targetAudience === 'TEACHER') {
      const tutEq = auditTutoringDocxSolutions(documentXml);
      if (tutEq.mismatchedEquations.length > 0) {
        bar.className = 'px-4 py-2 border-b text-xs gw-alert-danger';
        bar.innerHTML = `🧮 <b>ตรวจสมการในวิธีคิดพบจุดไม่ตรง ${tutEq.mismatchedEquations.length} จุด:</b> ` +
          tutEq.mismatchedEquations.map(m => `${escHtml(m.expr)} (ได้ ${escHtml(m.expected)})`).join(', ');
        bar.classList.remove('hidden');
        return;
      }
      if (tutEq.checkedEquations.length > 0) {
        bar.className = 'px-4 py-2 border-b text-xs gw-alert-success';
        bar.innerHTML = `🧮 <b>ตรวจสมการในวิธีคิดผ่านถูกต้องครบทั้ง ${tutEq.checkedEquations.length} ขั้นตอน</b>`;
        bar.classList.remove('hidden');
        return;
      }
    }

    bar.classList.add('hidden');
    bar.innerHTML = '';
  }

  function renderPreviewAdminFooterHtml_(normSub) {
    const footer = document.getElementById('docxPreviewAdminFooter');
    if (!footer) return;
    const isSuperAdmin = Boolean(STATE.currentTeacher && String(STATE.currentTeacher.role || '').includes('SUPER_ADMIN'));
    if (!isSuperAdmin || !normSub || normSub.isLocalPending) {
      footer.classList.add('hidden');
      footer.innerHTML = '';
      return;
    }
    const isPrePostExam = normSub.docCategory === 'PREPOST_EXAM';
    const isPrePostKeyCandidate = normSub.docCategory === 'PREPOST_EXAM' && normSub.targetAudience === 'TEACHER';
    const sid = escHtml(normSub.submissionId);
    footer.classList.remove('hidden');
    footer.innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5 font-bold">
        <span>สถานะปัจจุบัน:</span>
        <span class="px-2 py-0.5 rounded-full ${isApprovedSubmissionStatus_(normSub.reviewStatus) ? 'gw-badge-success' : (normSub.reviewStatus === 'ส่งแก้' ? 'gw-badge-danger' : 'gw-badge-warn')}">${escHtml(normSub.reviewStatus || 'รอตรวจ')}</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" onclick="reviewSubmissionStatus('${sid}', 'ผ่านพร้อมรวมเล่ม')" class="gw-btn-primary !py-1.5 !px-3 text-xs">✓ ผ่านพร้อมรวมเล่ม</button>
        ${isPrePostExam ? `<button type="button" onclick="reviewSubmissionStatus('${sid}', 'รอกรรมการตรวจ IOC')" class="gw-btn-soft !py-1.5 !px-2.5 text-xs" style="color: var(--gw-accent);">ส่งตรวจ IOC</button>` : ''}
        <button type="button" onclick="reviewSubmissionStatus('${sid}', 'ส่งแก้')" class="gw-btn-soft !py-1.5 !px-3 text-xs" style="color: var(--gw-danger-ink);">ส่งแก้</button>
        ${isPrePostKeyCandidate ? `<button type="button" onclick="closeSubmissionPreviewModal(); jumpToAdminKeyEditor('${escHtml(normSub.subjectCode)}', '${escHtml(normSub.examRound || 'PRE')}')" class="gw-btn-soft !py-1.5 !px-2.5 text-xs">🔑 ผังเฉลย</button>` : ''}
        <button type="button" onclick="adminDeleteSubmission('${sid}')" class="gw-btn-soft !py-1.5 !px-2.5 text-[11px]" style="color: var(--gw-danger-ink);">ลบไฟล์ซ้ำ</button>
      </div>
    `;
  }

  function syncActivePreviewModalStatus_() {
    const modal = document.getElementById('docxPreviewModal');
    if (!modal || modal.classList.contains('hidden') || !STATE.activePreviewSubId) return;
    const { normSub } = findSubmissionObjectsById_(STATE.activePreviewSubId);
    if (!normSub) {
      closeSubmissionPreviewModal();
      return;
    }
    const metaEl = document.getElementById('docxPreviewMeta');
    if (metaEl) {
      const badgeCls = isApprovedSubmissionStatus_(normSub.reviewStatus) ? 'gw-badge-success' : (normSub.reviewStatus === 'ส่งแก้' ? 'gw-badge-danger' : 'gw-badge-warn');
      metaEl.innerHTML = `${formatSubmissionCardBadges_(normSub)} <span class="${badgeCls}">${escHtml(normSub.reviewStatus || 'รอตรวจ')}</span> <span>👤 ${escHtml(normSub.teacherName || '-')} (${escHtml(getSchoolShortName(normSub.schoolId))})</span>`;
    }
    renderPreviewAdminFooterHtml_(normSub);
  }

  async function openSubmissionPreviewModal(submissionId, sourceContext = 'ADMIN') {
    const modal = document.getElementById('docxPreviewModal');
    if (!modal) return;
    const idStr = String(submissionId || '').trim();
    const { normSub } = findSubmissionObjectsById_(idStr);
    if (!normSub) {
      showToast('ไม่พบข้อมูลไฟล์ที่ต้องการพรีวิวครับ', 'error');
      return;
    }

    // Build queue for Prev/Next stepping
    let queue = [idStr];
    if (sourceContext === 'ADMIN' && Array.isArray(STATE.adminFilteredSubmissionIds) && STATE.adminFilteredSubmissionIds.includes(idStr)) {
      queue = STATE.adminFilteredSubmissionIds.slice();
    } else if (sourceContext === 'COMMITTEE') {
      const myId = STATE.currentTeacher ? String(STATE.currentTeacher.teacherId || '').trim() : '';
      const mine = (STATE.cachedSubmissions || []).filter(s => String(s.teacherId || '').trim() === myId).map(s => String(s.submissionId));
      if (mine.includes(idStr)) queue = mine;
    } else if (sourceContext === 'MATERIAL') {
      const mats = (STATE.cachedSubmissions || []).filter(s => s.reviewStatus !== 'ส่งแก้').map(s => String(s.submissionId));
      if (mats.includes(idStr)) queue = mats;
    }

    STATE.previewQueueIds = queue;
    STATE.activePreviewSubId = idStr;
    STATE.activePreviewSubObj = normSub;
    STATE.activePreviewMode = STATE.docxPreviewMode || 'RICH';

    renderDocxPreviewHeaderAndLinks_(normSub);
    renderPreviewAdminFooterHtml_(normSub);
    modal.classList.remove('hidden');
    await loadAndRenderSubmissionPreviewBody_(normSub);
  }

  async function previewPendingSingleUploadDocx() {
    const p = STATE.pendingSingleUpload;
    const modal = document.getElementById('docxPreviewModal');
    if (!p || !modal) return;

    const synthSub = {
      submissionId: '__LOCAL_PENDING__',
      fileName: p.fileName || 'pending.docx',
      teacherName: (STATE.currentTeacher && STATE.currentTeacher.fullName) || 'ครูผู้จัดทำ',
      schoolId: (STATE.currentTeacher && STATE.currentTeacher.schoolId) || '',
      subjectCode: p.effectiveSubjectCode || '61',
      strandNo: p.effectiveStrandNo || '1',
      subStandard: p.effectiveSubStandard || 'ALL',
      docCategory: p.effectiveDocCategory || 'TUTORING_STRAND',
      targetAudience: p.effectiveEdition || 'STUDENT',
      examRound: p.effectiveExamRound || '',
      reviewStatus: 'ยังไม่ส่ง (พรีวิวก่อนส่ง)',
      driveFileUrl: '',
      pdfFileUrl: '',
      isLocalPending: true
    };
    STATE.previewQueueIds = ['__LOCAL_PENDING__'];
    STATE.activePreviewSubId = '__LOCAL_PENDING__';
    STATE.activePreviewSubObj = synthSub;
    STATE.activePreviewMode = 'RICH';

    renderDocxPreviewHeaderAndLinks_(synthSub);
    renderPreviewAdminFooterHtml_(synthSub);
    modal.classList.remove('hidden');

    const stage = document.getElementById('docxPreviewStage');
    if (stage) {
      stage.innerHTML = '<div class="docx-a4-sheet text-center py-12 font-bold">⏳ กำลังจัดหน้ากระดาษและดึงรูปภาพจากไฟล์ในเครื่อง...</div>';
    }
    try {
      const unpacked = p.fileBase64 ? await unpackDocxWithMediaInBrowser_(p.fileBase64) : { documentXml: p.documentXml || '', relsXml: '', mediaMap: {} };
      const html = renderDocxXmlToRichHtml_(unpacked.documentXml || p.documentXml, unpacked.relsXml || '', unpacked.mediaMap || {});
      STATE.activePreviewUnpacked = { subId: '__LOCAL_PENDING__', richHtml: html, docXml: unpacked.documentXml || p.documentXml };
      renderPreviewAuditSummaryBar_(unpacked.documentXml || p.documentXml, synthSub);
      paintDocxPreviewStage_(html);
    } catch (err) {
      if (stage) stage.innerHTML = `<div class="gw-alert-danger rounded-xl border p-4 text-xs font-bold">ไม่สามารถสร้างพรีวิวได้: ${escHtml(err.message || String(err))}</div>`;
    }
  }

  function renderDocxPreviewHeaderAndLinks_(normSub) {
    const titleEl = document.getElementById('docxPreviewTitle');
    const metaEl = document.getElementById('docxPreviewMeta');
    const counterEl = document.getElementById('docxPreviewCounter');
    const prevBtn = document.getElementById('btnDocxPrev');
    const nextBtn = document.getElementById('btnDocxNext');
    const dlLink = document.getElementById('docxPreviewDownloadLink');
    const pdfLink = document.getElementById('docxPreviewPdfLink');

    if (titleEl) titleEl.textContent = normSub.fileName || 'พรีวิวไฟล์';
    if (metaEl) {
      const badgeCls = isApprovedSubmissionStatus_(normSub.reviewStatus) ? 'gw-badge-success' : (normSub.reviewStatus === 'ส่งแก้' ? 'gw-badge-danger' : 'gw-badge-warn');
      metaEl.innerHTML = `${formatSubmissionCardBadges_(normSub)} <span class="${badgeCls}">${escHtml(normSub.reviewStatus || 'รอตรวจ')}</span> <span>👤 ${escHtml(normSub.teacherName || '-')} (${escHtml(getSchoolShortName(normSub.schoolId))})</span>`;
    }

    const q = STATE.previewQueueIds || [normSub.submissionId];
    const idx = Math.max(0, q.indexOf(normSub.submissionId));
    if (counterEl) counterEl.textContent = `${idx + 1}/${q.length}`;
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) nextBtn.disabled = idx >= q.length - 1;

    if (dlLink) {
      if (normSub.driveFileUrl) {
        dlLink.href = normSub.driveFileUrl;
        dlLink.classList.remove('hidden');
      } else {
        dlLink.classList.add('hidden');
      }
    }
    if (pdfLink) {
      if (normSub.pdfFileUrl) {
        pdfLink.href = normSub.pdfFileUrl;
        pdfLink.classList.remove('hidden');
      } else {
        pdfLink.classList.add('hidden');
      }
    }
  }

  function paintDocxPreviewStage_(richHtml) {
    const stage = document.getElementById('docxPreviewStage');
    if (!stage) return;
    const zoom = Number(STATE.docxPreviewZoomPx || 19);
    stage.innerHTML = `<div class="docx-a4-sheet" style="--docx-zoom-size:${zoom}px;">${richHtml}</div>`;
    stage.scrollTop = 0;
  }

  function paintDriveEmbedPreviewStage_(normSub, noticeMsg = '') {
    const stage = document.getElementById('docxPreviewStage');
    if (!stage) return;
    const embedUrl = toDriveEmbedPreviewUrl_(normSub.pdfFileUrl || normSub.driveFileUrl);
    if (!embedUrl) {
      stage.innerHTML = '<div class="docx-a4-sheet text-center py-10 font-bold">ไม่มีลิงก์ Google Drive หรือ PDF สำหรับไฟล์นี้ครับ</div>';
      return;
    }
    stage.innerHTML = `
      ${noticeMsg ? `<div class="max-w-[794px] mx-auto mb-2.5 gw-alert-warn rounded-xl border p-2.5 text-xs font-bold">${escHtml(noticeMsg)}</div>` : ''}
      <div class="max-w-[900px] mx-auto rounded-xl overflow-hidden border bg-white shadow" style="height: 100%; min-height: 540px; border-color: var(--gw-line);">
        <iframe src="${escHtml(embedUrl)}" title="พรีวิวจาก Google Drive" class="w-full h-full border-0" allow="autoplay"></iframe>
      </div>
    `;
  }

  async function loadAndRenderSubmissionPreviewBody_(normSub) {
    const stage = document.getElementById('docxPreviewStage');
    const modeRichBtn = document.getElementById('btnDocxModeRich');
    const modeDriveBtn = document.getElementById('btnDocxModeDrive');
    const mode = STATE.activePreviewMode || 'RICH';

    if (modeRichBtn) modeRichBtn.className = (mode === 'RICH' ? 'gw-btn-primary' : 'gw-btn-soft') + ' !py-1 !px-2.5 text-[11px] font-bold';
    if (modeDriveBtn) modeDriveBtn.className = (mode === 'DRIVE' ? 'gw-btn-primary' : 'gw-btn-soft') + ' !py-1 !px-2.5 text-[11px] font-bold';

    if (mode === 'DRIVE') {
      paintDriveEmbedPreviewStage_(normSub);
      return;
    }

    if (STATE.activePreviewUnpacked && STATE.activePreviewUnpacked.subId === normSub.submissionId) {
      renderPreviewAuditSummaryBar_(STATE.activePreviewUnpacked.docXml, normSub);
      paintDocxPreviewStage_(STATE.activePreviewUnpacked.richHtml);
      return;
    }

    if (stage) {
      stage.innerHTML = `<div class="docx-a4-sheet text-center py-14 space-y-2"><div class="text-base font-bold">⏳ กำลังเปิดอ่านไฟล์ "${escHtml(normSub.fileName)}" จากระบบ...</div><div class="text-xs opacity-70">กำลังจัดหน้ากระดาษ A4 รูปภาพ ตาราง และรันเครื่องคิดเลขตรวจวิธีคิดอัตโนมัติ</div></div>`;
    }

    try {
      const res = await fetchSubmissionBase64ForPreview_(normSub.submissionId);
      if (STATE.activePreviewSubId !== normSub.submissionId) return; // User already stepped or closed

      if (!res || !res.ok || !res.base64Data) {
        const bar = document.getElementById('docxPreviewAuditBar');
        if (bar) { bar.classList.add('hidden'); bar.innerHTML = ''; }
        if (normSub.pdfFileUrl || normSub.driveFileUrl) {
          STATE.activePreviewMode = 'DRIVE';
          if (modeRichBtn) modeRichBtn.className = 'gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold';
          if (modeDriveBtn) modeDriveBtn.className = 'gw-btn-primary !py-1 !px-2.5 text-[11px] font-bold';
          paintDriveEmbedPreviewStage_(normSub, (res && res.reason) || '');
        } else if (stage) {
          stage.innerHTML = `<div class="gw-alert-danger max-w-[794px] mx-auto rounded-xl border p-4 text-xs font-bold">${escHtml((res && res.reason) || 'ไม่สามารถโหลดไฟล์เพื่อพรีวิวได้')}</div>`;
        }
        return;
      }

      const unpacked = await unpackDocxWithMediaInBrowser_(res.base64Data);
      if (STATE.activePreviewSubId !== normSub.submissionId) return;
      const richHtml = renderDocxXmlToRichHtml_(unpacked.documentXml, unpacked.relsXml, unpacked.mediaMap);
      STATE.activePreviewUnpacked = { subId: normSub.submissionId, richHtml, docXml: unpacked.documentXml };
      renderPreviewAuditSummaryBar_(unpacked.documentXml, normSub);
      paintDocxPreviewStage_(richHtml);
    } catch (err) {
      if (STATE.activePreviewSubId !== normSub.submissionId) return;
      const bar = document.getElementById('docxPreviewAuditBar');
      if (bar) { bar.classList.add('hidden'); bar.innerHTML = ''; }
      if (normSub.pdfFileUrl || normSub.driveFileUrl) {
        STATE.activePreviewMode = 'DRIVE';
        if (modeRichBtn) modeRichBtn.className = 'gw-btn-soft !py-1 !px-2.5 text-[11px] font-bold';
        if (modeDriveBtn) modeDriveBtn.className = 'gw-btn-primary !py-1 !px-2.5 text-[11px] font-bold';
        paintDriveEmbedPreviewStage_(normSub, 'ไม่สามารถแปลงหน้ากระดาษอัตโนมัติได้ (' + (err && err.message ? err.message : String(err)) + ') — เปิดมุมมอง Google Drive แทนให้ครับ');
      } else if (stage) {
        stage.innerHTML = `<div class="gw-alert-danger max-w-[794px] mx-auto rounded-xl border p-4 text-xs font-bold">ไม่สามารถพรีวิวไฟล์ได้: ${escHtml(err && err.message ? err.message : String(err))}</div>`;
      }
    }
  }

  function setDocxPreviewMode(mode) {
    STATE.activePreviewMode = mode === 'DRIVE' ? 'DRIVE' : 'RICH';
    STATE.docxPreviewMode = STATE.activePreviewMode;
    if (STATE.activePreviewSubObj) {
      loadAndRenderSubmissionPreviewBody_(STATE.activePreviewSubObj);
    }
  }

  function setDocxPreviewZoom(px) {
    STATE.docxPreviewZoomPx = Number(px) || 19;
    const sheet = document.querySelector('#docxPreviewStage .docx-a4-sheet');
    if (sheet) {
      sheet.style.setProperty('--docx-zoom-size', `${STATE.docxPreviewZoomPx}px`);
    }
  }

  function stepDocxPreviewQueue(delta) {
    const q = STATE.previewQueueIds || [];
    const idx = q.indexOf(STATE.activePreviewSubId);
    const nextIdx = idx + Number(delta || 0);
    if (nextIdx < 0 || nextIdx >= q.length) return;
    const nextId = q[nextIdx];
    const { normSub } = findSubmissionObjectsById_(nextId);
    if (!normSub) return;
    STATE.activePreviewSubId = nextId;
    STATE.activePreviewSubObj = normSub;
    STATE.activePreviewMode = STATE.docxPreviewMode || 'RICH';
    renderDocxPreviewHeaderAndLinks_(normSub);
    renderPreviewAdminFooterHtml_(normSub);
    loadAndRenderSubmissionPreviewBody_(normSub);
  }

  function closeSubmissionPreviewModal() {
    const modal = document.getElementById('docxPreviewModal');
    if (modal) modal.classList.add('hidden');
    STATE.activePreviewSubId = '';
    STATE.activePreviewSubObj = null;
    STATE.activePreviewUnpacked = null;
    STATE.docxPreviewMode = 'RICH';
    STATE.activePreviewMode = 'RICH';
    const stage = document.getElementById('docxPreviewStage');
    if (stage) stage.innerHTML = '';
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const prevModal = document.getElementById('docxPreviewModal');
        const customModal = document.getElementById('customActionModal');
        const customHidden = !customModal || customModal.classList.contains('hidden');
        if (prevModal && !prevModal.classList.contains('hidden') && customHidden) {
          closeSubmissionPreviewModal();
        }
      }
    });
  }

  /* ============================================================================
     WHOLE-BOOK BLUEPRINT COVERAGE & COMPLETION TRACKER (% PROGRESS PER SUBJECT)
     ============================================================================ */
  function extractAllIndicatorsWithSlugs_(text = '') {
    const norm = normalizeThaiDigits(String(text || ''));
    const re = /([ทควต])[\s_\-]*(\d+)[\.\-](\d+)[\s_\-]*ป[\.\-_\s]*(\d+)[\/\-_](\d+)/gi;
    const seen = new Set();
    const out = [];
    let m;
    while ((m = re.exec(norm)) !== null) {
      const canonical = `${m[1]} ${m[2]}.${m[3]} ป.${m[4]}/${m[5]}`;
      const nk = normIndCodeKey_(canonical);
      if (nk && !seen.has(nk)) {
        seen.add(nk);
        out.push(canonical);
      }
    }
    return out;
  }

  function parseExplicitExamItemNosFromScope_(scopeStr = '', maxItemNo = 40) {
    const stripped = normalizeThaiDigits(String(scopeStr || '')).replace(/\([^)]*\)/g, ' ');
    const blockRe = /ข้อ(?:ที่)?\s*(\d{1,2}(?:\s*(?:[-–—]|ถึง|,|และ)\s*(?:ข้อ(?:ที่)?\s*)?\d{1,2})*)/gi;
    const nums = new Set();
    let m;
    while ((m = blockRe.exec(stripped)) !== null) {
      const segs = m[1].split(/\s*(?:,|และ)\s*/);
      segs.forEach((seg) => {
        const cleanSeg = seg.replace(/ข้อ(?:ที่)?\s*/gi, '').trim();
        const rngM = /^(\d{1,2})\s*(?:[-–—]|ถึง)\s*(\d{1,2})$/.exec(cleanSeg);
        if (rngM) {
          const a = Math.min(Number(rngM[1]), Number(rngM[2]));
          const b = Math.max(Number(rngM[1]), Number(rngM[2]));
          for (let k = a; k <= b; k++) {
            if (k >= 1 && k <= maxItemNo) nums.add(k);
          }
        } else {
          const singleM = /^(\d{1,2})$/.exec(cleanSeg);
          if (singleM) {
            const k = Number(singleM[1]);
            if (k >= 1 && k <= maxItemNo) nums.add(k);
          }
        }
      });
    }
    return Array.from(nums).sort((a, b) => a - b);
  }

  function resolveTutoringCoveredNormKeysForSub_(sub, bpList = [], bpByNorm = new Map(), deepTutMap = null) {
    if (deepTutMap && deepTutMap[sub.submissionId]) {
      const dc = deepTutMap[sub.submissionId];
      return { normKeys: dc.normKeys || [], isWholeStrand: false, isBlank: Boolean(dc.isBlank), deepVerified: true };
    }

    const subStd = normalizeThaiDigits(String(sub.subStandard || '')).trim();
    const isGenericScope = !subStd || /^(?:ALL|ครบทั้งสาระ|ครบทั้งรายวิชา)$/i.test(subStd);

    if (!isGenericScope) {
      const fromSubStd = extractAllIndicatorsWithSlugs_(subStd)
        .map(ic => normIndCodeKey_(ic))
        .filter(nk => bpByNorm.has(nk));
      if (fromSubStd.length > 0) {
        return { normKeys: Array.from(new Set(fromSubStd)), isWholeStrand: false, isBlank: false, deepVerified: false };
      }

      const stdPrefixM = /^([ทควต]\s*\d+\.\d+)$/i.exec(subStd);
      if (stdPrefixM) {
        const stdNorm = stdPrefixM[1].replace(/\s+/g, '').toUpperCase();
        const stdMatches = bpList
          .filter(b => normalizeThaiDigits(String(b.standardCode || b.indicatorCode || '')).replace(/\s+/g, '').toUpperCase().startsWith(stdNorm))
          .map(b => b.normKey);
        if (stdMatches.length > 0) {
          return { normKeys: stdMatches, isWholeStrand: false, isBlank: false, deepVerified: false };
        }
      }
    }

    const fromFn = extractAllIndicatorsWithSlugs_(sub.fileName || '')
      .map(ic => normIndCodeKey_(ic))
      .filter(nk => bpByNorm.has(nk));
    if (fromFn.length > 0) {
      return { normKeys: Array.from(new Set(fromFn)), isWholeStrand: false, isBlank: false, deepVerified: false };
    }

    if (String(sub.strandNo || '') === 'ทั้งวิชา') {
      return { normKeys: bpList.map(b => b.normKey), isWholeStrand: true, isBlank: false, deepVerified: false };
    }
    const strandMatches = bpList.filter(b => String(b.strandNo) === String(sub.strandNo)).map(b => b.normKey);
    return { normKeys: strandMatches, isWholeStrand: true, isBlank: false, deepVerified: false };
  }

  function resolveExamCoveredItemNosForSub_(sub, bpExamItems = [], deepExamMap = null) {
    if (deepExamMap && deepExamMap[sub.submissionId]) {
      const dc = deepExamMap[sub.submissionId];
      return { itemNos: dc.itemNos || [], isWholeStrand: false, isBlank: Boolean(dc.isBlank), deepVerified: true };
    }

    const maxNo = bpExamItems.length || 40;
    const subStd = normalizeThaiDigits(String(sub.subStandard || '')).trim();
    const isGenericScope = !subStd || /^(?:ALL|ครบทั้งสาระ|ครบทั้งรายวิชา)$/i.test(subStd);

    if (!isGenericScope) {
      const explicitNos = parseExplicitExamItemNosFromScope_(subStd, maxNo);
      if (explicitNos.length > 0) {
        return { itemNos: explicitNos, isWholeStrand: false, isBlank: false, deepVerified: false };
      }

      const indNormSet = new Set(extractAllIndicatorsWithSlugs_(subStd).map(ic => normIndCodeKey_(ic)));
      if (indNormSet.size > 0) {
        const matched = bpExamItems
          .filter(it => indNormSet.has(normIndCodeKey_(it.indicatorCode)))
          .map(it => Number(it.itemNo));
        if (matched.length > 0) {
          return { itemNos: matched, isWholeStrand: false, isBlank: false, deepVerified: false };
        }
      }

      const stdPrefixM = /^([ทควต]\s*\d+\.\d+)$/i.exec(subStd);
      if (stdPrefixM) {
        const stdNorm = stdPrefixM[1].replace(/\s+/g, '').toUpperCase();
        const matched = bpExamItems
          .filter(it => normalizeThaiDigits(String(it.indicatorCode || '')).replace(/\s+/g, '').toUpperCase().startsWith(stdNorm))
          .map(it => Number(it.itemNo));
        if (matched.length > 0) {
          return { itemNos: matched, isWholeStrand: false, isBlank: false, deepVerified: false };
        }
      }
    }

    // Extract explicit item numbers from filename (e.g. _ข้อ21_2569.docx) ONLY on generic/ALL scope
    const fnNos = parseExplicitExamItemNosFromScope_(sub.fileName || '', maxNo);
    if (fnNos.length > 0) {
      return { itemNos: fnNos, isWholeStrand: false, isBlank: false, deepVerified: false };
    }
    const fnIndNormSet = new Set(extractAllIndicatorsWithSlugs_(sub.fileName || '').map(ic => normIndCodeKey_(ic)));
    if (fnIndNormSet.size > 0) {
      const matched = bpExamItems
        .filter(it => fnIndNormSet.has(normIndCodeKey_(it.indicatorCode)))
        .map(it => Number(it.itemNo));
      if (matched.length > 0) {
        return { itemNos: matched, isWholeStrand: false, isBlank: false, deepVerified: false };
      }
    }

    if (String(sub.strandNo || '') === 'ทั้งวิชา') {
      return { itemNos: bpExamItems.map(it => Number(it.itemNo)), isWholeStrand: true, isBlank: false, deepVerified: false };
    }
    const strandNos = bpExamItems
      .filter(it => String(it.strandNo) === String(sub.strandNo))
      .map(it => Number(it.itemNo));
    return { itemNos: strandNos, isWholeStrand: true, isBlank: false, deepVerified: false };
  }

  function sortCoverageHits_(hits = []) {
    return hits.slice().sort((a, b) => {
      if (Boolean(a.isWholeStrand) !== Boolean(b.isWholeStrand)) return a.isWholeStrand ? 1 : -1;
      const aOk = isApprovedSubmissionStatus_(a.sub.reviewStatus) ? 0 : 1;
      const bOk = isApprovedSubmissionStatus_(b.sub.reviewStatus) ? 0 : 1;
      if (aOk !== bOk) return aOk - bOk;
      return String(b.sub.submittedAt || '').localeCompare(String(a.sub.submittedAt || ''));
    });
  }

  function computeSubjectBookCoverage_(subjectCode = '61', examRound = 'PRE') {
    const subCode = String(subjectCode || '61');
    const round = String(examRound || 'PRE').toUpperCase() === 'POST' ? 'POST' : 'PRE';
    const rawAll = ((STATE.adminData && STATE.adminData.submissions) || STATE.cachedSubmissions || []).map(normalizeSubMetaClient_);
    const subs = rawAll.filter(s => String(s.subjectCode) === subCode && s.docCategory !== 'MERGED_BOOK');

    const bpRows = (STATE.blueprint || []).filter(r => String(r.subjectCode) === subCode);
    const bpList = [];
    const bpByNorm = new Map();
    const seenBp = new Set();
    bpRows.forEach((r) => {
      const nk = normIndCodeKey_(r.indicatorCode);
      if (!nk || seenBp.has(nk)) return;
      seenBp.add(nk);
      const item = {
        strandNo: String(r.strandNo || '1'),
        strandName: String(r.strandName || ''),
        standardCode: String(r.standardCode || ''),
        indicatorCode: String(r.indicatorCode || '').trim(),
        indicatorDesc: String(r.indicatorDesc || '').trim(),
        normKey: nk
      };
      bpList.push(item);
      bpByNorm.set(nk, item);
    });

    const bpExamItems = (NIETS_2569_EXAM_ITEMS[subCode] || []).map(it => ({
      itemNo: Number(it.itemNo),
      strandNo: String(it.strandNo || '1'),
      indicatorCode: String(it.indicatorCode || '').trim(),
      itemType: String(it.itemType || 'MC4')
    }));

    const deepEntry = (STATE.deepCoverageCache && STATE.deepCoverageCache[subCode]) || null;
    const deepTutMap = deepEntry ? deepEntry.tutBySubId : null;
    const deepExamMap = deepEntry ? deepEntry.examBySubId : null;

    const tutStuMap = new Map();
    const tutTchMap = new Map();
    const tutStuRevMap = new Map();
    const tutTchRevMap = new Map();

    const examStuMap = new Map();
    const examTchMap = new Map();
    const examStuRevMap = new Map();
    const examTchRevMap = new Map();

    const pushMapHit = (m, key, hit) => {
      if (!m.has(key)) m.set(key, []);
      const arr = m.get(key);
      if (!arr.some(x => x.sub.submissionId === hit.sub.submissionId)) {
        arr.push(hit);
      }
    };

    subs.forEach((s) => {
      const isRev = s.reviewStatus === 'ส่งแก้';
      const isStu = s.targetAudience === 'STUDENT';
      if (s.docCategory === 'TUTORING_STRAND') {
        const res = resolveTutoringCoveredNormKeysForSub_(s, bpList, bpByNorm, deepTutMap);
        if (res.isBlank) return;
        const targetMap = isRev ? (isStu ? tutStuRevMap : tutTchRevMap) : (isStu ? tutStuMap : tutTchMap);
        res.normKeys.forEach((nk) => pushMapHit(targetMap, nk, { sub: s, isWholeStrand: res.isWholeStrand, deepVerified: res.deepVerified }));
      } else if (s.docCategory === 'PREPOST_EXAM') {
        if (s.examRound && s.examRound !== round && s.examRound !== 'PRE_POST') return;
        const res = resolveExamCoveredItemNosForSub_(s, bpExamItems, deepExamMap);
        if (res.isBlank) return;
        const targetMap = isRev ? (isStu ? examStuRevMap : examTchRevMap) : (isStu ? examStuMap : examTchMap);
        res.itemNos.forEach((no) => pushMapHit(targetMap, no, { sub: s, isWholeStrand: res.isWholeStrand, deepVerified: res.deepVerified }));
      }
    });

    let tutStuDone = 0;
    let tutTchDone = 0;
    let tutBothDone = 0;
    let approvedSlots = 0;
    const tutStuMissing = [];
    const tutTchMissing = [];

    const indicatorRows = bpList.map((bp) => {
      const stuHits = sortCoverageHits_(tutStuMap.get(bp.normKey) || []);
      const tchHits = sortCoverageHits_(tutTchMap.get(bp.normKey) || []);
      const stuRev = sortCoverageHits_(tutStuRevMap.get(bp.normKey) || []);
      const tchRev = sortCoverageHits_(tutTchRevMap.get(bp.normKey) || []);
      if (stuHits.length > 0) {
        tutStuDone++;
        if (stuHits.some(h => isApprovedSubmissionStatus_(h.sub.reviewStatus))) approvedSlots++;
      } else {
        tutStuMissing.push(bp.indicatorCode);
      }
      if (tchHits.length > 0) {
        tutTchDone++;
        if (tchHits.some(h => isApprovedSubmissionStatus_(h.sub.reviewStatus))) approvedSlots++;
      } else {
        tutTchMissing.push(bp.indicatorCode);
      }
      if (stuHits.length > 0 && tchHits.length > 0) tutBothDone++;
      return {
        strandNo: bp.strandNo,
        strandName: bp.strandName,
        indicatorCode: bp.indicatorCode,
        indicatorDesc: bp.indicatorDesc,
        stuHits,
        tchHits,
        stuRevision: stuRev,
        tchRevision: tchRev
      };
    });

    let examStuDone = 0;
    let examTchDone = 0;
    let examBothDone = 0;
    const examStuMissing = [];
    const examTchMissing = [];

    const examRows = bpExamItems.map((it) => {
      const stuHits = sortCoverageHits_(examStuMap.get(it.itemNo) || []);
      const tchHits = sortCoverageHits_(examTchMap.get(it.itemNo) || []);
      const stuRev = sortCoverageHits_(examStuRevMap.get(it.itemNo) || []);
      const tchRev = sortCoverageHits_(examTchRevMap.get(it.itemNo) || []);
      if (stuHits.length > 0) {
        examStuDone++;
        if (stuHits.some(h => isApprovedSubmissionStatus_(h.sub.reviewStatus))) approvedSlots++;
      } else {
        examStuMissing.push(it.itemNo);
      }
      if (tchHits.length > 0) {
        examTchDone++;
        if (tchHits.some(h => isApprovedSubmissionStatus_(h.sub.reviewStatus))) approvedSlots++;
      } else {
        examTchMissing.push(it.itemNo);
      }
      if (stuHits.length > 0 && tchHits.length > 0) examBothDone++;
      return {
        itemNo: it.itemNo,
        strandNo: it.strandNo,
        indicatorCode: it.indicatorCode,
        itemType: it.itemType,
        stuHits,
        tchHits,
        stuRevision: stuRev,
        tchRevision: tchRev
      };
    });

    const tutTotal = bpList.length;
    const examTotal = bpExamItems.length;
    const totalTargetSlots = (tutTotal * 2) + (examTotal * 2);
    const totalDoneSlots = tutStuDone + tutTchDone + examStuDone + examTchDone;
    const overallPct = totalTargetSlots > 0 ? Math.round((totalDoneSlots / totalTargetSlots) * 100) : 0;
    const approvedPct = totalTargetSlots > 0 ? Math.round((approvedSlots / totalTargetSlots) * 100) : 0;

    return {
      subjectCode: subCode,
      subjectName: SUBJECT_NAMES[subCode] || subCode,
      examRound: round,
      deepScannedAt: deepEntry ? deepEntry.scannedAt : '',
      deepFileCount: deepEntry ? deepEntry.fileCount : 0,
      tutTotal,
      tutStuDone,
      tutTchDone,
      tutBothDone,
      examTotal,
      examStuDone,
      examTchDone,
      examBothDone,
      totalTargetSlots,
      totalDoneSlots,
      approvedSlots,
      overallPct,
      approvedPct,
      indicatorRows,
      examRows,
      missingSummary: {
        tutStuMissing,
        tutTchMissing,
        examStuMissing,
        examTchMissing
      }
    };
  }

  function renderCoverageCellHtml_(hits = [], revHits = []) {
    if (hits && hits.length > 1) {
      const cardsHtml = hits.map((h, idx) => {
        const s = h.sub;
        const isOk = isApprovedSubmissionStatus_(s.reviewStatus);
        const stBadge = isOk ? 'gw-badge-success' : 'gw-badge-warn';
        const stLabel = isOk ? '✓ ผ่าน' : (s.reviewStatus || 'รอตรวจ');
        const timeStr = formatShortThaiDateTime_(s.submittedAt);
        const wholeTag = h.isWholeStrand ? ' (ทั้งสาระ)' : '';
        const orderBadge = idx === 0
          ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">ไฟล์ #${idx + 1} (${isOk ? 'ผ่านแล้ว' : 'ล่าสุด'})</span>`
          : `<span class="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">ไฟล์ #${idx + 1} (ส่งซ้ำ/เก่ากว่า)</span>`;
        const shortFn = String(s.fileName || '').length > 52 ? String(s.fileName).slice(0, 52) + '…' : String(s.fileName || '');
        return `
          <div class="rounded-lg border p-1.5 space-y-1 text-[11px]" style="background: ${idx === 0 ? 'rgba(236,253,245,0.75)' : 'rgba(255,251,235,0.9)'}; border-color: ${idx === 0 ? '#34d399' : '#f59e0b'};">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <div class="flex flex-wrap items-center gap-1">${orderBadge} <span class="${stBadge}">${escHtml(stLabel)}</span></div>
              <div class="flex items-center gap-1">
                <button type="button" onclick="openSubmissionPreviewModal('${escHtml(s.submissionId)}', 'ADMIN')" class="gw-btn-soft !py-0.5 !px-1.5 text-[10px] font-bold" style="color: var(--gw-accent);">👁️ พรีวิว</button>
                <button type="button" onclick="adminDeleteSubmission('${escHtml(s.submissionId)}')" class="gw-btn-soft !py-0.5 !px-1.5 text-[10px] font-bold" style="color: var(--gw-danger-ink);">🗑️ ลบ</button>
              </div>
            </div>
            <div class="font-bold break-all leading-snug" title="${escHtml(s.fileName || '')}">${escHtml(shortFn)}</div>
            <div class="text-[10px] leading-tight" style="color: var(--gw-muted);">👤 ${escHtml(s.teacherName || '-')} (${escHtml(getSchoolShortName(s.schoolId))})${wholeTag}${timeStr ? ` • 🕒 ${escHtml(timeStr)}` : ''}</div>
          </div>
        `;
      }).join('');
      return `
        <div class="rounded-xl border-2 p-2 space-y-1.5" style="border-color: #f59e0b; background: rgba(254,243,199,0.45);">
          <div class="text-[11px] font-extrabold text-amber-900">⚠️ พบส่งซ้ำ ${hits.length} ไฟล์ (กดพรีวิวเทียบแล้วลบไฟล์ที่ไม่ใช้ได้ทันที)</div>
          ${cardsHtml}
        </div>
      `;
    }
    if (hits && hits.length === 1) {
      const top = hits[0];
      const s = top.sub;
      const isOk = isApprovedSubmissionStatus_(s.reviewStatus);
      const stBadge = isOk ? 'gw-badge-success' : 'gw-badge-warn';
      const stLabel = isOk ? '✓ ผ่าน' : (s.reviewStatus || 'รอตรวจ');
      const wholeTag = top.isWholeStrand ? ' <span class="text-[10px] opacity-75">(ทั้งสาระ)</span>' : '';
      const deepTag = top.deepVerified ? ' <span title="ตรวจจากเนื้อหาจริงในไฟล์ .docx แล้ว" style="color: var(--gw-accent);">🔬</span>' : '';
      const timeStr = formatShortThaiDateTime_(s.submittedAt);
      return `
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-1">
            <span class="${stBadge}">${escHtml(stLabel)}</span>${deepTag}${wholeTag}
            <button type="button" onclick="openSubmissionPreviewModal('${escHtml(s.submissionId)}', 'ADMIN')" class="gw-btn-soft !py-0.5 !px-1.5 text-[10px] font-bold" style="color: var(--gw-accent);">👁️ พรีวิว</button>
          </div>
          <div class="text-[11px] leading-tight" style="color: var(--gw-muted);">${escHtml(s.teacherName || '-')} (${escHtml(getSchoolShortName(s.schoolId))})${timeStr ? ` • 🕒 ${escHtml(timeStr)}` : ''}</div>
        </div>
      `;
    }
    if (revHits && revHits.length > 0) {
      const rs = revHits[0].sub;
      return `
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-1">
            <span class="gw-badge-danger">🛠️ ส่งแก้</span>
            <button type="button" onclick="openSubmissionPreviewModal('${escHtml(rs.submissionId)}', 'ADMIN')" class="gw-btn-soft !py-0.5 !px-1.5 text-[10px] font-bold">👁️ ดูไฟล์</button>
          </div>
          <div class="text-[11px] leading-tight text-rose-700">${escHtml(rs.teacherName || '-')} (${escHtml(getSchoolShortName(rs.schoolId))})</div>
        </div>
      `;
    }
    return '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">❌ ยังไม่ส่ง</span>';
  }

  function selectBookCoverageSubject(subCode) {
    STATE.covSelectedSubject = String(subCode || '61');
    renderAdminBookCoveragePanel();
  }

  function setBookCoverageViewFilter(filterMode) {
    STATE.covViewFilter = String(filterMode || 'ALL');
    renderAdminBookCoveragePanel();
  }

  function onBookCoverageOptionChange() {
    renderAdminBookCoveragePanel();
  }

  function renderAdminBookCoveragePanel() {
    const cardsEl = document.getElementById('covFourSubjectsGrid');
    const summaryEl = document.getElementById('covSubjectSummaryBanner');
    const filterEl = document.getElementById('covViewFilterBar');
    const tablesEl = document.getElementById('covTablesContainer');
    if (!cardsEl || !summaryEl || !tablesEl) return;

    const round = (document.getElementById('covExamRound') && document.getElementById('covExamRound').value) || 'PRE';
    const selectedSub = STATE.covSelectedSubject || '61';
    const viewFilter = STATE.covViewFilter || 'ALL';

    const subjectDefs = [
      { code: '61', icon: '📖', short: 'ภาษาไทย' },
      { code: '64', icon: '📐', short: 'คณิตศาสตร์' },
      { code: '65', icon: '🔬', short: 'วิทยาศาสตร์ฯ' },
      { code: '63', icon: '🌐', short: 'ภาษาอังกฤษ' }
    ];

    const covBySub = {};
    subjectDefs.forEach((sd) => {
      covBySub[sd.code] = computeSubjectBookCoverage_(sd.code, round);
    });

    cardsEl.innerHTML = subjectDefs.map((sd) => {
      const c = covBySub[sd.code];
      const isAct = sd.code === selectedSub;
      const barColor = c.overallPct >= 80 ? '#059669' : (c.overallPct >= 40 ? '#d97706' : '#e11d48');
      return `
        <button type="button" onclick="selectBookCoverageSubject('${sd.code}')" class="text-left rounded-2xl p-3 border-2 transition cursor-pointer space-y-1.5" style="background: var(--gw-surface); border-color: ${isAct ? 'var(--gw-accent)' : 'var(--gw-line)'}; box-shadow: ${isAct ? '0 0 0 3px var(--gw-accent-soft)' : 'none'};">
          <div class="flex items-center justify-between gap-1">
            <span class="font-extrabold text-xs sm:text-sm">${sd.icon} ${escHtml(sd.short)} (${sd.code})</span>
            <span class="text-sm font-black gw-tabular" style="color: ${barColor};">${c.overallPct}%</span>
          </div>
          <div class="w-full h-2 rounded-full overflow-hidden" style="background: var(--gw-input-bg);">
            <div class="h-full rounded-full transition-all" style="width: ${c.overallPct}%; background: ${barColor};"></div>
          </div>
          <div class="text-[11px] leading-snug" style="color: var(--gw-muted);">
            <div>📚 ติว: นร. <b>${c.tutStuDone}/${c.tutTotal}</b> | ครู <b>${c.tutTchDone}/${c.tutTotal}</b></div>
            <div>📝 สอบ ${escHtml(round)}: นร. <b>${c.examStuDone}/${c.examTotal}</b> | ครู <b>${c.examTchDone}/${c.examTotal}</b></div>
          </div>
        </button>
      `;
    }).join('');

    const cur = covBySub[selectedSub] || covBySub['61'];
    const tutStuPct = cur.tutTotal ? Math.round((cur.tutStuDone / cur.tutTotal) * 100) : 0;
    const tutTchPct = cur.tutTotal ? Math.round((cur.tutTchDone / cur.tutTotal) * 100) : 0;
    const exStuPct = cur.examTotal ? Math.round((cur.examStuDone / cur.examTotal) * 100) : 0;
    const exTchPct = cur.examTotal ? Math.round((cur.examTchDone / cur.examTotal) * 100) : 0;
    const ms = cur.missingSummary;
    const dupTutRowsCount = cur.indicatorRows.filter(r => r.stuHits.length > 1 || r.tchHits.length > 1).length;
    const dupExamRowsCount = cur.examRows.filter(r => r.stuHits.length > 1 || r.tchHits.length > 1).length;
    const dupTotalRowsCount = dupTutRowsCount + dupExamRowsCount;

    summaryEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style="border-color: var(--gw-line);">
        <div class="font-extrabold text-sm">
          📌 ภาพรวมทั้งเล่ม: <b>วิชา${escHtml(cur.subjectName)}</b> — ส่งแล้วรวม <b>${cur.overallPct}%</b> (${cur.totalDoneSlots}/${cur.totalTargetSlots} รายการฉบับ | อนุมัติแล้ว ${cur.approvedPct}%)
        </div>
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${cur.deepScannedAt ? 'gw-badge-success' : 'gw-badge-warn'}">
          ${cur.deepScannedAt ? `🔬 สแกนเนื้อหาในไฟล์ .docx จริงแล้ว (${cur.deepFileCount} ไฟล์)` : '⚡ คำนวณจากทะเบียนส่งงาน (กดปุ่ม 🔬 เพื่อสแกนข้างในไฟล์ .docx)'}
        </span>
      </div>
      ${dupTotalRowsCount > 0 ? `
        <div class="rounded-xl border-2 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs" style="border-color: #f59e0b; background: rgba(254,243,199,0.55); color: #92400e;">
          <div class="font-extrabold">⚠️ พบรายการที่มีครูส่งไฟล์ซ้ำ ${dupTotalRowsCount} จุดในวิชานี้ (เอกสารติว ${dupTutRowsCount} ตัวชี้วัด • ข้อสอบ ${dupExamRowsCount} ข้อ) — กดดูเทียบไฟล์และลบไฟล์ซ้ำได้เลย</div>
          <button type="button" onclick="setBookCoverageViewFilter('DUPLICATES_ONLY')" class="gw-btn-primary !py-1 !px-3 text-xs">🔎 แสดงเฉพาะจุดที่ส่งซ้ำ (${dupTotalRowsCount})</button>
        </div>
      ` : ''}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div class="rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
          <div class="text-[11px] opacity-75">📘 เอกสารติว (ฉบับที่ 3 นร.)</div>
          <div class="text-sm font-black gw-tabular">${cur.tutStuDone}/${cur.tutTotal} ตัวชี้วัด (${tutStuPct}%)</div>
        </div>
        <div class="rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
          <div class="text-[11px] opacity-75">📕 เอกสารติว (ฉบับที่ 4 ครู)</div>
          <div class="text-sm font-black gw-tabular">${cur.tutTchDone}/${cur.tutTotal} ตัวชี้วัด (${tutTchPct}%)</div>
        </div>
        <div class="rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
          <div class="text-[11px] opacity-75">📘 ข้อสอบ ${escHtml(round)} (ฉบับที่ 1 นร.)</div>
          <div class="text-sm font-black gw-tabular">${cur.examStuDone}/${cur.examTotal} ข้อ (${exStuPct}%)</div>
        </div>
        <div class="rounded-xl p-2.5 border" style="background: var(--gw-surface); border-color: var(--gw-line);">
          <div class="text-[11px] opacity-75">📕 ข้อสอบ ${escHtml(round)} (ฉบับที่ 2 ครู)</div>
          <div class="text-sm font-black gw-tabular">${cur.examTchDone}/${cur.examTotal} ข้อ (${exTchPct}%)</div>
        </div>
      </div>
      <div class="rounded-xl p-2.5 border space-y-1 text-[11px]" style="background: var(--gw-surface); border-color: var(--gw-line);">
        <div><b>📌 สรุปรายการที่ยังขาดในวิชา${escHtml(cur.subjectName)}:</b></div>
        <div>• <b>เอกสารติว นร. (ฉบับ 3) ยังขาด (${ms.tutStuMissing.length}):</b> <span class="${ms.tutStuMissing.length ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}">${ms.tutStuMissing.length ? escHtml(ms.tutStuMissing.join(', ')) : 'ครบ 100% ทุกตัวชี้วัด ✓'}</span></div>
        <div>• <b>เอกสารติว ครู (ฉบับ 4) ยังขาด (${ms.tutTchMissing.length}):</b> <span class="${ms.tutTchMissing.length ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}">${ms.tutTchMissing.length ? escHtml(ms.tutTchMissing.join(', ')) : 'ครบ 100% ทุกตัวชี้วัด ✓'}</span></div>
        <div>• <b>ข้อสอบ ${escHtml(round)} นร. (ฉบับ 1) ยังขาด (${ms.examStuMissing.length}):</b> <span class="${ms.examStuMissing.length ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}">${ms.examStuMissing.length ? 'ข้อ ' + escHtml(ms.examStuMissing.join(', ')) : 'ครบ 100% ทุกข้อ ✓'}</span></div>
        <div>• <b>ข้อสอบ ${escHtml(round)} ครู (ฉบับ 2) ยังขาด (${ms.examTchMissing.length}):</b> <span class="${ms.examTchMissing.length ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}">${ms.examTchMissing.length ? 'ข้อ ' + escHtml(ms.examTchMissing.join(', ')) : 'ครบ 100% ทุกข้อ ✓'}</span></div>
      </div>
    `;

    if (filterEl) {
      const missTotalCount = cur.indicatorRows.filter(r => !r.stuHits.length || !r.tchHits.length).length +
        cur.examRows.filter(r => !r.stuHits.length || !r.tchHits.length).length;
      const pills = [
        { id: 'ALL', label: 'แสดงครบทั้ง 2 เล่ม (ทั้งตัวชี้วัด + ข้อสอบ)' },
        { id: 'DUPLICATES_ONLY', label: `⚠️ เฉพาะจุดที่มีไฟล์ซ้ำ (${dupTotalRowsCount})` },
        { id: 'MISSING_ONLY', label: `เฉพาะรายการที่ยังขาดไม่ครบ (${missTotalCount})` },
        { id: 'TUTORING_ONLY', label: `เฉพาะเล่มเอกสารติว (${cur.tutTotal} ตัวชี้วัด)` },
        { id: 'EXAM_ONLY', label: `เฉพาะเล่มข้อสอบ ${round} (${cur.examTotal} ข้อ)` }
      ];
      filterEl.innerHTML = `<span class="font-bold opacity-80">มุมมองตาราง:</span>` + pills.map(p =>
        `<button type="button" onclick="setBookCoverageViewFilter('${p.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${viewFilter === p.id ? 'gw-btn-primary !py-1 !px-2.5' : 'gw-btn-soft !py-1 !px-2.5'}"${p.id === 'DUPLICATES_ONLY' && dupTotalRowsCount > 0 && viewFilter !== p.id ? ' style="border-color:#f59e0b;color:#92400e;background:rgba(254,243,199,0.55);"' : ''}>${escHtml(p.label)}</button>`
      ).join('');
    }

    const showTut = viewFilter === 'ALL' || viewFilter === 'MISSING_ONLY' || viewFilter === 'DUPLICATES_ONLY' || viewFilter === 'TUTORING_ONLY';
    const showExam = viewFilter === 'ALL' || viewFilter === 'MISSING_ONLY' || viewFilter === 'DUPLICATES_ONLY' || viewFilter === 'EXAM_ONLY';

    let html = '';
    if (showTut) {
      const tutRows = viewFilter === 'MISSING_ONLY'
        ? cur.indicatorRows.filter(r => !r.stuHits.length || !r.tchHits.length)
        : (viewFilter === 'DUPLICATES_ONLY'
          ? cur.indicatorRows.filter(r => r.stuHits.length > 1 || r.tchHits.length > 1)
          : cur.indicatorRows);
      html += `
        <div class="rounded-2xl border p-3 space-y-2" style="background: var(--gw-surface); border-color: var(--gw-line-strong);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-extrabold text-sm">📚 เล่มที่ 1: เอกสารยกระดับตามสาระฯ (เทียบตัวชี้วัดทั้งหมด ${cur.tutTotal} ตัวชี้วัด)</div>
            <div class="text-[11px] font-bold" style="color: var(--gw-accent);">ครบทั้ง นร.+ครู แล้ว ${cur.tutBothDone}/${cur.tutTotal} ตัวชี้วัด</div>
          </div>
          ${tutRows.length ? `
            <div class="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table class="gw-table w-full text-xs">
                <thead>
                  <tr>
                    <th style="width:8%;">สาระ</th>
                    <th style="width:15%;">ตัวชี้วัด</th>
                    <th class="text-left" style="width:23%;">สาระการเรียนรู้ย่อ</th>
                    <th style="width:27%;">📘 ฉบับที่ 3 (นักเรียน)</th>
                    <th style="width:27%;">📕 ฉบับที่ 4 (ครู+เฉลย)</th>
                  </tr>
                </thead>
                <tbody>
                  ${tutRows.map(r => {
                    const rowHasDup = r.stuHits.length > 1 || r.tchHits.length > 1;
                    return `
                    <tr${rowHasDup ? ' style="background: rgba(254,243,199,0.28);"' : ''}>
                      <td class="text-center font-bold">สาระ ${escHtml(r.strandNo)}</td>
                      <td class="font-bold whitespace-nowrap">${escHtml(r.indicatorCode)}${rowHasDup ? '<div class="text-[10px] font-extrabold text-amber-800">⚠️ มีไฟล์ซ้ำ</div>' : ''}</td>
                      <td class="text-[11px]" style="color: var(--gw-muted);">${escHtml(r.indicatorDesc ? (r.indicatorDesc.length > 75 ? r.indicatorDesc.slice(0, 75) + '…' : r.indicatorDesc) : r.strandName)}</td>
                      <td>${renderCoverageCellHtml_(r.stuHits, r.stuRevision)}</td>
                      <td>${renderCoverageCellHtml_(r.tchHits, r.tchRevision)}</td>
                    </tr>
                  `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div class="p-3 text-center font-bold text-emerald-700">${viewFilter === 'DUPLICATES_ONLY' ? '✓ ไม่มีไฟล์ส่งซ้ำในเล่มเอกสารติวของวิชานี้แล้วครับ!' : '🎉 เอกสารติวรายตัวชี้วัดครบทั้งฉบับนักเรียนและฉบับครู 100% แล้วครับ!'}</div>`}
        </div>
      `;
    }

    if (showExam) {
      const exRows = viewFilter === 'MISSING_ONLY'
        ? cur.examRows.filter(r => !r.stuHits.length || !r.tchHits.length)
        : (viewFilter === 'DUPLICATES_ONLY'
          ? cur.examRows.filter(r => r.stuHits.length > 1 || r.tchHits.length > 1)
          : cur.examRows);
      html += `
        <div class="rounded-2xl border p-3 space-y-2" style="background: var(--gw-surface); border-color: var(--gw-line-strong);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-extrabold text-sm">📝 เล่มที่ 2: ข้อสอบคู่ขนาน ${escHtml(round)} O-NET (เรียงข้อ 1–${cur.examTotal} ตามผัง สทศ.)</div>
            <div class="text-[11px] font-bold" style="color: var(--gw-accent);">ครบทั้ง นร.+ครู แล้ว ${cur.examBothDone}/${cur.examTotal} ข้อ</div>
          </div>
          ${exRows.length ? `
            <div class="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table class="gw-table w-full text-xs">
                <thead>
                  <tr>
                    <th style="width:8%;">ข้อที่</th>
                    <th style="width:9%;">สาระ</th>
                    <th style="width:17%;">ตัวชี้วัด สทศ.</th>
                    <th style="width:12%;">รูปแบบข้อสอบ</th>
                    <th style="width:27%;">📘 ฉบับที่ 1 (นักเรียน)</th>
                    <th style="width:27%;">📕 ฉบับที่ 2 (ครู+เฉลย)</th>
                  </tr>
                </thead>
                <tbody>
                  ${exRows.map(r => {
                    const rowHasDup = r.stuHits.length > 1 || r.tchHits.length > 1;
                    return `
                    <tr${rowHasDup ? ' style="background: rgba(254,243,199,0.28);"' : ''}>
                      <td class="text-center font-extrabold gw-tabular">${escHtml(r.itemNo)}${rowHasDup ? '<div class="text-[10px] font-extrabold text-amber-800">⚠️ ซ้ำ</div>' : ''}</td>
                      <td class="text-center">สาระ ${escHtml(r.strandNo)}</td>
                      <td class="font-bold whitespace-nowrap">${escHtml(r.indicatorCode)}</td>
                      <td class="text-center text-[11px]">${escHtml(r.itemType)}</td>
                      <td>${renderCoverageCellHtml_(r.stuHits, r.stuRevision)}</td>
                      <td>${renderCoverageCellHtml_(r.tchHits, r.tchRevision)}</td>
                    </tr>
                  `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div class="p-3 text-center font-bold text-emerald-700">${viewFilter === 'DUPLICATES_ONLY' ? `✓ ไม่มีไฟล์ส่งซ้ำในเล่มข้อสอบ ${escHtml(round)} ของวิชานี้แล้วครับ!` : `🎉 ข้อสอบ ${escHtml(round)} ครบทั้งฉบับนักเรียนและฉบับครู 100% ทุกข้อแล้วครับ!`}</div>`}
        </div>
      `;
    }

    tablesEl.innerHTML = html;
  }

  async function runDeepDocxBookCoverageScan() {
    const subCode = STATE.covSelectedSubject || '61';
    const round = (document.getElementById('covExamRound') && document.getElementById('covExamRound').value) || 'PRE';
    const subLabel = SUBJECT_NAMES[subCode] || subCode;
    if (typeof JSZip === 'undefined') {
      showToast('ไลบรารี JSZip ยังไม่พร้อมทำงาน กรุณารีเฟรชหน้าเว็บครับ', 'error');
      return;
    }

    return withButtonBusy('btnDeepCoverageScan', 'กำลังสแกนข้างในไฟล์ .docx...', async () => {
      const rawAll = ((STATE.adminData && STATE.adminData.submissions) || []).map(normalizeSubMetaClient_);
      const targets = rawAll.filter(s =>
        String(s.subjectCode) === String(subCode) &&
        s.docCategory !== 'MERGED_BOOK' &&
        s.reviewStatus !== 'ส่งแก้' &&
        (s.docCategory !== 'PREPOST_EXAM' || !s.examRound || s.examRound === round || s.examRound === 'PRE_POST')
      );

      if (!targets.length) {
        showToast(`ยังไม่มีไฟล์ส่งเข้ามาในวิชา${subLabel}สำหรับสแกนครับ`, 'info');
        return;
      }

      const bpRowsForSub = (STATE.blueprint || []).filter(r => String(r.subjectCode) === String(subCode));
      const tutBySubId = {};
      const examBySubId = {};
      let scannedOk = 0;

      for (const s of targets) {
        const res = await fetchSubmissionBase64ForPreview_(s.submissionId);
        if (!res || !res.ok || !res.base64Data) continue;
        try {
          const unpacked = await unpackDocxWithMediaInBrowser_(res.base64Data);
          if (!unpacked || !unpacked.documentXml) continue;
          const inf = inferPartScopeFromXml_(
            { fileName: s.fileName, strandNo: s.strandNo, subStandard: s.subStandard, bodyXml: unpacked.documentXml },
            subCode,
            s.docCategory,
            bpRowsForSub
          );
          scannedOk++;
          if (s.docCategory === 'TUTORING_STRAND') {
            tutBySubId[s.submissionId] = {
              normKeys: (inf.coveredIndicators || []).map(ic => normIndCodeKey_(ic)),
              isBlank: !Boolean(inf.hasRealContent)
            };
          } else if (s.docCategory === 'PREPOST_EXAM') {
            examBySubId[s.submissionId] = {
              itemNos: Array.isArray(inf.authoredItemNos) ? inf.authoredItemNos : [],
              isBlank: !Boolean(inf.hasRealContent)
            };
          }
        } catch (_parseErr) {}
      }

      if (!STATE.deepCoverageCache) STATE.deepCoverageCache = {};
      STATE.deepCoverageCache[subCode] = {
        tutBySubId,
        examBySubId,
        fileCount: scannedOk,
        scannedAt: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
      };

      renderAdminBookCoveragePanel();
      showToast(`สแกนเนื้อหาจริงข้างใน .docx วิชา${subLabel} สำเร็จ ${scannedOk}/${targets.length} ไฟล์!`, 'success');
    });
  }

  async function copyMissingCoverageSummaryText() {
    const subCode = STATE.covSelectedSubject || '61';
    const round = (document.getElementById('covExamRound') && document.getElementById('covExamRound').value) || 'PRE';
    const c = computeSubjectBookCoverage_(subCode, round);
    const ms = c.missingSummary;
    const lines = [
      `📊 สรุปความครบถ้วนต้นฉบับทั้งเล่ม: วิชา${c.subjectName} (เทียบข้อสอบ ${round})`,
      `• ความก้าวหน้ารวม: ${c.overallPct}% (${c.totalDoneSlots}/${c.totalTargetSlots} รายการ | ผ่านแล้ว ${c.approvedPct}%)`,
      `• เอกสารติว (ฉบับ 3 นักเรียน): ส่งแล้ว ${c.tutStuDone}/${c.tutTotal} ตัวชี้วัด` + (ms.tutStuMissing.length ? ` | ยังขาด: ${ms.tutStuMissing.join(', ')}` : ' | ครบ 100%'),
      `• เอกสารติว (ฉบับ 4 ครู): ส่งแล้ว ${c.tutTchDone}/${c.tutTotal} ตัวชี้วัด` + (ms.tutTchMissing.length ? ` | ยังขาด: ${ms.tutTchMissing.join(', ')}` : ' | ครบ 100%'),
      `• ข้อสอบ ${round} (ฉบับ 1 นักเรียน): ส่งแล้ว ${c.examStuDone}/${c.examTotal} ข้อ` + (ms.examStuMissing.length ? ` | ยังขาดข้อ: ${ms.examStuMissing.join(', ')}` : ' | ครบ 100%'),
      `• ข้อสอบ ${round} (ฉบับ 2 ครู): ส่งแล้ว ${c.examTchDone}/${c.examTotal} ข้อ` + (ms.examTchMissing.length ? ` | ยังขาดข้อ: ${ms.examTchMissing.join(', ')}` : ' | ครบ 100%')
    ];
    const txt = lines.join('\n');
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(txt);
        showToast('คัดลอกสรุปรายการที่ส่งแล้ว/ยังขาดลงคลิปบอร์ดแล้ว (วางส่งในกลุ่ม LINE ได้เลยครับ)!', 'success');
        return;
      }
    } catch (_e) {}
    if (typeof document !== 'undefined' && document.createElement) {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_e2) {}
      document.body.removeChild(ta);
      showToast('คัดลอกสรุปรายการที่ยังขาดเรียบร้อยแล้วครับ!', 'success');
    }
  }

  function printSubjectBookCoverageA4() {
    const subCode = STATE.covSelectedSubject || '61';
    const round = (document.getElementById('covExamRound') && document.getElementById('covExamRound').value) || 'PRE';
    const cur = computeSubjectBookCoverage_(subCode, round);
    const fmtHit = (hits, rev) => {
      if (hits && hits.length) {
        const s = hits[0].sub;
        return `<span style="color:#047857;font-weight:bold;">ส่งแล้ว (${escHtml(s.reviewStatus || 'รอตรวจ')})</span><br>${escHtml(s.teacherName || '-')} (${escHtml(getSchoolShortName(s.schoolId))})`;
      }
      if (rev && rev.length) {
        return `<span style="color:#b45309;font-weight:bold;">ส่งแก้</span> (${escHtml(rev[0].sub.teacherName || '-')})`;
      }
      return '<span style="color:#be123c;font-weight:bold;">❌ ยังไม่ส่ง</span>';
    };

    const tutTableRows = cur.indicatorRows.map(r => `
      <tr>
        <td style="text-align:center;">สาระ ${escHtml(r.strandNo)}</td>
        <td style="font-weight:bold;">${escHtml(r.indicatorCode)}</td>
        <td>${fmtHit(r.stuHits, r.stuRevision)}</td>
        <td>${fmtHit(r.tchHits, r.tchRevision)}</td>
      </tr>
    `).join('');

    const examTableRows = cur.examRows.map(r => `
      <tr>
        <td style="text-align:center;font-weight:bold;">${escHtml(r.itemNo)}</td>
        <td style="text-align:center;">สาระ ${escHtml(r.strandNo)}</td>
        <td style="font-weight:bold;">${escHtml(r.indicatorCode)} (${escHtml(r.itemType)})</td>
        <td>${fmtHit(r.stuHits, r.stuRevision)}</td>
        <td>${fmtHit(r.tchHits, r.tchRevision)}</td>
      </tr>
    `).join('');

    const covBodyHtml = `
      <div style="text-align:center;font-size:19pt;font-weight:700;line-height:1.25;margin-bottom:4pt;">แบบติดตามความครบถ้วนต้นฉบับทั้งเล่ม: วิชา${escHtml(cur.subjectName)}</div>
      <div style="font-size:15pt;margin-bottom:8pt;"><b>ภาพรวม:</b> ส่งแล้ว <b>${cur.overallPct}%</b> (${cur.totalDoneSlots}/${cur.totalTargetSlots} รายการ | ผ่านแล้ว ${cur.approvedPct}%) | เทียบข้อสอบ: ${escHtml(round)} O-NET</div>
      <h2 class="print3x-heading" style="font-size:16.5pt;margin:10pt 0 4pt;">1. เล่มเอกสารยกระดับตามสาระฯ (ครบ ${cur.tutTotal} ตัวชี้วัด | นร. ${cur.tutStuDone}/${cur.tutTotal} | ครู ${cur.tutTchDone}/${cur.tutTotal})</h2>
      <table>
        <thead><tr><th style="width:12%;">สาระ</th><th style="width:24%;">ตัวชี้วัด</th><th style="width:32%;">ฉบับที่ 3 (นักเรียน)</th><th style="width:32%;">ฉบับที่ 4 (ครู+เฉลย)</th></tr></thead>
        <tbody>${tutTableRows}</tbody>
      </table>
      <h2 class="print3x-heading" style="font-size:16.5pt;margin:12pt 0 4pt;">2. เล่มข้อสอบคู่ขนาน ${escHtml(round)} O-NET (ครบ ${cur.examTotal} ข้อ | นร. ${cur.examStuDone}/${cur.examTotal} | ครู ${cur.examTchDone}/${cur.examTotal})</h2>
      <table>
        <thead><tr><th style="width:8%;">ข้อ</th><th style="width:10%;">สาระ</th><th style="width:26%;">ตัวชี้วัด / รูปแบบ</th><th style="width:28%;">ฉบับที่ 1 (นักเรียน)</th><th style="width:28%;">ฉบับที่ 2 (ครู+เฉลย)</th></tr></thead>
        <tbody>${examTableRows}</tbody>
      </table>
    `;
    print3xPopoutA4_(`ผังเช็กความครบถ้วนต้นฉบับ — ${cur.subjectName}`, covBodyHtml, 'officialReport');
  }
