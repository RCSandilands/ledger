// What Ledger feels and sounds like under the thumb: a short buzz and a soft tick. iPhones do not let web pages buzz, so they get the sound alone.
import { S } from '../lib/store.js';
let ac;
/** Phones only allow sound after a tap, so this is called from the tap that will need it later. */
export function armSound() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} }
/** notes: [hertz, starts at, lasts, loudness] in seconds. */
export function play(notes, type = 'sine') { if (!ac) return; for (const [f, at, len, v] of notes) { const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .012); g.gain.exponentialRampToValueAtTime(.0001, a + len); o.connect(g).connect(ac.destination); o.start(a); o.stop(a + len + .02); } }
const on = () => S.profile?.feel !== false, buzz = p => { if (on()) try { navigator.vibrate?.(p); } catch {} }, tick = l => { if (on() && S.profile?.sound) { armSound(); play(l); } };
export const feel = {
  tap: () => buzz(8),
  /** A set is done. */
  set: () => { buzz(16); tick([[620, 0, .09, .12], [930, .05, .16, .1]]); },
  /** An exercise, or something for the day, is complete. */
  done: () => { buzz([14, 50, 22]); tick([[660, 0, .14, .12], [880, .09, .16, .12], [1320, .18, .3, .1]]); },
  record: () => { buzz([20, 60, 20, 60, 60]); tick([[660, 0, .16, .14], [880, .1, .16, .14], [1100, .2, .18, .14], [1320, .3, .5, .13]]); },
};
/** Says something out loud, in place of whatever was being said. */
export const say = t => { if (S.profile?.voice === false) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; speechSynthesis.speak(u); } catch { /* This phone does not speak. */ } };
export const hush = () => { try { speechSynthesis.cancel(); } catch {} };
