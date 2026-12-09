// הגדרות ברירת מחדל לפורטל הבן יקיר (מונע שגיאת HY_CONFIG is not defined)
window.HY_CONFIG = window.HY_CONFIG || {
  siteTitle: 'הבן יקיר 3D',
  subtitle: 'עולם המשחקים היהודי בתלת-ממד (WebGL 3D)',
  adminPin: '770',
  pin: '770',
  defaultPin: '770',
  yechiText: 'יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד',
  enableMusic: true,
  games: [
    { id: 'neighborhood', title: 'מעגלי משיח — שכונת המלך 770', file: 'games/neighborhood.html', icon: '🏛️', desc: 'עשרת המבצעים ברחובות קראון הייטס ו-770 + חיבור אונליין' },
    { id: 'tank', title: 'טנק המבצעים', file: 'games/tank.html', icon: '🚐', desc: 'נסיעה בטנק המבצעים והפצת אור היהדות' },
    { id: 'tefillin', title: 'מבצע תפילין', file: 'games/tefillin.html', icon: '✡️', desc: 'הנחת תפילין ליהודים ברחבי העיר' },
    { id: 'shabbat', title: 'נרות שבת קודש', file: 'games/shabbat.html', icon: '🕯️', desc: 'חלוקת נרות שבת קודש לקראת שבת' },
    { id: 'tzedakah', title: 'מבצע צדקה', file: 'games/tzedakah.html', icon: '🪙', desc: 'איסוף ונתינת צדקה לקופת 770' },
    { id: 'torah', title: 'מבצע תורה', file: 'games/torah.html', icon: '📖', desc: 'לימוד תורה וחסידות' }
  ]
};

// מנוע ניגוני חב"ד ואפקטים קוליים לכל משחקי הבן יקיר
window.ChabadAudio = (function() {
  let ctx = null;
  let playing = false;
  let timer = null;
  let trackIdx = 0;
  let noteIdx = 0;

  const TRACKS = [
    { name: 'יחי אדוננו', tempo: 240, notes: [392, 392, 440, 392, 523.25, 493.88, 392, 392, 440, 392, 587.33, 523.25, 392, 392, 783.99, 659.25, 523.25, 493.88, 440] },
    { name: 'והריקותי לכם ברכה', tempo: 210, notes: [329.63, 392, 440, 493.88, 523.25, 493.88, 440, 392, 440, 523.25, 587.33, 659.25, 587.33, 523.25] },
    { name: 'ניגון שמחה', tempo: 195, notes: [293.66, 349.23, 440, 523.25, 493.88, 440, 392, 349.23, 329.63, 392, 440, 349.23, 293.66] },
    { name: 'שאמיל', tempo: 260, notes: [261.63, 329.63, 392, 329.63, 349.23, 440, 523.25, 440, 392, 349.23, 329.63, 293.66, 261.63] }
  ];

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function playTone(freq, dur = 0.18, type = 'triangle', gainVal = 0.08) {
    ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gainVal, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function updateUI() {
    const btn = document.getElementById('musicBtn');
    const lbl = document.getElementById('trackName');
    if (btn) {
      btn.textContent = playing ? '🔊 ניגון פועל' : '🔇 ניגון';
      btn.classList.toggle('on', playing);
    }
    if (lbl) lbl.textContent = TRACKS[trackIdx].name;
  }

  function start(idx) {
    if (typeof idx === 'number') trackIdx = idx % TRACKS.length;
    ensureCtx();
    playing = true;
    clearInterval(timer);
    const tr = TRACKS[trackIdx];
    timer = setInterval(() => {
      if (!playing) return;
      const f = tr.notes[noteIdx % tr.notes.length];
      playTone(f, (tr.tempo / 1000) * 0.85, 'triangle', 0.07);
      noteIdx++;
    }, tr.tempo);
    updateUI();
  }

  function stop() {
    playing = false;
    clearInterval(timer);
    updateUI();
  }

  function toggle() {
    if (playing) stop();
    else start(trackIdx);
  }

  function nextTrack() {
    trackIdx = (trackIdx + 1) % TRACKS.length;
    noteIdx = 0;
    if (playing) start(trackIdx);
    else updateUI();
  }

  function sfx(kind) {
    if (kind === 'win') {
      playTone(523.25, 0.14, 'sine', 0.12);
      setTimeout(() => playTone(659.25, 0.14, 'sine', 0.12), 110);
      setTimeout(() => playTone(783.99, 0.28, 'sine', 0.14), 220);
    } else if (kind === 'step') {
      playTone(440, 0.09, 'sine', 0.09);
    } else if (kind === 'hit' || kind === 'bad') {
      playTone(180, 0.22, 'sawtooth', 0.1);
    }
  }

  return { start, stop, toggle, nextTrack, isPlaying: () => playing, sfx };
})();

// הגדרת לוגו "הבן יקיר" בלשונית הדפדפן (ללא נעילת מסך מלא ביציאה עם Esc)
(function initFaviconOnly() {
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
    const oldGate = document.getElementById('hyFullscreenGate');
    if (oldGate) oldGate.remove();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyFavicon);
  } else {
    applyFavicon();
  }
})();