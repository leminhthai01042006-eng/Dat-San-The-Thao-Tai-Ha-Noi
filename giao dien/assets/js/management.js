(() => {
  const workspace = byId('management');
  const landing = byId('landing');
  const heading = byId('management-heading');
  const description = byId('management-description');
  const notice = byId('management-notice');
  const outlet = byId('management-view');
  const pageActions = byId('management-page-actions');
  const landingCover = byId('hero');
  const backToLogin = byId('management-back-to-login');
  const trail = byId('management-guest-trail').getContext('2d');
  if (trail) {
    trail.strokeStyle = '#fff';
    trail.lineWidth = 3;
    trail.lineCap = 'round';
    trail.setLineDash([25, 18]);
    trail.beginPath();
    trail.moveTo(8, 454);
    trail.bezierCurveTo(104, 362, 180, 458, 260, 366);
    trail.bezierCurveTo(426, 174, 563, 306, 632, 225);
    trail.bezierCurveTo(731, 87, 782, 69, 913, 55);
    trail.quadraticCurveTo(937, 49, 955, 9);
    trail.stroke();
  }
  const guestContent = heading.parentElement;
  const glowPointer = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const glowControls = 'button:enabled, .guest-booking-link, input:not([type=radio]):enabled, .management-role-choices label';
  let glowingControl;
  let glowingForm;

  function updateGuestGlow(previous, target, event) {
    if (previous !== target) previous?.removeAttribute('data-guest-glow');
    if (!target) return;
    const bounds = target.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    target.style.setProperty('--guest-glow-x', `${x * 100}%`);
    target.style.setProperty('--guest-glow-y', `${event.clientY - bounds.top}px`);
    target.style.setProperty('--guest-glow-hue', `${211 + 270 * x}`);
    target.setAttribute('data-guest-glow', '');
    return target;
  }

  function clearGuestGlow() {
    glowingControl = updateGuestGlow(glowingControl);
    glowingForm = updateGuestGlow(glowingForm);
  }

  guestContent.addEventListener('pointermove', event => {
    if (!workspace.classList.contains('is-guest') || !glowPointer.matches || event.pointerType === 'touch') return;
    glowingControl = updateGuestGlow(glowingControl, event.target.closest(glowControls), event);
    glowingForm = updateGuestGlow(glowingForm, event.target.closest('.management-guest-form'), event);
  });
  guestContent.addEventListener('pointerleave', clearGuestGlow);
  glowPointer.addEventListener('change', clearGuestGlow);

  let glowingManagementFrame;
  function clearManagementGlow() {
    glowingManagementFrame?.removeAttribute('data-management-glow');
    glowingManagementFrame = undefined;
  }

  outlet.addEventListener('pointermove', event => {
    if (!workspace.classList.contains('is-management-dark') || !glowPointer.matches || event.pointerType === 'touch') return;
    const frame = event.target.closest('.management-glow-frame');
    if (frame !== glowingManagementFrame) clearManagementGlow();
    if (!frame) return;
    const bounds = frame.getBoundingClientRect();
    frame.style.setProperty('--management-glow-x', (event.clientX - bounds.left) + 'px');
    frame.style.setProperty('--management-glow-y', (event.clientY - bounds.top) + 'px');
    frame.setAttribute('data-management-glow', '');
    glowingManagementFrame = frame;
  }, {passive:true});
  outlet.addEventListener('pointerleave', clearManagementGlow);
  glowPointer.addEventListener('change', clearManagementGlow);

  const links = workspace.querySelectorAll('[data-management-role]');
  const bookingDot = byId('management-booking-dot');
  const bookingLink = bookingDot.closest('a');
  const routes = {
    facilities:'#quan-ly/cum-san',
    bookings:'#quan-ly/don-dat',
    customers:'#quan-ly/khach-hang',
    cashFlow:'#quan-ly/dong-tien',
    overview:'#quan-ly/tong-quan',
    accounts:'#quan-ly/tai-khoan',
  };
  const sportTiles = byId('sports').querySelectorAll('button[data-sport]');
  const addCourtRoutes = new Map([...sportTiles].map(tile => [
    routes.facilities + '/them-san/' + tile.dataset.sport.toLowerCase(), tile.dataset.sport,
  ]));
  const facilitySportRoutes = new Map([...addCourtRoutes].map(([route, code]) => [code, route]));
  const courtStates = {Available:'Đang nhận đặt', Maintenance:'Đang bảo trì', Inactive:'Tạm ngừng'};
  const accountStates = {Active:'Đang hoạt động', Locked:'Đã khóa', Inactive:'Chưa kích hoạt'};
  const roleNames = {OWNER:'Chủ sân', ADMIN:'Quản trị viên', USER:'Người chơi'};
  const ownerRoutes = [routes.facilities, routes.bookings, routes.customers, routes.cashFlow];
  let cashFlowDays = '30';
  const adminRoutes = [routes.overview, routes.accounts];
  const roleHomes = {OWNER:routes.bookings, ADMIN:routes.overview};
  const ownerRegistrationRoute = '#quan-ly/dang-ky-chu-san';
  const ownerRegistrationApi = '/admin/owner-registration';
  const bookingFilters = {Pending:'Đơn chờ xử lý', Confirmed:'Đã xác nhận', Cancelled:'Đã hủy hoặc từ chối', Expired:'Hết hạn', Completed:'Hoàn thành'};
  const dateFormat = new Intl.DateTimeFormat('vi-VN', {
    timeZone:'Asia/Ho_Chi_Minh', dateStyle:'short', timeStyle:'short',
  });
  const countFormat = new Intl.NumberFormat('vi-VN');
  const priceSports = new Map([['BADMINTON', 'Cầu lông'], ['TABLE_TENNIS', 'Bóng bàn'],
    ['PICKLEBALL', 'Pickleball'], ['TENNIS', 'Tennis']]);
  let ready = false;
  let version = 0;
  let facilityId = '';
  let filters = {status:'', facility_id:'', date:''};
  let customerSearch = '';
  let customerFacilityId = '';
  let displayedScreen = '';
  let textObserver;
  let overviewObserver;
  let priceObserver;
  let bookingWatch;

  function showNotice(message, isError = false) {
    notice.hidden = !message;
    notice.className = isError ? 'management-notice is-error' : 'management-notice';
    notice.textContent = message;
  }

  function withControlIcon(control, icon) {
    const symbol = el('i', undefined, 'bi bi-' + icon);
    symbol.setAttribute('aria-hidden', 'true');
    control.prepend(symbol);
    return control;
  }

  function managementButton(text, action, style = 'secondary', icon) {
    const control = button(text, action, 'management-button is-' + style);
    return icon ? withControlIcon(control, icon) : control;
  }

  function updateMapsLink(link, query) {
    link.hidden = !query;
    if (!query) {
      link.removeAttribute('href');
      return;
    }
    const url = new URL('https://www.google.com/maps/search/');
    url.search = new URLSearchParams({api:'1', query}).toString();
    link.href = url.href;
  }

  function mapsAddressLink(text) {
    const link = el('a', text, 'management-button is-secondary facility-maps-link');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return withControlIcon(link, 'geo-alt');
  }

  function mapsQuery(address, district, city) {
    if (!address?.trim()) return '';
    return [address, district, city].map(part => part?.trim()).filter(Boolean).join(', ');
  }

  function readCoordinates(value) {
    const match = /^([+-]?\d{1,3}(?:\.\d{1,7})?)\s*,\s*([+-]?\d{1,3}(?:\.\d{1,7})?)$/.exec(value.trim());
    if (!match) return null;
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    return {latitude, longitude};
  }

  function coordinatesQuery({latitude, longitude}) {
    return [latitude, longitude].map(value => value.toFixed(7).replace(/\.?0+$/, '')).join(',');
  }

  function mapsFields(form, row, address, district, city) {
    const help = el('p', 'Mở Google Maps, bấm chuột phải vào vị trí sân rồi sao chép cặp tọa độ. Dán vào ô bên dưới và xem lại ghim trước khi lưu.');
    help.id = 'facility-pin-help';
    const search = mapsAddressLink('Tìm địa chỉ trên Google Maps');
    const preview = mapsAddressLink('Xem ghim trên Google Maps');
    const saved = row.latitude != null && row.longitude != null ? row.latitude + ', ' + row.longitude : '';
    form.append(search, help);
    const input = textField(form, 'Tọa độ ghim (vĩ độ, kinh độ)', saved, 40, 'text', false);
    input.placeholder = '21.028511, 105.804817';
    input.setAttribute('aria-describedby', help.id);
    form.append(preview);

    const updateSearch = () => updateMapsLink(search, mapsQuery(address.value, district.value, city.value));
    const updatePin = () => {
      const coordinates = readCoordinates(input.value);
      input.setCustomValidity(input.value.trim() && !coordinates
        ? 'Nhập vĩ độ và kinh độ, ngăn cách bằng dấu phẩy. Dùng tối đa 7 chữ số thập phân.' : '');
      updateMapsLink(preview, coordinates ? coordinatesQuery(coordinates) : '');
    };
    for (const field of [address, district, city]) field.addEventListener('input', updateSearch);
    input.addEventListener('input', updatePin);
    updateSearch();
    updatePin();
    return () => readCoordinates(input.value) ?? {latitude:null, longitude:null};
  }

  function group(...children) {
    const node = el('div', undefined, 'management-actions');
    node.append(...children);
    return node;
  }

  function badge(text, tone) {
    return el('span', text, 'management-badge is-' + tone);
  }

  function bookingBadge(row) {
    const tone = row.status === 'Confirmed' ? 'positive' : row.status === 'Pending' ? 'attention' : 'neutral';
    return badge(bookingStatus(row), tone);
  }

  function state(text) {
    return el('p', text, 'management-state');
  }

  function dateTime(value) {
    if (!value) return '';
    const date = new Date(value.replace(' ', 'T') + '+07:00');
    return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
  }

  function select(options, selected) {
    const field = el('select');
    for (const [value, label] of options) field.add(new Option(label, value));
    field.value = selected;
    return field;
  }

  function handleError(error, current) {
    if (current !== version) return;
    if (error.status === 401) {
      if (panel.open) panel.close();
      setUser(null);
      showNotice('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', true);
      return;
    }
    showNotice(error.message, true);
  }

  async function act(event, path, data, method, success, refreshOnConflict = false) {
    const trigger = event.currentTarget;
    const current = version;
    const buttons = [...trigger.parentElement.querySelectorAll('button')].filter(item => !item.disabled);
    buttons.forEach(item => { item.disabled = true; });
    showNotice('');
    try {
      await api(path, data, method);
      if (current === version) render(false, success);
    } catch (error) {
      if (current === version && refreshOnConflict && error.status === 409) {
        render(false, error.message, true);
      } else {
        handleError(error, current);
      }
    } finally {
      buttons.forEach(item => { item.disabled = false; });
    }
  }

  function saveForm(title, build, path, method, success, onSaved) {
    openPanel(title);
    const current = version;
    const dialogVersion = panelVersion;
    const form = el('form');
    const read = build(form);
    const submit = el('button', 'Lưu thay đổi', 'action');
    form.append(submit, button('Hủy', () => panel.close(), 'text-btn'));
    body.append(form);
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      feedback.textContent = '';
      try {
        const result = await api(path, read(), method);
        if (dialogVersion === panelVersion) panel.close();
        if (current === version) {
          onSaved?.(result);
          render(false, success);
        }
      } catch (error) {
        if (error.status === 401) handleError(error, current);
        else if (dialogVersion === panelVersion) feedback.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    };
  }

  function textField(form, title, value, maxLength, type = 'text', required = true) {
    const field = inputField(form, title, type, value ?? '');
    Object.assign(field, {maxLength, required});
    return field;
  }

  function editFacility(facility, sportOptions = [], requestedSport) {
    const isEdit = Boolean(facility);
    const row = facility ?? {};
    let selectedSport = sportOptions.some(([code]) => code === requestedSport) ? requestedSport : '';
    saveForm(isEdit ? 'Sửa cụm sân' : 'Thêm cụm sân', form => {
      if (!isEdit && sportOptions.length) {
        const sports = el('fieldset', undefined, 'facility-sport-field');
        const choices = el('div', undefined, 'facility-sport-choices');
        const note = el('p', describeCourtSport(selectedSport));
        note.setAttribute('role', 'status');
        for (const [code, name] of sportOptions) {
          const option = el('label');
          const input = el('input', undefined, 'visually-hidden');
          Object.assign(input, {type:'radio', name:'facility_sport', value:code, checked:code === selectedSport});
          const check = el('i', undefined, 'bi bi-check-lg');
          check.setAttribute('aria-hidden', 'true');
          option.append(input, check, el('span', name));
          choices.append(option);
        }
        choices.onchange = event => {
          selectedSport = event.target.value;
          note.textContent = describeCourtSport(selectedSport);
        };
        sports.append(el('legend', 'Chọn môn thể thao'), choices, note);
        form.append(sports);
      }
      const name = textField(form, 'Tên cụm sân', row.facility_name, 150);
      const address = textField(form, 'Địa chỉ', row.address, 255);
      const district = textField(form, 'Phường / khu vực', row.district, 100);
      const city = textField(form, 'Tỉnh / thành phố', row.city ?? 'Hà Nội', 100);
      const wardOptions = el('datalist');
      wardOptions.id = 'facility-hanoi-wards';
      wardOptions.append(...hanoiWards.map(ward => new Option(ward, ward)));
      form.append(wardOptions);
      const updateWardOptions = () => {
        if (isHanoi(city.value)) district.setAttribute('list', wardOptions.id);
        else district.removeAttribute('list');
      };
      city.addEventListener('input', updateWardOptions);
      updateWardOptions();
      const coordinates = mapsFields(form, row, address, district, city);
      const hotline = textField(form, 'Điện thoại liên hệ', row.hotline, 16, 'tel');
      hotline.pattern = '\\+?[0-9]{8,15}';
      const image = textField(form, 'URL ảnh cụm sân (không bắt buộc)', row.image_url, 500, 'url', false);
      const cancel = inputField(form, 'Hạn hủy trước giờ chơi (phút)', 'number', row.cancel_before_minutes ?? '');
      Object.assign(cancel, {min:'0', max:'10080', step:'1', required:false});
      let open;
      let close;
      if (isEdit) {
        open = inputField(form, 'Giờ mở cửa', 'time', row.open_time.slice(0, 5));
        close = inputField(form, 'Giờ đóng cửa', 'time', row.close_time.slice(0, 5));
      }
      return () => ({
        facility_name:name.value.trim(), address:address.value.trim(),
        district:district.value.trim(), city:city.value.trim(), hotline:hotline.value.trim(),
        ...coordinates(),
        image_url:image.value.trim() || null,
        ...(cancel.value !== '' && {cancel_before_minutes:Number(cancel.value)}),
        ...(isEdit && {open_time:open.value, close_time:close.value}),
      });
    }, isEdit ? '/facilities/' + row.facility_id : '/facilities', isEdit ? 'PUT' : 'POST',
    isEdit ? 'Đã cập nhật cụm sân.' : 'Đã thêm cụm sân.', result => {
      if (!isEdit) {
        facilityId = String(result.facility_id);
        if (selectedSport) history.replaceState(null, '', facilitySportRoutes.get(selectedSport));
      }
    });
  }

  function editCourt(path, court) {
    saveForm('Sửa thông tin sân', form => {
      const name = textField(form, 'Tên sân', court.court_name, 120);
      const price = inputField(form, 'Giá niêm yết (đồng/giờ)', 'number', court.price_per_hour);
      Object.assign(price, {min:'0', max:'9999999999', step:'1'});
      const image = textField(form, 'URL ảnh sân (không bắt buộc)', court.image_url, 500, 'url', false);
      const approval = labeledField(form, 'Yêu cầu duyệt đơn', el('input'));
      Object.assign(approval, {type:'checkbox', checked:Boolean(Number(court.requires_approval))});
      return () => ({
        court_name:name.value.trim(), price_per_hour:Number(price.value),
        image_url:image.value.trim() || null, requires_approval:approval.checked,
      });
    }, path, 'PUT', 'Đã cập nhật thông tin sân.');
  }

  async function facilitiesView(current, requestedSport) {
    const [facilities, sports] = await Promise.all([api('/facilities/mine'), api('/facilities/sports')]);
    if (current !== version) return;
    const toolbar = el('div', undefined, 'management-toolbar management-facility-picker management-glow-frame');
    const sportNames = new Map(sports.map(row => [row.sport_code, priceSports.get(row.sport_code) ?? row.name]));
    const sportOptions = [...facilitySportRoutes.keys()]
      .filter(code => sportNames.has(code)).map(code => [code, sportNames.get(code)]);
    function addFacilityButton() {
      return managementButton('Thêm cụm sân', () => editFacility(undefined, sportOptions, requestedSport), 'primary', 'plus-lg');
    }
    pageActions.append(addFacilityButton());
    observeText(pageActions.firstElementChild);
    if (!facilities.length) {
      const empty = el('div', undefined, 'management-empty management-glow-frame');
      const court = el('div', undefined, 'management-court-art');
      court.setAttribute('aria-hidden', 'true');
      empty.append(court, el('h2', 'Bạn chưa có cụm sân'),
        el('p', 'Tạo cụm sân đầu tiên để thêm sân, đặt giờ mở cửa và thiết lập giá thuê.'), addFacilityButton());
      outlet.replaceChildren(empty);
      return;
    }
    const selected = facilities.find(row => String(row.facility_id) === facilityId);
    const facility = selected || facilities.find(row => Number(row.is_active) === 1) || facilities[0];
    facilityId = String(facility.facility_id);
    const picker = select(facilities.map(row => [row.facility_id, row.facility_name]), facilityId);
    const facilityField = el('label');
    const pickerIcon = el('i', undefined, 'bi bi-buildings facility-picker-icon');
    pickerIcon.setAttribute('aria-hidden', 'true');
    facilityField.append(el('span', 'Cụm sân đang xem'), picker);
    toolbar.append(pickerIcon, facilityField);
    picker.onchange = () => { facilityId = picker.value; render(); };
    const summary = el('article', undefined, 'management-facility management-glow-frame');
    const title = el('h2', facility.facility_name);
    const details = el('div');
    details.append(title, el('p', [facility.address, facility.district, facility.city].filter(Boolean).join(', ')),
      el('p', [facility.hotline, facility.open_time.slice(0, 5) + '–' + facility.close_time.slice(0, 5),
        Number(facility.is_overnight) ? 'Đóng cửa ngày hôm sau' : '',
        'Hủy trước ' + facility.cancel_before_minutes + ' phút'].filter(Boolean).join(' · ')));
    const active = Number(facility.is_active) === 1;
    const mapsLink = mapsAddressLink('Xem địa chỉ trên Google Maps');
    const pin = facility.latitude != null && facility.longitude != null
      ? readCoordinates(facility.latitude + ',' + facility.longitude) : null;
    updateMapsLink(mapsLink, pin ? coordinatesQuery(pin)
      : mapsQuery(facility.address, facility.district, facility.city));
    summary.append(details, group(
      badge(active ? 'Đang hoạt động' : 'Tạm ngừng', active ? 'positive' : 'neutral'),
      mapsLink,
      managementButton('Sửa cụm sân', () => editFacility(facility), 'secondary', 'pencil-square'),
    ));
    outlet.replaceChildren(toolbar, summary);
    observeText(toolbar, summary);
    if (!active) {
      outlet.append(state(requestedSport ? 'Hãy tạo một cụm sân hoạt động để thêm sân theo môn đã chọn.' :
        'API hiện tại chỉ trả danh sách sân con của cụm đang hoạt động.'));
      return;
    }
    const path = '/facilities/' + facilityId + '/courts';
    const courts = await api(path);
    if (current !== version) return;
    function openCourt(sportCode) {
      createCourtPanel({
        selectedFacility:facilityId,
        sportCode,
        onCreated(createdIn, dialogStillOpen) {
          if (dialogStillOpen) panel.close();
          if (current !== version) return;
          facilityId = String(createdIn);
          render(false, 'Đã thêm sân và khung giờ cho thuê.');
        },
      });
    }
    const actions = group(managementButton('Thêm sân', () => openCourt(requestedSport), 'primary', 'plus-lg'));
    outlet.append(sectionHeading('Sân trong cụm', actions));
    if (!courts.length) {
      outlet.append(state('Cụm sân này chưa có sân con.'));
    }
    const list = el('div', undefined, 'management-list management-courts');
    for (const court of courts) {
      const courtPath = path + '/' + court.court_id;
      const card = el('article', undefined, 'management-card management-glow-frame');
      card.append(badge(courtStates[court.status] || 'Chưa rõ trạng thái',
        court.status === 'Available' ? 'positive' : 'neutral'),
      el('h3', court.court_name),
      el('p', sportNames.get(court.sport_type) || court.sport_type),
      el('p', 'Giá niêm yết ' + money.format(court.price_per_hour) + '/giờ'),
      el('p', Number(court.requires_approval) ? 'Chủ sân duyệt đơn' : 'Xác nhận tự động'));
      const editActions = group(
        managementButton('Sửa sân', () => editCourt(courtPath, court), 'secondary', 'pencil-square'),
        managementButton('Khung giờ và giá', () => pricingPanel(String(court.court_id)), 'secondary', 'calendar-week'),
      );
      const statusForm = el('form', undefined, 'management-actions');
      const status = select(Object.entries(courtStates), court.status);
      const save = managementButton('Đổi trạng thái', event => act(event, courtPath + '/status',
        {status:status.value}, 'PATCH', 'Đã cập nhật trạng thái sân.'), 'secondary', 'arrow-repeat');
      save.disabled = true;
      status.onchange = () => { save.disabled = status.value === court.status; };
      labeledField(statusForm, 'Trạng thái mới', status);
      statusForm.append(save);
      statusForm.onsubmit = event => { event.preventDefault(); if (!save.disabled) save.click(); };
      card.append(editActions, statusForm);
      list.append(card);
    }
    outlet.append(list);
  }

  function sectionHeading(title, actions) {
    const section = el('div', undefined, 'management-section-heading');
    section.append(el('h2', title), actions);
    return section;
  }

  function ownerBookings(options) {
    const query = new URLSearchParams({limit:'100'});
    for (const [key, value] of Object.entries(options)) if (value) query.set(key, value);
    return api('/bookings/owner?' + query).catch(error => {
      if (error.status === 404) {
        throw new Error('Backend đang chạy chưa có API danh sách đơn chủ sân. Hãy chạy cùng bản Core Booking đã được bàn giao.');
      }
      throw error;
    });
  }

  function showBookingDot(unread) {
    bookingDot.hidden = !unread;
    if (unread) bookingLink.setAttribute('aria-label', 'Đơn đặt sân, có đơn mới');
    else bookingLink.removeAttribute('aria-label');
  }

  function syncBookingWatch(ownerId) {
    if (bookingWatch?.ownerId === ownerId) return;
    clearInterval(bookingWatch?.timer);
    bookingWatch = undefined;
    showBookingDot(false);
    if (!ownerId) return;

    const key = 'sportdi:seen-owner-bookings:' + ownerId;
    let seen = new Set();
    try {
      const ids = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(ids)) seen = new Set(ids);
    } catch {
      // The indicator still works for this page when storage is unavailable.
    }
    bookingWatch = {ownerId, key, seen, loading:false, timer:setInterval(checkNewBookings, 15000)};
    void checkNewBookings();
  }

  async function checkNewBookings() {
    const watch = bookingWatch;
    if (!watch || watch.loading || document.hidden) return;
    const seen = watch.seen;
    watch.loading = true;
    try {
      const bookings = await ownerBookings({});
      if (watch === bookingWatch && seen === watch.seen) {
        showBookingDot(bookings.some(row => !seen.has(String(row.booking_id))));
      }
    } catch (error) {
      if (watch === bookingWatch && error.status === 401) handleError(error, version);
    } finally {
      watch.loading = false;
    }
  }

  function markBookingsSeen(bookings) {
    if (!bookingWatch || Object.values(filters).some(Boolean)) return;
    const ids = bookings.map(row => String(row.booking_id));
    bookingWatch.seen = new Set(ids);
    // Replacing the set lets the polling callback ignore an older response.
    showBookingDot(false);
    try {
      localStorage.setItem(bookingWatch.key, JSON.stringify(ids));
    } catch {
      // The current page keeps its in-memory state.
    }
  }

  async function bookingsView(current) {
    const [facilities, bookings, pending] = await Promise.all([
      api('/facilities/mine'), ownerBookings(filters), api('/bookings/pending-approval'),
    ]);
    if (current !== version) return;
    const form = el('form', undefined, 'management-actions management-toolbar management-filters management-glow-frame');
    const facility = select([['', 'Tất cả cụm sân'], ...facilities.map(row => [row.facility_id, row.facility_name])],
      filters.facility_id);
    const status = select([['', 'Tất cả trạng thái'], ...Object.entries(bookingFilters)], filters.status);
    labeledField(form, 'Cụm sân', facility);
    const date = inputField(form, 'Ngày chơi', 'date', filters.date);
    date.required = false;
    labeledField(form, 'Trạng thái', status);
    const submit = el('button', 'Áp dụng bộ lọc', 'management-button is-primary');
    const refresh = managementButton('Làm mới', () => render());
    form.append(submit, refresh);
    form.onsubmit = event => {
      event.preventDefault();
      filters = {status:status.value, facility_id:facility.value, date:date.value};
      render();
    };
    outlet.replaceChildren(form);
    markBookingsSeen(bookings);
    if (!bookings.length) {
      outlet.append(state('Không có đơn đặt sân phù hợp.'));
      return;
    }
    outlet.append(el('p', bookings.length === 100 ? 'Đang hiển thị tối đa 100 đơn. Dùng bộ lọc để thu hẹp kết quả.' :
      bookings.length + ' đơn đặt sân', 'management-count'));
    const actionable = new Set(pending.map(row => String(row.booking_id)));
    const list = el('div', undefined, 'management-list');
    for (const row of bookings) {
      const card = el('article', undefined, 'management-card management-booking management-glow-frame');
      const venue = el('div');
      venue.append(el('h3', row.court_name), el('p', row.facility_name),
        el('p', 'Mã đơn ' + row.booking_code, 'management-code'));
      const schedule = el('div');
      schedule.append(el('strong', 'Giờ chơi'), el('p', dateTime(row.start_time) + ' – ' + dateTime(row.end_time)),
        el('p', row.customer_name + (row.customer_phone ? ' · ' + row.customer_phone : '')));
      const statusBlock = el('div');
      statusBlock.append(bookingBadge(row),
        el('p', 'Giá thuê dự kiến ' + money.format(row.court_rental_amount ?? row.total_amount)));
      if (actionable.has(String(row.booking_id))) {
        if (row.hold_expires_at) statusBlock.append(el('p', 'Duyệt trước ' + dateTime(row.hold_expires_at)));
        const path = '/bookings/' + row.booking_id + '/decision';
        statusBlock.append(group(
          managementButton('Duyệt đơn', event => act(event, path, {decision:'Confirmed'}, 'POST', 'Đã duyệt đơn.', true), 'primary'),
          managementButton('Từ chối', event => {
            if (window.confirm('Từ chối đơn đặt sân này?')) {
              act(event, path, {decision:'Rejected'}, 'POST', 'Đã từ chối đơn.', true);
            }
          }, 'danger'),
        ));
      }
      card.append(venue, schedule, statusBlock);
      list.append(card);
    }
    outlet.append(list);
  }

  function normalName(value) {
    return value.normalize('NFC').toLocaleLowerCase('vi').trim().replace(/\s+/g, ' ');
  }

  function searchableName(value) {
    return normalName(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  }

  function phoneDigits(value) {
    const digits = value.replace(/\D/g, '');
    return digits.startsWith('84') && digits.length > 2 ? '0' + digits.slice(2) : digits;
  }

  function groupCustomers(bookings) {
    const customers = new Map();
    // The API supplies contact details, without a unique customer identifier.
    // Keep bookings without a phone separate, even if the names match.
    for (const row of bookings) {
      const name = row.customer_name?.trim() || 'Khách chưa có tên';
      const phone = row.customer_phone?.trim() || '';
      const digits = phoneDigits(phone);
      const key = digits ? JSON.stringify([normalName(name), digits]) : String(row.booking_id);
      if (!customers.has(key)) customers.set(key, {name, phone, digits, bookings:[]});
      customers.get(key).bookings.push(row);
    }
    return [...customers.values()];
  }

  function showCustomerHistory(customer, scope) {
    openPanel('Lịch đặt · ' + customer.name);
    const historyList = el('div', undefined, 'customer-history');
    const contact = el('div', undefined, 'customer-history-contact');
    contact.append(el('strong', customer.phone || 'Chưa có số điện thoại'),
      el('p', customer.bookings.length + ' đơn trong danh sách đang xem · ' + scope));
    const entries = el('ol', undefined, 'customer-history-list');
    for (const row of customer.bookings) {
      const entry = el('li', undefined, 'customer-history-entry');
      const header = el('div', undefined, 'customer-history-header');
      header.append(el('h3', row.court_name), bookingBadge(row));
      entry.append(header, el('p', row.facility_name),
        el('p', dateTime(row.start_time) + ' – ' + dateTime(row.end_time)),
        el('p', 'Mã đơn ' + row.booking_code, 'management-code'));
      const amount = row.court_rental_amount ?? row.total_amount;
      if (amount != null) entry.append(el('p', 'Giá thuê dự kiến ' + money.format(amount)));
      entries.append(entry);
    }
    historyList.append(contact, entries);
    body.append(historyList);
  }

  async function customersView(current) {
    const [facilities, bookings] = await Promise.all([
      api('/facilities/mine'), ownerBookings({facility_id:customerFacilityId}),
    ]);
    if (current !== version) return;
    const customers = groupCustomers(bookings);
    const toolbar = el('div', undefined, 'management-toolbar customer-toolbar management-glow-frame');
    const search = el('input');
    Object.assign(search, {type:'search', value:customerSearch, placeholder:'Nhập tên hoặc số điện thoại'});
    labeledField(toolbar, 'Tìm khách hàng', search);
    const facility = select([['', 'Tất cả cụm sân'],
      ...facilities.map(row => [row.facility_id, row.facility_name])], customerFacilityId);
    labeledField(toolbar, 'Cụm sân', facility);
    toolbar.append(managementButton('Làm mới', () => render()));
    facility.onchange = () => {
      customerFacilityId = facility.value;
      render();
    };
    const scope = facility.selectedOptions[0]?.textContent || 'Tất cả cụm sân';
    const scopeNote = el('p', 'Dữ liệu từ tối đa 100 đơn được tạo gần nhất trong phạm vi đã chọn.', 'customer-scope');
    const resultCount = el('p', undefined, 'customer-result-count');
    resultCount.setAttribute('role', 'status');
    const results = el('div', undefined, 'customer-results');
    outlet.replaceChildren(toolbar, scopeNote, resultCount, results);

    function showResults() {
      const query = search.value.trim();
      const name = searchableName(query);
      const digits = /^[+\d.()\s-]+$/.test(query) ? phoneDigits(query) : '';
      const matches = customers.filter(customer => !query ||
        (name && searchableName(customer.name).includes(name)) || (digits && customer.digits.includes(digits)));
      resultCount.textContent = matches.length + ' khách hàng' +
        (query ? ' phù hợp' : ' · ' + bookings.length + ' đơn đã tải');
      if (!matches.length) {
        results.replaceChildren(state(query ? 'Không tìm thấy khách phù hợp. Thử tên hoặc số điện thoại khác.' :
          'Chưa có đơn đặt sân trong phạm vi này.'));
        return;
      }
      const list = el('ul', undefined, 'customer-list');
      const tableHeader = el('div', undefined, 'customer-row customer-list-header');
      tableHeader.setAttribute('aria-hidden', 'true');
      tableHeader.append(el('span', 'Khách hàng'), el('span', 'Đặt gần nhất'), el('span', 'Số đơn'), el('span', 'Lịch đặt'));
      for (const customer of matches) {
        const item = el('li', undefined, 'customer-row management-glow-frame');
        const contact = el('div', undefined, 'customer-contact');
        const identity = el('div');
        const nameParts = customer.name.replace(/\s*\([^)]*\)\s*$/u, '').match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
        const initials = nameParts.slice(-2).map(part => Array.from(part.normalize('NFC'))[0]).join('').toLocaleUpperCase('vi') || '?';
        const avatar = el('span', initials, 'customer-avatar');
        avatar.setAttribute('aria-hidden', 'true');
        identity.append(el('strong', customer.name), el('p', customer.phone || 'Chưa có số điện thoại'));
        contact.append(avatar, identity);
        const last = el('div', undefined, 'customer-last-booking');
        last.append(el('span', 'Đặt gần nhất', 'customer-mobile-label'),
          el('span', dateTime(customer.bookings[0].created_at) || 'Chưa có thời điểm'));
        const count = el('span', customer.bookings.length + ' đơn', 'customer-booking-count');
        const open = managementButton('Xem lịch đặt', () => showCustomerHistory(customer, scope));
        open.setAttribute('aria-label', 'Xem lịch đặt của ' + customer.name + (customer.phone ? ', ' + customer.phone : ''));
        item.append(contact, last, count, open);
        list.append(item);
      }
      results.replaceChildren(tableHeader, list);
    }
    search.oninput = () => {
      customerSearch = search.value;
      showResults();
    };
    showResults();
  }

  function statNumber(tag, value, label, className) {
    const number = el(tag, undefined, className);
    number.classList.add('management-stat-number');
    const finalValue = countFormat.format(value);
    const visible = el('span', finalValue);
    visible.dataset.statValue = value;
    visible.setAttribute('aria-hidden', 'true');
    number.append(visible, el('span', label ? `${label}: ${finalValue}` : finalValue, 'visually-hidden'));
    return number;
  }

  function animateStatBlocks(blocks) {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        delete target.dataset.statPending;
        sportdiMotion.enter(target, {distance:8, duration:.45});
        const numbers = [...target.querySelectorAll('[data-stat-value]')];
        const bars = [...target.querySelectorAll('[data-stat-width]')];
        const startTime = performance.now();
        function tick(now) {
          if (!target.isConnected) return;
          const progress = preference.matches ? 1 : Math.max(0, Math.min(1, (now - startTime) / 800));
          const eased = 1 - (1 - progress) ** 3;
          for (const number of numbers) {
            const finalValue = Number(number.dataset.statValue);
            number.textContent = countFormat.format(progress === 1 ? finalValue : Math.floor(finalValue * eased));
          }
          for (const bar of bars) bar.style.width = `${Number(bar.dataset.statWidth) * eased}%`;
          if (progress < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
    }, {threshold:.12});
    for (const block of blocks) {
      block.dataset.statPending = '';
      observer.observe(block);
    }
    return observer;
  }

  function overviewBreakdown(title, rows, total, format) {
    const section = el('section', undefined, 'management-card management-overview-panel management-glow-frame');
    section.append(el('h2', title));
    const list = el('ul', undefined, 'management-overview-breakdown');
    for (const [label, count] of rows) {
      const item = el('li');
      const caption = el('div');
      caption.append(el('span', label), format ? el('strong', format(count)) : statNumber('strong', count));
      const bar = el('div', undefined, 'management-overview-bar');
      bar.setAttribute('aria-hidden', 'true');
      const fill = el('span');
      const width = total ? count / total * 100 : 0;
      fill.dataset.statWidth = width;
      fill.style.width = `${width}%`;
      bar.append(fill);
      item.append(caption, bar);
      list.append(item);
    }
    section.append(rows.length ? list : state('Chưa có số liệu.'));
    return section;
  }

  async function cashFlowView(current) {
    const controls = group();
    controls.classList.add('management-glow-frame', 'cash-flow-controls');
    const period = select([['7', '7 ngày'], ['30', '30 ngày'], ['90', '90 ngày']], cashFlowDays);
    labeledField(controls, 'Kỳ báo cáo', period);
    period.onchange = () => { cashFlowDays = period.value; render(); };
    controls.append(managementButton('Làm mới', () => render()));
    outlet.prepend(controls);
    observeText(controls);

    const [report, confirmed] = await Promise.all([
      api('/bookings/revenue?days=' + cashFlowDays),
      ownerBookings({status:'Confirmed'}),
    ]);
    if (current !== version) return;
    const format = amount => money.format(amount);
    const date = iso => iso.slice(0, 10).split('-').reverse().join('/');
    const gross = report.transactions.reduce((sum, row) => sum + Number(row.gross), 0);
    const refunds = report.transactions.reduce((sum, row) => sum + Number(row.refunded), 0);
    const nowInVietnam = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
    const byCourt = new Map();
    for (const booking of confirmed) {
      if (booking.start_time.slice(0, 16) <= nowInVietnam) continue;
      const key = String(booking.court_id);
      const row = byCourt.get(key) ?? [booking.court_name + ' · ' + booking.facility_name, 0];
      row[1] += Number(booking.court_rental_amount);
      byCourt.set(key, row);
    }
    const courtAmounts = [...byCourt.values()].sort((a, b) => b[1] - a[1]);
    const upcoming = courtAmounts.reduce((sum, [, amount]) => sum + amount, 0);
    const metrics = el('dl', undefined, 'management-overview-metrics');
    for (const [label, amount] of [
      ['Tiền đã thu', gross], ['Tiền đã hoàn', refunds], ['Thu ròng', gross - refunds],
      ['Giá thuê dự kiến sắp tới', upcoming],
    ]) {
      const metric = el('div', undefined, 'management-card management-overview-metric management-glow-frame');
      metric.append(el('dt', label), el('dd', format(amount)));
      metrics.append(metric);
    }

    const daily = el('section', undefined, 'management-card cash-flow-daily management-glow-frame');
    daily.append(el('h2', 'Thu và hoàn tiền theo ngày'));
    if (report.transactions.length) {
      const legend = el('div', undefined, 'cash-flow-legend');
      legend.append(el('span', 'Đã thu'), el('span', 'Đã hoàn'));
      const plot = el('ul', undefined, 'cash-flow-plot');
      const max = Math.max(1, ...report.transactions.flatMap(row => [Number(row.gross), Number(row.refunded)]));
      for (const row of report.transactions) {
        const item = el('li');
        const bars = el('div', undefined, 'cash-flow-columns');
        bars.setAttribute('aria-hidden', 'true');
        for (const amount of [row.gross, row.refunded]) {
          const bar = el('span');
          bar.style.height = Number(amount) / max * 100 + '%';
          bars.append(bar);
        }
        const label = date(row.day);
        item.title = label + ' · Thu ' + format(row.gross) + ' · Hoàn ' + format(row.refunded);
        item.append(bars, el('span', label.slice(0, 5)), el('span', item.title, 'visually-hidden'));
        plot.append(item);
      }
      daily.append(legend, plot);
    } else {
      daily.append(state('Chưa có giao dịch thu hoặc hoàn tiền được ghi nhận trong kỳ.'));
    }

    const statusRows = report.bookings.map(row => [bookingStatus(row), Number(row.count)]);
    const panels = el('div', undefined, 'management-overview-panels');
    panels.append(
      overviewBreakdown('Giá thuê dự kiến theo sân', courtAmounts, upcoming, format),
      overviewBreakdown('Trạng thái đơn theo ngày chơi', statusRows, statusRows.reduce((sum, [, count]) => sum + count, 0)),
    );
    const note = 'Kỳ giao dịch từ ' + date(report.start) + ' đến hết hôm nay (giờ Việt Nam). Giá thuê dự kiến tính riêng cho các đơn đã xác nhận có giờ chơi sắp tới.';
    outlet.replaceChildren(controls, el('p', note, 'cash-flow-note'), metrics, daily, panels);
    if (confirmed.length === 100) {
      outlet.append(el('p', 'Giá thuê dự kiến dựa trên tối đa 100 đơn đã xác nhận gần nhất.', 'cash-flow-note'));
    }
    overviewObserver = animateStatBlocks([...metrics.children, daily, ...panels.children]);
  }

  async function loadPriceGroups(items, read) {
    const results = [];
    for (let start = 0; start < items.length; start += 8) {
      results.push(...await Promise.all(items.slice(start, start + 8).map(read)));
    }
    return results;
  }

  function weeklyRateAt(rules, day, clock) {
    const previousDay = (day + 6) % 7;
    return rules.find(rule => {
      const {start_time: start, end_time: end, days_of_week_mask: days} = rule;
      const today = Boolean(days & (1 << day));
      if (start < end) return today && start <= clock && clock < end;
      return (today && start <= clock) || (Boolean(days & (1 << previousDay)) && clock < end);
    });
  }

  function priceBar(price, scale, label, tone) {
    const bar = el('div', undefined, `management-price-series is-${tone}`);
    const fill = el('span', undefined, 'management-price-fill');
    const width = price / scale * 100;
    fill.dataset.statWidth = width;
    fill.style.width = `${width}%`;
    fill.setAttribute('aria-hidden', 'true');
    const amount = statNumber('span', price, label, 'management-price-value');
    bar.append(fill, amount);
    return bar;
  }

  function priceChart(title, rows, scale, hourly) {
    const card = el('section', undefined, 'management-card management-price-chart management-glow-frame');
    card.append(el('h3', title));
    if (!rows.length) {
      card.append(state('Chưa có sân tại cụm đang hoạt động.'));
      return card;
    }
    const list = el('ul', undefined, 'management-price-list');
    if (rows.length > 6) {
      list.tabIndex = 0;
      list.setAttribute('aria-label', `Bảng giá ${title}`);
    }
    for (const row of rows) {
      const item = el('li');
      const name = el('div', undefined, 'management-price-name');
      name.append(el('span', row.court_name), el('small', row.facility_name));
      const plot = el('div', undefined, 'management-price-plot');
      if (row.max === null) {
        plot.append(el('span', hourly ? 'Không có giá giờ này' : 'Chưa có giá tuần', 'management-price-missing'));
      } else {
        plot.append(priceBar(row.max, scale, hourly ? 'Giá theo giờ' : 'Giá cao nhất', 'high'));
        if (!hourly) plot.append(priceBar(row.min, scale, 'Giá thấp nhất', 'low'));
      }
      item.append(name, plot);
      list.append(item);
    }
    card.append(list);
    if (rows.some(row => row.max !== null)) {
      const axis = el('div', undefined, 'management-price-axis');
      const ticks = el('div');
      for (const tick of [0, scale / 2000, scale / 1000]) ticks.append(el('span', countFormat.format(tick)));
      axis.append(el('span', 'Nghìn đ/giờ'), ticks);
      axis.setAttribute('aria-hidden', 'true');
      card.append(axis);
    }
    return card;
  }

  async function addPriceCharts(current) {
    const section = el('section', undefined, 'management-price-section');
    const title = el('h2', 'So sánh giá thuê sân');
    title.id = 'management-price-title';
    section.setAttribute('aria-labelledby', title.id);
    const status = el('p', 'Đang tải bảng giá sân…', 'management-state');
    status.setAttribute('role', 'status');
    section.append(title, status);
    outlet.append(section);
    try {
      const facilities = await api('/facilities');
      const groups = await loadPriceGroups(facilities, async facility => {
        const courts = await api(`/facilities/${facility.facility_id}/courts`);
        return courts.filter(court => priceSports.has(court.sport_type))
          .map(court => ({...court, facility_name:facility.facility_name}));
      });
      if (current !== version) return;
      const courts = await loadPriceGroups(groups.flat(), async court => {
        const rules = await api(`${pricePath}/${court.court_id}`);
        return {...court, rules:rules.filter(rule => Number(rule.editable) && Number(rule.is_active))};
      });
      if (current !== version) return;

      const controls = el('div', undefined, 'management-price-controls management-glow-frame');
      const mode = labeledField(controls, 'Thời gian', select([['all', 'Toàn thời gian'], ['hour', 'Theo giờ']], 'all'));
      const hours = el('div', undefined, 'management-price-controls');
      const day = labeledField(hours, 'Ngày trong tuần', select(rentalDays.map((name, i) => [String(i), name === 'CN' ? 'Chủ nhật' : `Thứ ${i + 2}`]), '0'));
      const time = labeledField(hours, 'Giờ tại Hà Nội', el('input'));
      Object.assign(time, {type:'time', value:'18:00', required:true});
      controls.append(hours);
      const note = el('p', undefined, 'management-price-note');
      const legend = el('ul', undefined, 'management-price-legend');
      legend.append(el('li', 'Giá cao nhất', 'is-high'), el('li', 'Giá thấp nhất', 'is-low'));
      const grid = el('div', undefined, 'management-price-grid');
      section.replaceChildren(title, controls, note, legend, grid);

      function updatePrices() {
        priceObserver?.disconnect();
        const hourly = mode.value === 'hour';
        hours.hidden = !hourly;
        legend.hidden = hourly;
        note.textContent = hourly
          ? 'Đơn giá trong khung giờ đã chọn theo bảng giá tuần. Giá được xếp từ cao đến thấp.'
          : 'Khoảng giá thấp nhất–cao nhất theo bảng giá tuần. Các sân được xếp theo mức cao nhất.';
        if (hourly && !time.validity.valid) {
          grid.replaceChildren(state('Chọn giờ để xem mức giá áp dụng.'));
          return;
        }
        const rows = courts.map(court => {
          const rule = hourly ? weeklyRateAt(court.rules, Number(day.value), `${time.value}:00`) : null;
          const rates = hourly ? (rule ? [Number(rule.price_per_hour)] : []) : court.rules.map(entry => Number(entry.price_per_hour));
          return {...court, min:rates.length ? Math.min(...rates) : null, max:rates.length ? Math.max(...rates) : null};
        }).sort((a, b) => (b.max ?? -1) - (a.max ?? -1) || a.court_name.localeCompare(b.court_name, 'vi'));
        const scale = Math.max(2000, Math.ceil((rows[0]?.max ?? 0) / 2000) * 2000);
        grid.replaceChildren(...Array.from(priceSports, ([sport, name]) =>
          priceChart(name, rows.filter(row => row.sport_type === sport), scale, hourly)));
        priceObserver = animateStatBlocks(grid.children);
      }
      controls.addEventListener('change', updatePrices);
      updatePrices();
    } catch (error) {
      if (current !== version) return;
      if (error.status === 401) { handleError(error, current); return; }
      status.textContent = error.message;
      section.append(managementButton('Thử lại bảng giá', () => { section.remove(); addPriceCharts(current); }));
    }
  }

  async function overviewView(current) {
    const [accounts, courts, occupancy] = await Promise.all([
      api('/admin/users'), api('/facilities/court-counts'), api('/facilities/court-occupancy'),
    ]);
    if (current !== version) return;
    const owners = accounts.filter(account => account.role === 'OWNER');
    const pending = owners.filter(owner => owner.status === 'Inactive').length;
    const metrics = el('dl', undefined, 'management-overview-metrics');
    for (const [label, count] of [
      ['Tài khoản chủ sân', owners.length], ['Chủ sân chờ duyệt', pending],
      ['Sân đã đăng ký tại cụm hoạt động', courts.total], ['Sân đang nhận đặt', occupancy.total],
    ]) {
      const metric = el('div', undefined, 'management-card management-overview-metric management-glow-frame');
      metric.append(el('dt', label), statNumber('dd', count));
      metrics.append(metric);
    }
    const panels = el('div', undefined, 'management-overview-panels');
    panels.append(
      overviewBreakdown('Trạng thái chủ sân', [
        ['Đang hoạt động', owners.filter(owner => owner.status === 'Active').length],
        ['Chờ duyệt', pending], ['Đã khóa', owners.filter(owner => owner.status === 'Locked').length],
      ], owners.length),
      overviewBreakdown('Sân theo môn', courts.sports.map(sport => [
        priceSports.get(sport.sport_code) ?? sport.name,
        Number(sport.court_count),
      ]), courts.total),
    );
    pageActions.append(managementButton('Làm mới', () => render()));
    outlet.replaceChildren(metrics, panels);
    if (accounts.length === 100) outlet.append(el('p', 'Số liệu chủ sân dựa trên 100 tài khoản mới nhất.', 'management-count'));
    overviewObserver = animateStatBlocks([...metrics.children, ...panels.children]);
    void addPriceCharts(current);
  }

  async function accountsView(current) {
    const accounts = await api('/admin/users');
    if (current !== version) return;
    const owners = accounts.filter(row => row.role === 'OWNER' && row.status === 'Inactive');
    pageActions.append(
      managementButton('Quản lý bảng giá', () => pricingPanel()),
      managementButton('Làm mới', () => render()),
    );
    outlet.replaceChildren(el('h2', 'Chủ sân chờ duyệt', 'management-section-heading'));
    if (!owners.length) outlet.append(state('Không có chủ sân chờ duyệt trong danh sách hiện tại.'));
    const pending = el('div', undefined, 'management-list');
    const all = el('div', undefined, 'management-list');
    for (const row of accounts) {
      const awaiting = row.role === 'OWNER' && row.status === 'Inactive';
      const card = el('article', undefined, 'management-card management-account management-glow-frame');
      const info = el('div');
      info.append(el('h3', row.full_name), el('p', [row.email, row.phone].filter(Boolean).join(' · ')));
      const labels = group(badge(roleNames[row.role] || row.role, 'neutral'),
        badge(awaiting ? 'Chờ duyệt' : accountStates[row.status] || 'Chưa rõ trạng thái',
          awaiting ? 'attention' : row.status === 'Active' ? 'positive' : 'neutral'));
      const actions = group();
      if (awaiting) {
        actions.append(managementButton('Duyệt chủ sân', event => act(event, '/admin/owners/' + row.user_id + '/approve',
          {}, 'PATCH', 'Đã duyệt chủ sân.'), 'primary'));
      } else if (row.role !== 'ADMIN' && ['Active','Locked'].includes(row.status)) {
        const locking = row.status === 'Active';
        actions.append(managementButton(locking ? 'Khóa tài khoản' : 'Mở khóa', event => {
          if (!locking || window.confirm('Khóa tài khoản ' + row.full_name + '?')) {
            act(event, '/admin/users/' + row.user_id + '/status', {status:locking ? 'Locked' : 'Active'},
              'PATCH', locking ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
          }
        }, locking ? 'danger' : 'secondary'));
      }
      card.append(info, labels, actions);
      (awaiting ? pending : all).append(card);
    }
    if (owners.length) outlet.append(pending);
    outlet.append(el('h2', 'Tài khoản khác', 'management-subheading'),
      all.childElementCount ? all : state('Chưa có tài khoản khác.'));
    if (accounts.length === 100) outlet.append(el('p', 'API trả tối đa 100 tài khoản mới nhất.', 'management-count'));
  }

  function managementRoleForRoute(hash) {
    if (ownerRoutes.includes(hash) || addCourtRoutes.has(hash)) return 'OWNER';
    if (adminRoutes.includes(hash)) return 'ADMIN';
  }

  function ownerVerificationForm(current, email, challengeId) {
    const form = el('form', undefined, 'management-guest-form');
    const code = textField(form, 'Mã xác thực (8 chữ số)', '', 8);
    Object.assign(code, {name:'code', inputMode:'numeric', autocomplete:'one-time-code', pattern:'[0-9]{8}'});
    const name = textField(form, 'Họ và tên', '', 120);
    Object.assign(name, {name:'full_name', autocomplete:'name'});
    const phone = textField(form, 'Số điện thoại', '', 13, 'tel');
    Object.assign(phone, {name:'phone', autocomplete:'tel', pattern:'(?:0|\\+84)[35789][0-9]{8}'});
    const password = textField(form, 'Mật khẩu', '', 72, 'password');
    Object.assign(password, {name:'password', autocomplete:'new-password', minLength:8});
    const submit = el('button', 'Hoàn tất đăng ký', 'management-button is-primary');
    submit.type = 'submit';
    const resend = managementButton('Gửi lại mã', async () => {
      submit.disabled = resend.disabled = true;
      showNotice('');
      try {
        const result = await api(ownerRegistrationApi, {email});
        if (current !== version) return;
        challengeId = result.challenge_id;
        code.value = '';
        showNotice(result.message);
        code.focus();
      } catch (error) {
        if (current === version) showNotice(error.message, true);
      } finally {
        submit.disabled = resend.disabled = false;
      }
    });
    form.append(submit, group(resend, managementButton('Đổi email', () => render(true))));
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = resend.disabled = true;
      showNotice('');
      try {
        const fields = Object.fromEntries(new FormData(form));
        const result = await api(ownerRegistrationApi + '/verify', {...fields, challenge_id:challengeId});
        if (current !== version) return;
        description.textContent = '';
        const resultMessage = state(result.message);
        resultMessage.tabIndex = -1;
        form.replaceWith(resultMessage);
        resultMessage.focus();
      } catch (error) {
        if (current === version) showNotice(error.message, true);
      } finally {
        submit.disabled = resend.disabled = false;
      }
    };
    return form;
  }

  function ownerRegistrationForm(current) {
    const form = el('form', undefined, 'management-guest-form');
    const email = textField(form, 'Email nhận mã xác thực', '', 150, 'email');
    Object.assign(email, {name:'email', autocomplete:'email'});
    const submit = el('button', 'Gửi mã xác thực', 'management-button is-primary');
    submit.type = 'submit';
    form.append(submit);
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      showNotice('');
      try {
        const address = email.value.trim().toLowerCase();
        const result = await api(ownerRegistrationApi, {email:address});
        if (current !== version) return;
        const verify = ownerVerificationForm(current, address, result.challenge_id);
        description.textContent = `Nhập mã 8 chữ số đã gửi đến ${address} rồi điền thông tin đăng ký.`;
        sportdiMotion.enter(description, {distance:16, duration:.55});
        showNotice(result.message);
        form.replaceWith(verify);
        verify.elements.code.focus();
      } catch (error) {
        if (current === version) showNotice(error.status === 404 ? 'Máy chủ chưa hỗ trợ đăng ký chủ sân.' : error.message, true);
      } finally {
        submit.disabled = false;
      }
    };
    return form;
  }

  function managementSignIn(current, requestedRole) {
    const form = authFields();
    form.className = 'management-guest-form management-login-form';
    for (const label of form.querySelectorAll('label')) {
      const input = label.querySelector('input');
      input.placeholder = label.textContent;
      const title = el('span', label.textContent, 'visually-hidden');
      label.replaceChildren(title, input);
      if (input.type === 'password') {
        const field = el('div', undefined, 'management-password-field');
        const toggle = withControlIcon(el('button', undefined, 'management-password-toggle'), 'eye-slash');
        toggle.type = 'button';
        toggle.setAttribute('aria-label', 'Hiện mật khẩu');
        toggle.onclick = () => {
          const visible = input.type === 'password';
          input.type = visible ? 'text' : 'password';
          toggle.firstElementChild.className = 'bi bi-' + (visible ? 'eye' : 'eye-slash');
          toggle.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        };
        label.replaceWith(field);
        field.append(label, toggle);
      }
    }
    const choices = el('fieldset', undefined, 'management-role-choices');
    const options = el('div', undefined, 'management-role-options');
    choices.append(el('legend', 'Chọn vai trò đăng nhập'), options);
    for (const role of ['ADMIN', 'OWNER']) {
      const option = el('label');
      const radio = el('input');
      Object.assign(radio, {type:'radio', name:'management_role', value:role, required:true});
      const caption = el('span', roleNames[role], 'management-role-caption');
      option.append(radio, withControlIcon(caption, role === 'ADMIN' ? 'shield-check' : 'building'));
      options.append(option);
    }
    const submit = withControlIcon(el('button', 'Đăng nhập', 'management-button is-primary'), 'box-arrow-in-right');
    submit.type = 'submit';
    const loginError = el('p', '', 'management-login-error');
    loginError.setAttribute('role', 'alert');
    const invalidLogin = 'Mật khẩu không đúng hoặc bạn chọn chưa đúng vai trò.';
    form.append(choices, submit, loginError);
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      loginError.textContent = '';
      try {
        const {email, password, management_role: selectedRole} = Object.fromEntries(new FormData(form));
        const session = await api('/auth/login', {email, password});
        if (selectedRole !== session.role) {
          await api('/auth/logout', {});
          if (current === version) loginError.textContent = invalidLogin;
          return;
        }
        if (current === version && requestedRole && requestedRole !== session.role) {
          history.replaceState(null, '', roleHomes[session.role]);
        }
        setUser(session);
      } catch (error) {
        if (current === version) loginError.textContent = error.status === 401 ? invalidLogin : error.message;
      } finally {
        submit.disabled = false;
      }
    };
    return form;
  }

  async function signOut(event, current, returnToLogin = false) {
    const trigger = event.currentTarget;
    trigger.disabled = true;
    try {
      await api('/auth/logout', {});
      facilityId = '';
      filters = {status:'', facility_id:'', date:''};
      if (returnToLogin) history.replaceState(null, '', '#quan-ly');
      setUser(null);
      if (returnToLogin) heading.focus();
    } catch (error) {
      handleError(error, current);
    } finally {
      trigger.disabled = false;
    }
  }

  function animateScreen(screen) {
    if (screen === displayedScreen) return false;
    displayedScreen = screen;
    sportdiMotion.enter(heading, {distance:24, duration:.62});
    if (description.textContent) {
      sportdiMotion.enter(description, {distance:16, duration:.56, delay:.1});
    }
    return true;
  }

  // Only observe the initial results for a page. Searching and filtering stay instant.
  function createTextObserver() {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return new IntersectionObserver((entries, observer) => {
      let index = 0;
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || !target.isConnected) continue;
        observer.unobserve(target);
        target.removeAttribute('data-text-pending');
        target.style.setProperty('--text-delay', Math.min(index++, 5) * 65 + 'ms');
        target.classList.add('text-enter');
      }
    });
  }

  function observeText(...blocks) {
    if (!textObserver) return;
    for (const block of blocks) {
      if (block.matches('.text-enter, [data-text-pending]')) continue;
      block.setAttribute('data-text-pending', '');
      textObserver.observe(block);
    }
  }

  function revealView() {
    observeText(...pageActions.children, ...outlet.querySelectorAll([
      ':scope > .management-toolbar', ':scope > .management-count',
      ':scope > .management-section-heading', ':scope > .management-subheading',
      ':scope > .management-state', '.management-empty > :not(.management-court-art)',
      '.management-list > article', '.customer-scope', '.customer-result-count', '.customer-row',
      '.cash-flow-note', '#management-price-title',
    ].join(',')));
  }

  function render(focusHeading = false, message = '', isError = false) {
    const current = ++version;
    clearManagementGlow();
    pageActions.replaceChildren();
    overviewObserver?.disconnect();
    priceObserver?.disconnect();
    textObserver?.disconnect();
    textObserver = undefined;
    const hash = ['#dat-san', '#finder-area'].includes(location.hash) ? '#hero' : location.hash;
    if (hash !== location.hash) history.replaceState(null, '', hash);
    const show = hash === '#quan-ly' || hash.startsWith('#quan-ly/');
    const oldVerificationLink = hash.split('?')[0] === '#quan-ly/xac-thuc-chu-san';
    const isRegistration = hash === ownerRegistrationRoute || oldVerificationLink;
    const role = user?.role;
    const authorized = role === 'OWNER' || role === 'ADMIN';
    syncBookingWatch(show && !isRegistration && role === 'OWNER' ? String(user.user_id) : undefined);
    workspace.classList.toggle('is-management-dark', show && authorized && !isRegistration);
    const wasManaging = !workspace.hidden;
    if (panel.open && (focusHeading || body.querySelector('.customer-history'))) panel.close();
    if (user?.role !== 'OWNER') {
      customerSearch = '';
      customerFacilityId = '';
    }
    workspace.hidden = !show;
    landing.hidden = show;
    syncCoverProgress();
    if (!show) {
      outlet.replaceChildren();
      byId('management-account').replaceChildren();
      if (wasManaging) {
        const target = byId(hash.slice(1)) || landingCover;
        if (target === landingCover) target.focus({preventScroll:true});
        target.scrollIntoView({block:'start'});
        loadProcessSummary();
      }
      displayedScreen = 'landing';
      if (wasManaging) sportdiMotion.enter(landingCover);
      return;
    }
    sportdiMotion.cancel(landingCover);
    showNotice(message, isError);
    if (isRegistration) {
      if (oldVerificationLink) {
        history.replaceState(null, '', ownerRegistrationRoute);
        showNotice('Sportdi đã chuyển sang xác thực bằng mã. Hãy nhập email để nhận mã mới.');
      }
      workspace.classList.add('is-guest');
      workspace.classList.remove('is-admin');
      heading.textContent = 'Đăng ký tài khoản chủ sân';
      description.textContent = 'Nhập email của bạn để nhận mã xác thực 8 chữ số.';
      const back = el('a', 'Về đăng nhập chủ sân', 'guest-booking-link');
      back.href = routes.facilities;
      outlet.replaceChildren(ownerRegistrationForm(current), back);
      if (focusHeading) heading.focus();
      animateScreen(ownerRegistrationRoute);
      return;
    }
    const requestedRole = managementRoleForRoute(hash);
    backToLogin.hidden = role !== 'ADMIN';
    workspace.classList.toggle('is-admin', role === 'ADMIN');
    workspace.classList.toggle('is-guest', !authorized);
    const accountArea = byId('management-account');
    accountArea.replaceChildren();
    byId('management-role').textContent = roleNames[role] || 'Khu vực quản lý';
    for (const link of links) {
      link.hidden = link.dataset.managementRole !== role;
      link.removeAttribute('aria-current');
    }
    if (authorized) {
      accountArea.textContent = user.full_name;
      byId('management-avatar').textContent = user.full_name.trim().split(/\s+/).at(-1).slice(0, 1).toUpperCase();
    }
    if (!authorized) {
      heading.textContent = 'Đăng nhập';
      description.textContent = '';
      if (!ready) outlet.replaceChildren(state('Đang kiểm tra phiên đăng nhập…'));
      else if (user) outlet.replaceChildren(
        state('Web dành cho chủ sân và quản trị viên. Hãy dùng App Sportdi để đặt sân và xem lịch của bạn.'),
        managementButton('Đăng xuất', event => signOut(event, current)),
      );
      else {
        const register = withControlIcon(el('a', 'Đăng ký ngay', 'management-guest-link'), 'person-plus');
        register.href = ownerRegistrationRoute;
        register.setAttribute('aria-label', 'Đăng ký tài khoản chủ sân');
        description.append('Bạn chưa có tài khoản? ', register);
        outlet.replaceChildren(managementSignIn(current, requestedRole));
      }
      const homeLink = el('a', 'Quay về trang chủ', 'guest-booking-link');
      const arrow = el('i', undefined, 'bi bi-arrow-right');
      arrow.setAttribute('aria-hidden', 'true');
      homeLink.append(arrow);
      homeLink.href = '#hero';
      outlet.append(homeLink);
      if (focusHeading) heading.focus();
      if (ready) animateScreen(user ? 'management-unavailable' : 'management-login');
      return;
    }
    const selectedSport = addCourtRoutes.get(hash);
    const requestedSport = role === 'OWNER' ? selectedSport : undefined;
    const route = role === 'ADMIN'
      ? (adminRoutes.includes(hash) ? hash : roleHomes.ADMIN)
      : requestedSport ? routes.facilities : ownerRoutes.includes(hash) ? hash : roleHomes.OWNER;
    if (!requestedSport && hash !== route) history.replaceState(null, '', route);
    if (requestedRole && requestedRole !== role) {
      showNotice(`Mục này dành cho ${roleNames[requestedRole]}. Tài khoản của bạn đang ở khu vực ${roleNames[role]}.`, true);
    }
    for (const link of links) {
      if (link.getAttribute('href') === route) link.setAttribute('aria-current', 'page');
    }
    const [title, summary, view] = managementViews[route];
    heading.textContent = title;
    description.textContent = summary;
    outlet.replaceChildren(state('Đang tải dữ liệu…'));
    if (focusHeading) heading.focus();
    if (animateScreen(route)) textObserver = createTextObserver();
    view(current, requestedSport).then(() => {
      if (current === version && textObserver) revealView();
    }).catch(error => {
      if (current !== version) return;
      if (error.status === 401) { handleError(error, current); return; }
      outlet.replaceChildren(state(error.message), managementButton('Thử lại', () => render()));
    });
  }

  const managementViews = {
    [routes.facilities]:['Cụm sân của tôi', 'Quản lý cụm sân, khung giờ cho thuê và trạng thái từng sân.', facilitiesView],
    [routes.bookings]:['Đơn đặt sân', 'Theo dõi lịch đặt, duyệt hoặc từ chối yêu cầu của người chơi.', bookingsView],
    [routes.customers]:['Khách hàng', 'Tìm người đã đặt sân và xem lịch đặt tại các cụm sân của bạn.', customersView],
    [routes.cashFlow]:['Quản lý dòng tiền', 'Theo dõi tiền thu, tiền hoàn và giá thuê dự kiến của các sân bạn quản lý.', cashFlowView],
    [routes.overview]:['Tổng quan quản trị', 'Theo dõi tài khoản chủ sân và số sân trên Sportdi.', overviewView],
    [routes.accounts]:['Quản lý tài khoản', 'Kiểm duyệt chủ sân và quản lý quyền truy cập tài khoản.', accountsView],
  };

  byId('manage-courts').onclick = () => { location.hash = routes.facilities; };
  backToLogin.onclick = event => signOut(event, version, true);
  byId('management-logout').onclick = event => signOut(event, version);
  for (const [hash, sportCode] of addCourtRoutes) {
    const tile = [...sportTiles].find(item => item.dataset.sport === sportCode);
    tile.onclick = () => { location.hash = hash; };
  }
  window.addEventListener('hashchange', () => render(true));
  bookingLink.addEventListener('click', event => {
    if (bookingDot.hidden || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    filters = {status:'', facility_id:'', date:''};
    if (location.hash === routes.bookings) {
      event.preventDefault();
      render();
    }
  });
  document.addEventListener('visibilitychange', checkNewBookings);
  document.addEventListener('sportdi:session', () => { if (ready) render(); });
  render();
  if (!landing.hidden) loadProcessSummary();
  initialSession.finally(() => { ready = true; render(); });
})();
