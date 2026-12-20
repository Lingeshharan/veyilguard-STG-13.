// VeyilGuard Rider, Community & Settings Views
window.VG_VIEWS = window.VG_VIEWS || {};

// Helmet Simulator / BLE Engine
window.VG_HELMET = {
  timer: null,
  bleDevice: null,

  updateMiniBadge() {
    const mini = document.getElementById('helmetMiniBtn');
    const txt = document.getElementById('helmetMiniTemp');
    if (!mini || !txt) return;
    const h = window.VG_STATE.helmet;
    if (!h.connected) {
      mini.classList.add('hidden');
      return;
    }
    mini.classList.remove('hidden');
    txt.textContent = window.formatTemp(h.tempC);
    mini.classList.toggle('warn', h.tempC >= Number(window.VG_STATE.settings.helmetThresholdC || 40));
  },

  startSimulation(mode = 'traffic') {
    this.stop();
    const h = window.VG_STATE.helmet;
    h.connected = true;
    h.source = 'sim';
    h.simMode = mode;
    if (!h.rideStart) h.rideStart = Date.now();
    this.tick();
    this.timer = setInterval(() => this.tick(), 2500);
    this.updateMiniBadge();
    window.renderCurrentView();
  },

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.bleDevice && this.bleDevice.gatt && this.bleDevice.gatt.connected) {
      try { this.bleDevice.gatt.disconnect(); } catch (_) {}
    }
    this.bleDevice = null;
    window.VG_STATE.helmet.connected = false;
    window.VG_STATE.helmet.source = 'none';
    window.VG_STATE.helmet.rideStart = null;
    this.updateMiniBadge();
    if (window.VG_STATE.view === 'helmet') window.renderCurrentView();
  },

  tick() {
    const st = window.VG_STATE;
    const h = st.helmet;
    const ambient = st.weather.current.tempC;
    const targets = {
      cruise: { temp: ambient - 1.2, hum: 48, vent: 'Good Airflow (50 km/h)' },
      traffic: { temp: ambient + 3.6, hum: 72, vent: 'Low Airflow (12 km/h)' },
      noon: { temp: Math.max(42.8, ambient + 4.8), hum: 78, vent: 'Critical Heat Buildup' },
      parked: { temp: Math.max(47.2, ambient + 8.5), hum: 66, vent: 'No Airflow (Parked in Sun)' }
    };
    const tgt = targets[h.simMode || 'traffic'];
    const drift = (Math.random() - 0.45) * 0.7;
    h.tempC = Math.round(((h.tempC || ambient) * 0.65 + tgt.temp * 0.35 + drift) * 10) / 10;
    h.humidity = Math.min(95, Math.max(30, Math.round(tgt.hum + (Math.random() - 0.5) * 4)));
    h.ventLabel = tgt.vent;
    h.history.push(h.tempC);
    if (h.history.length > 24) h.history.shift();
    h.lastUpdated = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    this.updateMiniBadge();

    if (h.tempC >= Number(st.settings.helmetThresholdC || 40)) {
      window.VG_ALERTS.pushHelmetAlert(h.tempC);
    }

    if (st.view === 'helmet') window.renderCurrentView();
  },

  async connectBluetooth() {
    if (!navigator.bluetooth) {
      window.showToast('Web Bluetooth needs Chrome/Edge on Android or Desktop. Starting Live Sensor Simulator instead!', 'info');
      this.startSimulation('traffic');
      return;
    }
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [0x181A] }],
        optionalServices: [0x181A, 'battery_service']
      });
      this.bleDevice = device;
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(0x181A);
      const char = await service.getCharacteristic(0x2A6E);

      const h = window.VG_STATE.helmet;
      h.connected = true;
      h.source = 'ble';
      h.deviceName = device.name || 'Smart Helmet BLE';
      h.rideStart = Date.now();

      const handleVal = (dv) => {
        const tempC = Math.round((dv.getInt16(0, true) / 100) * 10) / 10;
        h.tempC = tempC;
        h.history.push(tempC);
        if (h.history.length > 24) h.history.shift();
        h.lastUpdated = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        this.updateMiniBadge();
        if (tempC >= Number(window.VG_STATE.settings.helmetThresholdC || 40)) {
          window.VG_ALERTS.pushHelmetAlert(tempC);
        }
        if (window.VG_STATE.view === 'helmet') window.renderCurrentView();
      };

      const initial = await char.readValue();
      handleVal(initial);
      await char.startNotifications();
      char.addEventListener('characteristicvaluechanged', (e) => handleVal(e.target.value));
      window.showToast(`Connected to ${h.deviceName}!`, 'safe');
      window.renderCurrentView();
    } catch (err) {
      window.showToast('Bluetooth pairing cancelled or no ESP32 helmet sensor nearby. You can use Live Simulation mode!', 'warn');
    }
  }
};

