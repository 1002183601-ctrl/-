// מנוע ניגוני חב"ד והגדרות מנהל (תומך בהעלאת MP3 אמיתי + IndexedDB + סינתיסייזר מדויק)
window.HY_CONFIG = (function() {
  const DEFAULT_CFG = {
    pin: '770',
    siteTitle: 'הבן יקיר — יחי המלך המשיח',
    siteSubtitle: 'עולם המשחקים היהודי החווייתי',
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
  let customUrls = [null, null];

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

  const N = {
    A2: 110.00, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99
  };

  const SYNTH_TRACKS = [
    {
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

// === לוגו "הבן יקיר" בלשונית + אכיפת מסך מלא בלבד בכל המשחקים ===
(function initLogoAndFullscreenGate() {
  const isInsideGames = window.location.pathname.includes('/games/');
  const logoPath = isInsideGames ? '../logo.png' : 'logo.png';

  function applyFavicon() {
    if (!document.head) return;
    document.querySelectorAll('link[rel*="icon"]').forEach(el => el.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/png';
    link.href = logoPath;
    document.head.appendChild(link);
  }
  applyFavicon();

  const isGamePage = isInsideGames || window.self !== window.top;
  if (!isGamePage) return;

  function isInFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) return true;
      if (window.top && window.top.document && (window.top.document.fullscreenElement || window.top.document.webkitFullscreenElement)) return true;
    } catch (e) {}
    return false;
  }

  function requestGameFullscreen() {
    try {
      if (window.top && window.top !== window.self) {
        const modal = window.top.document.getElementById('playerModal') || window.top.document.documentElement;
        if (modal.requestFullscreen) return modal.requestFullscreen();
        if (modal.webkitRequestFullscreen) return modal.webkitRequestFullscreen();
      }
    } catch (e) {}
    const root = document.documentElement;
    if (root.requestFullscreen) return root.requestFullscreen();
    if (root.webkitRequestFullscreen) return root.webkitRequestFullscreen();
  }

  function mountGate() {
    if (!document.body || document.getElementById('hyFullscreenGate')) return;
    const style = document.createElement('style');
    style.textContent = `
      #hyFullscreenGate {
        position: fixed; inset: 0; z-index: 999999;
        background: radial-gradient(circle at 50% 30%, #1e3a8a 0%, #090d16 100%);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: 20px; text-align: center; color: #fff; direction: rtl;
        font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
      }
      #hyFullscreenGate.hidden { display: none !important; }
      .hy-gate-card {
        background: rgba(15, 23, 42, 0.94);
        border: 3px solid #facc15;
        border-radius: 26px;
        max-width: 460px; width: 100%;
        padding: 26px 22px;
        box-shadow: 0 12px 0 #ca8a04, 0 24px 55px rgba(0,0,0,0.7);
      }
      .hy-gate-logo {
        width: 185px; max-width: 68%; height: auto;
        margin: 0 auto 10px; display: block;
        filter: drop-shadow(0 8px 18px rgba(0,0,0,0.55));
        animation: hyLogoFloat 2.4s ease-in-out infinite;
      }
      @keyframes hyLogoFloat {
        0%, 100% { transform: translateY(0) rotate(-2deg); }
        50% { transform: translateY(-7px) rotate(2deg); }
      }
      .hy-gate-btn {
        background: linear-gradient(180deg, #fde047 0%, #eab308 100%);
        color: #0f172a; border: 3px solid #fff;
        border-radius: 16px; padding: 14px 28px;
        font-size: 1.15rem; font-weight: 900; cursor: pointer;
        box-shadow: 0 5px 0 #854d0e; width: 100%;
        transition: transform 0.15s;
      }
      .hy-gate-btn:hover { transform: translateY(-2px); }
    `;
    document.head.appendChild(style);

    const gate = document.createElement('div');
    gate.id = 'hyFullscreenGate';
    gate.innerHTML = `
      <div class="hy-gate-card">
        <img class="hy-gate-logo" src="${logoPath}" alt="הבן יקיר" />
        <div style="display:inline-block;background:#facc15;color:#0f172a;font-weight:900;font-size:12px;padding:3px 14px;border-radius:99px;margin-bottom:8px;">
          יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד
        </div>
        <h2 style="margin:4px 0 8px;color:#facc15;font-size:1.5rem;">${document.title || 'הבן יקיר'}</h2>
        <p style="margin:0 0 18px;color:#e2e8f0;font-size:0.95rem;line-height:1.55;">
       // === לוגו "הבן יקיר" בלשונית + מצב חלון גמיש (יציאה ממסך מלא משאירה את המשחק פתוח) ===
(function initLogoAndFlexibleFullscreen() {
  const isInsideGames = window.location.pathname.includes('/games/');
  const logoPath = isInsideGames ? '../logo.png' : 'logo.png';

  // 1. הגדרת הלוגו כאייקון של הכרטיסיה למעלה (Favicon)
  function applyFavicon() {
    if (!document.head) return;
    document.querySelectorAll('link[rel*="icon"]').forEach(el => el.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/png';
    link.href = logoPath;
    document.head.appendChild(link);
  }
  applyFavicon();

  // 2. כפתור צף לחזרה למסך מלא (במקום חסימת המשחק ביציאה ממסך מלא)
  const isGamePage = isInsideGames || window.self !== window.top;
  if (!isGamePage) return;

  function isInFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) return true;
      if (window.top && window.top.document && (window.top.document.fullscreenElement || window.top.document.webkitFullscreenElement)) return true;
    } catch (e) {}
    return false;
  }

  function requestGameFullscreen() {
    try {
      if (window.top && window.top !== window.self) {
        const modal = window.top.document.getElementById('playerModal') || window.top.document.documentElement;
        if (modal.requestFullscreen) return modal.requestFullscreen().catch(() => {});
        if (modal.webkitRequestFullscreen) return modal.webkitRequestFullscreen();
      }
    } catch (e) {}
    const root = document.documentElement;
    if (root.requestFullscreen) return root.requestFullscreen().catch(() => {});
    if (root.webkitRequestFullscreen) return root.webkitRequestFullscreen();
  }

  function mountFloatingFsButton() {
    if (!document.body) return;

    const oldGate = document.getElementById('hyFullscreenGate');
    if (oldGate) oldGate.remove();

    if (document.getElementById('hyFloatingFsBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'hyFloatingFsBtn';
    btn.type = 'button';
    btn.textContent = '⛶ מסך מלא';
    btn.title = 'מעבר למסך מלא';
    btn.style.cssText = [
      'position:fixed',
      'bottom:12px',
      'left:12px',
      'z-index:99999',
      'background:rgba(15,23,42,0.9)',
      'color:#facc15',
      'border:2px solid #facc15',
      'border-radius:999px',
      'padding:6px 14px',
      'font-size:12px',
      'font-weight:900',
      'cursor:pointer',
      'box-shadow:0 4px 14px rgba(0,0,0,0.45)',
      'font-family:"Segoe UI",Tahoma,Arial,sans-serif'
    ].join(';');

    btn.addEventListener('click', () => {
      requestGameFullscreen();
      setTimeout(syncFsButtonVisibility, 120);
    });

    document.body.appendChild(btn);
    syncFsButtonVisibility();
  }

  function syncFsButtonVisibility() {
    const btn = document.getElementById('hyFloatingFsBtn');
    if (!btn) return;
    btn.style.display = isInFullscreen() ? 'none' : 'inline-block';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountFloatingFsButton);
  } else {
    mountFloatingFsButton();
  }

  document.addEventListener('fullscreenchange', syncFsButtonVisibility);
  document.addEventListener('webkitfullscreenchange', syncFsButtonVisibility);
  try {
    if (window.top && window.top !== window.self) {
      window.top.document.addEventListener('fullscreenchange', syncFsButtonVisibility);
      window.top.document.addEventListener('webkitfullscreenchange', syncFsButtonVisibility);
    }
  } catch (e) {}
})();
