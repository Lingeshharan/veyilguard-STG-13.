// VeyilGuard Core Views: Overview (7-Day Forecast), Stay Safe Today, Smart Planner, Chatbot & Voice SOS
window.VG_VIEWS = window.VG_VIEWS || {};

function build7DayChartSvg(days) {
  const w = 720, h = 195, padX = 56, padTop = 28, padBot = 34;
  const maxVal = Math.max(...days.map(d => d.maxC)) + 2;
  const minVal = Math.min(...days.map(d => d.minC)) - 2;
  const span = Math.max(4, maxVal - minVal);
  const stepX = (w - padX * 2) / (days.length - 1);
  const yOf = (v) => padTop + (1 - (v - minVal) / span) * (h - padTop - padBot);

  const highPts = days.map((d, i) => [padX + i * stepX, yOf(d.maxC)]);
  const lowPts = days.map((d, i) => [padX + i * stepX, yOf(d.minC)]);

  const linePath = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const areaPath = `${linePath(highPts)} ${lowPts.slice().reverse().map(p => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} Z`;

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;min-width:540px;">
      <defs>
        <linearGradient id="heatBandGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#EA580C" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#FBBF24" stop-opacity="0.08"/>
        </linearGradient>
      </defs>
      ${[0, 0.5, 1].map(f => {
        const y = padTop + f * (h - padTop - padBot);
        const val = maxVal - f * span;
        return `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" stroke="#EFE7DC" stroke-dasharray="4 4"/>
                <text x="6" y="${y + 4}" font-size="11" fill="#78716C" font-weight="600">${window.formatTempInt(val)}</text>`;
      }).join('')}
      <path d="${areaPath}" fill="url(#heatBandGrad)"/>
      <path d="${linePath(highPts)}" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${linePath(lowPts)}" fill="none" stroke="#0D9488" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/>
      ${days.map((d, i) => {
        const [hx, hy] = highPts[i];
        const [lx, ly] = lowPts[i];
        const lbl = window.VG_STATE.lang === 'ta' ? d.dayLabelTa : d.dayLabelEn;
        return `
          <circle cx="${hx}" cy="${hy}" r="5" fill="#EA580C" stroke="#FFFFFF" stroke-width="2"/>
          <text x="${hx}" y="${hy - 11}" text-anchor="middle" font-size="12" fill="#9A3412" font-weight="800">${window.formatTempInt(d.maxC)}</text>
          <circle cx="${lx}" cy="${ly}" r="3.8" fill="#0D9488" stroke="#FFFFFF" stroke-width="1.5"/>
          <text x="${lx}" y="${ly + 16}" text-anchor="middle" font-size="10.5" fill="#0F766E" font-weight="700">${window.formatTempInt(d.minC)}</text>
          <text x="${hx}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#57534E" font-weight="700">${lbl}</text>
        `;
      }).join('')}
    </svg>
  `;
}

// 1. OVERVIEW + 7-DAY FORECAST
window.VG_VIEWS.overview = function (el) {
  const st = window.VG_STATE;
  const w = st.weather;
  const c = w.current;
  const isTa = st.lang === 'ta';
  const risk = window.getRiskLevel(c.tempC, c.uv);
  const selectedIdx = st.selectedDayIdx || 0;
  const selDay = w.days[selectedIdx] || w.days[0];
  const cityLabel = isTa ? st.city.ta : st.city.name;
  const weekMax = Math.max(...w.days.map(d => d.maxC));
  const hotDays = w.days.filter(d => d.maxC >= 37).length;

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>${isTa ? `${cityLabel} வெப்பநிலை &amp; பாதுகாப்பு` : `${cityLabel} Heat &amp; Forecast`}</h1>
        <p>${isTa ? `இன்றைய &amp; அடுத்த 7 நாட்களின் முழு வானிலை — புதுப்பிக்கப்பட்டது ${w.updatedAt}` : `Live heat intelligence &amp; 7-day forecast — updated ${w.updatedAt}`}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="ovSpeakBtn">🔊 ${window.t('labels.speakBrief')}</button>
        <button class="btn" id="ovTestAutoAlertBtn">🔔 ${isTa ? 'தானியங்கி எச்சரிக்கை சோதனை' : 'Test Auto Alert'}</button>
        <button class="btn" id="ovRefreshBtn">↻ ${isTa ? 'புதுப்பி' : 'Refresh'}</button>
      </div>
    </div>

    <div class="grid-hero">
      <div class="card hero-weather ${risk}">
        <div class="hero-top">
          <div>
            <span class="risk-badge risk-${risk}">${window.t('risk.' + risk)}</span>
            <div class="hero-temp" style="margin-top:10px;">${window.formatTemp(c.tempC)}</div>
            <div class="hero-condition">${c.icon} ${isTa ? c.conditionTa : c.conditionEn}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:3rem;line-height:1;">${c.icon}</div>
            <div style="font-size:0.78rem;font-weight:700;color:var(--text-secondary);margin-top:6px;">
              ${isTa ? 'உயர்' : 'H'}: ${window.formatTempInt(w.days[0].maxC)} • ${isTa ? 'குறை' : 'L'}: ${window.formatTempInt(w.days[0].minC)}
            </div>
          </div>
        </div>
        <div class="hero-metrics">
          <div class="metric-box"><span>${window.t('labels.feelsLike')}</span><strong>${window.formatTemp(c.feelsLikeC)}</strong></div>
          <div class="metric-box"><span>${window.t('labels.humidity')}</span><strong>${Math.round(c.humidity)}%</strong></div>
          <div class="metric-box"><span>${window.t('labels.wind')}</span><strong>${c.wind} km/h</strong></div>
          <div class="metric-box"><span>${window.t('labels.uvIndex')}</span><strong>${c.uv}</strong></div>
        </div>
      </div>

      <div class="card stack" style="justify-content:space-between;">
        <div>
          <div class="card-header" style="margin-bottom:8px;">
            <h2 class="card-title">${isTa ? 'இன்றைய பாதுகாப்பு சுருக்கம்' : 'Today at a Glance'}</h2>
            <span class="tag ${st.settings.autoVoiceAlerts ? 'tag-safe' : 'tag-danger'}">
              ${st.settings.autoVoiceAlerts ? (isTa ? 'குரல் எச்சரிக்கை ON' : 'Auto Voice ON') : (isTa ? 'குரல் OFF' : 'Auto Voice OFF')}
            </span>
          </div>
          <p style="margin:0 0 12px;font-size:0.84rem;color:var(--text-secondary);">${window.t('labels.autoAlertNote')}</p>
          <div class="grid-2" style="gap:10px;">
            <div class="metric-box" style="background:var(--high-bg);border-color:#FED7AA;">
              <span>${isTa ? '7 நாள் அதிகபட்சம்' : '7-Day Peak'}</span>
              <strong style="color:#C2410C;">${window.formatTempInt(weekMax)}</strong>
            </div>
            <div class="metric-box" style="background:var(--extreme-bg);border-color:#FECACA;">
              <span>${isTa ? 'அதிக வெப்ப நாட்கள்' : 'High-Heat Days'}</span>
              <strong style="color:#B91C1C;">${hotDays} / 7</strong>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-safe btn-sm" style="flex:1;" data-nav="safety">🛡️ ${isTa ? 'பாதுகாப்பு வழிகாட்டி' : 'Stay Safe Today'}</button>
          <button class="btn btn-sm" style="flex:1;" data-nav="settings">⚙️ ${isTa ? 'அமைப்புகள்' : 'Alert Settings'}</button>
        </div>
      </div>
    </div>

    <!-- 7-Day Temperature Forecast Card -->
    <div class="card" style="margin-bottom:16px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">📅 ${window.t('labels.sevenDay')}</h2>
          <p class="card-sub">${window.t('labels.sevenDaySub')}</p>
        </div>
        <button class="btn btn-sm" id="ovSpeakWeekBtn">🔊 ${isTa ? '7 நாள் முழு விவரம்' : 'Read 7-Day Summary'}</button>
      </div>
      <div class="forecast-chart-wrap">${build7DayChartSvg(w.days)}</div>
      <div class="forecast-strip">
        ${w.days.map((d, idx) => `
          <button class="day-card ${idx === selectedIdx ? 'active' : ''}" data-day-idx="${idx}">
            <span class="day-name">${isTa ? d.dayLabelTa : d.dayLabelEn}</span>
            <span class="day-date">${d.shortDate}</span>
            <span class="day-icon">${d.icon}</span>
            <div class="day-temps">
              <span>${window.formatTempInt(d.maxC)}</span>
              <span class="low">${window.formatTempInt(d.minC)}</span>
            </div>
            <span class="day-uv">UV ${d.uv}</span>
            <span style="font-size:0.69rem;color:var(--sky);font-weight:700;">💧 ${d.rainChance}%</span>
          </button>
        `).join('')}
      </div>
      <div style="margin-top:14px;padding:12px 14px;border-radius:13px;background:var(--surface-warm);border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <strong>${selDay.icon} ${isTa ? selDay.dayLabelTa : selDay.dayLabelEn} (${selDay.shortDate}) — ${isTa ? selDay.conditionTa : selDay.conditionEn}</strong>
          <div style="font-size:0.81rem;color:var(--text-secondary);">
            ${isTa ? 'அதிகபட்சம்' : 'High'}: ${window.formatTemp(selDay.maxC)} •
            ${isTa ? 'குறைந்தபட்சம்' : 'Low'}: ${window.formatTemp(selDay.minC)} •
            ${isTa ? 'உணரும் வெப்பம்' : 'Feels'}: ${window.formatTemp(selDay.feelsMaxC)} •
            ${isTa ? 'காற்று' : 'Wind'}: ${selDay.wind} km/h •
            ${isTa ? 'சூரிய உதயம்/மறைவு' : 'Sun'}: ${selDay.sunrise}–${selDay.sunset}
          </div>
        </div>
        <button class="btn btn-sm" id="speakSelectedDayBtn">🔊 ${isTa ? 'இந்நாள் குரலில் கேள்' : 'Hear Day'}</button>
      </div>
    </div>

    <!-- Quick Tools -->
    <div style="margin-bottom:16px;">
      <h2 class="card-title" style="margin-bottom:10px;">${window.t('labels.quickAccess')}</h2>
      <div class="quick-tiles">
        <button class="tile-btn" data-nav="planner"><div class="tile-icon">🗓️</div><div><strong>${window.t('nav.planner')}</strong><span>${window.t('nav.plannerSub')}</span></div></button>
        <button class="tile-btn" data-nav="chatbot"><div class="tile-icon">💬</div><div><strong>${window.t('nav.chatbot')}</strong><span>${window.t('nav.chatbotSub')}</span></div></button>
        <button class="tile-btn" data-nav="helmet"><div class="tile-icon">🪖</div><div><strong>${window.t('nav.helmet')}</strong><span>${window.t('nav.helmetSub')}</span></div></button>
        <button class="tile-btn" data-nav="heatmap"><div class="tile-icon">🗺️</div><div><strong>${window.t('nav.heatmap')}</strong><span>${window.t('nav.heatmapSub')}</span></div></button>
        <button class="tile-btn" data-nav="solar"><div class="tile-icon">☀️</div><div><strong>${window.t('nav.solar')}</strong><span>${window.t('nav.solarSub')}</span></div></button>
        <button class="tile-btn" data-nav="volunteer"><div class="tile-icon">🤝</div><div><strong>${window.t('nav.volunteer')}</strong><span>${window.t('nav.volunteerSub')}</span></div></button>
        <button class="tile-btn" data-nav="safety"><div class="tile-icon">🛡️</div><div><strong>${window.t('nav.safety')}</strong><span>${window.t('nav.safetySub')}</span></div></button>
        <button class="tile-btn" data-open-sos="true" style="border-color:#FCA5A5;background:var(--extreme-bg);"><div class="tile-icon" style="background:#FEE2E2;">🚨</div><div><strong style="color:#B91C1C;">Voice SOS</strong><span>${isTa ? 'குரல் அவசர உதவி' : 'Hands-free emergency'}</span></div></button>
      </div>
    </div>

    <!-- Passive Log of Proactive Alerts Already Delivered -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">📣 ${window.t('labels.autoAlertHistory')}</h2>
          <p class="card-sub">${isTa ? 'இது தகவல் பதிவு மட்டுமே — எச்சரிக்கைகள் தானாகவே ஒலிக்கும்' : 'Read-only log of alerts already pushed &amp; spoken automatically'}</p>
        </div>
      </div>
      <div class="stack" style="gap:8px;">
        ${st.deliveredAlerts.length ? st.deliveredAlerts.slice(0, 4).map(a => `
          <div class="log-item">
            <div style="font-size:1.25rem;">${a.icon}</div>
            <div style="flex:1;">
              <strong style="font-size:0.86rem;">${window.escapeHtml(isTa ? a.titleTa : a.titleEn)}</strong>
              <div style="font-size:0.79rem;color:var(--text-secondary);">${window.escapeHtml(isTa ? a.msgTa : a.msgEn)}</div>
            </div>
            <span class="log-time">${a.time}</span>
          </div>
        `).join('') : `<p style="margin:0;font-size:0.84rem;color:var(--text-muted);">${isTa ? 'இன்னும் எச்சரிக்கை இல்லை. Settings-ல் Auto Voice Alerts இயக்கவும்.' : 'No alerts delivered yet. Enable Auto Voice Alerts in Settings.'}</p>`}
      </div>
    </div>
  `;

  document.getElementById('ovSpeakBtn').onclick = () => {
    const en = `${st.city.name} weather right now is ${Math.round(c.tempC)} degrees Celsius, feels like ${Math.round(c.feelsLikeC)}, UV index ${c.uv}. Today's high is ${Math.round(w.days[0].maxC)} and tomorrow's high is ${Math.round(w.days[1].maxC)}. Stay hydrated and avoid peak sun from 11 AM to 3:30 PM.`;
    const ta = `${st.city.ta} நகரில் இப்போது வெப்பநிலை ${Math.round(c.tempC)} டிகிரி செல்சியஸ். உணரும் வெப்பம் ${Math.round(c.feelsLikeC)} டிகிரி. UV அளவு ${c.uv}. இன்று அதிகபட்சம் ${Math.round(w.days[0].maxC)} டிகிரி, நாளை ${Math.round(w.days[1].maxC)} டிகிரி இருக்கும். நிறைய தண்ணீர் குடித்து பாதுகாப்பாக இருங்கள்.`;
    window.VG_VOICE.speak(en, ta);
  };

  document.getElementById('ovSpeakWeekBtn').onclick = () => {
    const en = `7-day forecast for ${st.city.name}: ` + w.days.map(d => `${d.dayLabelEn} ${Math.round(d.maxC)} high, ${Math.round(d.minC)} low`).join('; ') + `. Peak heat this week is ${Math.round(weekMax)} degrees Celsius.`;
    const ta = `${st.city.ta} 7 நாள் வெப்பநிலை முன்னறிவிப்பு: ` + w.days.map(d => `${d.dayLabelTa} அதிகபட்சம் ${Math.round(d.maxC)} டிகிரி`).join(', ') + `. இந்த வாரத்தின் அதிகபட்ச வெப்பம் ${Math.round(weekMax)} டிகிரி செல்சியஸ்.`;
    window.VG_VOICE.speak(en, ta);
  };

  document.getElementById('ovTestAutoAlertBtn').onclick = () => window.VG_ALERTS.evaluateConditions(true);
  document.getElementById('ovRefreshBtn').onclick = () => window.loadCityWeather(st.city, true);

  document.getElementById('speakSelectedDayBtn').onclick = () => {
    const en = `${selDay.dayLabelEn} in ${st.city.name}: ${selDay.conditionEn}. High ${Math.round(selDay.maxC)}, low ${Math.round(selDay.minC)}, UV index ${selDay.uv}, rain chance ${selDay.rainChance} percent.`;
    const ta = `${st.city.ta} ${selDay.dayLabelTa}: ${selDay.conditionTa}. அதிகபட்ச வெப்பம் ${Math.round(selDay.maxC)} டிகிரி, குறைந்தபட்சம் ${Math.round(selDay.minC)} டிகிரி, UV அளவு ${selDay.uv}, மழை வாய்ப்பு ${selDay.rainChance} சதவீதம்.`;
    window.VG_VOICE.speak(en, ta);
  };

  el.querySelectorAll('[data-day-idx]').forEach(btn => {
    btn.onclick = () => {
      st.selectedDayIdx = Number(btn.dataset.dayIdx);
      const d = w.days[st.selectedDayIdx];
      window.renderCurrentView();
      window.VG_VOICE.speak(
        `${d.dayLabelEn}: High ${Math.round(d.maxC)}, low ${Math.round(d.minC)}, ${d.conditionEn}.`,
        `${d.dayLabelTa}: அதிகபட்சம் ${Math.round(d.maxC)} டிகிரி, குறைந்தபட்சம் ${Math.round(d.minC)} டிகிரி, ${d.conditionTa}.`
      );
    };
  });
};

