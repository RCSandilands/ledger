// What to say when Ledger could not be put on the watch, and reading an address someone typed.
const WORDS = {
  six: 'The code has six numbers. Check it on the watch.',
  wait: 'Ledger has not found the watch yet. Check it is showing the code, and that it is on the same wifi as this phone. Or type the address yourself.',
  where: 'Type the address, a colon and the port, as the watch shows them. For example, 192.168.1.20:40123.',
  code: 'The watch did not accept that code. Go back on the watch, tap Pair new device again and type the new one.',
  reach: 'This phone could not reach the watch. Check both are on the same wifi, any VPN is off, and the watch is awake on its charger.',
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
export const sendWord = (why, step) => why === 'port' ? step === 'pair' ? 'That is not the pairing port, or it has changed. Tap Pair new device again and use the port shown under the new code.' : 'That port has changed or is the pairing one. Use the number at the top of the main Wireless debugging page.' : WORDS[why] || WORDS.fail;
/** "192.168.1.20:40123", with a space or a colon. With only a port, the address already known is used. */
export function splitAt(t, host = '') {
  const s = String(t).trim(), m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3})\s*[:\s]\s*(\d{2,5})$/), q = !m && host && s.match(/^:?(\d{2,5})$/), port = +(m ? m[2] : q ? q[1] : 0);
  return port > 0 && port < 65536 && (q || m[1].split('.').every(x => +x < 256)) ? { host: m ? m[1] : host, port } : null;
}
