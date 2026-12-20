// VeyilGuard Main App Shell, State Store & Router
const STORAGE_KEY = 'veyilguard_state_v1';

window.escapeHtml = function (str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

window.showToast = function (msg, type = 'info') {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.textContent = msg;
  stack.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.25s ease';
    setTimeout(() => div.remove(), 260);
  }, 3600);
};

function createDefaultState() {
  const city = window.VG_CITIES[0];
  return {
    view: 'overview',
    lang: 'both', // 'en' | 'ta' | 'both'
    city,
    weather: window.buildFallbackWeather(city),
    selectedDayIdx: 0,
    hydrationMl: 750,
    safetyChecks: { ck1: true },
    plannerTasks: JSON.parse(JSON.stringify(window.VG_DEFAULT_PLANNER)),
    chatHistory: [],
    chatAutoSpeak: true,
    heatPoints: JSON.parse(JSON.stringify(window.VG_DEFAULT_HEAT_POINTS)),
    selectedMapPointId: 'hz1',
    mapFilter: 'all',
    volunteers: JSON.parse(JSON.stringify(window.VG_DEFAULT_VOLUNTEERS)),
    helpRequests: [],
    contacts: JSON.parse(JSON.stringify(window.VG_DEFAULT_CONTACTS)),
    deliveredAlerts: [],
    helmet: {
      connected: false,
      source: 'none',
      deviceName: '',
      simMode: 'traffic',
      tempC: 37.5,
      humidity: 60,
      ventLabel: '',
      history: [34.2, 35.1, 36.0, 36.8, 37.5],
      lastUpdated: '',
      rideStart: null
    },
    settings: {
      autoVoiceAlerts: true,
      speakOnStartup: true,
      hydrationReminders: true,
      hydrationIntervalMin: 60,
      helmetAutoAlert: true,
      alertSound: true,
      quietHours: true,
      browserNotifications: false,
      tempThresholdC: 37,
      uvThreshold: 8,
      helmetThresholdC: 40,
      checkIntervalSec: 300,
      voiceRate: 1.0,
      unit: 'C',
      profile: 'commuter'
    }
  };
}

function loadState() {
  const def = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const saved = JSON.parse(raw);
    const merged = {
      ...def,
      ...saved,
      settings: { ...def.settings, ...(saved.settings || {}) },
      helmet: { ...def.helmet, ...(saved.helmet || {}), connected: false, source: 'none', rideStart: null }
    };
    if (!merged.weather || !merged.weather.days) {
      merged.weather = window.buildFallbackWeather(merged.city || def.city);
    }
    return merged;
  } catch (_) {
    return def;
  }
}

window.VG_STATE = loadState();

