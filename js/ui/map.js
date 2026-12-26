// The street map under a route. Streets come from OpenFreeMap as the page needs them; the line itself never leaves the phone.
const HOST = 'https://tiles.openfreemap.org', TEXT = ['Noto Sans Regular'], BOLD = ['Noto Sans Bold'], SLANT = ['Noto Sans Italic'];
const z = (...s) => ['interpolate', ['exponential', 1.4], ['zoom'], ...s], cls = (...c) => ['match', ['get', 'class'], c, true, false], name = ['coalesce', ['get', 'name:en'], ['get', 'name']];
const road = (id, c, width, color, more) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', filter: cls(...c), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...more } });
const words = (id, layer, filter, size, color, more, font = TEXT) => ({ id, type: 'symbol', source: 'm', 'source-layer': layer, ...(filter && { filter }), layout: { 'text-field': name, 'text-font': font, 'text-size': size, 'text-max-width': 8, ...more }, paint: { 'text-color': color, 'text-halo-color': '#0F1916', 'text-halo-width': 1.6 } });
/** Ledger's own colours for the ground, water, green space, streets, paths and names. */
const STYLE = { version: 8, glyphs: `${HOST}/fonts/{fontstack}/{range}.pbf`, sources: { m: { type: 'vector', url: `${HOST}/planet` } }, layers: [
  { id: 'ground', type: 'background', paint: { 'background-color': '#16211D' } },
  { id: 'built', type: 'fill', source: 'm', 'source-layer': 'landuse', filter: cls('residential', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': '#1A2622' } },
  { id: 'green', type: 'fill', source: 'm', 'source-layer': 'landcover', filter: cls('grass', 'wood', 'farmland'), paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#1D3D2B', 'grass', '#1F3A2B', '#1A2B22'] } },
  { id: 'park', type: 'fill', source: 'm', 'source-layer': 'park', paint: { 'fill-color': '#234732', 'fill-opacity': .55 } },
  { id: 'pitch', type: 'fill', source: 'm', 'source-layer': 'landuse', filter: cls('pitch', 'track', 'stadium', 'playground'), paint: { 'fill-color': '#2A4A38' } },
  { id: 'water', type: 'fill', source: 'm', 'source-layer': 'water', paint: { 'fill-color': '#1B3A4B' } },
  { id: 'river', type: 'line', source: 'm', 'source-layer': 'waterway', paint: { 'line-color': '#1F4558', 'line-width': z(11, .6, 16, 4) } },
  { id: 'house', type: 'fill', source: 'm', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#22302B', 'fill-opacity': .8 } },
  road('path', ['path', 'track'], z(13, .8, 17, 2.6), '#6F8A7C', { 'line-dasharray': [2, 1.6] }),
  road('lane', ['service'], z(13, .5, 17, 5), '#2F3F39'), road('street', ['minor'], z(12, .6, 17, 11), '#364842'), road('mid', ['tertiary', 'secondary'], z(10, .8, 17, 14), '#41554D'), road('main', ['primary', 'trunk'], z(8, .9, 17, 17), '#4E655B'), road('fast', ['motorway'], z(7, 1, 17, 19), '#5D766A'),
  road('rail', ['rail', 'transit'], z(11, .6, 17, 2.4), '#4A5752', { 'line-dasharray': [4, 2] }) ],
};
const NAMES = [
  words('n-water', 'water_name', null, 12, '#86B5CC', {}, SLANT), words('n-river', 'waterway', null, 11, '#86B5CC', { 'symbol-placement': 'line' }, SLANT),
  { ...words('n-street', 'transportation_name', null, z(13, 10, 17, 13), '#A9BAB2', { 'symbol-placement': 'line' }), minzoom: 13 },
  { ...words('n-park', 'poi', ['all', cls('park', 'garden', 'golf', 'stadium', 'attraction'), ['<=', ['get', 'rank'], 25]], 11, '#8CC7A2', {}), minzoom: 13 },
  { ...words('n-station', 'poi', ['all', cls('railway'), ['<=', ['get', 'rank'], 25]], 11, '#B9C6C0', {}), minzoom: 13 },
  words('n-small', 'place', cls('suburb', 'village', 'hamlet', 'neighbourhood', 'quarter'), z(10, 10, 15, 14), '#C6D2CC', {}), words('n-town', 'place', cls('town', 'city'), z(6, 11, 14, 18), '#F2F1EA', {}, BOLD) ];
let lib; const load = () => lib ||= import('../vendor/maplibre.js').then(m => { m.setWorkerUrl(new URL('../vendor/maplibre-worker.js', import.meta.url).href); return m; }).catch(e => { lib = null; throw e; });
const RAD = Math.PI / 180, turn = ([lat, lon]) => { const c = Math.cos(lat * RAD) * 6371000 * RAD; return (x, y) => [lon + x / c, lat + y / (6371000 * RAD)]; };
/** Longitude and latitude of each stored point. */
export const places = t => { const f = turn(t.o), out = []; for (let i = 0; i < t.xy.length; i += 2) out.push(f(t.xy[i], t.xy[i + 1])); return out; };
const pin = (cls, text) => { const e = document.createElement('div'); e.className = 'mpin ' + cls; if (text) e.textContent = text; e.setAttribute('aria-hidden', 'true'); return e; };
/** A map that follows someone as they go. `line(points)` draws the way so far and `at(point)` moves the dot. */
export async function liveMap(el, here) {
  if (globalThis.claude) throw new Error('blocked'); if (navigator.onLine === false) throw new Error('offline');
  const M = await load(), map = new M.Map({ container: el, style: { ...STYLE, layers: [...STYLE.layers, ...NAMES] }, center: [here.lo, here.la], zoom: 15.6, attributionControl: false, interactive: false, fadeDuration: 0 }), dot = new M.Marker({ element: pin('here') }).setLngLat([here.lo, here.la]).addTo(map), shape = l => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: l } });
  await new Promise((ok, no) => { let good = false; const quit = setTimeout(() => no(new Error('slow')), 15000), fail = e => { if (!good) { clearTimeout(quit); no(e); } }; map.on('error', e => { if (e.sourceId === 'm' || /planet|tiles|fetch/i.test(e.error?.message || '')) fail(e.error); }); map.getCanvas().addEventListener('webglcontextlost', () => fail(new Error('gl')));
    map.on('style.load', () => { map.addSource('r', { type: 'geojson', data: shape([]) }); const layout = { 'line-cap': 'round', 'line-join': 'round' }; map.addLayer({ id: 'r0', type: 'line', source: 'r', layout, paint: { 'line-color': '#0B120F', 'line-width': 9 } }, 'n-water'); map.addLayer({ id: 'r1', type: 'line', source: 'r', layout, paint: { 'line-color': '#F4C02E', 'line-width': 5 } }, 'n-water'); });
    map.once('idle', () => { if (!map.isSourceLoaded('m')) return fail(new Error('none')); good = true; clearTimeout(quit); ok(); }); }).catch(e => { map.remove(); throw e; });
  return { line(pts) { const l = []; for (const p of pts) { if (p.b || !l.length) l.push([]); l.at(-1).push([p.lo, p.la]); } map.getSource('r').setData(shape(l.filter(s => s.length > 1))); }, at(p) { if (!p) return; dot.setLngLat([p.lo, p.la]); map.easeTo({ center: [p.lo, p.la], duration: 700 }); }, stop() { map.remove(); } };
}
/**
 * Draws the map in `el`. `free` lets it be moved and zoomed. `onPick(i)` gets the point on the route nearest a tap.
 * Resolves once the streets are on screen, and rejects if they cannot be had, so the caller can fall back to the bare shape.
 */
export async function drawMap(el, { track, colours, marks, free, onPick, label }) {
  if (globalThis.claude) throw new Error('blocked'); if (navigator.onLine === false) throw new Error('offline');
  const M = await load(), pts = places(track), box = pts.reduce((b, p) => b.extend(p), new M.LngLatBounds(pts[0], pts[0]));
  const map = new M.Map({ container: el, style: { ...STYLE, layers: [...STYLE.layers, ...NAMES] }, bounds: box, fitBoundsOptions: { padding: { top: 34, bottom: 34, left: 30, right: 30 }, maxZoom: 16.5 }, attributionControl: false, interactive: !!free, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 18.5, fadeDuration: 0 });
  map.touchZoomRotate?.disableRotation(); const canvas = map.getCanvas(); canvas.setAttribute('aria-label', label); canvas.setAttribute('role', 'img'); if (!free) canvas.tabIndex = -1;
  const stops = c => { const out = []; let last = -1; c.forEach((col, i) => { const p = i / (c.length - 1); if (p > last) { out.push(p, col); last = p; } }); return ['interpolate', ['linear'], ['line-progress'], ...out]; };
  // Progress along the line is measured on the ground, and the points are evenly spaced, so the two agree closely enough to colour by.
  const line = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } };
  const put = (e, at) => new M.Marker({ element: e }).setLngLat(at).addTo(map); let dot = null;
  await new Promise((ok, no) => { let good = false; const quit = setTimeout(() => no(new Error('slow')), 15000), fail = e => { if (!good) { clearTimeout(quit); no(e); } }; map.on('error', e => { if (e.sourceId === 'm' || /planet|tiles|fetch/i.test(e.error?.message || '')) fail(e.error); }); canvas.addEventListener('webglcontextlost', () => fail(new Error('gl')));
    map.on('style.load', () => { map.addSource('r', { type: 'geojson', lineMetrics: true, data: line }); const layout = { 'line-cap': 'round', 'line-join': 'round' }; map.addLayer({ id: 'r0', type: 'line', source: 'r', layout, paint: { 'line-color': '#0B120F', 'line-width': 9 } }, 'n-water'); map.addLayer({ id: 'r1', type: 'line', source: 'r', layout, paint: { 'line-width': 5, 'line-gradient': stops(colours) } }, 'n-water'); });
    map.once('idle', () => { if (!map.isSourceLoaded('m')) return fail(new Error('none')); good = true; clearTimeout(quit); ok(); }); }).catch(e => { map.remove(); throw e; });
  const last = pts.length - 1, spot = i => pts[Math.round(i)]; for (const m of marks) put(pin('km' + (m.best ? ' best' : ''), m.n), spot(m.i)); put(pin('end'), pts[last]); put(pin('start'), pts[0]);
  if (onPick) map.on('click', e => { let best = 0, d = Infinity; pts.forEach((p, i) => { const q = map.project(p), k = (q.x - e.point.x) ** 2 + (q.y - e.point.y) ** 2; if (k < d) { d = k; best = i; } }); if (d < 60 ** 2) onPick(best); });
  // The screen around it settles after the map starts, so keep the whole route in view until someone moves it.
  const fit = () => map.fitBounds(box, { padding: 34, maxZoom: 16.5, duration: 0 }); let moved = false; map.on('movestart', e => { if (e.originalEvent) moved = true; }); map.on('resize', () => { if (!moved) fit(); }); fit();
  if (free) map.addControl(new M.NavigationControl({ showCompass: false }), 'top-right');
  return { at(i) { if (i == null) { dot?.remove(); dot = null; } else if (dot) dot.setLngLat(pts[i]); else dot = put(pin('here'), pts[i]); }, paint(c) { map.setPaintProperty('r1', 'line-gradient', stops(c)); }, stop() { map.remove(); } };
}
