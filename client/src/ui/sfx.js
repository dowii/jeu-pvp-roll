// SFX procéduraux via Web Audio API : pas d'asset externe.
// On synthétise des sons courts pour cast, hit, roll, death, heal, shop_buy.
// L'AudioContext doit être créé après une première interaction utilisateur (autoplay policy).

let ctx = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    return null;
  }
  return ctx;
}

// Initialise le contexte sur la première interaction (clic / touche)
export function unlockAudioOnFirstInteraction() {
  const unlock = () => {
    ensureCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume?.();
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('click', unlock);
  window.addEventListener('keydown', unlock);
}

function tone({ freq = 440, type = 'sine', duration = 0.15, volume = 0.15, attack = 0.01, decay = 0.1, freqEnd = null }) {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

function noiseBurst({ duration = 0.12, volume = 0.12, freq = 1200 }) {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  const buf = c.createBuffer(1, c.sampleRate * duration, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = freq;
  const gain = c.createGain();
  gain.gain.value = volume;
  src.connect(filt).connect(gain).connect(c.destination);
  src.start(now);
}

export const sfx = {
  cast()    { tone({ freq: 540, type: 'triangle', freqEnd: 880, duration: 0.18, volume: 0.12 }); },
  hit()     { noiseBurst({ duration: 0.09, volume: 0.18, freq: 600 }); tone({ freq: 220, type: 'sawtooth', duration: 0.08, volume: 0.10, freqEnd: 110 }); },
  roll()    { tone({ freq: 320, type: 'square', duration: 0.08, volume: 0.10 }); setTimeout(() => tone({ freq: 480, type: 'square', duration: 0.08, volume: 0.10 }), 90); setTimeout(() => tone({ freq: 720, type: 'triangle', duration: 0.18, volume: 0.12 }), 180); },
  death()   { tone({ freq: 380, type: 'sawtooth', duration: 0.4, volume: 0.16, freqEnd: 80 }); },
  heal()    { tone({ freq: 660, type: 'sine', duration: 0.18, volume: 0.10, freqEnd: 990 }); },
  shopBuy() { tone({ freq: 880, type: 'triangle', duration: 0.06, volume: 0.10 }); setTimeout(() => tone({ freq: 1320, type: 'triangle', duration: 0.10, volume: 0.10 }), 60); },
  rollResult(rarity) {
    // Variante en fonction de la rareté
    const map = { COMMON: 660, UNCOMMON: 740, RARE: 880, EPIC: 990, LEGENDARY: 1175, MYTHIC: 1480 };
    const f = map[rarity] || 660;
    tone({ freq: f, type: 'triangle', duration: 0.45, volume: 0.16, freqEnd: f * 1.5 });
  },
};
