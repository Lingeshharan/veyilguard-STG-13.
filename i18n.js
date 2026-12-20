// VeyilGuard Bilingual Dictionary (English & Tamil)
window.VG_I18N = {
  en: {
    appName: 'VeyilGuard',
    gps: 'GPS',
    liveData: 'Live Weather',
    localData: 'Offline Demo Data',
    autoAlertsOn: 'Auto Voice Alerts ON',
    autoAlertsOff: 'Auto Voice Alerts OFF',
    autoAlertsSubOn: 'Pushing & speaking automatically',
    autoAlertsSubOff: 'Enable in Settings for auto alerts',
    sosEmergency: 'Voice SOS Emergency',
    nav: {
      overview: 'Overview',
      overviewSub: 'Today & 7-day forecast',
      safety: 'Stay Safe Today',
      safetySub: 'Personalized heat guide',
      planner: 'Smart Planner',
      plannerSub: 'Heat-safe schedule',
      chatbot: 'Weather Chatbot',
      chatbotSub: 'Ask in EN / தமிழ்',
      helmet: 'Helmet Sensor',
      helmetSub: 'Bike rider telemetry',
      heatmap: 'Community Map',
      heatmapSub: 'Heat zones & reports',
      solar: 'Solar & UV',
      solarSub: 'Exposure awareness',
      volunteer: 'Volunteers',
      volunteerSub: 'Cooling help & aid',
      settings: 'Settings',
      settingsSub: 'Auto voice alerts'
    },
    bn: {
      overview: 'Home',
      planner: 'Planner',
      chatbot: 'Chat',
      helmet: 'Helmet',
      sos: 'SOS'
    },
    risk: {
      safe: 'Safe',
      moderate: 'Moderate Heat',
      high: 'High Heat Alert',
      extreme: 'Extreme Heat Warning'
    },
    labels: {
      feelsLike: 'Feels Like',
      humidity: 'Humidity',
      wind: 'Wind',
      uvIndex: 'UV Index',
      sevenDay: '7-Day Temperature Forecast',
      sevenDaySub: 'Tap any day to hear its forecast in Tamil & English',
      speakBrief: 'Listen Briefing',
      quickAccess: 'Quick Heat Tools',
      autoAlertHistory: 'Alerts Delivered to You',
      autoAlertNote: 'Automatic alerts pop up and speak aloud whenever needed — you never have to check manually.'
    }
  },
  ta: {
    appName: 'வெயில் கார்ட்',
    gps: 'இடம்',
    liveData: 'நேரடி வானிலை',
    localData: 'மாதிரி தரவு (ஆஃப்லைன்)',
    autoAlertsOn: 'தானியங்கி குரல் எச்சரிக்கை ON',
    autoAlertsOff: 'தானியங்கி குரல் எச்சரிக்கை OFF',
    autoAlertsSubOn: 'தானாகவே குரல் எச்சரிக்கை வரும்',
    autoAlertsSubOff: 'அமைப்புகளில் (Settings) இயக்கவும்',
    sosEmergency: 'குரல் SOS அவசர உதவி',
    nav: {
      overview: 'முகப்பு',
      overviewSub: 'இன்றைய & 7 நாள் வெப்பநிலை',
      safety: 'பாதுகாப்பு வழிகாட்டி',
      safetySub: 'இன்றைய வெயிலில் பாதுகாப்பு',
      planner: 'ஸ்மார்ட் திட்டம்',
      plannerSub: 'நேர அட்டவணை',
      chatbot: 'வானிலை சாட்பாட்',
      chatbotSub: 'தமிழ் / EN கேள்விகள்',
      helmet: 'ஹெல்மெட் சென்சார்',
      helmetSub: 'பைக் ஓட்டுநர் வெப்பநிலை',
      heatmap: 'சமூக வெப்ப வரைபடம்',
      heatmapSub: 'வெப்ப மண்டலங்கள்',
      solar: 'சூரிய வெப்ப விழிப்புணர்வு',
      solarSub: 'UV & வெயில் பாதுகாப்பு',
      volunteer: 'தன்னார்வலர் உதவி',
      volunteerSub: 'தண்ணீர் & முதலுதவி',
      settings: 'அமைப்புகள்',
      settingsSub: 'தானியங்கி குரல் எச்சரிக்கை'
    },
    bn: {
      overview: 'முகப்பு',
      planner: 'திட்டம்',
      chatbot: 'சாட்பாட்',
      helmet: 'ஹெல்மெட்',
      sos: 'SOS'
    },
    risk: {
      safe: 'பாதுகாப்பானது',
      moderate: 'மிதமான வெப்பம்',
      high: 'அதிக வெப்ப எச்சரிக்கை',
      extreme: 'தீவிர வெப்ப அபாயம்'
    },
    labels: {
      feelsLike: 'உணரும் வெப்பம்',
      humidity: 'ஈரப்பதம்',
      wind: 'காற்று வேகம்',
      uvIndex: 'UV அளவு',
      sevenDay: '7 நாள் வெப்பநிலை முன்னறிவிப்பு',
      sevenDaySub: 'எந்த நாளையும் தொட்டால் தமிழ் & ஆங்கிலத்தில் குரலில் கேட்கலாம்',
      speakBrief: 'குரலில் கேளுங்கள்',
      quickAccess: 'விரைவு பாதுகாப்பு கருவிகள்',
      autoAlertHistory: 'உங்களுக்கு வழங்கப்பட்ட எச்சரிக்கைகள்',
      autoAlertNote: 'நீங்கள் போய் எச்சரிக்கையை பார்க்கத் தேவையில்லை — ஆப் தானாகவே குரல் எச்சரிக்கையை வழங்கும்.'
    }
  }
};

window.t = function (path) {
  const mode = (window.VG_STATE && window.VG_STATE.lang === 'ta') ? 'ta' : 'en';
  const parts = path.split('.');
  let cur = window.VG_I18N[mode];
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) cur = cur[p];
    else {
      cur = window.VG_I18N.en;
      for (const q of parts) cur = cur ? cur[q] : path;
      return cur || path;
    }
  }
  return cur;
};

window.formatTemp = function (c) {
  const num = Number(c);
  if (Number.isNaN(num)) return '--°C';
  if (window.VG_STATE && window.VG_STATE.settings.unit === 'F') {
    return Math.round((num * 9) / 5 + 32) + '°F';
  }
  return Math.round(num * 10) / 10 + '°C';
};

window.formatTempInt = function (c) {
  const num = Number(c);
  if (Number.isNaN(num)) return '--°';
  if (window.VG_STATE && window.VG_STATE.settings.unit === 'F') {
    return Math.round((num * 9) / 5 + 32) + '°F';
  }
  return Math.round(num) + '°C';
};

window.getRiskLevel = function (tempC, uv = 6) {
  if (tempC >= 41 || uv >= 11) return 'extreme';
  if (tempC >= 37 || uv >= 8) return 'high';
  if (tempC >= 33 || uv >= 6) return 'moderate';
  return 'safe';
};
