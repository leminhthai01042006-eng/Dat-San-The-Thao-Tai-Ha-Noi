const byId = (id) => document.getElementById(id);
const panel = byId('panel');
const body = byId('panel-body');
const feedback = byId('feedback');
const account = byId('account');

const landingHeader = byId('header');
const landingSections = [...document.querySelectorAll('#landing > main > section[id], #site-footer')];
let menuThemeFrame = 0;

function syncMenuTheme() {
  if (menuThemeFrame) return;
  menuThemeFrame = requestAnimationFrame(() => {
    menuThemeFrame = 0;
    if (!landingHeader.offsetHeight) return;
    // Look just below the menu, past the gap left by in-page links.
    const sampleY = landingHeader.getBoundingClientRect().bottom + 12;
    const section = landingSections.find(item => {
      const bounds = item.getBoundingClientRect();
      return bounds.top <= sampleY && bounds.bottom > sampleY;
    });
    const sectionId = section?.id ?? 'hero';
    const theme = sectionId === 'hero' && window.scrollY < 24 ? 'cover'
      : ['hero', 'work-process', 'sports'].includes(sectionId) ? 'navy' : 'ink';
    if (landingHeader.dataset.theme !== theme) landingHeader.dataset.theme = theme;
  });
}

new ResizeObserver(([entry]) => {
  const height = entry.target.offsetHeight;
  if (height > 0) {
    entry.target.parentElement.style.setProperty('--topbar-height', height + 'px');
  }
  syncMenuTheme();
}).observe(landingHeader);
window.addEventListener('scroll', syncMenuTheme, {passive:true});
window.addEventListener('resize', syncMenuTheme);

const coverProgress = byId('cover-progress');
const coverButtons = [...coverProgress.querySelectorAll('button')];
const coverSlides = byId('hero').querySelectorAll('.cover-slide');
const coverCopy = byId('hero').querySelectorAll('.cover-copy > div');
// Index 0 is the volleyball photo underneath the other backgrounds.
let coverIndex = 0;

function syncCoverProgress() {
  coverProgress.style.setProperty('--cover-timer-state', document.hidden || byId('landing').hidden ? 'paused' : 'running');
}

function showCover(index) {
  if (index === coverIndex) return;
  coverButtons[coverIndex].removeAttribute('aria-current');
  coverIndex = index;
  syncMenuTheme();
  coverButtons[index].setAttribute('aria-current', 'true');
  coverSlides.forEach((slide, index) => slide.classList.toggle('is-visible', coverIndex === index + 1));
  coverCopy.forEach((panel, index) => { panel.inert = coverIndex !== index; });
}

coverButtons.forEach((button, index) => {
  button.addEventListener('click', () => showCover(index));
});
coverProgress.addEventListener('animationend', event => {
  if (event.animationName === 'cover-progress-fill' && coverButtons[coverIndex].contains(event.target)) {
    showCover((coverIndex + 1) % coverButtons.length);
  }
});
document.addEventListener('visibilitychange', syncCoverProgress);
syncCoverProgress();

if ('IntersectionObserver' in window) {
  const revealSections = document.querySelectorAll([
    '#hero .cover-copy',
    '#about .section-title', '.about-panel',
    '#why-us-title', '.why-us-intro', '.why-us-options details', '.why-us-visual',
    '#booking-comparison-title', '.comparison-card',
    '#work-process .section-title', '.process-question', '.process-choices',
    '.process-panel-head', '.process-steps li', '.process-role-footer',
    '#sports .section-title', '#sports .sport', '.footer-intro', '.footer-links', '.footer-bottom',
  ].join(', '));
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const { target, boundingClientRect, isIntersecting } = entry;
      if (isIntersecting) {
        target.classList.remove('reveal-pending');
      } else {
        target.classList.toggle('reveal-from-top', boundingClientRect.height > 0 && boundingClientRect.bottom <= 0);
        target.classList.add('reveal-pending');
      }
    }
  });

  for (const section of revealSections) {
    section.classList.add('scroll-reveal');
    // Start the first cover in the same position as a returning slide.
    if (section.classList.contains('cover-copy')) section.classList.add('reveal-pending');
    revealObserver.observe(section);
  }
}

