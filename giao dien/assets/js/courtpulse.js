const byId = (id) => document.getElementById(id);
const coverProgress = byId('cover-progress');
const coverButtons = [...coverProgress.querySelectorAll('button')];
const coverSlides = byId('hero').querySelectorAll('.cover-slide');
const coverCopy = byId('hero').querySelectorAll('.cover-copy > div');
// Index 0 is the volleyball photo underneath the other backgrounds.
let coverIndex = 0;

function syncCoverProgress() {
  coverProgress.style.setProperty('--cover-timer-state', document.hidden ? 'paused' : 'running');
}

function showCover(index) {
  if (index === coverIndex) return;
  coverButtons[coverIndex].removeAttribute('aria-current');
  coverIndex = index;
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
    '#hero .cover-inner',
    '#about .section-title', '.about-panel',
    '#why-us-title', '.why-us-intro', '.why-us-options details', '.why-us-visual',
    '#booking-comparison-title', '.comparison-card', '.comparison-summary',
    '#work-process .section-title', '.process-question', '.process-choices', '.process-panels',
    '#finder', '#results', '#sports .section-title', '#sports .sport',
    '#reviews .section-title', '.reviews-layout', '.footer-grid', '.footer-bottom',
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
    revealObserver.observe(section);
  }
}

const processChoices = byId('process-choices').querySelectorAll('button');
const workProcess = byId('work-process');
let courtCountsLoading = false;
let occupancyLoading = false;

processChoices.forEach(choice => {
  choice.addEventListener('click', () => {
    const playerSelected = choice.getAttribute('aria-controls') === 'process-player';
    workProcess.classList.add('has-active-role');
    workProcess.classList.toggle('is-player-view', playerSelected);
    workProcess.classList.toggle('is-owner-view', !playerSelected);
    processChoices.forEach(option => {
      const selected = option === choice;
      option.setAttribute('aria-pressed', String(selected));
      byId(option.getAttribute('aria-controls')).inert = !selected;
    });
    if (playerSelected) loadCourtCounts();
    else loadCourtOccupancy();
  });
});

const finder = byId('finder');
const startFinder = byId('start-finder');

function openFinder(focusField) {
  byId('finder-area').hidden = false;
  startFinder.setAttribute('aria-expanded', 'true');
  finder.scrollIntoView({block:'center'});
  focusField.focus({preventScroll:true});
}

startFinder.addEventListener('click', () => openFinder(finder.elements.sport));
byId('sports').querySelectorAll('[data-sport]').forEach(option => {
  option.addEventListener('click', () => {
    finder.elements.sport.value = option.dataset.sport;
    openFinder(finder.elements.date);
  });
});

const panel = byId('panel');
const body = byId('panel-body');
const feedback = byId('feedback');
const account = byId('account');
const matches = byId('matches');
const money = new Intl.NumberFormat('vi-VN', {style:'currency', currency:'VND'});
let user = null;
let searchVersion = 0;
let panelVersion = 0;

function vnDate(offsetDays = 0) {
  return new Date(Date.now() + (7 + 24 * offsetDays) * 3600000).toISOString().slice(0,10);
}
finder.elements.date.min = vnDate();
finder.elements.date.value = vnDate(1);

async function api(path, data) {
  const options = data === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)};
  const response = await fetch('/api' + path, options);
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.error || 'Chưa thể kết nối dịch vụ. Vui lòng thử lại.');
  return json;
}
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

