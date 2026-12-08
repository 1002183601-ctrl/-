// מנוע ניגוני חב"ד והגדרות מנהל (תומך בהעלאת MP3 אמיתי + IndexedDB + סינתיסייזר מדויק)
window.HY_CONFIG = (function() {
  const DEFAULT_CFG = {
    pin: '770',
    siteTitle: 'הבן יקיר',
    siteSubtitle: 'עולם המשחקים היהודי בתלת-ממד (WebGL 3D)',
    mashiachName: 'טראנס משיח (אורי דוידי)',
    yechiName: 'יחי אדוננו (מקהלת חב"ד)',
    enabledGames: {
      tefillin: true,
      torakid: true,
      kitchen: true,
      neighborhood: true,
      journey: true,
      wheels: true
    }
  };

  function get() {
    try {
      const saved = JSON.parse(localStorage.getItem('hy_admin_cfg_v4') || 'null');
      return saved ? { ...DEFAULT_CFG, ...saved, enabledGames: { ...DEFAULT_CFG.enabledGames, ...(saved.enabledGames || {}) } } : DEFAULT_CFG;
    } catch (e) {
      return DEFAULT_CFG;
    }
  }

  function save(cfg) {
    localStorage.setItem('hy_admin_cfg_v4', JSON.stringify(cfg));
  }

  return { get, save, DEFAULT_CFG };
})();