const processTabs = [...byId('process-choices').querySelectorAll('[role="tab"]')];
const workProcess = byId('work-process');
let occupancyLoading = false;
let ownerAccountsVersion = 0;
const ownerAccountLabels = {
  Active:'owner-accounts-active',
  Inactive:'owner-accounts-pending',
  Locked:'owner-accounts-locked',
};

function activateProcessTab(activeTab) {
  if (activeTab.getAttribute('aria-selected') === 'true') return;

  for (const tab of processTabs) {
    const selected = tab === activeTab;
    const panel = byId(tab.getAttribute('aria-controls'));
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panel.hidden = !selected;
    if (selected) sportdiMotion.enter(panel, {distance:5, duration:.18});
    else sportdiMotion.cancel(panel);
  }

  const adminSelected = activeTab.id === 'process-tab-admin';
  workProcess.classList.toggle('is-admin-view', adminSelected);
  workProcess.classList.toggle('is-owner-view', !adminSelected);
  loadProcessSummary();
}

processTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateProcessTab(tab));
  tab.addEventListener('keydown', event => {
    let nextIndex;
    switch (event.key) {
      case 'ArrowLeft': nextIndex = (index + processTabs.length - 1) % processTabs.length; break;
      case 'ArrowRight': nextIndex = (index + 1) % processTabs.length; break;
      case 'Home': nextIndex = 0; break;
      case 'End': nextIndex = processTabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const next = processTabs[nextIndex];
    next.focus();
    activateProcessTab(next);
  });
});

const money = new Intl.NumberFormat('vi-VN', {style:'currency', currency:'VND'});
let user = null;
let panelVersion = 0;

async function api(path, data, method = data === undefined ? 'GET' : 'POST') {
  if (location.protocol === 'file:') {
    throw new Error('Hãy mở Sportdi tại http://localhost:3000 sau khi khởi động Backend.');
  }
  const options = {method, cache:'no-store'};
  if (data !== undefined) {
    options.headers = {'Content-Type':'application/json'};
    options.body = JSON.stringify(data);
  }
  let response;
  try { response = await fetch('/api' + path, options); }
  catch { throw new Error('Không kết nối được Backend Sportdi. Kiểm tra cửa sổ chạy npm.cmd start rồi thử lại.'); }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const message = json?.error ?? (response.status === 404
      ? 'Không tìm thấy API Sportdi. Nếu đang dùng Live Server, hãy mở http://localhost:3000.'
      : 'Backend chưa xử lý được yêu cầu. Vui lòng thử lại.');
    throw Object.assign(new Error(message), {
      status:response.status, code:json?.code,
    });
  }
  if (json === null) {
    throw new Error('Trang hiện tại không phục vụ API Sportdi. Hãy mở http://localhost:3000 từ Backend.');
  }
  return json;
}
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

async function loadCourtOccupancy() {
  if (occupancyLoading) return;
  occupancyLoading = true;
  const status = byId('occupancy-status');
  const content = byId('occupancy-content');
  status.textContent = 'Đang tải tình trạng sân…';
  content.hidden = true;
  try {
    const { total, occupied, available } = await api('/facilities/court-occupancy');
    if (!total) {
      status.textContent = 'Hiện chưa có sân đang nhận đặt trên hệ thống.';
      return;
    }
    const occupiedPercent = Math.round(occupied * 100 / total);
    byId('occupancy-donut').style.setProperty('--occupied-share', `${occupied * 100 / total}%`);
    byId('occupancy-booked').textContent = `${occupied} sân · ${occupiedPercent}%`;
    byId('occupancy-free').textContent = `${available} sân · ${100 - occupiedPercent}%`;
    status.textContent = `${total} sân đang nhận đặt trên hệ thống`;
    content.hidden = false;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    occupancyLoading = false;
  }
}

function ownerAccountsVisible() {
  return !byId('landing').hidden && !byId('process-admin').hidden;
}

