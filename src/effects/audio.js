import { game } from '../core/state.js';
import { impact } from './feedback.js';

let ac,
  bus,
  noise,
  aud = true;
function unlock() {
  if (!aud || !globalThis.AudioContext) return;
  if (!ac) {
    ac = new AudioContext();
    bus = ac.createGain();
    bus.connect(ac.destination);
    noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.4), ac.sampleRate);
    let buf = noise.getChannelData(0),
      s = 57;
    for (let i = 0; i < buf.length; i++) {
      s = (s * 16807) % 2147483647;
      buf[i] = s / 1073741824 - 1;
    }
  }
  ac.resume().catch(() => {});
  bus.gain.value = 0.68;
}
function note(from, to, len, vol, type = 'sine', delay = 0) {
  if (game.preview || !aud || !ac) return;
  let t = ac.currentTime + delay,
    g = ac.createGain(),
    src,
    pitch;
  if (type === 'noise') {
    src = ac.createBufferSource();
    src.buffer = noise;
    let filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.82;
    src.connect(filter);
    filter.connect(g);
    pitch = filter.frequency;
  } else {
    src = ac.createOscillator();
    src.type = type;
    pitch = src.frequency;
    src.connect(g);
  }
  pitch.setValueAtTime(from, t);
  pitch.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(bus);
  src.start(t);
  src.stop(t + len + 0.01);
}
export const tones = [185, 490, 1100, 780, 126, 200, 330, 660, 110, 905, 155, 575];
function bounce(b) {
  if (b.kit) {
    const hz = tones[b.v - 13];
    note(hz * 1.4, hz, 0.11, 0.075, b.v === 23 ? 'square' : 'sine');
    return;
  }
  if (b.v === 12) {
    note(960, 680, 0.1, 0.065, 'triangle');
    return;
  }
  if (b.v === 11) {
    note(690, 710, 0.24, 0.08);
    note(1580, 1620, 0.12, 0.04);
    return;
  }
  if (b.v === 10) {
    note(110 + b.n * 28, 68, 0.15, 0.14, 'triangle');
    note(900, 160, 0.1, 0.14, 'noise');
    return;
  }
  if (b.v === 9) {
    note(400 + b.n * 70, 900 + b.n * 80, 0.14, 0.08);
    note(1900, 850, 0.1, 0.08, 'noise');
    return;
  }
  if (b.v === 8) {
    note(180, 67, 0.22, 0.16);
    return;
  }
  if (b.v === 7) {
    note(590, 880, 0.15, 0.07);
    return;
  }
  if (b.v === 6) {
    let f = 360 + b.n * 106;
    note(f, f * 1.7, 0.14, 0.09);
    note(2200, 460, 0.055, 0.08, 'noise');
    return;
  }
  if (b.v === 5) {
    note(880, 1300, 0.2, 0.065);
    note(1760, 1900, 0.13, 0.035);
    return;
  }
  if (b.v === 4) {
    note(370, 630, 0.14, 0.08);
    return;
  }
  if (b.v === 3) {
    note(320, 550, 0.18, 0.12);
    note(640, 780, 0.14, 0.045);
    return;
  }
  if (b.v === 2) {
    note(440, 660, 0.19, 0.07);
    return;
  }
  if (b.v) {
    note(230, 94, 0.17, 0.15, 'triangle');
    note(370, 170, 0.1, 0.045);
  } else {
    let f = 540 + Math.min(b.n, 8) * 90;
    note(f, f * 1.03, 0.17, 0.08);
    note(f * 2.4, f * 2.3, 0.1, 0.028);
  }
}
function drain(a) {
  if (!a.tick) {
    note(3900, 490, 0.13, 0.32, 'noise');
    note(300, 55, 0.28, 0.22, 'triangle');
    impact(4);
  } else impact(1.9);
  note(115, 49, 0.35, 0.25);
  note(91, 56, 0.25, 0.18, 'sine', 0.14);
  note(260, 780, 0.32, 0.085, 'triangle', 0.035);
  note(480, 1750, 0.3, 0.1, 'noise');
}
function toggleSound() {
  aud = !aud;
  if (aud) unlock();
  else if (bus) bus.gain.value = 0;
  return aud;
}

export { bounce, drain, note, toggleSound, unlock };