window.saveState = function () {
  try {
    const toSave = {
      view: window.VG_STATE.view,
      lang: window.VG_STATE.lang,
      city: window.VG_STATE.city,
      hydrationMl: window.VG_STATE.hydrationMl,
      safetyChecks: window.VG_STATE.safetyChecks,
      plannerTasks: window.VG_STATE.plannerTasks,
      chatHistory: window.VG_STATE.chatHistory,
      chatAutoSpeak: window.VG_STATE.chatAutoSpeak,
      heatPoints: window.VG_STATE.heatPoints,
      volunteers: window.VG_STATE.volunteers,
      helpRequests: window.VG_STATE.helpRequests,
      contacts: window.VG_STATE.contacts,
      deliveredAlerts: window.VG_STATE.deliveredAlerts,
      settings: window.VG_STATE.settings
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch (_) {}
};

const NAV_ITEMS = [
  { id: 'overview', icon: '🌤️' },
  { id: 'safety', icon: '🛡️' },
  { id: 'planner', icon: '🗓️' },
  { id: 'chatbot', icon: '💬' },
  { id: 'helmet', icon: '🪖', badge: 'BLE' },
  { id: 'heatmap', icon: '🗺️' },
  { id: 'solar', icon: '☀️' },
  { id: 'volunteer', icon: '🤝' },
  { id: 'settings', icon: '⚙️' }
];

window.updateGlobalChrome = function () {
  const st = window.VG_STATE;

  // Populate city dropdown
  const citySel = document.getElementById('citySelect');
  if (citySel) {
    citySel.innerHTML = window.VG_CITIES.map(c =>
      `<option value="${c.id}" ${c.id === st.city.id ? 'selected' : ''}>${st.lang === 'ta' ? c.ta : c.name}</option>`
    ).join('');
    if (!window.VG_CITIES.some(c => c.id === st.city.id)) {
      const opt = document.createElement('option');
      opt.value = st.city.id;
      opt.selected = true;
      opt.textContent = st.city.name;
      citySel.appendChild(opt);
    }
  }

  // Language buttons
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === st.lang);
  });

  // Weather source pill
  const srcPill = document.getElementById('weatherSourceBadge');
  if (srcPill) {
    const isLive = st.weather && st.weather.source === 'live';
    srcPill.textContent = isLive ? window.t('liveData') : window.t('localData');
    srcPill.classList.toggle('offline', !isLive);
  }

  // GPS & SOS labels
  const gpsLbl = document.getElementById('gpsLabel');
  if (gpsLbl) gpsLbl.textContent = window.t('gps');
  const sosLbl = document.getElementById('sidebarSosLabel');
  if (sosLbl) sosLbl.textContent = window.t('sosEmergency');

  // Sidebar nav
  const navList = document.getElementById('navList');
  if (navList) {
    navList.innerHTML = NAV_ITEMS.map(item => `
      <button class="nav-item ${st.view === item.id ? 'active' : ''}" data-nav="${item.id}">
        <span class="nav-icon">${item.icon}</span>
        <span class="nav-label-wrap">
          <span>${window.t('nav.' + item.id)}</span>
          <span class="nav-sub">${window.t('nav.' + item.id + 'Sub')}</span>
        </span>
        ${item.badge ? `<span class="nav-badge ${st.helmet.connected && item.id === 'helmet' ? 'live' : ''}">${st.helmet.connected && item.id === 'helmet' ? 'LIVE' : item.badge}</span>` : ''}
      </button>
    `).join('');
  }

  // Mobile bottom nav
  const bn = document.getElementById('bottomNav');
  if (bn) {
    bn.innerHTML = `
      <button class="${st.view === 'overview' ? 'active' : ''}" data-nav="overview"><span class="bn-ico">🌤️</span><span>${window.t('bn.overview')}</span></button>
      <button class="${st.view === 'planner' ? 'active' : ''}" data-nav="planner"><span class="bn-ico">🗓️</span><span>${window.t('bn.planner')}</span></button>
      <button class="${st.view === 'chatbot' ? 'active' : ''}" data-nav="chatbot"><span class="bn-ico">💬</span><span>${window.t('bn.chatbot')}</span></button>
      <button class="${st.view === 'helmet' ? 'active' : ''}" data-nav="helmet"><span class="bn-ico">🪖</span><span>${window.t('bn.helmet')}</span></button>
      <button class="bn-sos" data-open-sos="true"><span class="bn-ico">🚨</span><span>${window.t('bn.sos')}</span></button>
    `;
  }

  window.VG_ALERTS.updateSidebarStatus();
  window.VG_ALERTS.renderBanner();
  window.VG_HELMET.updateMiniBadge();
};

window.navigate = function (viewId) {
  if (!window.VG_VIEWS[viewId]) viewId = 'overview';
  window.VG_STATE.view = viewId;
  window.saveState();
  closeMobileSidebar();
  window.updateGlobalChrome();
  window.renderCurrentView();
  window.scrollTo(0, 0);
};

window.renderCurrentView = function () {
  const el = document.getElementById('viewContainer');
  if (!el) return;
  const fn = window.VG_VIEWS[window.VG_STATE.view] || window.VG_VIEWS.overview;
  fn(el);
};