async function loadOwnerAccounts() {
  const version = ++ownerAccountsVersion;
  const status = byId('owner-accounts-status');
  const content = byId('owner-accounts-content');
  const scope = byId('owner-accounts-scope');
  const login = byId('owner-accounts-login');
  const retry = byId('owner-accounts-retry');
  content.hidden = true;
  scope.hidden = true;
  login.hidden = true;
  retry.hidden = true;
  for (const label of Object.values(ownerAccountLabels)) byId(label).textContent = '';
  if (!ownerAccountsVisible()) return;

  status.textContent = 'Đang tải số tài khoản chủ sân…';
  try {
    const session = await api('/auth/me');
    if (version !== ownerAccountsVersion || !ownerAccountsVisible()) return;
    if (user?.user_id !== session.user_id || user?.role !== session.role) {
      setUser(session, {refreshChart:false});
    }
    if (session.role !== 'ADMIN') {
      status.textContent = 'Chỉ quản trị viên được xem số liệu tài khoản chủ sân.';
      return;
    }
    const accounts = await api('/admin/users');
    if (version !== ownerAccountsVersion || !ownerAccountsVisible()) return;
    const counts = {Active:0, Inactive:0, Locked:0};
    for (const row of accounts) {
      if (row.role === 'OWNER' && Object.hasOwn(counts, row.status)) counts[row.status]++;
    }
    const total = counts.Active + counts.Inactive + counts.Locked;
    scope.hidden = accounts.length < 100;
    if (!total) {
      status.textContent = 'Chưa có tài khoản chủ sân trong danh sách này.';
      return;
    }
    for (const [state, label] of Object.entries(ownerAccountLabels)) {
      byId(label).textContent = counts[state].toLocaleString('vi-VN');
    }
    const donut = byId('owner-accounts-donut');
    donut.style.setProperty('--owners-active-share', `${counts.Active * 100 / total}%`);
    donut.style.setProperty('--owners-pending-end', `${(counts.Active + counts.Inactive) * 100 / total}%`);
    status.textContent = total.toLocaleString('vi-VN') +
      (scope.hidden ? ' tài khoản chủ sân' : ' tài khoản chủ sân trong danh sách');
    content.hidden = false;
  } catch (error) {
    if (version !== ownerAccountsVersion || !ownerAccountsVisible()) return;
    if (error.status === 401) {
      if (user) setUser(null, {refreshChart:false});
      status.textContent = 'Đăng nhập bằng tài khoản quản trị viên để xem số liệu.';
      login.hidden = false;
      return;
    }
    if (error.status === 403) {
      status.textContent = 'Chỉ quản trị viên được xem số liệu tài khoản chủ sân.';
      return;
    }
    status.textContent = error.message;
    retry.hidden = false;
  }
}

function loadProcessSummary() {
  if (workProcess.classList.contains('is-admin-view')) loadOwnerAccounts();
  else loadCourtOccupancy();
}

byId('owner-accounts-retry').onclick = loadOwnerAccounts;
window.addEventListener('focus', () => {
  if (ownerAccountsVisible()) loadOwnerAccounts();
});

function button(text, action, cls = 'action') {
  const node = el('button', text, cls);
  node.type = 'button';
  node.onclick = action;
  return node;
}
function openPanel(title) {
  panelVersion++;
  const panelTitle = byId('panel-title');
  const newStep = !panel.open || panelTitle.textContent !== title;
  panel.classList.toggle('panel-enter', newStep);
  panelTitle.textContent = title;
  body.replaceChildren();
  feedback.textContent = '';
  if (!panel.open) {
    panel.showModal();
    sportdiMotion.enter(panel, {distance:10});
  } else if (newStep) {
    sportdiMotion.enter(body, {distance:5, duration:.16});
  }
  if (newStep) sportdiMotion.enter(panelTitle, {distance:16, duration:.5});
}
byId('close').onclick = () => panel.close();
panel.addEventListener('close', () => {
  if (panel.open) return;
  panelVersion++;
  sportdiMotion.cancel(panel);
  sportdiMotion.cancel(byId('panel-title'));
  sportdiMotion.cancel(body);
});
function setUser(value, {refreshChart = true} = {}) {
  user = value;
  byId('hero-login').hidden = Boolean(user);
  account.querySelector('span').textContent = ['OWNER', 'ADMIN'].includes(user?.role) ? 'Vào khu quản lý' : 'Đăng nhập quản lý';
  if (refreshChart) loadOwnerAccounts();
  document.dispatchEvent(new Event('sportdi:session'));
}
function authFields() {
  const form = el('form');
  for (const [title, name, type, autocomplete] of [
    ['Email', 'email', 'email', 'username'],
    ['Mật khẩu', 'password', 'password', 'current-password'],
  ]) {
    const input = el('input');
    Object.assign(input, {name, type, autocomplete, required:true});
    labeledField(form, title, input);
  }
  return form;
}