async function loadCourtCounts() {
  if (courtCountsLoading) return;
  courtCountsLoading = true;
  const status = byId('court-chart-status');
  const bars = byId('court-chart-bars');
  status.textContent = 'Đang tải số liệu…';
  bars.replaceChildren();
  try {
    const { total, sports } = await api('/facilities/court-counts');
    const bySport = new Map(sports.map(({ sport_code, name, court_count }) => [
      sport_code, { name, count: Number(court_count) },
    ]));
    for (const { value, textContent } of finder.elements.sport.options) {
      if (!value) continue;
      bySport.set(value, { name: textContent, count: bySport.get(value)?.count ?? 0 });
    }
    const rows = [...bySport.values()].sort((a, b) => b.count - a.count);
    status.textContent = `Tổng cộng ${total} sân`;
    const max = Math.max(1, ...rows.map(sport => sport.count));
    for (const { name, count } of rows) {
      const item = el('li');
      const label = el('div', undefined, 'court-chart-label');
      label.append(el('span', name), el('strong', String(count)));
      const track = el('div', undefined, 'court-chart-track');
      track.setAttribute('aria-hidden', 'true');
      const fill = el('span');
      fill.style.setProperty('--court-bar-width', `${100 * count / max}%`);
      track.append(fill);
      item.append(label, track);
      bars.append(item);
    }
  } catch (error) {
    status.textContent = error.message;
  } finally {
    courtCountsLoading = false;
  }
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
function button(text, action, cls = 'action') {
  const node = el('button', text, cls);
  node.type = 'button';
  node.onclick = action;
  return node;
}
function openPanel(title) {
  panelVersion++;
  byId('panel-title').textContent = title;
  body.replaceChildren();
  feedback.textContent = '';
  if (!panel.open) panel.showModal();
}
byId('close').onclick = () => panel.close();
panel.addEventListener('close', () => panelVersion++);
function setUser(value) {
  user = value;
  account.querySelector('span').textContent = user?.full_name || 'Đăng nhập';
}
function auth(then, register = false) {
  openPanel(register ? 'Tạo tài khoản người chơi' : 'Đăng nhập');
  const form = el('form');
  const fields = register ? [['Họ và tên','full_name','text','name'],['Số điện thoại','phone','tel','tel']] : [];
  fields.push(['Email','email','email','email'],['Mật khẩu','password','password',register ? 'new-password':'current-password']);
  for (const [title,name,type,autocomplete] of fields) {
    const label = el('label',title);
    const input = el('input');
    Object.assign(input,{name,type,autocomplete,required:true});
    label.append(input);
    form.append(label);
  }
  const submit = el('button',register ? 'Tạo tài khoản' : 'Đăng nhập','action');
  form.append(submit);
  body.append(form,button(register ? 'Đã có tài khoản? Đăng nhập' : 'Tạo tài khoản mới',()=>auth(then,!register),'text-btn'));
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    const values = Object.fromEntries(new FormData(form));
    try {
      if (register) await api('/auth/register',values);
      setUser(await api('/auth/login',{email:values.email,password:values.password}));
      if (then) then(); else panel.close();
    } catch (error) { feedback.textContent = error.message; }
    finally { submit.disabled = false; }
  };
}
account.onclick = () => {
  if (!user) return auth();
  openPanel(user.full_name);
  if (['ADMIN','OWNER'].includes(user.role)) body.append(button('Quản lý bảng giá', pricingPanel));
  body.append(el('p',user.email),button('Đăng xuất',async () => {
    try { await api('/auth/logout',{}); setUser(null); panel.close(); }
    catch (e) { feedback.textContent = e.message; }
  }));
};
api('/auth/me').then(setUser).catch(()=>{});
async function historyPanel() {
  if (!user) return auth(historyPanel);
  openPanel('Lịch của tôi');
  const version = panelVersion;
  feedback.textContent = 'Đang tải lịch…';
  const states = {Pending:'Chờ xử lý',Cancelled:'Đã hủy',Expired:'Hết hạn',Fully_Paid:'Đã thanh toán',Deposit_Paid:'Đã đặt cọc',Completed:'Hoàn thành'};
  try {
    const bookings = await api('/bookings/me');
    if (version !== panelVersion) return;
    feedback.textContent = bookings.length ? '' : 'Bạn chưa có lịch đặt sân.';
    for (const row of bookings) {
      const card = el('article',undefined,'item');
      const details = el('div');
      details.append(el('strong',row.court_name),el('p',row.facility_name),el('p',row.start_time+' · '+(states[row.status] || row.status)));
      card.append(details);
      if (row.status === 'Pending') card.append(button('Hủy lịch',() => {
        openPanel('Hủy lịch đặt sân?');
        body.append(el('p',row.court_name+' · '+row.start_time),button('Giữ lịch',historyPanel,'text-btn'),button('Xác nhận hủy',async event=>{
          const trigger = event.currentTarget; trigger.disabled = true;
          try { await api('/bookings/'+row.booking_id+'/cancel',{}); await historyPanel(); }
          catch (e) { feedback.textContent=e.message; trigger.disabled=false; }
        }));
      },'text-btn'));
      body.append(card);
    }
  } catch(e) { if(version===panelVersion) feedback.textContent=e.message; }
}
byId('history').onclick = historyPanel;
async function reserve(court, slot) {
  if (!user) return auth(()=>reserve(court,slot));
  openPanel('Xác nhận đặt sân');
  const version = panelVersion;
  const selection = {court_id:Number(court.court_id), start_time:slot.start, end_time:slot.end};
  feedback.textContent = 'Đang tính tiền sân…';
  let amount;
  try {
    ({amount} = await api('/bookings/quote', selection));
  } catch (error) {
    if (version === panelVersion) feedback.textContent = error.message;
    return;
  }
  if (version !== panelVersion) return;
  feedback.textContent = '';
  const submit = button('Đặt sân',async () => {
    submit.disabled=true;
    try {
      const booking = await api('/bookings',{...selection, expected_rent:amount});
      openPanel('Đã tạo đơn đặt sân');
      body.append(el('p',court.court_name+' · '+slot.start),el('p','Mã đơn: '+booking.booking_code),button('Xem lịch của tôi',historyPanel));
      finder.requestSubmit();
    } catch(e) { feedback.textContent=e.message; submit.disabled=false; }
  });
  body.append(el('strong',court.court_name+' · '+court.facility_name),el('p',slot.start+' – '+slot.end.slice(11)),el('p','Tiền sân: '+money.format(amount)));
  if(court.cancel_before_minutes!=null) body.append(el('p','Hạn hủy trước giờ chơi: '+court.cancel_before_minutes+' phút.'));
  body.append(submit);
}
finder.onsubmit = async event => {
  event.preventDefault();
  const version = ++searchVersion;
  const fields = finder.elements;
  const start = fields.date.value+' '+fields.time.value;
  const instant = Date.parse(start.replace(' ','T')+':00+07:00');
  const minutes = Number(fields.minutes.value);
  const end = new Date(instant+(minutes+420)*60000).toISOString().slice(0,16).replace('T',' ');
  const slot = {start,end,minutes};
  byId('results').hidden=false;
  if(!panel.open) byId('results').scrollIntoView({block:'start'});
  if (instant<=Date.now()) { matches.textContent='Hãy chọn giờ bắt đầu trong tương lai.'; return; }
  matches.textContent='Đang tìm sân…';
  const query = new URLSearchParams({start_time:start,end_time:end,show_outside:"1"});
  if(fields.sport.value) query.set('sport_type',fields.sport.value);
  try {
    const rows = await api('/facilities/search?'+query);
    if (version!==searchVersion) return;
    matches.textContent=rows.length ? '' : 'Chưa có sân trống. Bạn có thể đổi môn hoặc khung giờ.';
    const outside = el("section");
    outside.append(el("h3","Ngoài khung giờ sân cho thuê"));
    for(const court of rows) {
      if (court.rental_amount == null) { outside.append(el("p",court.court_name+" · "+court.facility_name)); continue; }
      const details=el('div');
      details.append(el('strong',court.court_name+' · '+court.facility_name),el('p',court.address+' · '+court.district),el('p','Tiền thuê cho lượt này: '+money.format(court.rental_amount)));
      const card=el('article',undefined,'item');
      card.append(details,button('Chọn sân',()=>reserve(court,slot)));
      matches.append(card);
    }
    if (outside.children.length > 1) matches.append(outside);
  } catch(e) { if(version===searchVersion) matches.textContent=e.message; }
};
const sportMenu = byId('sport-menu');
document.addEventListener('click', event => {
  if (!sportMenu.contains(event.target)) sportMenu.open = false;
});
sportMenu.addEventListener('keydown', event => {
  if (event.key === 'Escape' && sportMenu.open) {
    sportMenu.open = false;
    sportMenu.querySelector('summary').focus();
  }
});
for(const option of sportMenu.querySelectorAll('[data-sport]')) option.onclick=()=>{
  sportMenu.open = false;
  finder.elements.sport.value=option.dataset.sport;
  if (finder.closest('[hidden]')) {
    sportMenu.querySelector('summary').focus();
    return;
  }
  finder.scrollIntoView({block:'center'});
  finder.elements.date.focus({preventScroll:true});
};

