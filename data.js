// VeyilGuard Data Layer: Tamil Nadu Cities, 7-Day Forecast, Live Open-Meteo API, Map Zones & Volunteers
window.VG_CITIES = [
  { id: 'chennai', name: 'Chennai', ta: 'சென்னை', lat: 13.0827, lon: 80.2707, base: 38.4, humidity: 64, wind: 16, uv: 9.6 },
  { id: 'madurai', name: 'Madurai', ta: 'மதுரை', lat: 9.9252, lon: 78.1198, base: 40.8, humidity: 42, wind: 12, uv: 10.8 },
  { id: 'coimbatore', name: 'Coimbatore', ta: 'கோயம்புத்தூர்', lat: 11.0168, lon: 76.9558, base: 35.6, humidity: 51, wind: 18, uv: 8.7 },
  { id: 'trichy', name: 'Tiruchirappalli', ta: 'திருச்சி', lat: 10.7905, lon: 78.7047, base: 40.2, humidity: 45, wind: 14, uv: 10.5 },
  { id: 'salem', name: 'Salem', ta: 'சேலம்', lat: 11.6643, lon: 78.1460, base: 39.1, humidity: 47, wind: 11, uv: 10.1 },
  { id: 'vellore', name: 'Vellore', ta: 'வேலூர்', lat: 12.9165, lon: 79.1325, base: 41.3, humidity: 38, wind: 10, uv: 11.0 },
  { id: 'erode', name: 'Erode', ta: 'ஈரோடு', lat: 11.3410, lon: 77.7172, base: 39.6, humidity: 44, wind: 13, uv: 10.2 },
  { id: 'tirunelveli', name: 'Tirunelveli', ta: 'திருநெல்வேலி', lat: 8.7139, lon: 77.7567, base: 38.9, humidity: 49, wind: 17, uv: 9.8 }
];

window.VG_DAY_NAMES = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ta: ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி']
};

window.buildFallbackWeather = function (city) {
  const now = new Date();
  const offsets = [0, 0.9, 1.5, 0.4, -1.1, -0.6, 0.7];
  const conditions = [
    { code: 0, en: 'Intense Sunshine', ta: 'கடுமையான வெயில்', icon: '☀️', rain: 5 },
    { code: 1, en: 'Hot & Mostly Clear', ta: 'வெப்பம் & தெளிவான வானம்', icon: '🌤️', rain: 10 },
    { code: 2, en: 'Partly Cloudy Heat', ta: 'பகுதி மேகமூட்டம்', icon: '⛅', rain: 15 },
    { code: 0, en: 'Peak Heatwave Day', ta: 'அதிக வெப்ப அலை நாள்', icon: '🔥', rain: 5 },
    { code: 3, en: 'Warm & Breezy', ta: 'வெதுவெதுப்பு & காற்று', icon: '🌬️', rain: 20 },
    { code: 61, en: 'Evening Heat Relief', ta: 'மாலை லேசான மழை வாய்ப்பு', icon: '🌦️', rain: 40 },
    { code: 1, en: 'Sunny & Humid', ta: 'வெயில் & ஈரப்பதம்', icon: '☀️', rain: 12 }
  ];

  const days = offsets.map((off, idx) => {
    const d = new Date(now);
    d.setDate(now.getDate() + idx);
    const cond = conditions[idx];
    const maxC = Math.round((city.base + off) * 10) / 10;
    const minC = Math.round((city.base - 10.2 + off * 0.45) * 10) / 10;
    const uv = Math.min(12, Math.max(5, Math.round((city.uv + off * 0.3) * 10) / 10));
    return {
      dateIso: d.toISOString().slice(0, 10),
      dayLabelEn: idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : window.VG_DAY_NAMES.en[d.getDay()],
      dayLabelTa: idx === 0 ? 'இன்று' : idx === 1 ? 'நாளை' : window.VG_DAY_NAMES.ta[d.getDay()],
      shortDate: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      maxC,
      minC,
      feelsMaxC: Math.round((maxC + (city.humidity > 55 ? 3.2 : 1.6)) * 10) / 10,
      uv,
      rainChance: cond.rain,
      wind: Math.max(6, Math.round(city.wind + (idx % 3 - 1) * 3)),
      conditionEn: cond.en,
      conditionTa: cond.ta,
      icon: cond.icon,
      sunrise: '05:54 AM',
      sunset: '06:28 PM'
    };
  });

  // Hourly profile (6 AM to 9 PM)
  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const wave = Math.sin(((h - 6) / 15) * Math.PI);
    const temp = h >= 6 && h <= 21
      ? Math.round((days[0].minC + (days[0].maxC - days[0].minC) * Math.max(0, wave)) * 10) / 10
      : Math.round((days[0].minC + 1.2 + Math.cos(h * 0.3)) * 10) / 10;
    const uvVal = h >= 7 && h <= 18
      ? Math.round(days[0].uv * Math.pow(Math.max(0, Math.sin(((h - 6.5) / 11.5) * Math.PI)), 1.25) * 10) / 10
      : 0;
    hourly.push({ hour: h, tempC: temp, uv: uvVal });
  }

  return {
    source: 'local',
    updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    current: {
      tempC: city.base,
      feelsLikeC: Math.round((city.base + (city.humidity > 55 ? 3.4 : 1.8)) * 10) / 10,
      humidity: city.humidity,
      wind: city.wind,
      uv: city.uv,
      conditionEn: days[0].conditionEn,
      conditionTa: days[0].conditionTa,
      icon: days[0].icon
    },
    days,
    hourly
  };
};

