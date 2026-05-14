"use strict";

let audioCtx = null;
let audioMuted = false;

// ── Audio context ──
function unlockAudio() {
  if (!audioCtx) {
    var AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) {
      return;
    }
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(function () {});
  }
}

// ── Sound playback ──
function playTone(startFrequency, duration, type, volume, endFrequency) {
  if (!audioCtx || audioMuted) {
    return;
  }
  if (endFrequency === undefined) { endFrequency = startFrequency; }

  var now = audioCtx.currentTime;
  var oscillator = audioCtx.createOscillator();
  var gain = audioCtx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(startFrequency, now);
  oscillator.frequency.linearRampToValueAtTime(endFrequency, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playJingle(notes, stepDuration, type, volume) {
  if (!audioCtx || audioMuted) {
    return;
  }

  var now = audioCtx.currentTime;
  notes.forEach(function (frequency, index) {
    var oscillator = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    var startTime = now + index * stepDuration;
    var endTime = startTime + stepDuration * 0.9;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start(startTime);
    oscillator.stop(endTime + 0.02);
  });
}

function toggleMute() {
  audioMuted = !audioMuted;
}

function isAudioMuted() {
  return audioMuted;
}
