/**
 * Procedural Foley & Arcade Pinball Audio Synthesizer (Web Audio API)
 * Synthesizes steel-on-nail clinks, spring plunger creaks & snaps, wooden rolling rumble,
 * capsule catch-dish clatter, coin drops, Kamehameha blasts, and Super Saiyan fanfares.
 */
(function (root, factory) {
  root.PinballAudio = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  let ctx = null;
  let enabled = true;
  let unlocked = false;
  let noiseBuf = null;
  let whiteNoiseBuf = null;
  let rollNode = null;
  let rollGain = null;
  let rollFilter = null;

  function buildNoiseBuffers(ac) {
    if (noiseBuf && whiteNoiseBuf) return;
    const len = Math.floor(ac.sampleRate * 2.0);
    // Pinkish noise buffer for wood/rolling rumble
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      data[i] = (b0 + b1 + b2 + w * 0.18) * 1.6;
    }
    // Crisp pure white noise buffer for glass shatter & plasma Kamehameha roar!
    whiteNoiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const wData = whiteNoiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
  }

  // Mobile iOS Safari & Android Chrome Web Audio unlock (must run synchronously inside first touch/click!)
  function unlockAudio() {
    if (!enabled) return;
    try {
      // iOS 17+ Safari AudioSession API: allows game audio even if hardware silent switch is toggled!
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch (e) {}
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      buildNoiseBuffers(ctx);
      initRollLoop();
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    if (!unlocked) {
      try {
        // Play a 1-sample silent buffer inside the gesture to permanently unlock iOS WebKit audio!
        const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        unlocked = true;
      } catch (e) {}
    }
  }

  if (typeof window !== 'undefined') {
    ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown'].forEach((evtName) => {
      window.addEventListener(evtName, unlockAudio, { capture: true, passive: true });
    });
  }

  function ensure() {
    if (!enabled) return null;
    // Avoid creating a locked/suspended AudioContext on iOS before the very first user gesture!
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!unlocked && /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '')) {
        return null;
      }
      ctx = new AC();
      buildNoiseBuffers(ctx);
      initRollLoop();
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function initRollLoop() {
    if (!ctx || !noiseBuf || rollNode) return;
    rollNode = ctx.createBufferSource();
    rollNode.buffer = noiseBuf;
    rollNode.loop = true;

    rollFilter = ctx.createBiquadFilter();
    rollFilter.type = 'bandpass';
    rollFilter.frequency.value = 320;
    rollFilter.Q.value = 1.6;

    rollGain = ctx.createGain();
    rollGain.gain.value = 0.0001;

    rollNode.connect(rollFilter);
    rollFilter.connect(rollGain);
    rollGain.connect(ctx.destination);
    rollNode.start();
  }

  function setRollSpeed(speedPx) {
    if (!ctx || !rollGain || !rollFilter) return;
    const now = ctx.currentTime;
    if (!enabled || speedPx < 25) {
      rollGain.gain.setTargetAtTime(0.0001, now, 0.04);
      return;
    }
    const norm = Math.min(1, (speedPx - 25) / 1100);
    rollGain.gain.setTargetAtTime(0.008 + norm * 0.055, now, 0.03);
    rollFilter.frequency.setTargetAtTime(210 + norm * 520, now, 0.03);
  }

  function playNoiseBurst(duration, filterType, freq, q, gainPeak, delay) {
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    const t0 = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;

    const filt = ac.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, t0);
    filt.Q.value = q;

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filt);
    filt.connect(g);
    g.connect(ac.destination);
    src.start(t0, Math.random() * 0.6, duration + 0.02);
  }

  function playModal(freqs, durations, gains, delay) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    for (let i = 0; i < freqs.length; i++) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], t0);
      g.gain.setValueAtTime(gains[i], t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + durations[i]);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + durations[i] + 0.01);
    }
  }

  return {
    setEnabled(val) {
      enabled = Boolean(val);
      if (!enabled) setRollSpeed(0);
    },

    setRollSpeed,

    // Metallic spring coil tension click while pulling the 3D chrome handle
    springTick(powerPct) {
      const ac = ensure();
      if (!ac) return;
      const base = 1100 + powerPct * 9;
      playNoiseBurst(0.022, 'bandpass', base, 5.5, 0.085);
      playModal([base * 1.4], [0.025], [0.025]);
    },

    // Spring plunger release + strike steel ball (TWANG + crisp metallic strike!)
    plungerSnap(powerPct) {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const p = Math.max(0.1, Math.min(1, powerPct / 100));

      // 1. Metallic coil spring twang
      const osc = ac.createOscillator();
      const g = ac.createGain();
      const filt = ac.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115 + p * 85, now);
      osc.frequency.exponentialRampToValueAtTime(240 + p * 160, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(140 + p * 40, now + 0.16);
      filt.type = 'bandpass';
      filt.frequency.value = 950 + p * 600;
      filt.Q.value = 3.2;
      g.gain.setValueAtTime(0.12 + p * 0.10, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(filt);
      filt.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.2);

      // 2. Crisp plunger-to-steel-ball strike transient
      playNoiseBurst(0.032, 'bandpass', 2400 + p * 900, 2.2, 0.18 + p * 0.16, 0.012);
      playModal([1650 + p * 300, 3200 + p * 500], [0.04, 0.028], [0.07 * p, 0.045 * p], 0.012);
    },

    // Heavy steel ball tapping a thin steel nail (authentic crisp metallic TINK!)
    nailHit(speed, isRedPin) {
      const ac = ensure();
      if (!ac) return;
      const intensity = Math.max(0.12, Math.min(1, speed / 520));
      const jitter = 0.94 + Math.random() * 0.12;
      if (isRedPin) {
        // Nylon-sleeved upper pin: slightly warmer clack
        playModal(
          [1850 * jitter, 3120 * jitter, 4950 * jitter],
          [0.036, 0.025, 0.018],
          [0.08 * intensity, 0.045 * intensity, 0.02 * intensity]
        );
      } else {
        // Bare steel nail: crisp metallic ping/tink
        playModal(
          [2680 * jitter, 4290 * jitter, 6550 * jitter],
          [0.052, 0.035, 0.022],
          [0.09 * intensity, 0.055 * intensity, 0.028 * intensity]
        );
      }
      playNoiseBurst(0.012, 'highpass', 3200, 1.0, 0.08 * intensity);
    },

    // Steel ball hitting wooden rail / wall (warm damped thud)
    woodHit(speed) {
      const ac = ensure();
      if (!ac) return;
      const intensity = Math.max(0.1, Math.min(1, speed / 550));
      const j = 0.92 + Math.random() * 0.16;
      playModal([460 * j, 980 * j], [0.045, 0.028], [0.09 * intensity, 0.045 * intensity]);
      playNoiseBurst(0.02, 'bandpass', 720 * j, 1.8, 0.10 * intensity);
    },

    // Steel ball hitting lane divider fin
    finHit(speed) {
      const ac = ensure();
      if (!ac) return;
      const intensity = Math.max(0.12, Math.min(1, speed / 420));
      const j = 0.93 + Math.random() * 0.14;
      playModal([1220 * j, 2380 * j], [0.035, 0.022], [0.075 * intensity, 0.038 * intensity]);
    },

    // Marble settling back onto the spring plunger head (weak pull rollback)
    plungerRestClunk() {
      playModal([380, 1450], [0.06, 0.03], [0.09, 0.04]);
      playNoiseBurst(0.025, 'lowpass', 900, 1.0, 0.08);
    },

    // Marble inserted into metal slot + rolling into launch lane
    marbleInsert() {
      playModal([2150, 3850], [0.07, 0.05], [0.09, 0.05], 0);
      playNoiseBurst(0.035, 'bandpass', 1800, 2.5, 0.09, 0.05);
      playModal([1620, 2940], [0.055, 0.04], [0.07, 0.04], 0.18);
    },

    // Cascading steel balls dropping into the halved Hoi-Poi Capsule dish (payout / refill)
    trayClink(delay) {
      const j = 0.88 + Math.random() * 0.24;
      playModal(
        [1760 * j, 3180 * j, 5200 * j],
        [0.055, 0.038, 0.02],
        [0.085, 0.05, 0.022],
        delay || 0
      );
      playNoiseBurst(0.018, 'bandpass', 2400 * j, 2.2, 0.07, delay || 0);
    },

    // Iconic Dragon Radar click + crisp high-tech radar blip ("PI-PI!")
    buttonClick() {
      playNoiseBurst(0.016, 'bandpass', 1600, 2.0, 0.10);
      playModal([2180, 2940], [0.055, 0.045], [0.085, 0.04], 0);
      playModal([2640], [0.065], [0.065], 0.075);
    },

    // Backboard multiplier roulette sweep beep
    rouletteTick(step) {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + (step % 5) * 110, now);
      g.gain.setValueAtTime(0.065, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    },

    rouletteLock() {
      playModal([880, 1320], [0.12, 0.16], [0.08, 0.09]);
    },

    winFanfare(mult) {
      const ac = ensure();
      if (!ac) return;
      const notes = mult >= 8
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const t0 = ac.currentTime + idx * 0.075;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
    },

    missThud() {
      playModal([290, 210], [0.12, 0.18], [0.07, 0.06]);
    },

    // Heavy fist slamming onto acrylic/glass cover & shaking wooden arcade cabinet!
    glassBang(severity) {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const s = Math.max(0.6, Math.min(1.4, severity || 1));

      // 1. Deep wooden cabinet bass THUMP/BOOM
      const sub = ac.createOscillator();
      const subG = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118 * s, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.19);
      subG.gain.setValueAtTime(0.42, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      sub.connect(subG);
      subG.connect(ac.destination);
      sub.start(now);
      sub.stop(now + 0.24);

      // 2. Thick glass/acrylic hollow slap transient
      playNoiseBurst(0.065, 'bandpass', 620, 1.4, 0.34);
      playModal([310, 740, 1380], [0.09, 0.055, 0.032], [0.16, 0.11, 0.05]);

      // 3. Secondary mechanical cabinet & spring rattle
      playNoiseBurst(0.11, 'bandpass', 1900, 3.0, 0.09, 0.04);
    },

    // Authentic Realistic Glass Shatter & Scattering Shard Tinkle (zero weird laser beeps!)
    glassCrack(heavy) {
      const ac = ensure();
      if (!ac || !whiteNoiseBuf) return;
      const now = ac.currentTime;

      // 1. Razor-sharp brittle glass SNAP crack transient (white noise burst, highpass + mid crunch)
      const snapSrc = ac.createBufferSource();
      snapSrc.buffer = whiteNoiseBuf;
      const snapHp = ac.createBiquadFilter();
      snapHp.type = 'highpass';
      snapHp.frequency.setValueAtTime(1900, now);
      const snapG = ac.createGain();
      snapG.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
      snapG.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.085 : 0.048));
      snapSrc.connect(snapHp);
      snapHp.connect(snapG);
      snapG.connect(ac.destination);
      snapSrc.start(now, Math.random() * 0.5, 0.11);

      // 2. Dry brittle spiderweb fissure crackle (staggered ultra-short noise ticks)
      const crackTicks = heavy ? 5 : 3;
      for (let c = 0; c < crackTicks; c++) {
        const tC = now + 0.008 + c * (0.012 + Math.random() * 0.015);
        const s = ac.createBufferSource();
        s.buffer = whiteNoiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 3200 + Math.random() * 3400;
        bp.Q.value = 3.2;
        const g = ac.createGain();
        g.gain.setValueAtTime(heavy ? 0.26 : 0.18, tC);
        g.gain.exponentialRampToValueAtTime(0.0001, tC + 0.018);
        s.connect(bp);
        bp.connect(g);
        g.connect(ac.destination);
        s.start(tC, Math.random() * 0.8, 0.024);
      }

      // 3. Cascading crystalline glass shards hitting wood & scattering (high-Q resonant filtered noise chimes!)
      const shardCount = heavy ? 16 : 6;
      for (let i = 0; i < shardCount; i++) {
        const d = 0.025 + Math.pow(i / shardCount, 1.35) * (heavy ? 0.42 : 0.16) + Math.random() * 0.03;
        const tS = now + d;
        const freq = 3600 + Math.random() * 5800; // Realistic glass shard ring spectrum (3.6k–9.4k Hz)
        const s = ac.createBufferSource();
        s.buffer = whiteNoiseBuf;
        const ring = ac.createBiquadFilter();
        ring.type = 'bandpass';
        ring.frequency.value = freq;
        ring.Q.value = 28 + Math.random() * 24; // Ultra-narrow glass resonance (sounds like real tinkling glass!)
        const g = ac.createGain();
        const peak = (heavy ? 0.24 : 0.16) * (1 - (i / shardCount) * 0.55);
        g.gain.setValueAtTime(0.0001, tS);
        g.gain.linearRampToValueAtTime(peak, tS + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, tS + 0.032 + Math.random() * 0.045);
        s.connect(ring);
        ring.connect(g);
        g.connect(ac.destination);
        s.start(tS, Math.random() * 0.8, 0.09);
      }
    },

    // Fresh glass pane replaced chime
    glassRepair() {
      playModal([660, 990, 1320], [0.10, 0.12, 0.18], [0.07, 0.08, 0.07]);
    },

    // ---- Dragon Ball Z Audio Effects: Authentic Kamehameha Shimmer Charge, Plasma Roar, Ki Spark, Super Saiyan ----
    kameChargeTick(powerPct) {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const p = Math.max(0.05, Math.min(1, powerPct / 100));
      // Classic DBZ crystalline energy shimmer pulse
      const base = 520 + p * 540;
      [base, base * 1.018].forEach((f) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.linearRampToValueAtTime(f * 1.12, now + 0.075);
        g.gain.setValueAtTime(0.025 + p * 0.035, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      });
    },

    // Launch-lane Kamehameha blast (authentic roaring plasma jet + explosive punch, zero slide-whistle drop!)
    kameBlast(powerPct) {
      const ac = ensure();
      if (!ac || !whiteNoiseBuf) return;
      const now = ac.currentTime;
      const p = Math.max(0.25, Math.min(1, powerPct / 100));
      const dur = 0.55 + p * 0.25;

      // 1. Explosive ignition sub-punch ("HAAA!")
      const sub = ac.createOscillator();
      const subG = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.22);
      subG.gain.setValueAtTime(0.26 * p, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      sub.connect(subG);
      subG.connect(ac.destination);
      sub.start(now);
      sub.stop(now + 0.28);

      // 2. Steady roaring plasma jet noise with 22Hz anime Ki flutter
      const jet = ac.createBufferSource();
      jet.buffer = whiteNoiseBuf;
      jet.loop = true;
      const jetBp = ac.createBiquadFilter();
      jetBp.type = 'bandpass';
      jetBp.frequency.setValueAtTime(1450 + p * 700, now);
      jetBp.Q.value = 0.85;
      const jetG = ac.createGain();
      jetG.gain.setValueAtTime(0.001, now);
      jetG.gain.linearRampToValueAtTime(0.24 * p, now + 0.03);
      jetG.gain.setValueAtTime(0.20 * p, now + dur * 0.65);
      jetG.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const lfo = ac.createOscillator();
      const lfoG = ac.createGain();
      lfo.frequency.value = 24;
      lfoG.gain.value = 0.05 * p;
      lfo.connect(lfoG);
      lfoG.connect(jetG.gain);
      lfo.start(now);
      lfo.stop(now + dur + 0.02);

      jet.connect(jetBp);
      jetBp.connect(jetG);
      jetG.connect(ac.destination);
      jet.start(now);
      jet.stop(now + dur + 0.02);

      // 3. Steady high-energy harmonic beam core (NO downward pitch whistle!)
      [146.8, 220, 443].forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const filt = ac.createBiquadFilter();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        filt.type = 'bandpass';
        filt.frequency.value = 950 + idx * 550;
        filt.Q.value = 2.0;
        g.gain.setValueAtTime((0.085 / (idx + 1)) * p, now);
        g.gain.setValueAtTime((0.075 / (idx + 1)) * p, now + dur * 0.65);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(filt);
        filt.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      });
    },

    // Electric Ki spark layered onto steel nail clink as Ki accumulates!
    kiSpark(kiPct) {
      const ac = ensure();
      if (!ac || kiPct < 20) return;
      const p = Math.min(1, kiPct / 100);
      playModal(
        [1480 + p * 1600, 2960 + p * 1900],
        [0.06, 0.045],
        [0.045 * p, 0.03 * p]
      );
      if (kiPct >= 60) {
        playNoiseBurst(0.03, 'highpass', 4200, 2.0, 0.065 * p);
      }
    },

    // Full Super Saiyan Golden Aura Awakening Roar + Electric Crackle + Heroic Fanfare!
    superSaiyanAwaken(kiPct) {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const power = Math.max(0.5, Math.min(1.2, (kiPct || 100) / 100));

      // 1. Massive golden aura surge whoosh + rising power roar
      playNoiseBurst(1.6, 'bandpass', 420, 0.9, 0.24 * power, 0);
      playNoiseBurst(1.3, 'bandpass', 1650, 1.4, 0.16 * power, 0.12);

      [110, 165, 220, 330].forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = idx < 2 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.85, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.65);
        osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 1.8);
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(600, now);
        lp.frequency.exponentialRampToValueAtTime(2800, now + 0.55);
        lp.frequency.exponentialRampToValueAtTime(900, now + 1.8);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((0.11 / (idx + 1)) * power, now + 0.15);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        osc.connect(lp);
        lp.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 1.95);
      });

      // 2. Crackling Super Saiyan lightning zaps
      for (let i = 0; i < 8; i++) {
        const d = 0.08 + i * 0.19 + Math.random() * 0.08;
        playNoiseBurst(0.035, 'highpass', 3800 + Math.random() * 2400, 1.8, 0.14 * power, d);
        playModal([2400 + Math.random() * 1800], [0.04], [0.05 * power], d);
      }

      // 3. Heroic Dragon Ball style ascending brassy chime fanfare
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, idx) => {
        const t0 = now + 0.18 + idx * 0.095;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, t0);
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.36);
      });
    },

    // Act 1: Bullet-time Slow Motion Bass Drop (time freezes!)
    slowMoEnter() {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.65);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.75);
      playNoiseBurst(0.55, 'lowpass', 380, 1.2, 0.16, 0);
    },

    // Act 2: Rising Spirit Bomb (Genki Dama) Crystalline Energy Gathering Hum
    spiritBombCharge() {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      [220, 330, 440].forEach((baseF, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const filt = ac.createBiquadFilter();
        osc.type = idx === 0 ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(baseF * 0.8, now);
        osc.frequency.exponentialRampToValueAtTime(baseF * 2.4, now + 1.45);
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(600, now);
        filt.frequency.exponentialRampToValueAtTime(3200, now + 1.45);
        filt.Q.value = 2.4;
        g.gain.setValueAtTime(0.002, now);
        g.gain.linearRampToValueAtTime(0.09 / (idx + 1), now + 1.15);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
        osc.connect(filt);
        filt.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 1.58);
      });
      // Sparkling inward Ki chimes
      for (let i = 0; i < 7; i++) {
        const d = i * 0.19;
        playModal([1200 + i * 260, 2400 + i * 340], [0.09, 0.06], [0.055, 0.03], d);
      }
    },

    // Act 3: Massive Wooden Playfield Crater Slam + Wood Cracking Impact!
    craterSlam() {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 0.42);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.50);
      // Heavy wood splinter crunch + energy shockwave
      playNoiseBurst(0.24, 'bandpass', 620, 1.4, 0.30, 0);
      playNoiseBurst(0.18, 'bandpass', 1550, 1.8, 0.22, 0.02);
      playModal([310, 740, 1480], [0.16, 0.11, 0.07], [0.18, 0.11, 0.06], 0);
    },

    // Act 4a: Iconic DBZ Kamehameha Crystalline Vibrato Charge ("KA-ME-HA-ME...!")
    kameChargeFinisher() {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const dur = 0.48;
      [680, 694, 1370].forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = idx === 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.85, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + dur);
        g.gain.setValueAtTime(0.002, now);
        g.gain.linearRampToValueAtTime(0.095 / (idx + 1), now + dur * 0.85);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.04);

        // Signature rapid 28Hz DBZ Ki shimmer tremolo
        const lfo = ac.createOscillator();
        const lfoG = ac.createGain();
        lfo.frequency.value = 28;
        lfoG.gain.value = 0.035 / (idx + 1);
        lfo.connect(lfoG);
        lfoG.connect(g.gain);
        lfo.start(now);
        lfo.stop(now + dur + 0.05);

        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });
    },

    // Act 4b: Full-Power 2.05-Second Sustained DBZ Kamehameha Roaring Plasma Cannon!!
    kameFinisherBeam(durationSec) {
      const ac = ensure();
      if (!ac || !whiteNoiseBuf) return;
      const now = ac.currentTime;
      const dur = durationSec || 2.05;

      // 1. Massive concussive blast ignition ("HAAAAAA!!!")
      const boom = ac.createOscillator();
      const boomG = ac.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(175, now);
      boom.frequency.exponentialRampToValueAtTime(34, now + 0.36);
      boomG.gain.setValueAtTime(0.42, now);
      boomG.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      boom.connect(boomG);
      boomG.connect(ac.destination);
      boom.start(now);
      boom.stop(now + 0.46);

      // 2. Sustained 2-second thunderous plasma cannon roar (mid + high turbulent noise with 20Hz flutter!)
      [
        { freq: 920, q: 0.75, peak: 0.30 },
        { freq: 2450, q: 1.15, peak: 0.18 },
      ].forEach((band) => {
        const src = ac.createBufferSource();
        src.buffer = whiteNoiseBuf;
        src.loop = true;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(band.freq * 1.25, now);
        bp.frequency.exponentialRampToValueAtTime(band.freq, now + 0.25);
        bp.Q.value = band.q;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(band.peak, now + 0.04);
        g.gain.setValueAtTime(band.peak * 0.90, now + dur - 0.28);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const lfo = ac.createOscillator();
        const lfoG = ac.createGain();
        lfo.frequency.value = 20;
        lfoG.gain.value = band.peak * 0.18;
        lfo.connect(lfoG);
        lfoG.connect(g.gain);
        lfo.start(now);
        lfo.stop(now + dur + 0.04);

        src.connect(bp);
        bp.connect(g);
        g.connect(ac.destination);
        src.start(now, Math.random() * 0.5);
        src.stop(now + dur + 0.04);
      });

      // 3. Sustained high-voltage DBZ energy beam core (steady fierce harmonics with 26Hz vibrato!)
      [110, 165, 221.5, 444].forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const filt = ac.createBiquadFilter();
        osc.type = idx < 2 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        filt.type = 'bandpass';
        filt.frequency.value = 780 + idx * 460;
        filt.Q.value = 2.2;
        const amp = 0.115 / (idx + 1);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.05);
        g.gain.setValueAtTime(amp * 0.92, now + dur - 0.28);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(filt);
        filt.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + dur + 0.04);
      });

      // 4. Crackling electric energy snaps throughout the 2-second beam blast!
      for (let i = 0; i < 8; i++) {
        const tS = now + 0.08 + i * ((dur - 0.35) / 8);
        const s = ac.createBufferSource();
        s.buffer = whiteNoiseBuf;
        const hp = ac.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3800 + Math.random() * 2000;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.14, tS);
        g.gain.exponentialRampToValueAtTime(0.0001, tS + 0.04);
        s.connect(hp);
        hp.connect(g);
        g.connect(ac.destination);
        s.start(tS, Math.random() * 0.7, 0.05);
      }
    },

    unlock: unlockAudio,
  };
});
