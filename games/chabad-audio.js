// מנוע ניגוני חב"ד איכותי (רב-קולי עם בס ואקורדים) - הבן יקיר
window.ChabadAudio = (function() {
  let ctx = null;
  let isPlaying = false;
  let timer = null;
  let step = 0;
  let currentTrack = 0;

  // תווים בתדרים מדויקים
  const N = {
    A2: 110.00, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, C4: 261.63,
    D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
  };

  // רשימת ניגונים חב"דיים אותנטיים
  const TRACKS = [
    {
      name: "ניגון משיח (משיח! משיח!)",
      tempo: 230,
      // קצב שמח ומקפיץ של "משיח משיח משיח אוי אוי אוי"
      melody: [
        N.D4, N.A4, N.A4, N.A4,  N.Bb4, N.A4, N.G4, N.F4,
        N.G4, N.G4, N.G4, N.A4,  N.G4, N.F4, N.E4, N.D4,
        N.D4, N.F4, N.A4, N.D5,  N.Cs5, N.D5, N.Bb4, N.A4,
        N.G4, N.Bb4, N.A4, N.G4, N.F4, N.E4, N.D4, 0
      ],
      bass: [
        N.D3, N.A3, N.D3, N.A3,  N.G3, N.D3, N.G3, N.D3,
        N.G3, N.D3, N.G3, N.D3,  N.A3, N.E3, N.A3, N.E3,
        N.D3, N.A3, N.D3, N.A3,  N.G3, N.D3, N.G3, N.D3,
        N.A3, N.E3, N.A3, N.E3,  N.D3, N.A2, N.D3, 0
      ]
    },
    {
      name: "יחי אדוננו מלך המשיח",
      tempo: 250,
      melody: [
        N.A4, N.A4, N.D5, N.D5,  N.Cs5, N.D5, N.E5, N.D5,
        N.Cs5, N.B4, N.A4, N.Gs4, N.A4, N.B4, N.A4, 0,
        N.A4, N.A4, N.E5, N.E5,  N.D5, N.E5, N.F5, N.E5,
        N.D5, N.Cs5, N.B4, N.A4, N.D5, N.A4, N.D5, 0
      ],
      bass: [
        N.D3, N.A3, N.D3, N.A3,  N.D3, N.A3, N.D3, N.A3,
        N.A3, N.E3, N.A3, N.E3,  N.A3, N.E3, N.A3, 0,
        N.A3, N.E3, N.A3, N.E3,  N.A3, N.E3, N.A3, N.E3,
        N.D3, N.A3, N.D3, N.A3,  N.D3, N.A2, N.D3, 0
      ]
    },
    {
      name: "ניגון שמחה חב״די (הקפות)",
      tempo: 220,
      melody: [
        N.E4, N.Gs4, N.B4, N.E5, N.D5, N.C5, N.B4, N.A4,
        N.C5, N.B4, N.A4, N.Gs4, N.A4, N.B4, N.E4, 0,
        N.E4, N.A4, N.C5, N.E5,  N.F5, N.E5, N.D5, N.C5,
        N.B4, N.D5, N.C5, N.B4,  N.A4, N.Gs4, N.A4, 0
      ],
      bass: [
        N.E3, N.B3, N.E3, N.B3,  N.A3, N.E3, N.A3, N.E3,
        N.A3, N.E3, N.E3, N.B3,  N.A3, N.E3, N.A3, 0,
        N.A3, N.E3, N.A3, N.E3,  N.D3, N.A3, N.D3, N.A3,
        N.E3, N.B3, N.E3, N.B3,  N.A3, N.E3, N.A3, 0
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
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function tick() {
    if (!isPlaying) return;
    const tr = TRACKS[currentTrack];
    const mFreq = tr.melody[step % tr.melody.length];
    const bFreq = tr.bass[step % tr.bass.length];
    if (mFreq) playVoice(mFreq, (tr.tempo / 1000) * 1.15, 0.045, 'triangle');
    if (bFreq) playVoice(bFreq, (tr.tempo / 1000) * 0.95, 0.032, 'sine');
    step++;
  }

  function start(trackIdx) {
    if (typeof trackIdx === 'number') currentTrack = trackIdx % TRACKS.length;
    isPlaying = true;
    clearInterval(timer);
    tick();
    timer = setInterval(tick, TRACKS[currentTrack].tempo);
    updateUI();
  }

  function stop() {
    isPlaying = false;
    clearInterval(timer);
    updateUI();
  }

  function toggle() {
    if (isPlaying) stop();
    else start();
    return isPlaying;
  }

  function nextTrack() {
    currentTrack = (currentTrack + 1) % TRACKS.length;
    step = 0;
    if (isPlaying) start(currentTrack);
    else updateUI();
    return TRACKS[currentTrack].name;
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
      lbl.textContent = TRACKS[currentTrack].name;
    }
  }

  return { start, stop, toggle, nextTrack, sfx, getTracks: () => TRACKS, isPlaying: () => isPlaying };
})();
