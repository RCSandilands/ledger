// What to say when Ledger could not be put on the watch, and reading an address someone typed.
const WORDS = {
  six: 'The code has six numbers. Check it on the watch.',
  wait: 'Ledger has not found the watch yet. Check it is showing the code, and that it is on the same wifi as this phone. Or type the address yourself.',
  where: 'Type the address, a colon and the port, as the watch shows them. For example, 192.168.1.20:40123.',
  code: 'The watch did not accept that code. Go back on the watch, tap Pair new device again and type the new one.',
  reach: 'The watch did not answer, though both are on the same wifi. Check Bluetooth is off on the watch, turn Wireless debugging off and on, then use the new code and address. If it still does not answer, your router may be keeping them apart. Try the hotspot way below.',
  apart: 'This phone and the watch are on different networks. Put both on the same wifi, and check it is not a guest one.',
  off: 'Your phone is not on wifi, so it cannot see the watch. It may say it is connected, but it is using mobile data. Turn on Aeroplane mode, then turn Wi-Fi on by itself, and try again. Turn Aeroplane mode off afterwards.',
  vpn: 'The watch did not answer, and a VPN is on. Some ad blockers and security apps count as one. Turn it off and try again.',
  pair: 'The watch does not know this phone yet. Pair them again, with a new code.',
  gone: 'The watch dropped off part of the way through. Put it on its charger, keep it awake, and send again. Nothing on it was changed.',
  unsure: 'The watch stopped answering while it was installing. Look for Ledger in its list of apps. If it is not there, restart the watch, turn Wireless debugging back on and send again.',
  watch: 'That is not a watch, so nothing was sent. Check the address.',
  room: 'The watch does not have enough space. Remove an app or some music from it, then send again.',
  sign: 'The Ledger on the watch came from somewhere else, so it cannot be updated. Remove it from the watch, then send again.',
  old: 'The watch already has a newer Ledger than this one.',
  fail: 'The watch would not install it. Restart the watch, turn Wireless debugging back on and try again.',
};
/** `step` is pair or send: the port to look at is different for each. */
export const sendWord = (why, step, mine) => why === 'apart' && mine === '' ? WORDS.off : why === 'port' ? step === 'pair' ? 'That is not the pairing port, or it has changed. Tap Pair new device again and use the port shown under the new code.' : 'That port has changed or is the pairing one. Use the number at the top of the main Wireless debugging page.' : WORDS[why] || WORDS.fail;
/** What was tried, in one line, so that a screenshot shows it. `r` is the phone's answer. */
export const sendTried = r => r?.host && ['reach', 'apart', 'vpn', 'port', 'fail'].includes(r.why) ? `Watch ${r.host}${r.port ? `:${r.port}` : ''}. ${r.mine ? `This phone ${r.mine}. ` : r.why === 'apart' ? 'This phone is not on wifi. ' : ''}${r.said || ''}`.trim() : '';
/** "192.168.1.20:40123", with a space or a colon. With only a port, the address already known is used. */
export function splitAt(t, host = '') {
  const s = String(t).trim(), m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3})\s*[:\s]\s*(\d{2,5})$/), q = !m && host && s.match(/^:?(\d{2,5})$/), port = +(m ? m[2] : q ? q[1] : 0);
  return port > 0 && port < 65536 && (q || m[1].split('.').every(x => +x < 256)) ? { host: m ? m[1] : host, port } : null;
}
/** How the watch app stands beside the one this phone carries, from what the watch last said. Gives '' where the watch has not said, as versions before 3.21 do not. */
// Before 1046 the watch turned an update away unless it was already allowed to install apps. From then on Android asks for that itself, with a way to its settings.
export function fitState(w) {
  const f = w?.fits || {}; if (!(f.v > 0) || !(w.new > 0)) return ''; if (f.v >= w.new) return 'new'; if (!f.can && f.v < 1046) return 'allow';
  return ['got', 'busy', 'tap', 'room', 'sign', 'no', 'fail'].includes(f.s) ? f.s : 'old';
}
/** How to let the watch take it. */
export const FIT_ALLOW = ['On the watch, open Settings, then Apps, then Ledger.', 'Scroll down and turn on Install unknown apps. It may be under Advanced or Special access. Tap the tick to agree.', 'Open Ledger on the watch, then come back to this page and press Update the watch.'];
export const FIT_WORDS = {
  new: 'The watch app is up to date.', old: 'There is a newer watch app. It goes across over Bluetooth, so the watch needs nothing turned on.', going: 'On its way to your watch. It can take ten minutes or more over Bluetooth. Keep the two near each other. You can carry on using your phone. If nothing has happened by then, open Ledger on the watch.',
  got: 'The watch has it and is putting it on. Ledger closes there for a moment.', busy: 'The watch is in the middle of something. Finish that, then open Ledger on the watch and it carries on.', tap: 'Look at your watch. Tap the Ledger update notification there, then tap Update. If it says unknown apps are not allowed, tap Settings, turn on Install unknown apps, then go back.',
  room: 'The watch does not have enough space. Remove an app or some music from it, then try again.', sign: 'The Ledger on the watch came from somewhere else, so it cannot be updated. Remove it from the watch, then send it again over wifi.', no: 'It was turned down on the watch. You can send it again.', fail: 'The watch could not put it on. Try again, or send it over wifi below.',
  allow: 'There is a newer watch app, but the watch needs your say-so first. You do this once.',
};