const reviewForm = byId('review-form');
const reviewSubmit = byId('review-submit');
const reviewFeedback = byId('review-feedback');
const reviewList = byId('review-list');
const reviewListStatus = byId('review-list-status');

async function loadReviews() {
  reviewListStatus.textContent = 'Đang tải đánh giá…';
  try {
    const reviews = await api('/reviews');
    reviewList.replaceChildren(...reviews.map(review => {
      const entry = el('li', undefined, 'review-entry');
      const header = el('div', undefined, 'review-entry-head');
      const stars = el('span', '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating), 'review-stars');
      stars.setAttribute('role', 'img');
      stars.setAttribute('aria-label', `${review.rating} trên 5 sao`);
      header.append(el('strong', review.full_name), stars);
      entry.append(header, el('p', review.comment));
      return entry;
    }));
    reviewListStatus.textContent = reviews.length ? '' : 'Chưa có đánh giá nào.';
  } catch (error) {
    reviewListStatus.textContent = error.message;
  }
}

reviewForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!user) {
    auth(() => {
      panel.close();
      reviewForm.requestSubmit();
    });
    return;
  }

  const values = new FormData(reviewForm);
  reviewSubmit.disabled = true;
  reviewFeedback.textContent = 'Đang gửi đánh giá…';
  try {
    const result = await api('/reviews', {
      rating: Number(values.get('rating')),
      comment: values.get('comment'),
    });
    reviewForm.reset();
    reviewFeedback.textContent = result.message;
    await loadReviews();
  } catch (error) {
    reviewFeedback.textContent = error.message;
  } finally {
    reviewSubmit.disabled = false;
  }
});