function buildHelmetGraphSvg(hist, threshold) {
  const vals = hist.length ? hist : [35, 35.5];
  const w = 640, h = 155, pad = 28;
  const maxV = Math.max(threshold + 4, ...vals, 42);
  const minV = Math.min(28, ...vals) - 2;
  const stepX = vals.length > 1 ? (w - pad * 2) / (vals.length - 1) : 0;
  const yOf = (v) => pad + (1 - (v - minV) / Math.max(4, maxV - minV)) * (h - pad * 2);
  const pts = vals.map((v, i) => `${pad + i * stepX},${yOf(v)}`).join(' ');
  const ty = yOf(threshold);

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      <line x1="${pad}" y1="${ty}" x2="${w - pad}" y2="${ty}" stroke="#EF4444" stroke-dasharray="5 4" stroke-width="1.5"/>
      <text x="${w - pad}" y="${ty - 5}" text-anchor="end" font-size="10.5" fill="#DC2626" font-weight="700">Alert Limit ${window.formatTempInt(threshold)}</text>
      <polyline points="${pts}" fill="none" stroke="#14B8A6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${vals.map((v, i) => i === vals.length - 1 ? `<circle cx="${pad + i * stepX}" cy="${yOf(v)}" r="5" fill="${v >= threshold ? '#EF4444' : '#14B8A6'}" stroke="#fff" stroke-width="2"/>` : '').join('')}
    </svg>
  `;
}

// 6. BIKE RIDER HELMET TEMPERATURE SENSOR
window.VG_VIEWS.helmet = function (el) {
  const st = window.VG_STATE;
  const h = st.helmet;
  const isTa = st.lang === 'ta';
  const thresh = Number(st.settings.helmetThresholdC || 40);
  const isDanger = h.connected && h.tempC >= thresh;
  const rideMins = h.rideStart ? Math.floor((Date.now() - h.rideStart) / 60000) : 0;

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>🪖 ${isTa ? 'பைக் ஹெல்மெட் வெப்பநிலை சென்சார்' : 'Smart Bike Helmet Temperature Sensor'}</h1>
        <p>${isTa ? 'புளூடூத் (BLE) மூலம் ஹெல்மெட் சென்சாரை இணைக்கவும் — அதிக வெப்பமானால் தானாக குரல் எச்சரிக்கை!' : 'Connect an ESP32/BLE helmet sensor or test live simulation with automatic overheat voice alerts'}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="bleConnectBtn">📡 ${isTa ? 'Bluetooth இணை' : 'Pair BLE Helmet'}</button>
        ${h.connected ? `<button class="btn btn-danger" id="helmetStopBtn">⏹ ${isTa ? 'துண்டி' : 'Disconnect'}</button>` : `<button class="btn btn-safe" id="helmetSimStartBtn">▶️ ${isTa ? 'நேரடி சிமுலேட்டர்' : 'Start Live Demo'}</button>`}
      </div>
    </div>

    <div class="card helmet-hero" style="margin-bottom:16px;">
      <div class="grid-hero" style="margin-bottom:0;align-items:center;">
        <div>
          <div style="font-size:0.82rem;font-weight:700;margin-bottom:10px;">
            <span class="helmet-status-dot ${h.connected ? (isDanger ? 'danger' : 'connected') : ''}"></span>
            ${h.connected ? (h.source === 'ble' ? `BLE Connected: ${h.deviceName}` : `Live Simulator (${h.simMode})`) : (isTa ? 'சென்சார் இணைக்கப்படவில்லை' : 'Sensor Not Connected')}
            ${h.lastUpdated ? `<span style="color:#94A3B8;font-weight:500;"> • ${h.lastUpdated}</span>` : ''}
          </div>
          <div style="font-size:clamp(2.8rem,5vw,4.1rem);font-weight:800;line-height:1;color:${isDanger ? '#F87171' : '#FFFFFF'};">
            ${h.connected ? window.formatTemp(h.tempC) : '--°C'}
          </div>
          <div style="margin-top:8px;font-size:0.95rem;font-weight:700;color:${isDanger ? '#FCA5A5' : '#5EEAD4'};">
            ${!h.connected ? (isTa ? 'தொடங்க "Pair BLE Helmet" அல்லது "Start Live Demo" அழுத்தவும்' : 'Tap Pair BLE Helmet or Start Live Demo to monitor live rider heat') : isDanger ? (isTa ? '⚠️ ஆபத்து! உடனே நிழலில் நிறுத்தி வைசரை திறந்து தண்ணீர் குடிக்கவும்!' : '⚠️ OVERHEAT! Pull over in shade, open visor &amp; hydrate now!') : (isTa ? '✅ பாதுகாப்பான ஹெல்மெட் வெப்பநிலை' : '✅ Safe inside-helmet thermal range')}
          </div>
        </div>

        <div class="grid-2" style="gap:10px;">
          <div class="metric-box" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
            <span style="color:#94A3B8;">${isTa ? 'வெளிப்புற சாலை வெப்பம்' : 'Ambient Road'}</span>
            <strong style="color:#FBBF24;">${window.formatTemp(st.weather.current.tempC + 2.5)}</strong>
          </div>
          <div class="metric-box" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
            <span style="color:#94A3B8;">${isTa ? 'உள் ஈரப்பதம்' : 'Visor Humidity'}</span>
            <strong style="color:#38BDF8;">${h.connected ? h.humidity + '%' : '--%'}</strong>
          </div>
          <div class="metric-box" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
            <span style="color:#94A3B8;">${isTa ? 'எச்சரிக்கை வரம்பு' : 'Alert Limit'}</span>
            <strong style="color:#F87171;">${window.formatTempInt(thresh)}</strong>
          </div>
          <div class="metric-box" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
            <span style="color:#94A3B8;">${isTa ? 'பயண நேரம்' : 'Ride Duration'}</span>
            <strong style="color:#FFFFFF;">${rideMins} min</strong>
          </div>
        </div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:16px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">📈 ${isTa ? 'நேரடி வெப்பநிலை வரைபடம்' : 'Live Inside-Helmet Telemetry'}</h2>
            <p class="card-sub">${h.ventLabel || (isTa ? 'காற்றோட்ட நிலை' : 'Airflow status appears while active')}</p>
          </div>
        </div>
        ${buildHelmetGraphSvg(h.history, thresh)}
        <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:12px;">
          <button class="chip-btn" data-sim-mode="cruise">💨 ${isTa ? 'நெடுஞ்சாலை' : 'Highway Cruise'}</button>
          <button class="chip-btn" data-sim-mode="traffic">🚦 ${isTa ? 'டிராஃபிக் நெரிசல்' : 'City Traffic Jam'}</button>
          <button class="chip-btn" data-sim-mode="noon">🔥 ${isTa ? 'மதிய உச்ச வெயில்' : 'Extreme Noon Heat'}</button>
          <button class="chip-btn" data-sim-mode="parked">🅿️ ${isTa ? 'வெயிலில் நிறுத்தியது' : 'Parked in Sun'}</button>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:8px;">🔧 ${isTa ? 'DIY ஹெல்மெட் சென்சார் இணைப்பு (ESP32 + BLE)' : 'DIY Hardware Guide (ESP32 + DS18B20/DHT22)'}</h2>
        <p class="card-sub" style="margin-bottom:10px;">${isTa ? 'சொந்தமாக குறைந்த செலவில் ஹெல்மெட் வெப்பநிலை சென்சார் உருவாக்கலாம்:' : 'Build a real ₹450 wearable sensor that pairs directly via Bluetooth (Service 0x181A):'}</p>
        <pre class="code-block">Hardware:
• ESP32-C3 Mini / Xiao ESP32 + 3.7V LiPo (250mAh)
• DS18B20 or SHT31 probe inside helmet comfort pad
• Mount board neatly behind rear helmet cushion

BLE GATT Spec:
• Service UUID: 0x181A (Environmental Sensing)
• Char UUID:    0x2A6E (Temperature, int16 °C × 100)
• Notify Interval: every 2 seconds

Example: 41.25°C → send uint16(4125) little-endian</pre>
      </div>
    </div>
  `;

  document.getElementById('bleConnectBtn').onclick = () => window.VG_HELMET.connectBluetooth();
  const startBtn = document.getElementById('helmetSimStartBtn');
  if (startBtn) startBtn.onclick = () => window.VG_HELMET.startSimulation('traffic');
  const stopBtn = document.getElementById('helmetStopBtn');
  if (stopBtn) stopBtn.onclick = () => window.VG_HELMET.stop();
  el.querySelectorAll('[data-sim-mode]').forEach(btn => {
    btn.onclick = () => window.VG_HELMET.startSimulation(btn.dataset.simMode);
  });
};