const initialSession = api('/auth/me').then(setUser).catch(() => setUser(null));
const bookingStates = {
  Pending:'Chờ chủ sân duyệt', Confirmed:'Đã xác nhận', Cancelled:'Đã hủy',
  Expired:'Hết hạn giữ chỗ', Completed:'Hoàn thành',
  Fully_Paid:'Đơn đã xử lý', Deposit_Paid:'Đơn đã xử lý',
};
function bookingStatus(row) {
  if (row.status === 'Cancelled' && row.approval_status === 'Rejected') return 'Chủ sân từ chối';
  if (row.status === 'Pending' && row.approval_status === 'Confirmed') return 'Đã được chủ sân duyệt';
  return bookingStates[row.status] || 'Chưa rõ trạng thái';
}
const rentalDays = ['T2','T3','T4','T5','T6','T7','CN'];
const pricePath = '/bookings/pricing';

function labeledField(parent, title, input) {
  const label = el('label',title);
  label.append(input);
  parent.append(label);
  return input;
}
function inputField(parent,title,type,value) {
  const input = el('input');
  Object.assign(input,{type,value,required:true});
  return labeledField(parent,title,input);
}
function slotInputs(parent, row = {}) {
  const box = el('fieldset');
  box.append(el('legend','Khung giờ cho thuê'));
  const name = inputField(box,'Tên khung','text',row.rule_name ?? '');
  name.maxLength = 120;
  const dayGroup = el('div', undefined, 'rental-days');
  const checks = rentalDays.map((day,index) => {
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean((row.days_of_week_mask ?? 127) & (1 << index));
    return labeledField(dayGroup,day,checkbox);
  });
  box.append(dayGroup);
  const start = inputField(box,'Từ giờ','time',row.start_time?.slice(0,5) ?? '18:00');
  const end = inputField(box,'Đến giờ','time',row.end_time?.slice(0,5) ?? '23:00');
  const rate = inputField(box,'Đơn giá (đồng/giờ)','number',row.price_per_hour ?? '');
  rate.min = '0';
  parent.append(box);
  return {box, read:()=>({rule_name:name.value.trim(),start_time:start.value,end_time:end.value,
    price_per_hour:Number(rate.value),days_of_week_mask:checks.reduce((m,c,i)=>m | (c.checked ? 1 << i : 0),0)})};
}

const courtSportDescriptions = {
  BADMINTON:'Cầu lông dùng vợt nhẹ và quả cầu, có thể chơi đơn hoặc đôi.',
  TABLE_TENNIS:'Bóng bàn chơi trên bàn có lưới, dùng vợt và bóng nhựa, có thể chơi đơn hoặc đôi.',
  PICKLEBALL:'Pickleball dùng vợt mặt cứng và bóng nhựa có lỗ, có thể chơi đơn hoặc đôi.',
  TENNIS:'Tennis dùng vợt căng dây và bóng nỉ, có thể chơi đơn hoặc đôi.',
};

function describeCourtSport(code) {
  return courtSportDescriptions[code] ?? '';
}