loadReviews();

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
  const checks = rentalDays.map((day,index) => {
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean((row.days_of_week_mask ?? 127) & (1 << index));
    return labeledField(box,day,checkbox);
  });
  const start = inputField(box,'Từ giờ','time',row.start_time?.slice(0,5) ?? '18:00');
  const end = inputField(box,'Đến giờ','time',row.end_time?.slice(0,5) ?? '23:00');
  const rate = inputField(box,'Đơn giá (đồng/giờ)','number',row.price_per_hour ?? '');
  rate.min = '0';
  parent.append(box);
  return {box, read:()=>({rule_name:name.value.trim(),start_time:start.value,end_time:end.value,
    price_per_hour:Number(rate.value),days_of_week_mask:checks.reduce((m,c,i)=>m | (c.checked ? 1 << i : 0),0)})};
}

async function createCourtPanel() {
  openPanel('Thêm sân');
  const version = panelVersion;
  try {
    const [facilities,sports] = await Promise.all([api('/facilities/mine'),api('/facilities/sports')]);
    if (version !== panelVersion) return;
    if (!facilities.length || !sports.length) {
      feedback.textContent = 'Cần có cụm sân của bạn và môn thể thao trước khi thêm sân.';
      return;
    }
    const form = el('form');
    const facility = labeledField(form,'Cụm sân',el('select'));
    facilities.forEach(f=>facility.add(new Option(f.facility_name,f.facility_id)));
    const sport = labeledField(form,'Môn thể thao',el('select'));
    sports.forEach(s=>sport.add(new Option(s.name,s.sport_code)));
    const name = inputField(form,'Tên sân','text','');
    name.maxLength = 120;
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
          rental_slots:Array.from(entries.values(), read=>read())});
        if (version === panelVersion) await pricingPanel(String(result.court_id));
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
    if (user.role === 'OWNER') body.append(button('Thêm sân',createCourtPanel));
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