// 2. "HOW CAN I STAY SAFE IN TODAY'S HEAT?"
window.VG_VIEWS.safety = function (el) {
  const st = window.VG_STATE;
  const c = st.weather.current;
  const isTa = st.lang === 'ta';
  const temp = c.tempC;
  const profile = st.settings.profile || 'commuter';

  const goalMl = temp >= 40 ? 4000 : temp >= 36 ? 3500 : 2800;
  const drank = st.hydrationMl || 0;
  const pct = Math.min(100, Math.round((drank / goalMl) * 100));

  const profiles = [
    { id: 'commuter', en: 'Bike Commuter', ta: 'பைக் ஓட்டுநர்', ico: '🏍️' },
    { id: 'outdoor', en: 'Outdoor Worker', ta: 'வெளிப்புற தொழிலாளி', ico: '👷' },
    { id: 'student', en: 'Student / Child', ta: 'மாணவர் / குழந்தை', ico: '🎒' },
    { id: 'elderly', en: 'Senior Citizen', ta: 'முதியோர்', ico: '👴' },
    { id: 'general', en: 'General / Home', ta: 'வீட்டில் இருப்போர்', ico: '🏠' }
  ];

  const tipsByProfile = {
    commuter: [
      { ico: '🪖', en: ['Ventilate Your Helmet', 'Crack visor slightly at red signals and stop in tree shade every 30 minutes.'], ta: ['ஹெல்மெட் காற்றோட்டம்', 'சிக்னலில் வைசரை லேசாக திறந்து வைக்கவும்; 30 நிமிடங்களுக்கு ஒருமுறை நிழலில் ஓய்வெடுக்கவும்.'] },
      { ico: '🧤', en: ['Cover Arms & Neck', 'Wear a light cotton sleeve or buff scarf to avoid direct UV burns on wrists and neck.'], ta: ['கை & கழுத்து பாதுகாப்பு', 'வெயில் எரிச்சலை தவிர்க்க லேசான பருத்தி துணியால் கை மற்றும் கழுத்தை மூடவும்.'] },
      { ico: '💧', en: ['Pre-Hydrate Before Riding', 'Drink 300 ml water before starting and avoid riding 12 PM–3 PM if possible.'], ta: ['பயணத்திற்கு முன் தண்ணீர்', 'கிளம்பும் முன் 300 மி.லி தண்ணீர் குடிக்கவும்; 12–3 மணி பயணத்தை தவிர்க்கவும்.'] }
    ],
    outdoor: [
      { ico: '⏱️', en: ['Follow 45/15 Work-Shade Rule', 'Take a 15-minute cool shade break every 45 minutes of direct sun work.'], ta: ['45/15 ஓய்வு விதி', '45 நிமிடம் வேலைக்குப் பிறகு 15 நிமிடம் நிழலில் ஓய்வெடுக்கவும்.'] },
      { ico: '🧂', en: ['ORS & Electrolytes', 'Plain water alone is not enough when sweating heavily — sip ORS, buttermilk, or lemon salt water.'], ta: ['ORS & எலக்ட்ரோலைட்', 'அதிக வியர்வைக்கு ORS, நீர்மோர் அல்லது உப்பு-எலுமிச்சை நீர் குடிக்கவும்.'] },
      { ico: '👒', en: ['Wet Towel & Wide Hat', 'Place a damp cotton towel on neck/shoulders to drop skin heat rapidly.'], ta: ['ஈரத் துண்டு & தொப்பி', 'கழுத்து/தோளில் ஈரப் பருத்தி துண்டு போட்டால் உடல் வெப்பம் குறையும்.'] }
    ],
    student: [
      { ico: '🧴', en: ['SPF 30+ & Water Bottle', 'Carry a 1L insulated water bottle and apply sunscreen before morning assembly.'], ta: ['தண்ணீர் பாட்டில் & சன்ஸ்கிரீன்', '1 லிட்டர் தண்ணீர் பாட்டில் எடுத்துச் செல்லவும்; காலை வெயிலுக்கு SPF 30+ பயன்படுத்தவும்.'] },
      { ico: '⚽', en: ['Move Sports Before 9:30 AM', 'Avoid open-ground games between 11 AM and 4 PM.'], ta: ['விளையாட்டு நேரம் மாற்றம்', 'காலை 11 முதல் மாலை 4 மணி வரை திறந்தவெளி விளையாட்டுகளை தவிர்க்கவும்.'] },
      { ico: '🍱', en: ['Water-Rich Lunch Fruits', 'Add cucumber, watermelon, orange, or curd rice to school tiffin.'], ta: ['நீர்ச்சத்து பழங்கள்', 'வெள்ளரிக்காய், தர்பூசணி, தயிர் சாதம் சேர்க்கவும்.'] }
    ],
    elderly: [
      { ico: '🪟', en: ['Keep Curtains Drawn Noon', 'Close sunlit windows from 11 AM to 4 PM and cross-ventilate after 6 PM.'], ta: ['பகலில் ஜன்னல் திரை மூடவும்', '11 முதல் 4 மணி வரை திரைச்சீலை மூடி மாலையில் காற்றோட்டம் விடவும்.'] },
      { ico: '📞', en: ['Twice-Daily Check-In', 'Ask a family member or neighbor volunteer to check in at noon and evening.'], ta: ['இரண்டு முறை நலம் விசாரிக்கவும்', 'மதியமும் மாலையும் குடும்பத்தினர் அல்லது தன்னார்வலர் அழைத்து நலம் விசாரிக்கவும்.'] },
      { ico: '💊', en: ['Store Medicines Cool', 'Keep heart/BP/insulin medicines away from hot sunlit shelves.'], ta: ['மருந்துகளை குளிராக வைக்கவும்', 'மருந்துகளை வெயில் படாத குளிர்ந்த இடத்தில் சேமிக்கவும்.'] }
    ],
    general: [
      { ico: '👕', en: ['Loose Light Cotton', 'Choose white, beige, or pastel cotton fabrics; avoid dark synthetic shirts.'], ta: ['லேசான பருத்தி உடை', 'வெள்ளை அல்லது வெளிர் நிற பருத்தி உடை அணியவும்; அடர் நிறத்தை தவிர்க்கவும்.'] },
      { ico: '🍲', en: ['Light Meals Only', 'Prefer tender coconut, curd, ragi porridge, and fruits over heavy spicy noon meals.'], ta: ['எளிய உணவு', 'மதியத்தில் காரம் குறைந்த உணவு, தயிர், இளநீர், கம்மங்கூழ் எடுத்துக் கொள்ளவும்.'] },
      { ico: '🚿', en: ['Cool Showers & Fans', 'Use damp curtains on windows and take cool (not ice-cold) showers in the evening.'], ta: ['குளிர்ந்த நீர் குளியல்', 'ஜன்னலில் ஈரத் திரை போடவும்; மாலையில் குளிர்ந்த நீரில் குளிக்கவும்.'] }
    ]
  };

  const checklist = [
    { id: 'ck1', en: 'Carrying water bottle / ORS packet', ta: 'தண்ணீர் பாட்டில் / ORS கையில் உள்ளது' },
    { id: 'ck2', en: 'Wearing light-colored cotton clothes', ta: 'வெளிர் நிற பருத்தி உடை அணிந்துள்ளேன்' },
    { id: 'ck3', en: 'Sunglasses / cap / scarf ready for UV', ta: 'கண்ணாடி / தொப்பி / ஸ்கார்ப் தயார்' },
    { id: 'ck4', en: 'Midday outdoor trips moved to cooler hours', ta: 'மதிய வெளி வேலைகளை மாற்றிவிட்டேன்' },
    { id: 'ck5', en: 'Emergency contacts updated in Voice SOS', ta: 'SOS அவசர எண்கள் புதுப்பிக்கப்பட்டன' }
  ];

  const tips = tipsByProfile[profile] || tipsByProfile.general;

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>🛡️ ${isTa ? 'இன்றைய வெயிலில் நான் எப்படி பாதுகாப்பாக இருப்பது?' : 'How Can I Stay Safe in Today’s Heat?'}</h1>
        <p>${isTa ? `${st.city.ta} • தற்போதைய வெப்பம் ${window.formatTemp(temp)} (UV ${c.uv}) — உங்களுக்கு ஏற்ப தனிப்பட்ட ஆலோசனைகள்` : `${st.city.name} • Live ${window.formatTemp(temp)} (UV ${c.uv}) — guidance tailored to today’s conditions`}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="safetySpeakBtn">🔊 ${isTa ? 'குரலில் கேளுங்கள்' : 'Speak Safety Guide'}</button>
        <button class="btn btn-danger" data-open-sos="true">🚨 SOS</button>
      </div>
    </div>

    <div class="profile-chips">
      ${profiles.map(p => `
        <button class="profile-chip ${p.id === profile ? 'active' : ''}" data-profile="${p.id}">
          ${p.ico} ${isTa ? p.ta : p.en}
        </button>
      `).join('')}
    </div>

    <div class="grid-2" style="margin-bottom:16px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">💧 ${isTa ? 'இன்றைய தண்ணீர் இலக்கு' : 'Today’s Hydration Tracker'}</h2>
            <p class="card-sub">${isTa ? `${window.formatTemp(temp)} வெப்பத்திற்கு பரிந்துரை: ${goalMl} மி.லி` : `Recommended for ${window.formatTemp(temp)}: ${goalMl} ml`}</p>
          </div>
          <span class="risk-badge risk-${pct >= 100 ? 'safe' : 'moderate'}">${pct}%</span>
        </div>
        <div style="font-size:1.8rem;font-weight:800;">${drank} <span style="font-size:0.95rem;color:var(--text-muted);font-weight:600;">/ ${goalMl} ml</span></div>
        <div class="hydration-bar"><div class="hydration-fill" style="width:${pct}%"></div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <button class="btn btn-sm btn-safe" data-add-water="250">+ 250ml ${isTa ? 'தண்ணீர்' : 'Water'}</button>
          <button class="btn btn-sm" data-add-water="500">+ 500ml ${isTa ? 'பாட்டில்' : 'Bottle'}</button>
          <button class="btn btn-sm" data-add-water="300">+ 300ml ${isTa ? 'நீர்மோர்/ORS' : 'ORS / Mor'}</button>
          <button class="btn btn-sm" id="resetWaterBtn">↺</button>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:10px;">✅ ${isTa ? 'வெளியே செல்லும் முன் சரிபார்க்கவும்' : 'Pre-Trip Safety Checklist'}</h2>
        <div class="stack" style="gap:7px;">
          ${checklist.map(item => `
            <label class="check-item">
              <input type="checkbox" data-safety-ck="${item.id}" ${st.safetyChecks[item.id] ? 'checked' : ''} />
              <span style="font-size:0.84rem;font-weight:600;">${isTa ? item.ta : item.en}</span>
            </label>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:16px;">
      <h2 class="card-title" style="margin-bottom:12px;">✨ ${isTa ? 'உங்களுக்கான முக்கிய பாதுகாப்பு வழிமுறைகள்' : 'Personalized Actions Right Now'}</h2>
      <div class="grid-3">
        ${tips.map(tip => `
          <div class="safety-tip">
            <div class="tip-ico">${tip.ico}</div>
            <div>
              <strong>${isTa ? tip.ta[0] : tip.en[0]}</strong>
              <p>${isTa ? tip.ta[1] : tip.en[1]}</p>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="grid-2">
      <div class="card" style="border-color:#FDBA74;background:var(--high-bg);">
        <h2 class="card-title">🥵 ${isTa ? 'வெப்ப சோர்வு (Heat Exhaustion)' : 'Heat Exhaustion Signs'}</h2>
        <ul style="margin:10px 0 0;padding-left:18px;font-size:0.86rem;color:var(--text-secondary);">
          <li>${isTa ? 'அதிக வியர்வை, தலைசுற்றல், குமட்டல்' : 'Heavy sweating, dizziness, nausea, muscle cramps'}</li>
          <li>${isTa ? 'உடனே நிழலுக்கு சென்று ORS / தண்ணீர் குடிக்கவும்' : 'Move to shade, loosen clothes, sip cool ORS'}</li>
          <li>${isTa ? 'கழுத்து மற்றும் அக்குளில் ஈரத் துணி வைக்கவும்' : 'Apply wet cool cloths to neck, forehead &amp; wrists'}</li>
        </ul>
      </div>
      <div class="card" style="border-color:#FCA5A5;background:var(--extreme-bg);">
        <div class="card-header" style="margin-bottom:6px;">
          <h2 class="card-title" style="color:#B91C1C;">🚨 ${isTa ? 'வெப்பத் தாக்குதல் (Heatstroke Emergency)' : 'Heatstroke — Medical Emergency'}</h2>
          <button class="btn btn-sm btn-danger" data-open-sos="true">${isTa ? 'உடனே SOS' : 'Trigger SOS'}</button>
        </div>
        <ul style="margin:6px 0 0;padding-left:18px;font-size:0.86rem;color:#7F1D1D;">
          <li>${isTa ? 'குழப்பம், மயக்கம், சிவந்த/சூடான வறண்ட தோல்' : 'Confusion, fainting, hot dry/red skin, rapid pulse'}</li>
          <li>${isTa ? 'உடனே 108 ஆம்புலன்ஸ் அல்லது Voice SOS அழைக்கவும்' : 'Call 108 / 112 immediately — do not leave person alone'}</li>
          <li>${isTa ? 'மயக்கமாக இருந்தால் வாயில் தண்ணீர் கொடுக்க வேண்டாம்' : 'Cool skin externally; never force water if drowsy'}</li>
        </ul>
      </div>
    </div>
  `;

  el.querySelectorAll('[data-profile]').forEach(b => {
    b.onclick = () => {
      st.settings.profile = b.dataset.profile;
      window.saveState();
      window.renderCurrentView();
    };
  });
  el.querySelectorAll('[data-add-water]').forEach(b => {
    b.onclick = () => {
      st.hydrationMl = (st.hydrationMl || 0) + Number(b.dataset.addWater);
      window.saveState();
      window.showToast(`+${b.dataset.addWater} ml hydration logged!`, 'safe');
      window.renderCurrentView();
    };
  });
  document.getElementById('resetWaterBtn').onclick = () => {
    st.hydrationMl = 0;
    window.saveState();
    window.renderCurrentView();
  };
  el.querySelectorAll('[data-safety-ck]').forEach(inp => {
    inp.onchange = () => {
      st.safetyChecks[inp.dataset.safetyCk] = inp.checked;
      window.saveState();
    };
  });
  document.getElementById('safetySpeakBtn').onclick = () => {
    const en = `To stay safe today in ${st.city.name} at ${Math.round(temp)} degrees: ` + tips.map(t => `${t.en[0]}. ${t.en[1]}`).join(' ');
    const ta = `இன்று ${st.city.ta} நகரில் ${Math.round(temp)} டிகிரி வெயிலில் பாதுகாப்பாக இருக்க: ` + tips.map(t => `${t.ta[0]}. ${t.ta[1]}`).join(' ');
    window.VG_VOICE.speak(en, ta);
  };
};

// 3. SMART DAILY PLANNER
window.VG_VIEWS.planner = function (el) {
  const st = window.VG_STATE;
  const isTa = st.lang === 'ta';
  const hourly = st.weather.hourly || [];

  const getHourInfo = (timeStr) => {
    const h = Math.min(23, Math.max(0, parseInt((timeStr || '09:00').split(':')[0], 10) || 9));
    return hourly.find(x => x.hour === h) || { hour: h, tempC: st.weather.current.tempC, uv: st.weather.current.uv };
  };

  const scoreTask = (task) => {
    const info = getHourInfo(task.time);
    if (task.env === 'indoor') return { level: 'safe', labelEn: 'Indoor Safe', labelTa: 'உள்ளே பாதுகாப்பு', info };
    if (info.tempC >= 37 || info.uv >= 8 || (info.hour >= 11 && info.hour <= 15)) {
      return { level: 'unsafe', labelEn: 'Peak Heat Risk', labelTa: 'அதிக வெப்ப ஆபத்து', info };
    }
    if (info.tempC >= 34 || info.uv >= 6) {
      return { level: 'caution', labelEn: 'Take Water & Shade', labelTa: 'தண்ணீர் & நிழல் அவசியம்', info };
    }
    return { level: 'safe', labelEn: 'Cool Window', labelTa: 'குளிர்ந்த நேரம்', info };
  };

  const riskyCount = st.plannerTasks.filter(t => !t.done && scoreTask(t).level === 'unsafe').length;
  const sorted = [...st.plannerTasks].sort((a, b) => a.time.localeCompare(b.time));

  el.innerHTML = `
    <div class="page-header">
      <div>
        <h1>🗓️ ${isTa ? 'ஸ்மார்ட் தினசரி திட்டமிடல்' : 'Smart Daily Planner'}</h1>
        <p>${isTa ? 'வெப்பநிலைக்கு ஏற்ப உங்கள் வேலைகளை பாதுகாப்பான நேரத்திற்கு மாற்றி அமைக்கவும்' : 'Automatically checks every outdoor task against hourly heat &amp; UV'}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="optimizePlanBtn">✨ ${isTa ? 'குளிர்ந்த நேரத்திற்கு மாற்று' : 'Auto-Optimize for Cool Hours'}</button>
        <button class="btn" id="speakPlanBtn">🔊 ${isTa ? 'திட்டத்தை கேள்' : 'Read Plan'}</button>
      </div>
    </div>

    <div class="grid-3" style="margin-bottom:16px;">
      <div class="card kpi-card">
        <span class="kpi-label">${isTa ? 'சிறந்த வெளி நேரம் (காலை)' : 'Best Morning Window'}</span>
        <span class="kpi-value" style="color:var(--safe);">6:00–9:30</span>
        <span class="kpi-sub">${isTa ? 'குறைந்த UV &amp; இதமான காற்று' : 'Lowest UV &amp; cooler roads'}</span>
      </div>
      <div class="card kpi-card">
        <span class="kpi-label">${isTa ? 'தவிர்க்க வேண்டிய நேரம்' : 'Avoid Outdoor Sun'}</span>
        <span class="kpi-value" style="color:var(--extreme);">11:00–15:30</span>
        <span class="kpi-sub">${isTa ? 'அதிக UV &amp; வெப்ப அலை' : 'Peak radiation &amp; heat stress'}</span>
      </div>
      <div class="card kpi-card">
        <span class="kpi-label">${isTa ? 'அபாய பணிகள்' : 'High-Risk Tasks'}</span>
        <span class="kpi-value" style="color:${riskyCount ? 'var(--extreme)' : 'var(--safe)'};">${riskyCount}</span>
        <span class="kpi-sub">${riskyCount ? (isTa ? 'ஆட்டோ-ஆப்டிமைஸ் அழுத்தவும்' : 'Tap Auto-Optimize to shift') : (isTa ? 'அனைத்தும் பாதுகாப்பானது!' : 'All tasks safely timed!')}</span>
      </div>
    </div>

    <div class="grid-hero" style="margin-bottom:0;">
      <div class="card">
        <h2 class="card-title" style="margin-bottom:12px;">📋 ${isTa ? 'இன்றைய அட்டவணை' : 'Today’s Heat-Aware Schedule'}</h2>
        <div class="stack" style="gap:9px;">
          ${sorted.length ? sorted.map(task => {
            const sc = scoreTask(task);
            return `
              <div class="planner-item ${sc.level} ${task.done ? 'done' : ''}">
                <input type="checkbox" data-toggle-task="${task.id}" ${task.done ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--safe);" />
                <div class="planner-time">${task.time}</div>
                <div class="planner-body">
                  <strong>${window.escapeHtml(task.title)}</strong>
                  <div class="planner-meta">
                    <span class="tag ${task.env === 'outdoor' ? 'tag-outdoor' : 'tag-indoor'}">${task.env === 'outdoor' ? (isTa ? 'வெளிப்புறம்' : 'Outdoor') : (isTa ? 'உள்ளகம்' : 'Indoor')}</span>
                    <span class="tag ${sc.level === 'unsafe' ? 'tag-danger' : 'tag-safe'}">${isTa ? sc.labelTa : sc.labelEn}</span>
                    <span>${window.formatTempInt(sc.info.tempC)} • UV ${sc.info.uv} • ${task.duration}m</span>
                  </div>
                </div>
                <button class="btn btn-sm" data-del-task="${task.id}" aria-label="Delete task">✕</button>
              </div>
            `;
          }).join('') : `<p style="color:var(--text-muted);font-size:0.86rem;">${isTa ? 'இன்னும் பணிகள் இல்லை.' : 'No tasks yet. Add your first task.'}</p>`}
        </div>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:12px;">➕ ${isTa ? 'புதிய பணி சேர்' : 'Add Daily Task'}</h2>
        <form id="addTaskForm" class="stack" style="gap:11px;">
          <div class="field">
            <label>${isTa ? 'பணி பெயர்' : 'Task Title'}</label>
            <input id="taskTitle" required placeholder="${isTa ? 'உதா: சந்தைக்கு செல்வது' : 'e.g. Bike service / grocery run'}" />
          </div>
          <div class="form-row">
            <div class="field">
              <label>${isTa ? 'நேரம்' : 'Start Time'}</label>
              <input id="taskTime" type="time" value="12:30" required />
            </div>
            <div class="field">
              <label>${isTa ? 'கால அளவு (நிமிடம்)' : 'Duration (mins)'}</label>
              <input id="taskDur" type="number" min="10" max="240" value="45" />
            </div>
          </div>
          <div class="field">
            <label>${isTa ? 'இடம்' : 'Environment'}</label>
            <select id="taskEnv">
              <option value="outdoor">${isTa ? 'வெளிப்புறம் (Outdoor)' : 'Outdoor (Sun / Commute)'}</option>
              <option value="indoor">${isTa ? 'உள்ளகம் (Indoor)' : 'Indoor (Home / Office)'}</option>
            </select>
          </div>
          <button class="btn btn-primary btn-block" type="submit">${isTa ? 'பணியை சேர் &amp; சரிபார்' : 'Add &amp; Score Heat Risk'}</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('addTaskForm').onsubmit = (e) => {
    e.preventDefault();
    const title = document.getElementById('taskTitle').value.trim();
    const time = document.getElementById('taskTime').value;
    const duration = Number(document.getElementById('taskDur').value || 30);
    const env = document.getElementById('taskEnv').value;
    if (!title) return;
    st.plannerTasks.push({ id: 'p_' + Date.now(), title, time, duration, env, done: false });
    window.saveState();
    const sc = scoreTask(st.plannerTasks[st.plannerTasks.length - 1]);
    if (sc.level === 'unsafe') {
      window.showToast('⚠️ Peak heat slot! Tap Auto-Optimize to move it safely.', 'warn');
    }
    window.renderCurrentView();
  };

  document.getElementById('optimizePlanBtn').onclick = () => {
    const coolSlots = ['07:30', '08:15', '17:15', '18:00', '18:45'];
    let idx = 0;
    let moved = 0;
    st.plannerTasks.forEach(task => {
      if (!task.done && task.env === 'outdoor' && scoreTask(task).level === 'unsafe') {
        task.time = coolSlots[idx % coolSlots.length];
        idx++;
        moved++;
      }
    });
    window.saveState();
    if (moved > 0) {
      window.showToast(`Moved ${moved} outdoor task(s) to cooler hours!`, 'safe');
      window.VG_VOICE.speak(
        `Optimized your planner! Moved ${moved} outdoor task to cooler morning or evening hours.`,
        `உங்கள் திட்டம் மாற்றப்பட்டது! ${moved} வெளிப்புற பணிகள் குளிர்ந்த காலை அல்லது மாலை நேரத்திற்கு மாற்றப்பட்டுள்ளன.`
      );
    } else {
      window.showToast('All your tasks are already in safe hours!', 'safe');
    }
    window.renderCurrentView();
  };

  document.getElementById('speakPlanBtn').onclick = () => {
    const en = sorted.map(t => `${t.time}, ${t.title}, ${t.env}`).join('. ');
    const ta = sorted.map(t => `${t.time} மணிக்கு ${t.title}`).join('. ');
    window.VG_VOICE.speak('Your schedule: ' + en, 'இன்றைய உங்கள் திட்டம்: ' + ta);
  };

  el.querySelectorAll('[data-toggle-task]').forEach(cb => {
    cb.onchange = () => {
      const task = st.plannerTasks.find(t => t.id === cb.dataset.toggleTask);
      if (task) task.done = cb.checked;
      window.saveState();
      window.renderCurrentView();
    };
  });

  el.querySelectorAll('[data-del-task]').forEach(btn => {
    btn.onclick = () => {
      st.plannerTasks = st.plannerTasks.filter(t => t.id !== btn.dataset.delTask);
      window.saveState();
      window.renderCurrentView();
    };
  });
};

// 4. WORKING WEATHER & PRECAUTION CHATBOT (EN + Tamil + Tanglish)
window.getChatbotReply = function (raw) {
  const q = raw.toLowerCase();
  const st = window.VG_STATE;
  const w = st.weather;
  const c = w.current;
  const tm = w.days[1] || w.days[0];
  const weekMax = Math.max(...w.days.map(d => d.maxC));
  const cityEn = st.city.name;
  const cityTa = st.city.ta;
  const helmet = st.helmet;

  if (/(sos|help|emergency|heatstroke|faint|dizzy|உதவி|அவசரம்|மயக்கம்|தலைசுற்றல்)/.test(q)) {
    return {
      en: `🚨 If someone has fainting, confusion, or very hot dry skin, this may be heatstroke! Tap the red SOS button immediately, call 108/112, move them to shade, and cool skin with wet cloths.`,
      ta: `🚨 மயக்கம், குழப்பம், அல்லது தோல் சூடாக வறண்டிருந்தால் உடனே சிவப்பு SOS பொத்தானை அழுத்தவும் அல்லது 108 அழைக்கவும்! அவர்களை நிழலில் வைத்து ஈரத் துணியால் குளிரூட்டவும்.`
    };
  }
  if (/(helmet|bike|ride|scooter|motor|வண்டி|பைக்|ஹெல்மெட்)/.test(q)) {
    const ht = helmet.connected ? `${Math.round(helmet.tempC)}°C` : 'not connected yet';
    return {
      en: `🏍️ Bike Rider Tip: Helmet sensor is currently ${ht}. Outside air in ${cityEn} is ${Math.round(c.tempC)}°C, so asphalt/traffic heat feels hotter! Crack your visor at signals, wear cotton sleeves, and stop in shade every 30 mins. Open the Helmet Sensor tab to pair Bluetooth or try live simulation.`,
      ta: `🏍️ பைக் ஓட்டுநர் ஆலோசனை: ஹெல்மெட் சென்சார் நிலை: ${helmet.connected ? Math.round(helmet.tempC) + '°C' : 'இணைக்கப்படவில்லை'}. ${cityTa} வெப்பம் ${Math.round(c.tempC)}°C. சிக்னலில் வைசரை திறந்து, 30 நிமிடத்திற்கு ஒருமுறை நிழலில் ஓய்வெடுக்கவும்.`
    };
  }
  if (/(7\s*day|week|forecast|varum|வார|ஏழு|முன்னறிவிப்பு)/.test(q)) {
    const listEn = w.days.map(d => `${d.dayLabelEn}: ${Math.round(d.maxC)}°/${Math.round(d.minC)}°`).join(', ');
    const listTa = w.days.map(d => `${d.dayLabelTa}: ${Math.round(d.maxC)}°`).join(', ');
    return {
      en: `📅 7-Day Forecast for ${cityEn}: ${listEn}. Peak temperature this week reaches ${Math.round(weekMax)}°C.`,
      ta: `📅 ${cityTa} 7 நாள் முன்னறிவிப்பு: ${listTa}. அதிகபட்சம் ${Math.round(weekMax)}°C வரை உயரும்.`
    };
  }
  if (/(tomorrow|next day|naalai|நாளை)/.test(q)) {
    return {
      en: `🌤️ Tomorrow in ${cityEn}: ${tm.conditionEn}. High ${Math.round(tm.maxC)}°C, low ${Math.round(tm.minC)}°C, UV index ${tm.uv}, rain chance ${tm.rainChance}%.`,
      ta: `🌤️ நாளை ${cityTa}: ${tm.conditionTa}. அதிகபட்சம் ${Math.round(tm.maxC)}°C, குறைந்தபட்சம் ${Math.round(tm.minC)}°C, UV ${tm.uv}, மழை வாய்ப்பு ${tm.rainChance}%.`
    };
  }
  if (/(water|drink|hydrat|ors|thanni|தண்ணீர்|குடிக்க|நீர்மோர்)/.test(q)) {
    const ml = c.tempC >= 38 ? '3.5 to 4 liters' : '2.8 to 3.2 liters';
    return {
      en: `💧 At ${Math.round(c.tempC)}°C, drink ${ml} today (one glass every 45–60 mins). DIY ORS: 1L clean water + 6 tsp sugar + ½ tsp salt + squeeze of lemon. Tender coconut and buttermilk are great too!`,
      ta: `💧 ${Math.round(c.tempC)}°C வெப்பத்திற்கு இன்று 3.5–4 லிட்டர் தண்ணீர் குடிக்கவும். வீட்டு ORS: 1 லிட்டர் தண்ணீர் + 6 டீஸ்பூன் சர்க்கரை + ½ டீஸ்பூன் உப்பு + எலுமிச்சை சாறு.`
    };
  }
  if (/(uv|sun|solar|spf|burn|சூரிய|வெயில் கதிர்)/.test(q)) {
    const safeMin = c.uv >= 10 ? 12 : c.uv >= 8 ? 20 : c.uv >= 6 ? 30 : 45;
    return {
      en: `☀️ Current UV Index in ${cityEn} is ${c.uv}. Unprotected skin can start burning in ~${safeMin} mins. Avoid 11 AM–3:30 PM direct sun, wear SPF 30+, cap, and UV sunglasses.`,
      ta: `☀️ ${cityTa} தற்போதைய UV அளவு ${c.uv}. பாதுகாப்பில்லாமல் ~${safeMin} நிமிடங்களில் தோல் பாதிப்பு ஏற்படலாம். 11–3:30 நேரடி வெயிலை தவிர்த்து, SPF 30+ மற்றும் தொப்பி அணியவும்.`
    };
  }
  if (/(volunteer|cooling|center|neer mor|தன்னார்வலர்|மையம்|நீர்மோர்)/.test(q)) {
    return {
      en: `🤝 We have ${st.volunteers.length} active volunteers and 3 cooling stations nearby (Municipal ORS Shelter, Gandhi Statue Neer Mor Pandal, Railway Shade Hall). Open Volunteers or Community Map to request help or navigate.`,
      ta: `🤝 அருகில் ${st.volunteers.length} தன்னார்வலர்கள் & 3 குளிரூட்டும் மையங்கள் (நகராட்சி ORS மையம், காந்தி சிலை நீர்மோர் பந்தல்) செயல்படுகின்றன. 'Volunteers' அல்லது 'Community Map' பகுதியில் பார்க்கவும்.`
    };
  }
  if (/(safe|precaution|tip|enna pananum|பாதுகாப்பு|என்ன பண்ணனும்|உடை|cloth)/.test(q)) {
    return {
      en: `🛡️ Safety Guide for ${Math.round(c.tempC)}°C: 1) Stay indoors 11 AM–3:30 PM. 2) Wear loose light cotton clothes. 3) Drink water/ORS every hour. 4) Use umbrella, cap, or scarf. 5) Check on elders & pets. Check "Stay Safe Today" for your profile checklist!`,
      ta: `🛡️ ${Math.round(c.tempC)}°C பாதுகாப்பு வழிமுறைகள்: 1) 11–3:30 வெளியே செல்ல வேண்டாம். 2) வெளிர் நிற பருத்தி உடை அணியவும். 3) மணிக்கு ஒருமுறை தண்ணீர்/ORS குடிக்கவும். 4) குடை அல்லது தொப்பி பயன்படுத்தவும். 5) முதியவர்களை கவனிக்கவும்.`
    };
  }
  if (/(weather|temp|today|hot|innaiku|veyil|epdi|இன்று|வெப்ப|வானிலை|வெயில்)/.test(q)) {
    return {
      en: `🌡️ Right now in ${cityEn}: ${Math.round(c.tempC)}°C (feels like ${Math.round(c.feelsLikeC)}°C), ${c.conditionEn}, humidity ${Math.round(c.humidity)}%, wind ${c.wind} km/h, UV ${c.uv}. High today: ${Math.round(w.days[0].maxC)}°C.`,
      ta: `🌡️ இப்போது ${cityTa} நகரில் ${Math.round(c.tempC)}°C (உணரும் வெப்பம் ${Math.round(c.feelsLikeC)}°C), ${c.conditionTa}, ஈரப்பதம் ${Math.round(c.humidity)}%, UV ${c.uv}. இன்று அதிகபட்சம் ${Math.round(w.days[0].maxC)}°C.`
    };
  }

  return {
    en: `I'm your VeyilGuard Weather Assistant! Currently ${cityEn} is ${Math.round(c.tempC)}°C (UV ${c.uv}). Try asking: "7-day forecast", "How can I stay safe?", "Helmet bike tips", "Water / ORS recipe", "Tomorrow temperature", or "Volunteer help".`,
    ta: `நான் உங்கள் வெயில் கார்ட் உதவியாளர்! இப்போது ${cityTa} வெப்பம் ${Math.round(c.tempC)}°C (UV ${c.uv}). நீங்கள் கேட்கலாம்: "7 நாள் வானிலை", "பாதுகாப்பு ஆலோசனை", "பைக் ஹெல்மெட்", "தண்ணீர் எவ்வளவு குடிக்கணும்?", "நாளை வெப்பநிலை", அல்லது "தன்னார்வலர் உதவி".`
  };
};

window.VG_VIEWS.chatbot = function (el) {
  const st = window.VG_STATE;
  const isTa = st.lang === 'ta';

  if (!st.chatHistory.length) {
    st.chatHistory.push({
      role: 'bot',
      en: `Vanakkam! Ask me anything about ${st.city.name}'s weather, 7-day forecast, heat precautions, ORS, UV, bike helmet safety, or nearby cooling centers — in English, தமிழ், or Tanglish!`,
      ta: `வணக்கம்! ${st.city.ta} வானிலை, 7 நாள் முன்னறிவிப்பு, வெயில் பாதுகாப்பு, ORS, UV, பைக் ஹெல்மெட், அல்லது தன்னார்வலர் உதவி பற்றி தமிழ் அல்லது ஆங்கிலத்தில் கேளுங்கள்!`,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
  }

  const chips = [
    { q: 'Today weather', label: isTa ? 'இன்றைய வெப்பம்' : 'Today’s weather' },
    { q: '7-day forecast', label: isTa ? '7 நாள் வானிலை' : '7-day forecast' },
    { q: 'How to stay safe in today heat?', label: isTa ? 'பாதுகாப்பு வழிகள்' : 'Stay safe tips' },
    { q: 'Bike helmet temperature tips', label: isTa ? 'பைக் ஹெல்மெட்' : 'Helmet safety' },
    { q: 'How much water and ORS?', label: isTa ? 'தண்ணீர் & ORS' : 'Water & ORS' },
    { q: 'UV index now', label: isTa ? 'UV அளவு' : 'UV & sun' },
    { q: 'Nearby volunteers', label: isTa ? 'தன்னார்வலர்' : 'Volunteer help' }
  ];

  el.innerHTML = `
    <div class="page-header" style="margin-bottom:12px;">
      <div>
        <h1>💬 ${isTa ? 'வானிலை &amp; பாதுகாப்பு சாட்பாட்' : 'Weather &amp; Precaution Chatbot'}</h1>
        <p>${isTa ? 'தமிழ், English அல்லது Tanglish-ல் தட்டச்சு செய்தோ குரலிலோ கேளுங்கள்' : 'Ask questions by typing or voice in English, தமிழ், or Tanglish'}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-sm ${st.chatAutoSpeak ? 'btn-safe' : ''}" id="chatAutoSpeakBtn">
          ${st.chatAutoSpeak ? '🔊 Auto-Speak ON' : '🔇 Auto-Speak OFF'}
        </button>
        <button class="btn btn-sm" id="chatClearBtn">${isTa ? 'அழி' : 'Clear'}</button>
      </div>
    </div>

    <div class="card chat-shell">
      <div class="chat-header">
        <div style="display:flex;align-items:center;gap:10px;">
          <div class="avatar" style="width:36px;height:36px;font-size:1.1rem;">☀️</div>
          <div>
            <strong style="font-size:0.9rem;">VeyilGuard Assistant</strong>
            <div style="font-size:0.74rem;color:var(--safe);font-weight:700;">● Live context: ${isTa ? st.city.ta : st.city.name} • ${window.formatTemp(st.weather.current.tempC)}</div>
          </div>
        </div>
      </div>

      <div class="chat-messages" id="chatMessages">
        ${st.chatHistory.map((m, i) => `
          <div class="msg ${m.role}">
            <div>${window.escapeHtml(m.role === 'user' ? m.text : (isTa ? m.ta : m.en))}</div>
            ${m.role === 'bot' && st.lang === 'both' ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);font-size:0.82rem;color:var(--text-secondary);">${window.escapeHtml(m.ta)}</div>` : ''}
            <div class="msg-meta">
              <span>${m.time || ''}</span>
              ${m.role === 'bot' ? `<button class="msg-speak-btn" data-speak-msg="${i}">🔊 ${isTa ? 'கேள்' : 'Listen'}</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>

      <div class="chat-suggestions">
        ${chips.map(ch => `<button class="chip-btn" data-chat-chip="${window.escapeHtml(ch.q)}">${ch.label}</button>`).join('')}
      </div>

      <form id="chatForm" class="chat-input-bar">
        <button type="button" class="icon-btn mic-btn" id="chatMicBtn" title="Ask by Voice (EN/TA)">🎤</button>
        <input id="chatInput" placeholder="${isTa ? 'உங்கள் கேள்வியை இங்கே கேளுங்கள்...' : 'Ask about weather, UV, ORS, helmet safety...'}" autocomplete="off" />
        <button type="submit" class="btn btn-primary btn-sm">${isTa ? 'அனுப்பு' : 'Send'}</button>
      </form>
    </div>
  `;

  const msgBox = document.getElementById('chatMessages');
  msgBox.scrollTop = msgBox.scrollHeight;

  const sendMsg = (text) => {
    const clean = (text || '').trim();
    if (!clean) return;
    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    st.chatHistory.push({ role: 'user', text: clean, time: nowTime });
    const reply = window.getChatbotReply(clean);
    st.chatHistory.push({ role: 'bot', ...reply, time: nowTime });
    if (st.chatHistory.length > 40) st.chatHistory = st.chatHistory.slice(-40);
    window.saveState();
    window.renderCurrentView();
    if (st.chatAutoSpeak) {
      window.VG_VOICE.speak(reply.en, reply.ta);
    }
  };

  document.getElementById('chatForm').onsubmit = (e) => {
    e.preventDefault();
    sendMsg(document.getElementById('chatInput').value);
  };
  el.querySelectorAll('[data-chat-chip]').forEach(b => {
    b.onclick = () => sendMsg(b.dataset.chatChip);
  });
  el.querySelectorAll('[data-speak-msg]').forEach(b => {
    b.onclick = () => {
      const m = st.chatHistory[Number(b.dataset.speakMsg)];
      if (m) window.VG_VOICE.speak(m.en, m.ta);
    };
  });
  document.getElementById('chatAutoSpeakBtn').onclick = () => {
    st.chatAutoSpeak = !st.chatAutoSpeak;
    window.saveState();
    window.renderCurrentView();
  };
  document.getElementById('chatClearBtn').onclick = () => {
    st.chatHistory = [];
    window.saveState();
    window.renderCurrentView();
  };
  document.getElementById('chatMicBtn').onclick = (e) => {
    const btn = e.currentTarget;
    btn.classList.add('listening');
    window.VG_VOICE.listenOnce({
      lang: st.lang === 'ta' ? 'ta-IN' : 'en-IN',
      onResult: (transcript) => sendMsg(transcript),
      onError: (err) => window.showToast(err, 'warn'),
      onEnd: () => btn.classList.remove('listening')
    });
  };
};

// 5. VOICE SOS MODAL
window.openSosModal = function (autoTriggered = false) {
  const modal = document.getElementById('sosModal');
  const body = document.getElementById('sosModalBody');
  const st = window.VG_STATE;
  const isTa = st.lang === 'ta';
  modal.classList.remove('hidden');

  const renderBody = (dispatched = false, heardText = '') => {
    const helmetInfo = st.helmet.connected ? `Helmet Temp: ${window.formatTemp(st.helmet.tempC)}` : 'Helmet sensor not connected';
    const sosMsg = `EMERGENCY SOS from VeyilGuard! Location: ${st.city.name} (${st.city.lat.toFixed(4)}, ${st.city.lon.toFixed(4)}). Outdoor Temp: ${window.formatTemp(st.weather.current.tempC)}. ${helmetInfo}. Please help immediately!`;

    body.innerHTML = `
      ${dispatched ? `
        <div class="proactive-alert-banner" style="margin-top:0;margin-bottom:14px;">
          <div class="proactive-alert-main">
            <div class="alert-emoji">🚨</div>
            <div>
              <strong>${isTa ? 'SOS அவசர எச்சரிக்கை அனுப்பப்பட்டது!' : 'SOS Alert Activated &amp; Broadcast!'}</strong>
              <p>${window.escapeHtml(sosMsg)}</p>
            </div>
          </div>
        </div>
      ` : ''}

      <div style="text-align:center;">
        <button id="sosMainTriggerBtn" class="sos-trigger-circle ${dispatched ? 'active' : ''}">
          <span class="big">SOS</span>
          <span style="font-size:0.78rem;opacity:0.9;">${isTa ? 'அவசர உதவிக்கு அழுத்தவும்' : 'Tap to Trigger'}</span>
        </button>
        <p style="font-size:0.84rem;color:var(--text-secondary);margin:8px 0 12px;">
          ${isTa ? 'கைபேசியில் தொடாமல் "உதவி", "அவசரம்" அல்லது "SOS" என்று கூறவும்!' : 'Hands-free Voice SOS: Say "Help", "SOS", "Emergency", or "உதவி"'}
        </p>
        <button id="sosMicToggleBtn" class="btn ${window.VG_VOICE.sosListening ? 'btn-danger' : 'btn-safe'} btn-sm">
          🎤 ${window.VG_VOICE.sosListening ? (isTa ? 'குரல் கேட்பதை நிறுத்து' : 'Stop Listening') : (isTa ? 'குரல் SOS இயக்கு' : 'Enable Voice Keyword Listener')}
        </button>
        <div id="sosHeardStatus" style="font-size:0.78rem;color:var(--text-muted);margin-top:6px;">${window.escapeHtml(heardText)}</div>
      </div>

      <hr style="border:0;border-top:1px solid var(--border);margin:16px 0;" />

      <div class="grid-2" style="gap:9px;margin-bottom:14px;">
        <a href="tel:108" class="btn btn-danger">🚑 ${isTa ? '108 ஆம்புலன்ஸ்' : 'Call 108 Ambulance'}</a>
        <a href="tel:112" class="btn btn-primary">📞 ${isTa ? '112 அவசர எண்' : 'Call 112 Emergency'}</a>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:0.86rem;">${isTa ? 'அவசர தொடர்புகள்' : 'Emergency Contacts'}</strong>
        <button class="btn btn-sm" id="copySosMsgBtn">📋 ${isTa ? 'செய்தி நகல்' : 'Copy Location SMS'}</button>
      </div>
      <div class="stack" style="gap:7px;">
        ${st.contacts.map(ct => `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:11px;">
            <div><strong style="font-size:0.85rem;">${window.escapeHtml(ct.name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.escapeHtml(ct.phone)}</div></div>
            <div style="display:flex;gap:6px;">
              <a class="btn btn-sm" href="tel:${encodeURIComponent(ct.phone)}">📞</a>
              <a class="btn btn-sm btn-danger" href="sms:${encodeURIComponent(ct.phone)}?body=${encodeURIComponent(sosMsg)}">SMS</a>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    const triggerNow = (heard = '') => {
      window.VG_VOICE.playChime('sos');
      window.VG_VOICE.speak(
        `Emergency S O S activated! Location ${st.city.name}. Current temperature ${Math.round(st.weather.current.tempC)} degrees. Emergency alert ready for your contacts and ambulance 1 0 8.`,
        `அவசர எஸ் ஓ எஸ் இயக்கப்பட்டது! இடம் ${st.city.ta}. வெப்பநிலை ${Math.round(st.weather.current.tempC)} டிகிரி. உங்கள் அவசர தொடர்புகளுக்கும் 108 ஆம்புலன்ஸுக்கும் தகவல் அனுப்பத் தயார்.`
      );
      window.VG_ALERTS.deliver({
        severity: 'extreme',
        icon: '🆘',
        titleEn: `Voice SOS Triggered (${st.city.name})`,
        titleTa: `குரல் SOS இயக்கப்பட்டது (${st.city.ta})`,
        msgEn: sosMsg,
        msgTa: `அவசர உதவி தேவை! இடம்: ${st.city.ta}. வெப்பநிலை: ${Math.round(st.weather.current.tempC)}°C.`
      }, false);
      renderBody(true, heard ? `Heard: "${heard}"` : '');
    };

    document.getElementById('sosMainTriggerBtn').onclick = () => triggerNow('');
    document.getElementById('copySosMsgBtn').onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText(sosMsg);
      window.showToast('Emergency SOS message & GPS copied!', 'safe');
    };
    document.getElementById('sosMicToggleBtn').onclick = () => {
      window.VG_VOICE.toggleSosListener(
        (heard) => triggerNow(heard),
        (active, text) => {
          const statusEl = document.getElementById('sosHeardStatus');
          if (statusEl) statusEl.textContent = text;
          const btn = document.getElementById('sosMicToggleBtn');
          if (btn) {
            btn.className = `btn ${active ? 'btn-danger' : 'btn-safe'} btn-sm`;
            btn.textContent = active ? (isTa ? '🎤 குரல் கேட்பதை நிறுத்து' : '🎤 Stop Listening') : (isTa ? '🎤 குரல் SOS இயக்கு' : '🎤 Enable Voice Keyword Listener');
          }
        }
      );
    };
  };

  renderBody(autoTriggered);
  if (autoTriggered) {
    window.VG_VOICE.playChime('sos');
  }
};