// Nghị quyết 1656/NQ-UBTVQH15, Điều 1, khoản 1–51.
const hanoiWards = Object.freeze([
  'Hoàn Kiếm', 'Cửa Nam', 'Ba Đình', 'Ngọc Hà', 'Giảng Võ', 'Hai Bà Trưng',
  'Vĩnh Tuy', 'Bạch Mai', 'Đống Đa', 'Kim Liên', 'Văn Miếu - Quốc Tử Giám',
  'Láng', 'Ô Chợ Dừa', 'Hồng Hà', 'Lĩnh Nam', 'Hoàng Mai', 'Vĩnh Hưng',
  'Tương Mai', 'Định Công', 'Hoàng Liệt', 'Yên Sở', 'Thanh Xuân', 'Khương Đình',
  'Phương Liệt', 'Cầu Giấy', 'Nghĩa Đô', 'Yên Hòa', 'Tây Hồ', 'Phú Thượng',
  'Tây Tựu', 'Phú Diễn', 'Xuân Đỉnh', 'Đông Ngạc', 'Thượng Cát', 'Từ Liêm',
  'Xuân Phương', 'Tây Mỗ', 'Đại Mỗ', 'Long Biên', 'Bồ Đề', 'Việt Hưng',
  'Phúc Lợi', 'Hà Đông', 'Dương Nội', 'Yên Nghĩa', 'Phú Lương', 'Kiến Hưng',
  'Thanh Liệt', 'Chương Mỹ', 'Sơn Tây', 'Tùng Thiện',
].sort(new Intl.Collator('vi').compare));

function areaKey(value = '') {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
}

function isHanoi(city) {
  return ['ha noi', 'thanh pho ha noi', 'tp ha noi', 'hanoi'].includes(areaKey(city ?? ''));
}

function facilityWard(facility) {
  if (!isHanoi(facility.city)) return '';
  return areaKey(facility.district ?? '').replace(/^(phuong|p) /, '');
}

function courtFacilityPicker(form, facilities, selectedFacility) {
  const ward = labeledField(form, 'Lọc cụm sân theo phường Hà Nội', el('select'));
  ward.add(new Option('Tất cả khu vực', ''));
  hanoiWards.forEach(name => ward.add(new Option(name, areaKey(name))));
  const facility = labeledField(form, 'Cụm sân', el('select'));
  facility.required = true;
  const status = el('p', undefined, 'court-facility-filter-status');
  status.setAttribute('role', 'status');
  form.append(status);

  function updateFacilities(preferred) {
    const matches = facilities.filter(item => !ward.value || facilityWard(item) === ward.value);
    facility.replaceChildren(...matches.map(item => new Option(item.facility_name, item.facility_id)));
    if (matches.some(item => String(item.facility_id) === String(preferred))) facility.value = String(preferred);
    if (!matches.length) facility.add(new Option('Không có cụm sân', ''));
    status.hidden = matches.length > 0;
    status.textContent = matches.length ? '' : 'Bạn chưa có cụm sân đang hoạt động ở phường này. Hãy chọn phường khác hoặc thêm cụm sân.';
  }
  ward.addEventListener('change', () => updateFacilities(facility.value));
  updateFacilities(selectedFacility);
  return facility;
}

async function createCourtPanel({selectedFacility, sportCode, onCreated} = {}) {
  openPanel('Thêm sân');
  const version = panelVersion;
  try {
    const [facilities,sports] = await Promise.all([api('/facilities/mine'),api('/facilities/sports')]);
    if (version !== panelVersion) return;
    const activeFacilities = facilities.filter(f => Number(f.is_active) === 1);
    if (!activeFacilities.length || !sports.length) {
      feedback.textContent = 'Cần có cụm sân của bạn và môn thể thao trước khi thêm sân.';
      return;
    }
    const form = el('form');
    const facility = courtFacilityPicker(form, activeFacilities, selectedFacility);
    const sport = labeledField(form,'Môn thể thao',el('select'));
    sports.forEach(s=>sport.add(new Option(s.name,s.sport_code)));
    if (sportCode) {
      sport.value = sportCode;
      if (!sport.value) {
        sport.add(new Option('Chọn môn đang hoạt động', ''));
        sport.value = '';
        feedback.textContent = 'Môn đã chọn hiện chưa có trong danh mục hoạt động.';
      }
    }
    sport.required = true;
    const sportNote = el('p');
    const updateSportNote = () => { sportNote.textContent = describeCourtSport(sport.value); };
    sport.addEventListener('change', updateSportNote);
    updateSportNote();
    form.append(sportNote);
    const name = inputField(form,'Tên sân','text','');
    name.maxLength = 120;
    const image = inputField(form,'URL ảnh sân (không bắt buộc)','url','');
    image.required = false;
    image.maxLength = 500;
    const approval = labeledField(form,'Yêu cầu duyệt đơn',el('input'));
    approval.type = 'checkbox';
    const list = el('div');
    form.append(el('p','Kiểm tra các khung mẫu và đơn giá trước khi lưu sân.'),list);
    const entries = new Map();
    function add(row) {
      const {box, read} = slotInputs(list,row);
      entries.set(box, read);
      box.append(button('Bỏ khung này',()=>{ entries.delete(box); box.remove(); },'text-btn'));
    }
    for (const [rule_name,days_of_week_mask,start_time,end_time,price_per_hour] of [
      ['Giờ thường T2–T6',31,'05:00','18:00',55000],['Giờ vàng T2–T6',31,'18:00','23:00',90000],
      ['Ban ngày T7–CN',96,'05:00','17:30',57500],['Chiều tối T7–CN',96,'17:30','23:00',100000]
    ]) add({rule_name,days_of_week_mask,start_time,end_time,price_per_hour});
    const save = el('button','Lưu sân và lịch cho thuê','action');
    form.append(button('Thêm khung',()=>add()),save);
    body.append(form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!entries.size) {feedback.textContent='Cần ít nhất một khung cho thuê.';return;}
      save.disabled = true;
      try {
        const result = await api('/facilities/'+facility.value+'/courts',{
          court_name:name.value,sport_type:sport.value,requires_approval:approval.checked,
          image_url:image.value.trim() || null,
          rental_slots:Array.from(entries.values(), read=>read())});
        if (onCreated) onCreated(facility.value, version === panelVersion);
        else if (version === panelVersion) await pricingPanel(String(result.court_id));
      } catch (err) {if (version === panelVersion) feedback.textContent = err.message;}
      finally {save.disabled = false;}
    };
  } catch (err) {if (version === panelVersion) feedback.textContent = err.message;}
}