window.mapWmoCondition = function (code, tempC) {
  if (code >= 61 && code <= 67) return { en: 'Rain / Showers', ta: 'மழை', icon: '🌧️' };
  if (code >= 80 && code <= 82) return { en: 'Passing Showers', ta: 'லேசான மழை', icon: '🌦️' };
  if (code >= 95) return { en: 'Thunderstorm', ta: 'இடி மின்னல் மழை', icon: '⛈️' };
  if (code === 3) return { en: 'Overcast Warm', ta: 'மேகமூட்டம்', icon: '☁️' };
  if (code === 2) return { en: 'Partly Cloudy', ta: 'பகுதி மேகம்', icon: '⛅' };
  if (tempC >= 39) return { en: 'Extreme Sunny Heat', ta: 'கடுமையான வெயில்', icon: '🔥' };
  if (code === 1) return { en: 'Mostly Sunny', ta: 'தெளிவான வெயில்', icon: '🌤️' };
  return { en: 'Clear & Sunny', ta: 'வெயில்', icon: '☀️' };
};

window.fetchLiveWeather = async function (city) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,uv_index&hourly=temperature_2m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,uv_index_max,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&timezone=auto&forecast_days=7`;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('Weather API unavailable');
    const json = await res.json();

    const days = json.daily.time.map((dateIso, idx) => {
      const d = new Date(dateIso + 'T00:00:00');
      const maxC = json.daily.temperature_2m_max[idx];
      const cond = window.mapWmoCondition(json.daily.weather_code[idx], maxC);
      const sr = json.daily.sunrise[idx] ? json.daily.sunrise[idx].slice(11, 16) : '05:55';
      const ss = json.daily.sunset[idx] ? json.daily.sunset[idx].slice(11, 16) : '18:25';
      return {
        dateIso,
        dayLabelEn: idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : window.VG_DAY_NAMES.en[d.getDay()],
        dayLabelTa: idx === 0 ? 'இன்று' : idx === 1 ? 'நாளை' : window.VG_DAY_NAMES.ta[d.getDay()],
        shortDate: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        maxC,
        minC: json.daily.temperature_2m_min[idx],
        feelsMaxC: json.daily.apparent_temperature_max[idx],
        uv: json.daily.uv_index_max[idx],
        rainChance: json.daily.precipitation_probability_max[idx] ?? 0,
        wind: Math.round(json.daily.wind_speed_10m_max[idx] ?? 12),
        conditionEn: cond.en,
        conditionTa: cond.ta,
        icon: cond.icon,
        sunrise: sr,
        sunset: ss
      };
    });

    const hourly = [];
    for (let h = 0; h < 24; h++) {
      hourly.push({
        hour: h,
        tempC: json.hourly.temperature_2m[h] ?? days[0].maxC - 4,
        uv: json.hourly.uv_index[h] ?? 0
      });
    }

    const curCond = window.mapWmoCondition(json.current.weather_code, json.current.temperature_2m);
    return {
      source: 'live',
      updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      current: {
        tempC: json.current.temperature_2m,
        feelsLikeC: json.current.apparent_temperature,
        humidity: json.current.relative_humidity_2m,
        wind: Math.round(json.current.wind_speed_10m),
        uv: json.current.uv_index ?? days[0].uv,
        conditionEn: curCond.en,
        conditionTa: curCond.ta,
        icon: curCond.icon
      },
      days,
      hourly
    };
  } catch (err) {
    return window.buildFallbackWeather(city);
  }
};

window.VG_DEFAULT_HEAT_POINTS = [
  { id: 'hz1', type: 'zone', name: 'Central Bus Stand Junction', ta: 'மத்திய பேருந்து நிலையம்', x: 52, y: 42, tempOffset: 3.1, note: 'Asphalt heat island • heavy bike traffic' },
  { id: 'hz2', type: 'zone', name: 'Industrial Ring Road', ta: 'தொழிற்பேட்டை சுற்றுச் சாலை', x: 76, y: 60, tempOffset: 3.8, note: 'Direct sun exposure • no tree cover' },
  { id: 'hz3', type: 'zone', name: 'Market Signal Plaza', ta: 'மார்க்கெட் சிக்னல் பகுதி', x: 34, y: 58, tempOffset: 2.2, note: 'High pedestrian crowd during noon' },
  { id: 'hz4', type: 'zone', name: 'Lake Park Promenade', ta: 'ஏரி பூங்கா நிழல் பகுதி', x: 24, y: 28, tempOffset: -2.9, note: 'Shaded trees • breeze & cool zone' },
  { id: 'cc1', type: 'cooling', name: 'Municipal Cooling Shelter & ORS', ta: 'நகராட்சி குளிரூட்டும் மையம் & ORS', x: 46, y: 31, tempOffset: -4.5, note: 'Free drinking water, fans & ORS packets (8 AM–6 PM)' },
  { id: 'cc2', type: 'cooling', name: 'Neer Mor Pandal — Gandhi Statue', ta: 'நீர்மோர் பந்தல் — காந்தி சிலை', x: 64, y: 36, tempOffset: -2.0, note: 'Free buttermilk, tender coconut & shade bench' },
  { id: 'cc3', type: 'cooling', name: 'Metro / Railway Shade Hall', ta: 'ரயில்வே நிழல் காத்திருப்பு கூடம்', x: 58, y: 74, tempOffset: -3.2, note: 'Airy covered shelter with RO water refill' },
  { id: 'rp1', type: 'report', name: 'Traffic Jam Heat Trap', ta: 'போக்குவரத்து நெரிசல் வெப்பம்', x: 41, y: 48, tempOffset: 2.9, note: 'Reported 14 mins ago by a bike rider' },
  { id: 'vl1', type: 'volunteer', name: 'Karthik & NSS Team', ta: 'கார்த்திக் & NSS குழு', x: 69, y: 49, tempOffset: 0, note: 'Mobile water scooter patrol • active now' },
  { id: 'vl2', type: 'volunteer', name: 'Priya First-Aid Point', ta: 'பிரியா முதலுதவி மையம்', x: 30, y: 39, tempOffset: 0, note: 'ORS, cold packs & BP check available' }
];

window.VG_DEFAULT_VOLUNTEERS = [
  { id: 'v1', name: 'Karthik Sundaram', role: 'Mobile Rider Relief', roleTa: 'பைக் ஓட்டுநர் உதவி', area: 'Central & Anna Salai', dist: '0.8 km', phone: '+91 98401 22108', skills: ['Water / ORS', 'Bike Shade'], status: 'Available', verified: true },
  { id: 'v2', name: 'Priya Dharshini', role: 'Community First-Aid Nurse', roleTa: 'சமூக முதலுதவி செவிலியர்', area: 'Market Road', dist: '1.2 km', phone: '+91 98402 33419', skills: ['Heatstroke Aid', 'Elderly Check'], status: 'Available', verified: true },
  { id: 'v3', name: 'Aravind NSS Youth Group', role: 'Cooling Station Team', roleTa: 'நீர்மோர் & ORS குழு', area: 'Bus Stand Gate 2', dist: '1.5 km', phone: '+91 98403 44512', skills: ['Water / ORS', 'Shade Transport'], status: 'On Patrol', verified: true },
  { id: 'v4', name: 'Meenakshi Care Volunteers', role: 'Senior Citizen Check-in', roleTa: 'முதியோர் பாதுகாப்பு குழு', area: 'Lake Colony', dist: '2.1 km', phone: '+91 98404 55621', skills: ['Elderly Check', 'Water / ORS'], status: 'Available', verified: true }
];

window.VG_DEFAULT_PLANNER = [
  { id: 'p1', title: 'Morning walk / bike commute', time: '06:30', duration: 45, env: 'outdoor', done: false },
  { id: 'p2', title: 'Bank & grocery errand', time: '12:30', duration: 45, env: 'outdoor', done: false },
  { id: 'p3', title: 'Work / study indoors', time: '14:00', duration: 120, env: 'indoor', done: false },
  { id: 'p4', title: 'Evening market & park visit', time: '17:30', duration: 40, env: 'outdoor', done: false }
];

window.VG_DEFAULT_CONTACTS = [
  { id: 'c1', name: 'Amma (Emergency)', phone: '+91 98400 11111' },
  { id: 'c2', name: 'Friend / Riding Partner', phone: '+91 98400 22222' }
];
