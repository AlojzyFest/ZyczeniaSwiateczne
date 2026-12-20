(function (global) {
  "use strict";

  const XmasGame = (global.XmasGame = global.XmasGame || {});

  const NOTE_FREQ = {
    R: 0,
    G2: 98.0,
    A2: 110.0,
    C3: 130.81,
    D3: 146.83,
    E3: 164.81,
    F3: 174.61,
    G3: 196.0,
    A3: 220.0,
    B3: 246.94,
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    F4: 349.23,
    Fs4: 369.99,
    G4: 392.0,
    A4: 440.0,
    B4: 493.88,
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    F5: 698.46,
    Fs5: 739.99,
    G5: 783.99,
    Gs5: 830.61,
    A5: 880.0,
    B5: 987.77,
    C6: 1046.5,
    D6: 1174.66,
    E6: 1318.51,
    G6: 1567.98
  };

  // Jingle Bells — ciepła aranżacja pozytywkowo-harfowa
  const JINGLE_BELLS = [
    ["E5", "C3", 1, true], ["E5", "R", 1, false], ["E5", "G3", 2, true],
    ["E5", "C3", 1, true], ["E5", "R", 1, false], ["E5", "G3", 2, true],
    ["E5", "C3", 1, true], ["G5", "R", 1, false], ["C5", "E3", 1.5, true], ["D5", "R", 0.5, false],
    ["E5", "G3", 4, true],
    ["F5", "F3", 1, true], ["F5", "R", 1, false], ["F5", "F3", 1.5, true], ["F5", "R", 0.5, false],
    ["F5", "C3", 1, true], ["E5", "R", 1, false], ["E5", "C3", 1, true], ["E5", "R", 0.5, false], ["E5", "R", 0.5, false],
    ["E5", "D3", 1, true], ["D5", "R", 1, false], ["D5", "G3", 1, true], ["E5", "R", 1, false],
    ["D5", "G3", 2, true], ["G5", "G3", 2, true],

    ["E5", "C3", 1, true], ["E5", "R", 1, false], ["E5", "G3", 2, true],
    ["E5", "C3", 1, true], ["E5", "R", 1, false], ["E5", "G3", 2, true],
    ["E5", "C3", 1, true], ["G5", "R", 1, false], ["C5", "E3", 1.5, true], ["D5", "R", 0.5, false],
    ["E5", "G3", 4, true],
    ["F5", "F3", 1, true], ["F5", "R", 1, false], ["F5", "F3", 1.5, true], ["F5", "R", 0.5, false],
    ["F5", "C3", 1, true], ["E5", "R", 1, false], ["E5", "G3", 1, true], ["E5", "R", 0.5, false], ["E5", "R", 0.5, false],
    ["G5", "G3", 1, true], ["G5", "R", 1, false], ["F5", "G3", 1, true], ["D5", "R", 1, false],
    ["C5", "C3", 4, true]
  ];

  // We Wish You a Merry Christmas — magiczny finał celesta + harfa
  const MERRY_CHRISTMAS = [
    ["G4", "C3", 1, false],
    ["C5", "C3", 1, true], ["C5", "R", 0.5, false], ["D5", "R", 0.5, false], ["C5", "G3", 0.5, false], ["B4", "R", 0.5, false],
    ["A4", "F3", 1, true], ["A4", "R", 1, false], ["A4", "F3", 1, false],
    ["D5", "D3", 1, true], ["D5", "R", 0.5, false], ["E5", "R", 0.5, false], ["D5", "G3", 0.5, false], ["C5", "R", 0.5, false],
    ["B4", "G3", 1, true], ["G4", "R", 1, false], ["G4", "G3", 1, false],
    ["E5", "C3", 1, true], ["E5", "R", 0.5, false], ["F5", "R", 0.5, false], ["E5", "C3", 0.5, false], ["D5", "R", 0.5, false],
    ["C5", "A3", 1, true], ["A4", "R", 1, false], ["G4", "F3", 0.5, false], ["G4", "R", 0.5, false],
    ["A4", "D3", 1, true], ["D5", "G3", 1, false], ["B4", "G3", 1, false],
    ["C5", "C3", 2.5, true], ["R", "R", 0.5, false]
  ];

  let ctx = null;
  let masterGain = null;
  let muted = false;
  let activeTrack = null;
  let stepIndex = 0;
  let timerId = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.72;
    masterGain.connect(ctx.destination);
    noiseBuffer = createNoiseBuffer(ctx);
    return ctx;
  }

  function createNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.45);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function unlock() {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  // Ciepły dźwięk pozytywki / celesty (sinus + delikatne dzwoneczkowe harmoniczne)
  function playCelesta(freq, startOffset, duration, peakGain) {
    if (muted || !ctx || !masterGain || !freq) return;
    const now = ctx.currentTime + (startOffset || 0);
    const level = peakGain || 0.08;
    const ring = Math.max(0.28, duration);

    const partials = [
      { mult: 1.0, amp: 1.0, decay: ring },
      { mult: 2.0, amp: 0.28, decay: ring * 0.65 },
      { mult: 3.01, amp: 0.11, decay: ring * 0.4 }
    ];

    for (const part of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * part.mult, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level * part.amp, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + part.decay);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + part.decay + 0.03);
    }
  }

  // Miękki akompaniament harfy
  function playHarp(freq, startOffset, duration, peakGain) {
    if (muted || !ctx || !masterGain || !freq) return;
    const now = ctx.currentTime + (startOffset || 0);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.max(420, freq * 3.8), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.4), now + duration);

    const level = peakGain || 0.075;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.25, duration));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + Math.max(0.28, duration) + 0.03);
  }

  // Delikatny szelest dzwoneczków sań
  function playSleighBell(startOffset, peakGain) {
    if (muted || !ctx || !masterGain || !noiseBuffer) return;
    const now = ctx.currentTime + (startOffset || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(6200, now);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain || 0.018, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
    src.stop(now + 0.11);
  }

  function playNoiseBurst(startOffset, duration, filterFreq, peakGain, q) {
    if (muted || !ctx || !masterGain || !noiseBuffer) return;
    const now = ctx.currentTime + (startOffset || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq || 2200, now);
    filter.Q.value = q || 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain || 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  function clearMusicTimer() {
    if (timerId !== null) {
      global.clearTimeout(timerId);
      timerId = null;
    }
  }

  function scheduleNextBeat() {
    if (!activeTrack || muted || document.hidden) return;
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state === "suspended") {
      timerId = global.setTimeout(scheduleNextBeat, 260);
      return;
    }

    const isGame = activeTrack === "game";
    const pattern = isGame ? JINGLE_BELLS : MERRY_CHRISTMAS;
    const stepMsUnit = isGame ? 215 : 390;

    const entry = pattern[stepIndex % pattern.length];
    const leadNote = entry[0];
    const bassNote = entry[1];
    const beats = entry[2];
    const bell = entry[3];
    const durSec = (beats * stepMsUnit) / 1000;

    if (leadNote !== "R" && NOTE_FREQ[leadNote]) {
      playCelesta(NOTE_FREQ[leadNote], 0.01, Math.max(0.45, durSec * 1.45), isGame ? 0.062 : 0.068);
    }
    if (bassNote !== "R" && NOTE_FREQ[bassNote]) {
      playHarp(NOTE_FREQ[bassNote], 0.01, Math.max(0.55, durSec * 1.5), 0.062);
      // Delikatna kwinta dla pełni brzmienia
      playHarp(NOTE_FREQ[bassNote] * 1.5, 0.04, Math.max(0.45, durSec * 1.2), 0.025);
    }
    if (bell) {
      playSleighBell(0.01, isGame ? 0.016 : 0.012);
    }

    stepIndex = (stepIndex + 1) % pattern.length;
    timerId = global.setTimeout(scheduleNextBeat, beats * stepMsUnit);
  }

  function startTrack(trackName) {
    if (activeTrack === trackName && timerId !== null) return;
    activeTrack = trackName;
    stepIndex = 0;
    clearMusicTimer();
    if (!muted && !document.hidden) {
      scheduleNextBeat();
    }
  }

  function playGameMusic() {
    unlock();
    startTrack("game");
  }

  function playFinaleMusic() {
    unlock();
    startTrack("finale");
  }

  function stopMusic() {
    activeTrack = null;
    clearMusicTimer();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : 0.72, ctx.currentTime);
    }
    if (muted) {
      clearMusicTimer();
    } else {
      unlock();
      if (activeTrack && !document.hidden) {
        scheduleNextBeat();
      }
    }
    syncMuteButton();
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function syncMuteButton() {
    const btn = document.getElementById("mute-btn");
    const icon = document.getElementById("mute-icon");
    if (!btn || !icon) return;
    btn.classList.toggle("is-muted", muted);
    btn.setAttribute("aria-pressed", String(muted));
    icon.textContent = muted ? "🔇" : "🔊";
  }

  // --- Ciepłe, magiczne efekty dźwiękowe (SFX) ---

  function sfxCatch(type) {
    unlock();
    if (type === "health") {
      playCelesta(NOTE_FREQ.C5, 0, 0.42, 0.09);
      playCelesta(NOTE_FREQ.E5, 0.06, 0.48, 0.09);
      playCelesta(NOTE_FREQ.G5, 0.12, 0.56, 0.095);
    } else if (type === "luck") {
      playCelesta(NOTE_FREQ.D5, 0, 0.42, 0.09);
      playCelesta(NOTE_FREQ.Fs5, 0.06, 0.48, 0.09);
      playCelesta(NOTE_FREQ.A5, 0.12, 0.56, 0.095);
    } else {
      playCelesta(NOTE_FREQ.E5, 0, 0.42, 0.09);
      playCelesta(NOTE_FREQ.Gs5, 0.055, 0.48, 0.09);
      playCelesta(NOTE_FREQ.B5, 0.11, 0.52, 0.09);
      playCelesta(NOTE_FREQ.E6, 0.165, 0.65, 0.095);
    }
    playSleighBell(0.02, 0.022);
  }

  function sfxMeterFull() {
    unlock();
    playCelesta(NOTE_FREQ.C5, 0.0, 0.65, 0.095);
    playCelesta(NOTE_FREQ.E5, 0.07, 0.68, 0.095);
    playCelesta(NOTE_FREQ.G5, 0.14, 0.72, 0.095);
    playCelesta(NOTE_FREQ.C6, 0.21, 0.9, 0.11);
    playCelesta(NOTE_FREQ.E6, 0.29, 0.95, 0.09);
    playSleighBell(0.14, 0.032);
  }

  function sfxSnowball() {
    unlock();
    // Mroźny kryształowy szmer
    playCelesta(1760, 0, 0.36, 0.06);
    playCelesta(1318, 0.07, 0.38, 0.055);
    playNoiseBurst(0, 0.28, 3800, 0.05, 1.8);
  }

  function sfxCoal() {
    unlock();
    // Miękki żartobliwy stukot i sypnięcie popiołu
    playHarp(145, 0, 0.24, 0.11);
    playHarp(112, 0.07, 0.28, 0.1);
    playNoiseBurst(0.01, 0.22, 650, 0.06, 0.9);
  }

  function sfxJump() {
    unlock();
    // Harfowe glissando w górę
    const notes = [NOTE_FREQ.C5, NOTE_FREQ.D5, NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.A5, NOTE_FREQ.C6];
    notes.forEach((f, i) => {
      playCelesta(f, i * 0.045, 0.38, 0.055);
    });
  }

  function sfxHug() {
    unlock();
    // Ciepły akord świąteczny
    playHarp(NOTE_FREQ.C4, 0, 1.2, 0.085);
    playCelesta(NOTE_FREQ.C5, 0.02, 1.15, 0.09);
    playCelesta(NOTE_FREQ.E5, 0.07, 1.15, 0.085);
    playCelesta(NOTE_FREQ.G5, 0.12, 1.2, 0.085);
    playCelesta(NOTE_FREQ.C6, 0.19, 1.35, 0.095);
    playSleighBell(0.05, 0.03);
  }

  function sfxFirework() {
    if (muted || !ctx) return;
    playNoiseBurst(0, 0.28, 2900, 0.045, 1.5);
    playCelesta(1046 + Math.random() * 520, 0.02, 0.35, 0.032);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearMusicTimer();
      if (ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    } else if (!muted) {
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      if (activeTrack) {
        scheduleNextBeat();
      }
    }
  });

  XmasGame.Audio = {
    unlock,
    playGameMusic,
    playFinaleMusic,
    stopMusic,
    setMuted,
    toggleMute,
    isMuted,
    syncMuteButton,
    sfxCatch,
    sfxMeterFull,
    sfxSnowball,
    sfxCoal,
    sfxJump,
    sfxHug,
    sfxFirework
  };
})(window);