async function pricingPanel(scope) {
  openPanel('Quản lý bảng giá');
  const version = panelVersion;
  try {
    const {courts} = await api(pricePath);
    if (version !== panelVersion) return;
    if (user.role === 'OWNER') body.append(button('Thêm sân', () => createCourtPanel()));
    if (!courts.length) {body.append(el('p','Chưa có sân để cấu hình.')); return;}
    const choose = labeledField(body,'Chọn sân',el('select'));
    courts.forEach(c=>choose.add(new Option(c.facility_name+' · '+c.court_name,c.court_id)));
    if (typeof scope === 'string') choose.value = scope;
    const target = choose.value;
    choose.onchange = ()=>pricingPanel(choose.value);
    const rows = await api(pricePath+'/'+target);
    if (version !== panelVersion) return;
    if (!rows.length) body.append(el('p','Chưa có khung giờ cho thuê. Sân chưa nhận đặt.'));
    for (const row of rows) {
      const days = rentalDays.filter((_,i)=>row.days_of_week_mask & (1 << i));
      body.append(el('strong',row.rule_name),el('p',days.join(', ')+' · '+row.start_time.slice(0,5)+'–'+
        row.end_time.slice(0,5)+' · '+money.format(row.price_per_hour)+'/giờ'+(row.is_active ? '' : ' · Đã tắt')));
      if (row.editable) body.append(button('Sửa',()=>edit(row)));
    }
    body.append(button('Thêm khung cho thuê',()=>edit()));
    function edit(row) {
      openPanel(row ? 'Sửa khung cho thuê' : 'Thêm khung cho thuê');
      const version = panelVersion;
      const form = el('form');
      const fields = slotInputs(form,row);
      const active = labeledField(form,'Đang cho thuê',el('input'));
      active.type = 'checkbox';
      active.checked = row?.is_active !== 0;
      const save = el('button','Lưu khung giờ','action');
      form.append(save,button('Quay lại',()=>pricingPanel(target),'text-btn'));
      body.append(form);
      form.onsubmit = async event => {
        event.preventDefault(); save.disabled = true;
        try {
          await api(pricePath,{...fields.read(),court_id:Number(target),rule_id:row?.rule_id ?? null,is_active:active.checked});
          if (version === panelVersion) await pricingPanel(target);
        } catch (err) {if (version === panelVersion) feedback.textContent = err.message;}
        finally {save.disabled = false;}
      };
    }
  } catch (err) {if (version === panelVersion) feedback.textContent = err.message;}
}