// 7. COMMUNITY HEAT MAP
window.VG_VIEWS.heatmap = function (el) {
  const st = window.VG_STATE;
  const isTa = st.lang === 'ta';
  const baseTemp = st.weather.current.tempC;
  const filter = st.mapFilter || 'all';
  const points = st.heatPoints.filter(p => filter === 'all' || p.type === filter);
  const selected = st.heatPoints.find(p => p.id === st.selectedMapPointId) || points[0] || st.heatPoints[0];

  const pinMeta = {
    zone: { color: '#EA580C', emoji: '🔥', labelEn: 'Heat Zone', labelTa: 'வெப்ப மண்டலம்' },
    cooling: { color: '#0D9488', emoji: '💧', labelEn: 'Cooling Center', labelTa: 'குளிரூட்டும் மையம்' },
    report: { color: '#DC2626', emoji: '📍', labelEn: 'Community Report', labelTa: 'மக்கள் தகவல்' },
    volunteer: { color: '#0284C7', emoji: '🤝', labelEn: 'Volunteer', labelTa: 'தன்னார்வலர்' }
  };

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>🗺️ ${isTa ? 'சமூக வெப்ப வரைபடம்' : 'Community Heat Map'}</h1>
        <p>${isTa ? `${st.city.ta} நகரின் வெப்ப பகுதிகள், நீர்மோர்/ORS மையங்கள் &amp; தன்னார்வலர்கள்` : `Crowdsourced heat zones, cooling centers, Neer Mor pandals &amp; active volunteers in ${st.city.name}`}</p>
      </div>
    </div>

    <div class="filter-pills">
      ${[
        { id: 'all', label: isTa ? 'அனைத்தும்' : 'All Layers' },
        { id: 'zone', label: isTa ? '🔥 வெப்ப மண்டலம்' : '🔥 Heat Zones' },
        { id: 'cooling', label: isTa ? '💧 குளிரூட்டும் மையம்' : '💧 Cooling Centers' },
        { id: 'report', label: isTa ? '📍 மக்கள் தகவல்' : '📍 Live Reports' },
        { id: 'volunteer', label: isTa ? '🤝 தன்னார்வலர்' : '🤝 Volunteers' }
      ].map(f => `<button class="profile-chip ${filter === f.id ? 'active' : ''}" data-map-filter="${f.id}">${f.label}</button>`).join('')}
    </div>

    <div class="grid-hero" style="margin-bottom:0;">
      <div class="card">
        <div class="heatmap-wrap">
          <svg viewBox="0 0 800 460" style="width:100%;height:auto;display:block;">
            <defs>
              <radialGradient id="hotSpot" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#DC2626" stop-opacity="0.52"/>
                <stop offset="55%" stop-color="#EA580C" stop-opacity="0.22"/>
                <stop offset="100%" stop-color="#FBBF24" stop-opacity="0"/>
              </radialGradient>
              <radialGradient id="coolSpot" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#0D9488" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#0D9488" stop-opacity="0"/>
              </radialGradient>
            </defs>

            <!-- Stylized City Grid & Roads -->
            <rect width="800" height="460" fill="#F2EDE3"/>
            <path d="M0,120 Q200,90 420,165 T800,150" fill="none" stroke="#E2D8C7" stroke-width="18"/>
            <path d="M0,310 Q280,260 540,340 T800,295" fill="none" stroke="#E2D8C7" stroke-width="16"/>
            <path d="M180,0 Q210,230 175,460" fill="none" stroke="#E2D8C7" stroke-width="14"/>
            <path d="M460,0 Q420,210 510,460" fill="none" stroke="#E2D8C7" stroke-width="15"/>
            <path d="M650,0 L610,460" fill="none" stroke="#E2D8C7" stroke-width="11"/>
            <!-- Lake Park -->
            <ellipse cx="195" cy="130" rx="75" ry="42" fill="#BAE6FD" stroke="#7DD3FC" stroke-width="2"/>
            <text x="235" y="156" text-anchor="middle" font-size="10.5" fill="#0369A1" font-weight="700">${isTa ? 'ஏரி பூங்கா' : 'Lake Park'}</text>

            <!-- Thermal Heat Blobs -->
            ${points.map(p => {
              const cx = (p.x / 100) * 800;
              const cy = (p.y / 100) * 460;
              if (p.type === 'cooling') return `<circle cx="${cx}" cy="${cy}" r="88" fill="url(#coolSpot)"/>`;
              if (p.tempOffset >= 2) return `<circle cx="${cx}" cy="${cy}" r="${80 + p.tempOffset * 14}" fill="url(#hotSpot)"/>`;
              return '';
            }).join('')}

            <!-- City Label -->
            <text x="20" y="34" font-size="14" fill="#57534E" font-weight="800">${isTa ? st.city.ta : st.city.name} • Live Thermal Grid</text>

            <!-- Interactive Pins -->
            ${points.map(p => {
              const cx = (p.x / 100) * 800;
              const cy = (p.y / 100) * 460;
              const meta = pinMeta[p.type] || pinMeta.zone;
              const isSel = selected && selected.id === p.id;
              const pinTemp = Math.round(baseTemp + (p.tempOffset || 0));
              return `
                <g class="map-pin" data-map-pin="${p.id}">
                  ${isSel ? `<circle cx="${cx}" cy="${cy}" r="24" fill="none" stroke="${meta.color}" stroke-width="3" stroke-dasharray="4 3"/>` : ''}
                  <circle cx="${cx}" cy="${cy}" r="16" fill="${meta.color}" stroke="#FFFFFF" stroke-width="2.5"/>
                  <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13">${meta.emoji}</text>
                  <rect x="${cx - 24}" y="${cy + 20}" width="48" height="17" rx="8" fill="#1C1917" fill-opacity="0.82"/>
                  <text x="${cx}" y="${cy + 32}" text-anchor="middle" font-size="10" fill="#FFFFFF" font-weight="700">${p.type === 'volunteer' ? 'LIVE' : window.formatTempInt(pinTemp)}</text>
                </g>
              `;
            }).join('')}
          </svg>
        </div>

        <div class="heatmap-legend">
          <span><i class="legend-dot" style="background:#EA580C;"></i>${isTa ? 'வெப்ப மண்டலம்' : 'Heat Zone'}</span>
          <span><i class="legend-dot" style="background:#0D9488;"></i>${isTa ? 'குளிரூட்டும் / நீர்மோர் மையம்' : 'Cooling Center / Neer Mor'}</span>
          <span><i class="legend-dot" style="background:#DC2626;"></i>${isTa ? 'மக்கள் அறிக்கை' : 'Community Report'}</span>
          <span><i class="legend-dot" style="background:#0284C7;"></i>${isTa ? 'தன்னார்வலர்' : 'Volunteer Patrol'}</span>
        </div>
      </div>

      <div class="stack">
        ${selected ? `
          <div class="card">
            <span class="tag ${selected.type === 'cooling' ? 'tag-safe' : 'tag-outdoor'}">${isTa ? pinMeta[selected.type].labelTa : pinMeta[selected.type].labelEn}</span>
            <h2 class="card-title" style="margin-top:8px;">${pinMeta[selected.type].emoji} ${window.escapeHtml(isTa ? selected.ta : selected.name)}</h2>
            <p style="font-size:0.84rem;color:var(--text-secondary);margin:6px 0 12px;">${window.escapeHtml(selected.note)}</p>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div>
                <span style="font-size:0.75rem;color:var(--text-muted);display:block;">${isTa ? 'மதிப்பிடப்பட்ட வெப்பம்' : 'Local Felt Temp'}</span>
                <strong style="font-size:1.4rem;">${window.formatTemp(baseTemp + (selected.tempOffset || 0))}</strong>
              </div>
              <button class="btn btn-sm" id="speakMapPinBtn">🔊 ${isTa ? 'கேள்' : 'Speak'}</button>
            </div>
          </div>
        ` : ''}

        <div class="card">
          <h2 class="card-title" style="margin-bottom:10px;">📍 ${isTa ? 'உங்கள் பகுதி வெப்பத்தை புகார் செய்' : 'Report Heat / Water Point'}</h2>
          <form id="reportMapForm" class="stack" style="gap:10px;">
            <div class="field">
              <label>${isTa ? 'இடத்தின் பெயர்' : 'Spot / Landmark Name'}</label>
              <input id="repName" required placeholder="${isTa ? 'உதா: அண்ணா சாலை சிக்னல்' : 'e.g. Bypass Signal Shade'}" />
            </div>
            <div class="field">
              <label>${isTa ? 'வகை' : 'Report Type'}</label>
              <select id="repType">
                <option value="report">${isTa ? '🔥 அதிக வெப்பப் பகுதி' : '🔥 Extreme Heat Spot'}</option>
                <option value="cooling">${isTa ? '💧 தண்ணீர் / நீர்மோர் கிடைக்கும்' : '💧 Free Water / Neer Mor Available'}</option>
              </select>
            </div>
            <div class="field">
              <label>${isTa ? 'குறிப்பு' : 'Details'}</label>
              <input id="repNote" placeholder="${isTa ? 'உதா: நிழல் இல்லை, குடிக்க தண்ணீர் அவசியம்' : 'e.g. Heavy noon traffic, zero shade'}" />
            </div>
            <button type="submit" class="btn btn-primary btn-block">${isTa ? 'வரைபடத்தில் சேர்' : 'Pin on Community Map'}</button>
          </form>
        </div>
      </div>
    </div>
  `;

  el.querySelectorAll('[data-map-filter]').forEach(b => {
    b.onclick = () => {
      st.mapFilter = b.dataset.mapFilter;
      window.renderCurrentView();
    };
  });
  el.querySelectorAll('[data-map-pin]').forEach(g => {
    g.onclick = () => {
      st.selectedMapPointId = g.dataset.mapPin;
      window.renderCurrentView();
    };
  });
  const sp = document.getElementById('speakMapPinBtn');
  if (sp && selected) {
    sp.onclick = () => {
      const t = Math.round(baseTemp + (selected.tempOffset || 0));
      window.VG_VOICE.speak(
        `${selected.name}. Estimated temperature ${t} degrees Celsius. ${selected.note}`,
        `${selected.ta}. மதிப்பிடப்பட்ட வெப்பநிலை ${t} டிகிரி செல்சியஸ்.`
      );
    };
  }
  document.getElementById('reportMapForm').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('repName').value.trim();
    const type = document.getElementById('repType').value;
    const note = document.getElementById('repNote').value.trim() || 'Submitted just now by community member';
    const newPt = {
      id: 'rp_' + Date.now(),
      type,
      name,
      ta: name,
      x: 20 + Math.random() * 60,
      y: 20 + Math.random() * 60,
      tempOffset: type === 'cooling' ? -2.8 : 3.2,
      note
    };
    st.heatPoints.push(newPt);
    st.selectedMapPointId = newPt.id;
    st.mapFilter = 'all';
    window.saveState();
    window.showToast('Added your live report to the Community Heat Map!', 'safe');
    window.renderCurrentView();
  };
};

// 8. SOLAR HEAT AWARENESS
window.VG_VIEWS.solar = function (el) {
  const st = window.VG_STATE;
  const isTa = st.lang === 'ta';
  const c = st.weather.current;
  const day0 = st.weather.days[0];
  const uv = c.uv;
  const safeMin = uv >= 11 ? 10 : uv >= 8 ? 18 : uv >= 6 ? 28 : 45;
  const uvLabel = uv >= 11 ? (isTa ? 'அபாயகரம்' : 'Extreme') : uv >= 8 ? (isTa ? 'மிக அதிகம்' : 'Very High') : uv >= 6 ? (isTa ? 'அதிகம்' : 'High') : (isTa ? 'மிதமானது' : 'Moderate');

  // Sun position on arc (6 AM to 6:30 PM)
  const hr = new Date().getHours() + new Date().getMinutes() / 60;
  const progress = Math.min(1, Math.max(0, (hr - 6) / 12.5));
  const angle = Math.PI * (1 - progress);
  const sunX = 160 + 125 * Math.cos(angle);
  const sunY = 148 - 115 * Math.sin(angle);

  const surfaces = [
    { name: isTa ? 'காற்று வெப்பநிலை (நிழல்)' : 'Air Temp (Shade)', temp: c.tempC, color: '#0D9488' },
    { name: isTa ? 'தார் சாலை (வெயிலில்)' : 'Asphalt Road (Direct Sun)', temp: Math.round(c.tempC + 18), color: '#EA580C' },
    { name: isTa ? 'பைக் சீட் / உலோகப் பகுதி' : 'Bike Seat / Metal Handle', temp: Math.round(c.tempC + 23), color: '#DC2626' },
    { name: isTa ? 'மூடிய கார் உள்ளே (30 நிமிடம்)' : 'Parked Car Interior (30 min)', temp: Math.round(c.tempC + 21), color: '#991B1B' }
  ];

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>☀️ ${isTa ? 'சூரிய வெப்பம் &amp; UV விழிப்புணர்வு' : 'Solar Heat &amp; UV Awareness'}</h1>
        <p>${isTa ? 'நேரடி சூரிய கதிர்வீச்சு, சாலை &amp; பைக் சீட் வெப்பம், பாதுகாப்பான நேரம்' : 'Live solar path, UV danger window, and surface heat comparisons'}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="solarSpeakBtn">🔊 ${isTa ? 'குரலில் கேளுங்கள்' : 'Solar Briefing'}</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:16px;">
      <div class="card">
        <h2 class="card-title">${isTa ? 'இன்றைய சூரியப் பாதை' : 'Today’s Solar Arc'}</h2>
        <p class="card-sub">${day0.sunrise} → ${day0.sunset} • ${isTa ? 'உச்ச நேரம்: 12:15 PM' : 'Peak Solar Noon: ~12:15 PM'}</p>
        <svg viewBox="0 0 320 175" style="width:100%;max-width:420px;margin:10px auto 0;display:block;">
          <path d="M35,148 A125,115 0 0,1 285,148" fill="none" stroke="#E9DFD2" stroke-width="4" stroke-dasharray="6 6"/>
          <path d="M110,50 A125,115 0 0,1 210,50" fill="none" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
          <line x1="20" y1="148" x2="300" y2="148" stroke="#D9CBB8" stroke-width="2"/>
          <circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="12" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3"/>
          <text x="35" y="166" font-size="10.5" fill="#78716C" font-weight="700">${day0.sunrise}</text>
          <text x="160" y="22" text-anchor="middle" font-size="10" fill="#B91C1C" font-weight="800">${isTa ? 'உச்ச அபாயம் 11–3:30' : 'Peak Danger 11–3:30'}</text>
          <text x="285" y="166" text-anchor="end" font-size="10.5" fill="#78716C" font-weight="700">${day0.sunset}</text>
        </svg>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">UV ${uv} — ${uvLabel}</h2>
            <p class="card-sub">${isTa ? `பாதுகாப்பில்லாத தோல் எரிச்சல்: ~${safeMin} நிமிடங்களில்` : `Bare skin burn risk starts in ~${safeMin} mins`}</p>
          </div>
          <span class="risk-badge risk-${uv >= 11 ? 'extreme' : uv >= 8 ? 'high' : 'moderate'}">${uvLabel}</span>
        </div>
        <div class="uv-scale">
          <div style="background:#22C55E;"></div>
          <div style="background:#FACC15;"></div>
          <div style="background:#F97316;"></div>
          <div style="background:#EF4444;"></div>
          <div style="background:#7E22CE;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.7rem;color:var(--text-muted);font-weight:700;">
          <span>Low 0–2</span><span>Mod 3–5</span><span>High 6–7</span><span>V.High 8–10</span><span>Extreme 11+</span>
        </div>
        <div class="safety-tip" style="margin-top:14px;">
          <div class="tip-ico">🧍</div>
          <div>
            <strong>${isTa ? 'நிழல் விதி (Shadow Rule)' : 'The Shadow Rule'}</strong>
            <p>${isTa ? 'உங்கள் நிழல் உங்கள் உயரத்தை விட குறைவாக இருந்தால், UV கதிர்வீச்சு மிக அதிகம் — உடனே நிழல் தேடுங்கள்!' : 'If your shadow is shorter than your height, UV radiation is intense — seek shade immediately.'}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:4px;">🔥 ${isTa ? 'பல்வேறு பரப்புகளின் வெப்பநிலை ஒப்பீடு' : 'Surface Heat Reality Check'}</h2>
      <p class="card-sub" style="margin-bottom:14px;">${isTa ? 'குழந்தைகள், செல்லப்பிராணிகள் &amp; பைக் ஓட்டுநர்கள் கவனத்திற்கு!' : 'Why bikes, bare feet, pets &amp; parked cars face far higher danger than air temp'}</p>
      <div class="stack" style="gap:12px;">
        ${surfaces.map(s => `
          <div class="surface-bar-row">
            <div class="surface-bar-head"><span>${s.name}</span><strong style="color:${s.color};">${window.formatTemp(s.temp)}</strong></div>
            <div class="surface-bar-track"><div class="surface-bar-fill" style="width:${Math.min(100, (s.temp / 70) * 100)}%;background:${s.color};"></div></div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('solarSpeakBtn').onclick = () => {
    window.VG_VOICE.speak(
      `Solar alert for ${st.city.name}: UV index is ${uv}, safe bare skin exposure is around ${safeMin} minutes. Asphalt roads reach ${Math.round(c.tempC + 18)} degrees and parked bike seats reach ${Math.round(c.tempC + 23)} degrees. Never leave children or pets in parked cars.`,
      `சூரிய வெப்ப எச்சரிக்கை: UV அளவு ${uv}. பாதுகாப்பில்லாமல் ${safeMin} நிமிடங்களுக்கு மேல் வெயிலில் நிற்க வேண்டாம். தார் சாலை வெப்பம் ${Math.round(c.tempC + 18)} டிகிரி, பைக் சீட் வெப்பம் ${Math.round(c.tempC + 23)} டிகிரி வரை செல்லும்.`
    );
  };
};

