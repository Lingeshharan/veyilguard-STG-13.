// VeyilGuard Dual-Language Voice Engine (English + Tamil TTS, Audio Chimes & Speech Recognition)
window.VG_VOICE = {
  voices: [],
  recognition: null,
  sosRecognition: null,
  sosListening: false,
  audioCtx: null,

  init() {
    if ('speechSynthesis' in window) {
      const load = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
      };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
  },

  getVoiceInfo() {
    const taVoices = this.voices.filter(v => v.lang && v.lang.toLowerCase().startsWith('ta'));
    const enVoices = this.voices.filter(v => v.lang && v.lang.toLowerCase().startsWith('en'));
    return { taVoices, enVoices, total: this.voices.length };
  },

  pickVoice(langCode) {
    if (!this.voices.length && 'speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }
    if (langCode === 'ta') {
      return (
        this.voices.find(v => v.lang.toLowerCase() === 'ta-in') ||
        this.voices.find(v => v.lang.toLowerCase().startsWith('ta')) ||
        null
      );
    }
    return (
      this.voices.find(v => v.lang.toLowerCase() === 'en-in') ||
      this.voices.find(v => v.lang.toLowerCase() === 'en-gb') ||
      this.voices.find(v => v.lang.toLowerCase() === 'en-us') ||
      this.voices.find(v => v.lang.toLowerCase().startsWith('en')) ||
      null
    );
  },

  playChime(type = 'alert') {
    if (window.VG_STATE && !window.VG_STATE.settings.alertSound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const playTone = (freq, start, dur, vol = 0.14, wave = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.03);
      };

      if (type === 'sos') {
        playTone(880, 0, 0.22, 0.22, 'sawtooth');
        playTone(620, 0.24, 0.22, 0.22, 'sawtooth');
        playTone(880, 0.48, 0.25, 0.22, 'sawtooth');
      } else if (type === 'extreme') {
        playTone(760, 0, 0.18, 0.18, 'triangle');
        playTone(980, 0.2, 0.24, 0.18, 'triangle');
      } else {
        playTone(587.3, 0, 0.14, 0.12, 'sine');
        playTone(880, 0.14, 0.22, 0.12, 'sine');
      }
    } catch (_) {
      // Ignore audio autoplay blocks cleanly
    }
  },

  stop() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  },

  speak(enText, taText, forceMode = null) {
    if (!('speechSynthesis' in window)) {
      window.showToast && window.showToast('Speech synthesis is not supported in this browser.', 'warn');
      return false;
    }

    const mode = forceMode || (window.VG_STATE ? window.VG_STATE.lang : 'both');
    const rate = (window.VG_STATE && window.VG_STATE.settings.voiceRate) ? Number(window.VG_STATE.settings.voiceRate) : 1.0;

    this.stop();

    const queue = [];
    if ((mode === 'en' || mode === 'both') && enText) {
      const uEn = new SpeechSynthesisUtterance(enText);
      uEn.lang = 'en-IN';
      const vEn = this.pickVoice('en');
      if (vEn) uEn.voice = vEn;
      uEn.rate = rate;
      queue.push(uEn);
    }
    if ((mode === 'ta' || mode === 'both') && taText) {
      const uTa = new SpeechSynthesisUtterance(taText);
      uTa.lang = 'ta-IN';
      const vTa = this.pickVoice('ta');
      if (vTa) uTa.voice = vTa;
      uTa.rate = Math.max(0.85, rate - 0.05);
      queue.push(uTa);
    }

    if (!queue.length) return false;
    queue.forEach(u => window.speechSynthesis.speak(u));

    if ((mode === 'ta' || mode === 'both') && !this.pickVoice('ta')) {
      window.showToast && window.showToast('Tip: Install a Tamil (ta-IN) voice pack in your device settings for native Tamil audio.', 'info');
    }
    return true;
  },

  // One-shot speech recognition for Chatbot or Voice queries
  listenOnce({ lang = 'en-IN', onResult, onEnd, onError }) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      onError && onError('Voice recognition is not supported in this browser. Try Chrome or Edge.');
      return null;
    }
    if (this.recognition) {
      try { this.recognition.abort(); } catch (_) {}
    }
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      onResult && onResult(transcript);
    };
    rec.onerror = (e) => {
      onError && onError(e.error || 'Could not hear clearly. Please try again.');
    };
    rec.onend = () => {
      onEnd && onEnd();
    };
    this.recognition = rec;
    try {
      rec.start();
    } catch (err) {
      onError && onError('Microphone permission denied or busy.');
    }
    return rec;
  },

  // Continuous Voice SOS keyword detector
  toggleSosListener(onTrigger, onStatusChange) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      window.showToast('Voice SOS listening requires Chrome/Edge speech recognition.', 'warn');
      return false;
    }

    if (this.sosListening) {
      this.sosListening = false;
      try { this.sosRecognition && this.sosRecognition.stop(); } catch (_) {}
      onStatusChange && onStatusChange(false, 'Stopped');
      return false;
    }

    const keywords = ['help', 'sos', 'emergency', 'save me', 'ambulance', 'உதவி', 'அவசரம்', 'காப்பாத்து', 'காப்பாத்துங்க', 'உடம்பு முடியல'];
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = window.VG_STATE && window.VG_STATE.lang === 'ta' ? 'ta-IN' : 'en-IN';

    rec.onresult = (e) => {
      let text = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        text += ' ' + e.results[i][0].transcript;
      }
      const lower = text.toLowerCase().trim();
      onStatusChange && onStatusChange(true, lower);
      if (keywords.some(k => lower.includes(k))) {
        onTrigger && onTrigger(lower);
      }
    };

    rec.onerror = () => {
      this.sosListening = false;
      onStatusChange && onStatusChange(false, 'Mic error / permission needed');
    };

    rec.onend = () => {
      if (this.sosListening) {
        try { rec.start(); } catch (_) {}
      }
    };

    this.sosRecognition = rec;
    this.sosListening = true;
    try {
      rec.start();
      onStatusChange && onStatusChange(true, 'Listening for "Help" / "SOS" / "உதவி"...');
      return true;
    } catch (_) {
      this.sosListening = false;
      onStatusChange && onStatusChange(false, 'Could not start microphone');
      return false;
    }
  }
};