window.setLanguageMode = function (mode) {
  window.VG_STATE.lang = mode;
  window.saveState();
  window.updateGlobalChrome();
  window.renderCurrentView();
  const labels = { en: 'Voice & app set to English', ta: 'தமிழ் குரல் &amp; மொழி இயக்கப்பட்டது', both: 'Both English + Tamil voice active!' };
  window.showToast(mode === 'ta' ? 'தமிழ் குரல் & மொழி இயக்கப்பட்டது' : labels[mode].replace('&amp;', '&'), 'safe');
};

window.loadCityWeather = async function (city, notify = false) {
  window.VG_STATE.city = city;
  window.VG_STATE.weather = window.buildFallbackWeather(city);
  window.saveState();
  window.updateGlobalChrome();
  window.renderCurrentView();

  const data = await window.fetchLiveWeather(city);
  window.VG_STATE.weather = data;
  window.updateGlobalChrome();
  window.renderCurrentView();
  if (notify) {
    window.showToast(data.source === 'live' ? `Updated live 7-day forecast for ${city.name}` : `Showing local 7-day forecast for ${city.name}`, 'safe');
  }
  window.VG_ALERTS.evaluateConditions(false);
};

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.remove('open');
}

document.addEventListener('DOMContentLoaded', () => {
  window.VG_VOICE.init();

  // Global event delegation for navigation & SOS buttons
  document.body.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      window.navigate(navBtn.dataset.nav);
      return;
    }
    const sosBtn = e.target.closest('[data-open-sos]');
    if (sosBtn) {
      closeMobileSidebar();
      window.openSosModal(false);
      return;
    }
    const langBtn = e.target.closest('.lang-btn');
    if (langBtn) {
      window.setLanguageMode(langBtn.dataset.lang);
      return;
    }
  });

  document.getElementById('citySelect').onchange = (e) => {
    const c = window.VG_CITIES.find(x => x.id === e.target.value);
    if (c) window.loadCityWeather(c, true);
  };

  document.getElementById('gpsBtn').onclick = () => {
    if (!navigator.geolocation) {
      window.showToast('GPS not available on this browser.', 'warn');
      return;
    }
    window.showToast('Detecting your location...', 'info');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const customCity = {
          id: 'gps',
          name: 'My Location',
          ta: 'என் இடம்',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          base: 37.8,
          humidity: 55,
          wind: 14,
          uv: 9.2
        };
        window.loadCityWeather(customCity, true);
      },
      () => window.showToast('Location permission declined — select a city from dropdown.', 'warn'),
      { timeout: 6000 }
    );
  };

  document.getElementById('quickBriefBtn').onclick = () => {
    const st = window.VG_STATE;
    const c = st.weather.current;
    const d0 = st.weather.days[0];
    window.VG_VOICE.speak(
      `VeyilGuard briefing for ${st.city.name}. Current temperature ${Math.round(c.tempC)} degrees Celsius, UV ${c.uv}, high today ${Math.round(d0.maxC)} degrees. Stay safe and hydrated.`,
      `${st.city.ta} வெயில் கார்ட் தகவல். இப்போது வெப்பநிலை ${Math.round(c.tempC)} டிகிரி செல்சியஸ், UV அளவு ${c.uv}, இன்று அதிகபட்சம் ${Math.round(d0.maxC)} டிகிரி. நிறைய தண்ணீர் குடித்து பாதுகாப்பாக இருங்கள்.`
    );
  };

  document.getElementById('helmetMiniBtn').onclick = () => window.navigate('helmet');
  document.getElementById('openSidebarBtn').onclick = () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
  };
  document.getElementById('closeSidebarBtn').onclick = closeMobileSidebar;
  document.getElementById('sidebarBackdrop').onclick = closeMobileSidebar;
  document.getElementById('closeSosModalBtn').onclick = () => {
    document.getElementById('sosModal').classList.add('hidden');
  };

  // Boot app
  window.updateGlobalChrome();
  window.renderCurrentView();
  window.loadCityWeather(window.VG_STATE.city, false);
  window.VG_ALERTS.start();
});