window.ChabadAudio = (function() {
  let ctx = null;
  let isPlaying = false;
  let timer = null;
  let step = 0;
  let currentTrack = 0; // 0 = Mashiach, 1 = Yechi
  let htmlAudio = new Audio();
  htmlAudio.loop = true;
  let customUrls = [null, null]; // Loaded from IndexedDB or audio/ folder

  // פתיחת IndexedDB לטעינת קבצי MP3 שהמנהל העלה
  function loadCustomAudioFromDB() {
    return new Promise((resolve) => {
      const req = indexedDB.open('HabenYakirAudioDB', 1);
      req.onupgradeneeded = (e) => {
        e.target.result.createObjectStore('tracks');
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        const tx = db.transaction('tracks', 'readonly');
        const store = tx.objectStore('tracks');
        const r0 = store.get('track_0');
        const r1 = store.get('track_1');
        r0.onsuccess = () => { if (r0.result) customUrls[0] = URL.createObjectURL(r0.result); };
        r1.onsuccess = () => { if (r1.result) customUrls[1] = URL.createObjectURL(r1.result); };
        tx.oncomplete = () => resolve();
      };
      req.onerror = () => resolve();
    });
  }

  function saveTrackFile(index, file) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('HabenYakirAudioDB', 1);
      req.onupgradeneeded = (e) => e.target.result.createObjectStore('tracks');
      req.onsuccess = (e) => {
        const db = e.target.result;
        const tx = db.transaction('tracks', 'readwrite');
        tx.objectStore('tracks').put(file, 'track_' + index);
        tx.oncomplete = () => {
          customUrls[index] = URL.createObjectURL(file);
          resolve();
        };
        tx.onerror = () => reject();
      };
    });
  }

  // תווים מדויקים לניגון משיח (מרדכי בן דוד) ויחי אדוננו
  const N = {
    A2: 110.00, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99
  };

  const SYNTH_TRACKS = [
    {
      // "משיח משיח משיח, אוי אוי אוי אוי אוי אוי" (סולם רה מינור)
      tempo: 210,
      melody: [
        N.D4, N.F4, N.A4, N.D5,  N.D5, 0, N.C5, N.Bb4,
        N.A4, N.Bb4, N.C5, N.Bb4, N.A4, 0, 0, 0,
        N.C4, N.E4, N.G4, N.C5,  N.C5, 0, N.Bb4, N.A4,
        N.G4, N.A4, N.Bb4, N.A4, N.G4, 0, 0, 0,
        N.D4, N.F4, N.A4, N.D5,  N.F5, N.E5, N.D5, N.C5,
        N.Bb4, N.D5, N.C5, N.Bb4, N.A4, N.G4, N.F4, N.E4,
        N.D4, N.A4, N.G4, N.F4,  N.E4, N.F4, N.E4, N.Cs5,
        N.D5, 0, N.A4, 0, N.D4, 0, 0, 0
      ],
      bass: [
        N.D3, N.A3, N.D3, N.A3, N.D3, N.A3, N.D3, N.A3,
        N.G3, N.D3, N.G3, N.D3, N.D3, N.A3, N.D3, N.A3,
        N.C3, N.G3, N.C3, N.G3, N.C3, N.G3, N.C3, N.G3,
        N.F3, N.C4, N.F3, N.C4, N.C3, N.G3, N.C3, N.G3,
        N.D3, N.A3, N.D3, N.A3, N.D3, N.A3, N.D3, N.A3,
        N.G3, N.D3, N.G3, N.D3, N.G3, N.D3, N.G3, N.D3,
        N.A3, N.E3, N.A3, N.E3, N.A3, N.E3, N.A3, N.E3,
        N.D3, N.A3, N.D3, N.A2, N.D3, 0, 0, 0
      ]
    },
    {
      // "יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד"
      tempo: 225,
      melody: [
        N.A4, N.A4, N.D5, N.D5, N.D5, N.E5, N.F5, N.E5,
        N.D5, N.Cs5, N.D5, N.E5, N.A4, 0, 0, 0,
        N.A4, N.A4, N.E5, N.E5, N.E5, N.F5, N.G5, N.F5,
        N.E5, N.D5, N.E5, N.F5, N.D5, 0, 0, 0,
        N.F5, N.F5, N.F5, N.E5, N.D5, N.C5, N.Bb4, N.A4,
        N.G4, N.Bb4, N.A4, N.G4, N.F4, N.E4, N.D4, 0
      ],
      bass: [
        N.D3, N.A3, N.D3, N.A3, N.D3, N.A3, N.D3, N.A3,
        N.A3, N.E3, N.A3, N.E3, N.A3, N.E3, N.A3, 0,
        N.A3, N.E3, N.A3, N.E3, N.A3, N.E3, N.A3, N.E3,
        N.D3, N.A3, N.D3, N.A3, N.D3, 0, 0, 0,
        N.Bb3, N.F3, N.Bb3, N.F3, N.F3, N.C4, N.F3, N.C4,
        N.G3, N.D3, N.A3, N.E3, N.D3, N.A2, N.D3, 0
      ]
    }
  ];

  function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  }

  function playVoice(freq, dur, vol, type) {
    if (!freq || freq <= 0) return;
    ensureCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function tickSynth() {
    if (!isPlaying) return;
    const tr = SYNTH_TRACKS[currentTrack];
    const mFreq = tr.melody[step % tr.melody.length];
    const bFreq = tr.bass[step % tr.bass.length];
    if (mFreq) playVoice(mFreq, (tr.tempo / 1000) * 1.15, 0.05, 'triangle');
    if (bFreq) playVoice(bFreq, (tr.tempo / 1000) * 0.95, 0.035, 'sine');
    step++;
  }

  function getTrackTitle(idx) {
    const cfg = window.HY_CONFIG.get();
    return idx === 0 ? cfg.mashiachName : cfg.yechiName;
  }

  async function start(trackIdx) {
    if (typeof trackIdx === 'number') currentTrack = trackIdx % 2;
    await loadCustomAudioFromDB();
    stop(true);
    isPlaying = true;

    const basePrefix = window.location.pathname.includes('/games/') ? '../' : '';
    const fallbackFile = currentTrack === 0 ? basePrefix + 'audio/mashiach.mp3' : basePrefix + 'audio/yechi.mp3';
    const srcToTry = customUrls[currentTrack] || fallbackFile;

    htmlAudio.src = srcToTry;
    htmlAudio.play().then(() => {
      updateUI();
    }).catch(() => {
      // אם עדיין לא הועלה קובץ MP3 אמיתי, מפעיל את הסינתיסייזר המדויק
      tickSynth();
      timer = setInterval(tickSynth, SYNTH_TRACKS[currentTrack].tempo);
      updateUI();
    });
    updateUI();
  }

  function stop(keepState) {
    if (!keepState) isPlaying = false;
    htmlAudio.pause();
    clearInterval(timer);
    updateUI();
  }

  function toggle() {
    if (isPlaying) stop(false);
    else start(currentTrack);
    return isPlaying;
  }

  function nextTrack() {
    currentTrack = (currentTrack + 1) % 2;
    step = 0;
    if (isPlaying) start(currentTrack);
    else updateUI();
  }

  function sfx(kind) {
    if (!isPlaying) return;
    if (kind === 'coin') {
      playVoice(880, 0.12, 0.05, 'sine');
      setTimeout(() => playVoice(1174.66, 0.18, 0.05, 'sine'), 70);
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => playVoice(f, 0.24, 0.055, 'triangle'), i * 85));
    } else if (kind === 'hit') {
      playVoice(160, 0.22, 0.06, 'sawtooth');
    } else if (kind === 'step') {
      playVoice(440, 0.08, 0.03, 'sine');
    }
  }

  function updateUI() {
    const btn = document.getElementById('musicBtn');
    const lbl = document.getElementById('trackName');
    if (btn) {
      btn.textContent = isPlaying ? '🎵 ניגון פועל' : '🔇 הפעל ניגון';
      btn.classList.toggle('on', isPlaying);
    }
    if (lbl) {
      lbl.textContent = getTrackTitle(currentTrack);
    }
  }

  loadCustomAudioFromDB().then(updateUI);

  return { start, stop, toggle, nextTrack, sfx, saveTrackFile, isPlaying: () => isPlaying };
})();
