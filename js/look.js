// Runs before anything is drawn, so the app never opens in the wrong colours for a moment. The log itself takes longer to load.
(() => {
  const root = document.documentElement, N = globalThis.LedgerNative, light = matchMedia('(prefers-color-scheme: light)'), BG = { light: '#F4F3EC', black: '#000000', dark: '#101A17' };
  let now = {}; try { now = JSON.parse(localStorage.getItem('ledger-look')) || {}; } catch {}
  const phone = () => (N?.night ? !N.night() : light.matches) ? 'light' : 'dark';
  const show = () => { const m = now.mode === 'auto' ? phone() : BG[now.mode] ? now.mode : 'dark'; root.dataset.mode = m; root.dataset.text = now.text || 'normal'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', BG[m]); try { N?.look?.(BG[m], m === 'light'); } catch {} };
  light.addEventListener?.('change', show); addEventListener('ledgernight', show); show();
  /** Called whenever the profile changes. */
  globalThis.ledgerLook = p => { const n = { mode: p?.mode || 'dark', text: p?.text || 'normal' }; if (n.mode === now.mode && n.text === now.text) return; now = n; try { localStorage.setItem('ledger-look', JSON.stringify(n)); } catch {} show(); };
})();
