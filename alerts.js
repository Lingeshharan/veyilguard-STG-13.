// VeyilGuard Proactive Automatic Voice Alert Engine
// Users never need to open or check an alerts page — when enabled in Settings,
// alerts are pushed visually and spoken automatically in Tamil & English.
window.VG_ALERTS = {
  timer: null,
  hydrationTimer: null,
  lastAutoAlertAt: 0,
  lastHelmetAlertAt: 0,
  activeBanner: null,

  start() {
    this.stop();
    this.updateSidebarStatus();

    const s = window.VG_STATE.settings;
    if (!s.autoVoiceAlerts) return;

    // Periodic automatic safety check (default every N minutes; quick demo friendly)
    const intervalMs = Math.max(60, Number(s.checkIntervalSec || 300)) * 1000;
    this.timer = setInterval(() => this.evaluateConditions(false), intervalMs);

    // Hydration automatic reminder
    if (s.hydrationReminders) {
      const hydMs = Math.max(15, Number(s.hydrationIntervalMin || 60)) * 60 * 1000;
      this.hydrationTimer = setInterval(() => this.pushHydrationAlert(), hydMs);
    }

    // Check shortly after app opens so user immediately gets current heat alert without clicking anything
    setTimeout(() => {
      if (window.VG_STATE.settings.autoVoiceAlerts) {
        this.evaluateConditions(false, true);
      }
    }, 1800);
  },

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.hydrationTimer) { clearInterval(this.hydrationTimer); this.hydrationTimer = null; }
    this.updateSidebarStatus();
  },

  isQuietHours() {
    const s = window.VG_STATE.settings;
    if (!s.quietHours) return false;
    const h = new Date().getHours();
    return h >= 22 || h < 6;
  },

  updateSidebarStatus(isAlerting = false) {
    const pill = document.getElementById('sidebarAlertPill');
    const title = document.getElementById('sidebarAlertTitle');
    const sub = document.getElementById('sidebarAlertSub');
    if (!pill || !title || !sub) return;

    const on = window.VG_STATE && window.VG_STATE.settings.autoVoiceAlerts;
    pill.classList.toggle('off', !on);
    pill.classList.toggle('alerting', Boolean(on && isAlerting));
    title.textContent = on ? window.t('autoAlertsOn') : window.t('autoAlertsOff');
    sub.textContent = on ? window.t('autoAlertsSubOn') : window.t('autoAlertsSubOff');
  },

  evaluateConditions(forceSpeak = false, isStartup = false) {
    const st = window.VG_STATE;
    if (!st.settings.autoVoiceAlerts && !forceSpeak) return;
    if (!forceSpeak && this.isQuietHours()) return;

    const w = st.weather;
    if (!w || !w.current) return;

    const now = Date.now();
    // Avoid spamming same alert within 3 minutes unless forced
    if (!forceSpeak && !isStartup && now - this.lastAutoAlertAt < 180000) return;

    const temp = w.current.tempC;
    const uv = w.current.uv;
    const threshold = Number(st.settings.tempThresholdC || 37);
    const uvThreshold = Number(st.settings.uvThreshold || 8);
    const cityEn = st.city.name;
    const cityTa = st.city.ta;

    let alert = null;

    if (temp >= threshold + 3 || uv >= 11) {
      alert = {
        severity: 'extreme',
        icon: '🚨',
        titleEn: `Extreme Heat Alert — ${cityEn} (${window.formatTemp(temp)})`,
        titleTa: `தீவிர வெப்ப எச்சரிக்கை — ${cityTa} (${window.formatTemp(temp)})`,
        msgEn: `Temperature is ${window.formatTemp(temp)} with UV ${uv}. Avoid going outside between 11 AM and 3:30 PM. Drink water or ORS immediately.`,
        msgTa: `இப்போது ${cityTa} நகரில் வெப்பம் ${Math.round(temp)} டிகிரி செல்சியஸ், UV அளவு ${uv}. காலை 11 முதல் மாலை 3:30 வரை வெளியில் செல்வதை தவிர்க்கவும். உடனே தண்ணீர் அல்லது ORS குடிக்கவும்.`
      };
    } else if (temp >= threshold || uv >= uvThreshold) {
      alert = {
        severity: 'high',
        icon: '🔥',
        titleEn: `High Heat & UV Alert — ${cityEn} (${window.formatTemp(temp)})`,
        titleTa: `அதிக வெப்ப எச்சரிக்கை — ${cityTa} (${window.formatTemp(temp)})`,
        msgEn: `Current heat is ${window.formatTemp(temp)}, UV index ${uv}. Carry water, wear light cotton clothes, and take shade breaks.`,
        msgTa: `தற்போதைய வெப்பநிலை ${Math.round(temp)} டிகிரி செல்சியஸ், UV ${uv}. தண்ணீர் பாட்டில் எடுத்துச் செல்லவும், பருத்தி உடை அணியவும், நிழலில் ஓய்வெடுக்கவும்.`
      };
    } else if (forceSpeak || isStartup) {
      alert = {
        severity: 'info',
        icon: '🌤️',
        titleEn: `Heat Status Update — ${cityEn} (${window.formatTemp(temp)})`,
        titleTa: `வானிலை தகவல் — ${cityTa} (${window.formatTemp(temp)})`,
        msgEn: `Temperature is ${window.formatTemp(temp)} right now. Safe conditions, stay hydrated throughout the day.`,
        msgTa: `இப்போது ${cityTa} நகரில் வெப்பநிலை ${Math.round(temp)} டிகிரி செல்சியஸ். பாதுகாப்பான நிலை, ஆனால் நாள் முழுவதும் தண்ணீர் குடிக்கவும்.`
      };
    }

    if (alert) {
      this.lastAutoAlertAt = now;
      this.deliver(alert, forceSpeak || alert.severity !== 'info' || st.settings.speakOnStartup);
    }
  },

  pushHelmetAlert(helmetTempC) {
    const st = window.VG_STATE;
    if (!st.settings.helmetAutoAlert && !st.settings.autoVoiceAlerts) return;
    const now = Date.now();
    if (now - this.lastHelmetAlertAt < 45000) return;
    this.lastHelmetAlertAt = now;

    this.deliver({
      severity: 'extreme',
      icon: '🪖',
      titleEn: `Helmet Overheat Alert (${window.formatTemp(helmetTempC)})`,
      titleTa: `ஹெல்மெட் அதிக வெப்ப எச்சரிக்கை (${window.formatTemp(helmetTempC)})`,
      msgEn: `Inside helmet temperature reached ${Math.round(helmetTempC)} degrees Celsius! Pull over in shade, open your visor, and drink water now.`,
      msgTa: `உங்கள் ஹெல்மெட்டுக்குள் வெப்பநிலை ${Math.round(helmetTempC)} டிகிரி செல்சியஸ் ஆக உயர்ந்துள்ளது! உடனே நிழலில் பைக்கை நிறுத்தி, வைசரை திறந்து, தண்ணீர் குடிக்கவும்.`
    }, true);
  },

  pushHydrationAlert() {
    if (!window.VG_STATE.settings.autoVoiceAlerts || this.isQuietHours()) return;
    this.deliver({
      severity: 'info',
      icon: '💧',
      titleEn: 'Automatic Hydration Reminder',
      titleTa: 'தண்ணீர் குடிக்கும் நினைவூட்டல்',
      msgEn: 'Time to drink one glass of cool water or ORS to prevent heat exhaustion.',
      msgTa: 'உடலில் நீர்ச்சத்து குறையாமல் இருக்க இப்போது ஒரு டம்ளர் தண்ணீர் அல்லது நீர்மோர் குடிக்கவும்.'
    }, true);
  },

  deliver(alert, speakNow = true) {
    const st = window.VG_STATE;
    const entry = {
      id: 'al_' + Date.now(),
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      ...alert
    };

    st.deliveredAlerts.unshift(entry);
    if (st.deliveredAlerts.length > 20) st.deliveredAlerts.pop();
    window.saveState && window.saveState();

    this.activeBanner = entry;
    this.renderBanner();
    this.updateSidebarStatus(alert.severity === 'extreme' || alert.severity === 'high');

    if (speakNow) {
      window.VG_VOICE.playChime(alert.severity === 'extreme' ? 'extreme' : 'alert');
      window.VG_VOICE.speak(alert.msgEn, alert.msgTa);
    }

    // Native browser push notification if enabled & granted
    if (st.settings.browserNotifications && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(st.lang === 'ta' ? alert.titleTa : alert.titleEn, {
          body: st.lang === 'ta' ? alert.msgTa : alert.msgEn
        });
      } catch (_) {}
    }

    // Reset pulsing sidebar dot after 12s
    setTimeout(() => this.updateSidebarStatus(false), 12000);
  },

  renderBanner() {
    const box = document.getElementById('proactiveAlertContainer');
    if (!box) return;
    const a = this.activeBanner;
    if (!a) {
      box.innerHTML = '';
      return;
    }
    const isTa = window.VG_STATE.lang === 'ta';
    const title = isTa ? a.titleTa : a.titleEn;
    const msg = isTa ? a.msgTa : a.msgEn;

    box.innerHTML = `
      <div class="proactive-alert-banner ${a.severity}">
        <div class="proactive-alert-main">
          <div class="alert-emoji">${a.icon}</div>
          <div>
            <strong>${window.escapeHtml(title)}</strong>
            <p>${window.escapeHtml(msg)}</p>
          </div>
        </div>
        <div class="proactive-alert-actions">
          <button class="btn btn-sm" id="bannerReplayBtn">🔊 ${isTa ? 'மீண்டும் கேள்' : 'Replay'}</button>
          <button class="btn btn-sm" id="bannerDismissBtn">✕</button>
        </div>
      </div>
    `;

    document.getElementById('bannerReplayBtn').onclick = () => {
      window.VG_VOICE.speak(a.msgEn, a.msgTa);
    };
    document.getElementById('bannerDismissBtn').onclick = () => {
      this.activeBanner = null;
      this.renderBanner();
    };
  },

  requestNotificationPermission() {
    if (!('Notification' in window)) {
      window.showToast('Browser notifications are not supported on this device.', 'warn');
      return;
    }
    Notification.requestPermission().then(res => {
      if (res === 'granted') {
        window.VG_STATE.settings.browserNotifications = true;
        window.saveState();
        window.showToast('Push notifications enabled!', 'safe');
      } else {
        window.VG_STATE.settings.browserNotifications = false;
        window.saveState();
        window.showToast('Notification permission was declined.', 'warn');
      }
      window.renderCurrentView && window.renderCurrentView();
    });
  }
};