// 9. VOLUNTEER ASSISTANCE
window.VG_VIEWS.volunteer = function (el) {
  const st = window.VG_STATE;
  const isTa = st.lang === 'ta';

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>🤝 ${isTa ? 'தன்னார்வலர் உதவி மையம்' : 'Volunteer Assistance Hub'}</h1>
        <p>${isTa ? 'தண்ணீர், ORS, நிழல் பயணம் அல்லது முதியோர் நலம் — உடனடி சமூக உதவி' : 'Request cooling relief, find nearby volunteers, or join the heat-response team'}</p>
      </div>
      <div class="header-actions">
        <a href="tel:108" class="btn btn-danger">🚑 108 Ambulance</a>
      </div>
    </div>

    ${st.helpRequests.length ? `
      <div class="card" style="margin-bottom:16px;border-color:#A7F3D0;background:var(--safe-bg);">
        <h2 class="card-title" style="margin-bottom:8px;">✅ ${isTa ? 'உங்கள் உதவி கோரிக்கை நிலை' : 'Active Help Request'}</h2>
        ${st.helpRequests.slice(0, 2).map(r => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #A7F3D0;flex-wrap:wrap;">
            <div><strong>${window.escapeHtml(r.type)}</strong> — ${window.escapeHtml(r.location)} <span class="tag tag-safe">${r.status}</span>
            <div style="font-size:0.79rem;color:#065F46;">Matched volunteer: <strong>${window.escapeHtml(r.matched)}</strong> (${r.time})</div></div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="grid-hero" style="margin-bottom:16px;">
      <div class="card">
        <h2 class="card-title" style="margin-bottom:12px;">🆘 ${isTa ? 'உடனடி குளிரூட்டும் உதவி கேள்' : 'Request Cooling Assistance'}</h2>
        <form id="reqHelpForm" class="stack" style="gap:10px;">
          <div class="form-row">
            <div class="field">
              <label>${isTa ? 'உதவி வகை' : 'Type of Help'}</label>
              <select id="reqType">
                <option>Water / ORS Packets</option>
                <option>Heatstroke First-Aid</option>
                <option>Bike Breakdown in Sun</option>
                <option>Elderly Check-in</option>
                <option>Shaded Transport</option>
              </select>
            </div>
            <div class="field">
              <label>${isTa ? 'அவசர நிலை' : 'Urgency'}</label>
              <select id="reqUrgency">
                <option value="Normal">Standard (15–30 min)</option>
                <option value="Urgent">Urgent (Immediate)</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>${isTa ? 'இடம் / அடையாளம்' : 'Location / Landmark'}</label>
            <input id="reqLoc" required placeholder="${isTa ? 'உதா: பேருந்து நிலையம் அருகே' : 'e.g. Near Anna Nagar Signal'}" />
          </div>
          <div class="field">
            <label>${isTa ? 'தொலைபேசி எண்' : 'Callback Phone'}</label>
            <input id="reqPhone" placeholder="+91 98XXX XXXXX" />
          </div>
          <button type="submit" class="btn btn-primary btn-block">${isTa ? 'அருகிலுள்ள தன்னார்வலருக்கு அனுப்பு' : 'Dispatch Nearest Volunteer'}</button>
        </form>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:12px;">🌟 ${isTa ? 'நீங்களும் தன்னார்வலராக இணையுங்கள்' : 'Become a Heat Volunteer'}</h2>
        <form id="joinVolForm" class="stack" style="gap:10px;">
          <div class="field"><label>${isTa ? 'உங்கள் பெயர்' : 'Full Name'}</label><input id="volName" required placeholder="e.g. Surya Prakash" /></div>
          <div class="form-row">
            <div class="field"><label>${isTa ? 'பகுதி' : 'Area'}</label><input id="volArea" required placeholder="e.g. T. Nagar" /></div>
            <div class="field"><label>${isTa ? 'எண்' : 'Phone'}</label><input id="volPhone" required placeholder="+91 98XXX XXXXX" /></div>
          </div>
          <div class="field"><label>${isTa ? 'உதவி திறன்' : 'Primary Support'}</label>
            <select id="volSkill">
              <option>Water / ORS</option>
              <option>Bike Shade</option>
              <option>Heatstroke Aid</option>
              <option>Elderly Check</option>
            </select>
          </div>
          <button type="submit" class="btn btn-safe btn-block">${isTa ? 'தன்னார்வலராக பதிவு செய்' : 'Join Active Roster'}</button>
        </form>
      </div>
    </div>

    <h2 class="card-title" style="margin-bottom:12px;">👥 ${isTa ? 'அருகிலுள்ள செயல்பாட்டில் உள்ள தன்னார்வலர்கள்' : 'Nearby Active Volunteers'} (${st.volunteers.length})</h2>
    <div class="grid-2">
      ${st.volunteers.map(v => `
        <div class="vol-card">
          <div class="vol-head">
            <div class="avatar">${window.escapeHtml((v.name || 'V')[0].toUpperCase())}</div>
            <div style="flex:1;">
              <strong style="font-size:0.95rem;">${window.escapeHtml(v.name)} ${v.verified ? '✅' : ''}</strong>
              <div style="font-size:0.78rem;color:var(--text-muted);">${isTa ? (v.roleTa || v.role) : v.role} • ${v.dist}</div>
            </div>
            <span class="tag tag-safe">${v.status}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${(v.skills || []).map(sk => `<span class="tag tag-indoor">${window.escapeHtml(sk)}</span>`).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:4px;">
            <span style="font-size:0.8rem;color:var(--text-secondary);">📍 ${window.escapeHtml(v.area)}</span>
            <a href="tel:${encodeURIComponent(v.phone)}" class="btn btn-sm btn-primary">📞 ${isTa ? 'அழை' : 'Call'}</a>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('reqHelpForm').onsubmit = (e) => {
    e.preventDefault();
    const type = document.getElementById('reqType').value;
    const urgency = document.getElementById('reqUrgency').value;
    const location = document.getElementById('reqLoc').value.trim();
    const matched = st.volunteers[0] ? st.volunteers[0].name : 'Emergency Team';
    st.helpRequests.unshift({
      id: 'hr_' + Date.now(),
      type, urgency, location,
      matched,
      status: urgency === 'Urgent' ? 'URGENT DISPATCHED' : 'Dispatched',
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    window.saveState();
    window.VG_VOICE.speak(
      `Help request sent! ${matched} is matched for ${type} near ${location}.`,
      `உதவி கோரிக்கை அனுப்பப்பட்டது! ${matched} உங்களுக்கு உதவ தயாராக உள்ளார்.`
    );
    window.showToast(`Volunteer ${matched} notified!`, 'safe');
    window.renderCurrentView();
  };

  document.getElementById('joinVolForm').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('volName').value.trim();
    const area = document.getElementById('volArea').value.trim();
    const phone = document.getElementById('volPhone').value.trim();
    const skill = document.getElementById('volSkill').value;
    st.volunteers.unshift({
      id: 'v_' + Date.now(),
      name, role: 'Community Volunteer', roleTa: 'சமூக தன்னார்வலர்',
      area, dist: '0.5 km', phone, skills: [skill], status: 'Available', verified: true
    });
    window.saveState();
    window.showToast(`Welcome aboard, ${name}!`, 'safe');
    window.renderCurrentView();
  };
};

// 10. SETTINGS (AUTO PROACTIVE VOICE ALERTS CONTROL PANEL)
window.VG_VIEWS.settings = function (el) {
  const st = window.VG_STATE;
  const s = st.settings;
  const isTa = st.lang === 'ta';
  const vInfo = window.VG_VOICE.getVoiceInfo();

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>⚙️ ${isTa ? 'அமைப்புகள் &amp; தானியங்கி குரல் எச்சரிக்கை' : 'Settings &amp; Automatic Voice Alerts'}</h1>
        <p>${isTa ? 'இங்கே ஆன் செய்தால் போதும் — ஆப் தானாகவே உங்களுக்கு குரல் எச்சரிக்கை வழங்கும்' : 'Enable once here — VeyilGuard will proactively push &amp; speak alerts without you checking'}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="setTestAlertBtn">🔔 ${isTa ? 'எச்சரிக்கை சோதனை' : 'Trigger Test Auto Alert'}</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:16px;">
      <div class="card">
        <h2 class="card-title" style="margin-bottom:6px;">🔊 ${isTa ? 'தானியங்கி குரல் எச்சரிக்கை' : 'Proactive Auto Voice Alerts'}</h2>
        <div class="toggle-row">
          <div class="toggle-info">
            <strong>${isTa ? 'தானியங்கி குரல் எச்சரிக்கை (Master)' : 'Auto Voice Alerts (Master)'}</strong>
            <span>${isTa ? 'வெப்பம்/UV அதிகரித்தால் ஆப் தானாக குரலில் சொல்லும்' : 'Automatically push &amp; speak alerts aloud when heat crosses limit'}</span>
          </div>
          <label class="switch"><input type="checkbox" id="setAutoVoice" ${s.autoVoiceAlerts ? 'checked' : ''}><span class="slider"></span></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <strong>${isTa ? 'ஆப் திறந்தவுடன் குரல் தகவல்' : 'Speak Alert on App Startup'}</strong>
            <span>${isTa ? 'ஆப் திறந்தவுடன் இன்றைய வெப்பநிலை எச்சரிக்கை' : 'Deliver current heat briefing automatically when opened'}</span>
          </div>
          <label class="switch"><input type="checkbox" id="setStartup" ${s.speakOnStartup ? 'checked' : ''}><span class="slider"></span></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <strong>${isTa ? 'தண்ணீர் குடிக்கும் நினைவூட்டல்' : 'Automatic Hydration Reminders'}</strong>
            <span>${isTa ? 'குறிப்பிட்ட நேர இடைவெளியில் குரல் நினைவூட்டல்' : 'Periodically remind to drink water / ORS aloud'}</span>
          </div>
          <label class="switch"><input type="checkbox" id="setHydration" ${s.hydrationReminders ? 'checked' : ''}><span class="slider"></span></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <strong>${isTa ? 'ஹெல்மெட் அதிக வெப்ப எச்சரிக்கை' : 'Helmet Overheat Auto Alert'}</strong>
            <span>${isTa ? 'சென்சார் வெப்பம் அதிகமானால் உடனடி குரல் எச்சரிக்கை' : 'Speak immediately if bike helmet sensor crosses limit'}</span>
          </div>
          <label class="switch"><input type="checkbox" id="setHelmetAlert" ${s.helmetAutoAlert ? 'checked' : ''}><span class="slider"></span></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <strong>${isTa ? 'அலர்ட் ஒலி (Chime)' : 'Audible Alert Chime'}</strong>
            <span>${isTa ? 'குரல் பேசும் முன் எச்சரிக்கை ஒலி' : 'Play chime tone before speaking alerts'}</span>
          </div>
          <label class="switch"><input type="checkbox" id="setAlertSound" ${s.alertSound ? 'checked' : ''}><span class="slider"></span></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <strong>${isTa ? 'இரவு அமைதி நேரம் (10 PM–6 AM)' : 'Quiet Hours (10 PM – 6 AM)'}</strong>
            <span>${isTa ? 'இரவில் தானியங்கி குரல் எச்சரிக்கையை நிறுத்து' : 'Mute automatic voice alerts overnight'}</span>
          </div>
          <label class="switch"><input type="checkbox" id="setQuiet" ${s.quietHours ? 'checked' : ''}><span class="slider"></span></label>
        </div>
        <div style="margin-top:12px;">
          <button class="btn btn-sm btn-safe" id="reqNotifBtn">📲 ${isTa ? 'பிரவுசர் Push Notification அனுமதி' : 'Enable Browser Push Notifications'}</button>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <h2 class="card-title" style="margin-bottom:12px;">🗣️ ${isTa ? 'தமிழ் &amp; ஆங்கிலம் குரல் அமைப்புகள்' : 'Tamil &amp; English Voice Settings'}</h2>
          <div class="field" style="margin-bottom:12px;">
            <label>${isTa ? 'மொழி &amp; குரல் முறை' : 'Voice &amp; Display Language'}</label>
            <select id="setLangMode">
              <option value="both" ${st.lang === 'both' ? 'selected' : ''}>Both — English + தமிழ்</option>
              <option value="ta" ${st.lang === 'ta' ? 'selected' : ''}>தமிழ் மட்டும் (Tamil)</option>
              <option value="en" ${st.lang === 'en' ? 'selected' : ''}>English Only</option>
            </select>
          </div>
          <div class="form-row" style="margin-bottom:12px;">
            <div class="field">
              <label>${isTa ? 'வெப்ப எச்சரிக்கை வரம்பு (°C)' : 'Heat Alert Threshold (°C)'}</label>
              <input id="setTempThresh" type="number" min="32" max="46" value="${s.tempThresholdC}" />
            </div>
            <div class="field">
              <label>${isTa ? 'ஹெல்மெட் வரம்பு (°C)' : 'Helmet Limit (°C)'}</label>
              <input id="setHelmetThresh" type="number" min="35" max="50" value="${s.helmetThresholdC}" />
            </div>
          </div>
          <div class="form-row" style="margin-bottom:12px;">
            <div class="field">
              <label>${isTa ? 'வெப்பநிலை அலகு' : 'Temperature Unit'}</label>
              <select id="setUnit">
                <option value="C" ${s.unit === 'C' ? 'selected' : ''}>Celsius (°C)</option>
                <option value="F" ${s.unit === 'F' ? 'selected' : ''}>Fahrenheit (°F)</option>
              </select>
            </div>
            <div class="field">
              <label>${isTa ? 'குரல் வேகம்' : 'Voice Speed'} (${s.voiceRate}x)</label>
              <input id="setVoiceRate" type="range" min="0.8" max="1.25" step="0.05" value="${s.voiceRate}" />
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <button class="btn btn-sm" id="testEnVoiceBtn">🔊 Test English Voice</button>
            <button class="btn btn-sm" id="testTaVoiceBtn">🔊 தமிழ் குரல் சோதனை</button>
          </div>
          <div style="font-size:0.76rem;color:var(--text-muted);">
            Detected device voices: <strong>${vInfo.enVoices.length} English</strong>, <strong>${vInfo.taVoices.length} Tamil</strong>.
            ${vInfo.taVoices.length === 0 ? ' (Add Tamil voice in OS Speech settings for native Tamil audio.)' : ''}
          </div>
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom:10px;">📞 ${isTa ? 'SOS அவசர தொடர்புகள்' : 'SOS Emergency Contacts'}</h2>
          <div class="stack" style="gap:7px;margin-bottom:10px;">
            ${st.contacts.map((ct, idx) => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--border);border-radius:10px;">
                <div><strong style="font-size:0.84rem;">${window.escapeHtml(ct.name)}</strong> <span style="font-size:0.78rem;color:var(--text-muted);">${window.escapeHtml(ct.phone)}</span></div>
                <button class="btn btn-sm" data-del-contact="${idx}">✕</button>
              </div>
            `).join('')}
          </div>
          <form id="addContactForm" class="form-row" style="gap:8px;">
            <input id="ctName" placeholder="Name" required />
            <input id="ctPhone" placeholder="+91 98XXX XXXXX" required />
            <button type="submit" class="btn btn-sm btn-primary" style="grid-column:span 2;">+ Add Contact</button>
          </form>
        </div>
      </div>
    </div>

    <div class="card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <span style="font-size:0.83rem;color:var(--text-secondary);">${isTa ? 'அனைத்து அமைப்புகளும் உங்கள் சாதனத்தில் பாதுகாப்பாக சேமிக்கப்படும்.' : 'All preferences, planner tasks, contacts &amp; reports are saved locally in your browser.'}</span>
      <button class="btn btn-sm btn-danger" id="resetDemoBtn">↺ Reset App Data</button>
    </div>
  `;

  const applyAlertRestart = () => {
    window.saveState();
    window.VG_ALERTS.start();
    window.updateGlobalChrome();
  };

  document.getElementById('setAutoVoice').onchange = (e) => { s.autoVoiceAlerts = e.target.checked; applyAlertRestart(); };
  document.getElementById('setStartup').onchange = (e) => { s.speakOnStartup = e.target.checked; window.saveState(); };
  document.getElementById('setHydration').onchange = (e) => { s.hydrationReminders = e.target.checked; applyAlertRestart(); };
  document.getElementById('setHelmetAlert').onchange = (e) => { s.helmetAutoAlert = e.target.checked; window.saveState(); };
  document.getElementById('setAlertSound').onchange = (e) => { s.alertSound = e.target.checked; window.saveState(); };
  document.getElementById('setQuiet').onchange = (e) => { s.quietHours = e.target.checked; window.saveState(); };
  document.getElementById('setTempThresh').onchange = (e) => { s.tempThresholdC = Number(e.target.value || 37); window.saveState(); };
  document.getElementById('setHelmetThresh').onchange = (e) => { s.helmetThresholdC = Number(e.target.value || 40); window.saveState(); };
  document.getElementById('setUnit').onchange = (e) => { s.unit = e.target.value; window.saveState(); window.renderCurrentView(); };
  document.getElementById('setVoiceRate').onchange = (e) => { s.voiceRate = Number(e.target.value); window.saveState(); window.renderCurrentView(); };
  document.getElementById('setLangMode').onchange = (e) => { window.setLanguageMode(e.target.value); };
  document.getElementById('reqNotifBtn').onclick = () => window.VG_ALERTS.requestNotificationPermission();
  document.getElementById('setTestAlertBtn').onclick = () => window.VG_ALERTS.evaluateConditions(true);
  document.getElementById('testEnVoiceBtn').onclick = () => window.VG_VOICE.speak('English voice alerts are working clearly in VeyilGuard. Stay hydrated!', '', 'en');
  document.getElementById('testTaVoiceBtn').onclick = () => window.VG_VOICE.speak('', 'வணக்கம்! வெயில் கார்ட் தமிழ் குரல் எச்சரிக்கை சிறப்பாக செயல்படுகிறது. பாதுகாப்பாக இருங்கள்!', 'ta');

  document.getElementById('addContactForm').onsubmit = (e) => {
    e.preventDefault();
    st.contacts.push({ id: 'c_' + Date.now(), name: document.getElementById('ctName').value.trim(), phone: document.getElementById('ctPhone').value.trim() });
    window.saveState();
    window.renderCurrentView();
  };
  el.querySelectorAll('[data-del-contact]').forEach(b => {
    b.onclick = () => {
      st.contacts.splice(Number(b.dataset.delContact), 1);
      window.saveState();
      window.renderCurrentView();
    };
  });
  document.getElementById('resetDemoBtn').onclick = () => {
    localStorage.removeItem('veyilguard_state_v1');
    location.reload();
  };
};
