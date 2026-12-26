// The page: loading, camera, weather bar, explanations and keeping the picture smooth.
import { V3, U, clamp, mix, smooth } from './kit.js';
import { World, LEVELS } from './world.js';
import { magnitude, REAL } from './quake.js';
import { PLACES, SOURCES, WEATHER, SIMPLE, DAMAGE, EXTRA, FILMS, NOTES } from './features.js';
const $ = id => document.getElementById(id), esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;
const ICON = { clear: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19"/>', wind: '<path d="M2 9h12a3 3 0 1 0-3-3M2 13h17a2.800 2.800 0 1 1-2.800 2.800M2 17h8a2.500 2.500 0 1 1-2.500 2.500"/>', rain: '<path d="M7 14a4.500 4.500 0 0 1 .3-9 5.500 5.500 0 0 1 10.400 1.500A3.800 3.800 0 0 1 17.500 14zM8 17.500l-1 3M12.500 17.500l-1 3M17 17.500l-1 3"/>', hurricane: '<circle cx="12" cy="12" r="3"/><path d="M12 5a7 7 0 0 1 7 7c0 4-3 8-9 9 2-1 3-2 3-2a7 7 0 0 1-8-7c0-4 3-8 9-9-2 1-2 2-2 2z"/>', storm: '<path d="M7 13a4.500 4.500 0 0 1 .3-9 5.500 5.500 0 0 1 10.400 1.500A3.800 3.800 0 0 1 17.500 13M13 10l-4 6h5l-3 6"/>', heat: '<path d="M10 14.500V5a2.500 2.500 0 0 1 5 0v9.500a4.500 4.500 0 1 1-5 0zM12.500 9v9M19 5h2M19 9h2M19 13h2"/>', snow: '<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 3.500l3 3 3-3M9 20.500l3-3 3 3M3 10.500l4-1-1-4M21 13.500l-4 1 1 4M21 10.500l-4-1 1-4M3 13.500l4 1-1 4"/>', fog: '<path d="M4 7h11M18 7h2M2 11h4M9 11h13M4 15h13M20 15h1M7 19h12"/>', quake: '<path d="M2 12h4l2-6 3.500 13L15 4l2.500 11 1.500-3h3"/>', tsunami: '<path d="M2 20c3-1 4-6 6-10 2-3.500 5.500-5.500 9-4.500 2.500.7 4 2.500 4 4.500-1.500-1.500-4-1.700-5.500-.2-1.800 1.800-1 5 1.500 6.200 1.500.8 3.500 1 5 .5M2 20h20"/>', flood: '<path d="M5 13V8.500L12 4l7 4.500V13M10 13V9.500h4V13M2 16.500c2-1.500 3 1 5 0s3-1 5 0 3 1 5 0 3-1 5 0M2 20.500c2-1.500 3 1 5 0s3-1 5 0 3 1 5 0 3-1 5 0"/>' };
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>', BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
let world, S, id, kind = 'clear', k = .55, focus = null, scenes = {}, busy = false, last = 0, shotMode = false;
const strength = { clear: .5, wind: .7, rain: .6, hurricane: .36, storm: .7, heat: .7, snow: .6, fog: .6, quake: .6, tsunami: .5, flood: .45 };

// ---------- camera: always circles one point ----------
const cam = { at: V3(), r: 10, a: 0, e: .3, min: 1, max: 100 }; let fly = null, home = null, bare = false;
const reel = { on: '', no: '', full: false, t: 0 }; // the film: which one is on, which one was sent away, whether it covers the picture, and a timer
const polar = (from, at) => { const d = V3(...from).sub(V3(...at)), r = d.length(); return { at: V3(...at), r, a: Math.atan2(d.x, d.z), e: Math.asin(d.y / r) }; };
const wide = () => { if (bare) return { a: innerWidth / innerHeight, h: 1.05 }; const w = innerWidth - (innerWidth > 760 ? 380 : 0), h = innerHeight - (innerWidth > 760 ? 150 : 118 + ($('card').offsetHeight || 0) + 108), a = w / Math.max(h, 120); return { a, h: innerHeight / Math.max(h, 120) }; };
const fit = v => { const f = wide(), want = v.fit || 1.35; return clamp(Math.max(f.h * .98, want / f.a * f.h * .86), .95, 3.4); };
function goTo(v, quick) { const q = polar(v.from, v.at); q.r *= fit(v) * (Object.values(S.views).includes(v) ? .82 : 1); if (v.at[1] > v.from[1]) q.e = Math.asin(clamp((v.from[1] - v.at[1]) / q.r, -1, 1)); home = { ...q, at: q.at.clone() }; cam.min = Math.min(S.reach[0], q.r * .45); cam.max = Math.max(S.reach[1], q.r * 1.4); if (quick || still.matches) { cam.at.copy(q.at); cam.r = q.r; cam.a = q.a; cam.e = q.e; fly = null; return; } let da = (q.a - cam.a) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; fly = { t: 0, from: { at: cam.at.clone(), r: cam.r, a: cam.a, e: cam.e }, to: { ...q, a: cam.a + da } }; }
function place(dt) {
  if (fly) { fly.t += dt / 1.9; const t = clamp(fly.t), s = t * t * t * (t * (6 * t - 15) + 10), { from: f, to: g } = fly; cam.at.lerpVectors(f.at, g.at, s); cam.r = Math.exp(mix(Math.log(f.r), Math.log(g.r), s)); cam.a = mix(f.a, g.a, s); cam.e = mix(f.e, g.e, s); if (t >= 1) fly = null; }
  cam.e = clamp(cam.e, -.55, 1.45); cam.r = clamp(cam.r, cam.min, cam.max); const c = world.cam.position, set = () => c.set(cam.at.x + Math.sin(cam.a) * Math.cos(cam.e) * cam.r, cam.at.y + Math.sin(cam.e) * cam.r, cam.at.z + Math.cos(cam.a) * Math.cos(cam.e) * cam.r); set(); const lo = S.floor ? S.floor(c.x, c.z) : .7; if (c.y < lo) { c.y = lo; if (!fly) cam.e = Math.asin(clamp((lo - cam.at.y) / cam.r, -1, 1)); } world.cam.lookAt(cam.at); if (!world.calm && world.quake > .004) { const g = world.ground, q = Math.min(cam.r * .034, 3.4) * (id === 'house' ? .8 : 1); c.x += clamp(g[0] * q, -cam.r * .02, cam.r * .02); c.y += clamp(g[1] * q, -cam.r * .012, cam.r * .012); c.z += clamp(g[2] * q, -cam.r * .02, cam.r * .02); } world.cam.updateMatrixWorld();
}
{ // dragging, pinching, scrolling and keys
  const v = $('view'), pts = new Map(); let gap = 0; const hold = () => { fly = null; if (reel.on) shut(true); }, turn = (dx, dy) => { hold(); cam.a -= dx * .0052; cam.e += dy * .0042; };
  v.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); v.setPointerCapture(e.pointerId); gap = 0; });
  v.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 1) turn(dx, dy); else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { cam.r *= gap / d; hold(); } gap = d; turn(dx * .5, dy * .5); } });
  for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, e => { pts.delete(e.pointerId); gap = 0; });
  v.addEventListener('wheel', e => { e.preventDefault(); hold(); cam.r *= Math.exp(clamp(e.deltaY, -120, 120) * .0012); }, { passive: false });
  v.addEventListener('keydown', e => { const s = 26, m = { ArrowLeft: () => turn(s, 0), ArrowRight: () => turn(-s, 0), ArrowUp: () => turn(0, s), ArrowDown: () => turn(0, -s), '+': () => { cam.r *= .88; hold(); }, '=': () => { cam.r *= .88; hold(); }, '-': () => { cam.r *= 1.14; hold(); }, Home: () => goTo(focus ? S.views[focus] : base()) }[e.key]; if (m) { m(); e.preventDefault(); } });
  addEventListener('keydown', e => { if ($('about').open) return; if (e.key === 'Escape') { if (bare) hide(false); else if (reel.on) shut(true); else if (focus) pick(null); } else if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey) hide(!bare); });
}

// ---------- words ----------
const mph = v => Math.round(v * 2.2369), say = t => { $('spoken').textContent = t; };
function reading() {
  const v = S.place.wind(kind, k), m = mph(v); switch (kind) {
    case 'wind': return id === 'burj' ? `${m} mph near the top${k > .55 ? ', with dust' : ''}` : `${m} mph wind`;
    case 'hurricane': { const c = m >= 157 ? 5 : m >= 130 ? 4 : m >= 111 ? 3 : m >= 96 ? 2 : m >= 74 ? 1 : 0; return `${m} mph, ${c ? 'Category ' + c : 'just below a hurricane'}`; }
    case 'rain': return ['Light', 'Steady', 'Heavy', 'Pouring'][Math.min(3, Math.floor(k * 4))]; case 'storm': return ['Distant storm', 'Storm', 'Violent storm'][Math.min(2, Math.floor(k * 3))];
    case 'heat': return ['Warm', 'Hot', 'Extreme heat'][Math.min(2, Math.floor(k * 3))]; case 'snow': return ['Light snow', 'Snow', 'Heavy snow'][Math.min(2, Math.floor(k * 3))]; case 'fog': return ['Mist', 'Fog', 'Thick fog'][Math.min(2, Math.floor(k * 3))]; case 'quake': { const M = Math.round(magnitude(k) * 10) / 10; return `Richter ${M.toFixed(1)}, ${M < 4 ? 'barely felt' : M < 5 ? 'light' : M < 6 ? 'moderate' : Math.abs(M - REAL) < .05 ? 'El Centro as recorded' : M < 7 ? 'strong' : M < 8 ? 'major' : M < 9.45 ? 'great' : 'Chile 1960, the largest'}`; }
    case 'tsunami': case 'flood': { const d = S.place.water(kind, k), ft = d * 3.281; return `${ft < 1 ? Math.round(ft * 12) + ' in' : Math.round(ft) + ' ft'} (${d < 10 ? d.toFixed(1) : Math.round(d)} m) ${kind === 'flood' ? 'of fast water' : id === 'bridge' ? 'wave' : 'deep'}`; } } return '';
}
const link = s => { const [t, who, url] = SOURCES[s]; return `<a href="${url}" target="_blank" rel="noopener" title="${esc(who)}">${esc(t)}</a>`; };
const ids = () => PLACES[id].weather[kind][2];
function draw(keep) {
  const P = PLACES[id], list = ids(), box = $('inside'); let h;
  if (focus) { const f = P.features[focus], cut = S.off.has(focus), i = list.indexOf(focus), nx = list[(i + 1) % list.length]; h = `<button class="back">${BACK}${esc(P.weather[kind][0])}</button><h2 tabindex="-1">${esc(f.name)}</h2>`; if (!cut || f.swap && !cut) h += `<p>${esc(f.also?.[kind] || f.text)}</p>`; else h += `<p class="wrong">${esc(f.offAlso?.[kind] || f.off[1])}</p>`;
    if (f.off) h += `<button class="test${cut ? ' on' : ''}">${cut ? esc(f.back || 'Put it back') : esc(f.off[0])}</button>`; h += `<p class="src">${f.src.length > 1 ? 'Sources' : 'Source'}${f.src.map(link).join('')}</p>`; if (nx && nx !== focus) h += `<div class="next"><button data-f="${nx}">Next: ${esc(P.features[nx].name)}</button></div>`; }
  else { const [t, x] = P.weather[kind]; h = `<h2>${esc(t)}</h2><p>${esc(x)}</p>${FILMS[id]?.[kind] ? '<button class="film"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l11-6.500z"/></svg>Watch the film</button>' : ''}<ol class="list">${list.map((f, i) => `<li><button data-f="${f}">${kind === 'clear' ? '' : `<span class="num">${i + 1}</span>`}${esc(P.features[f].name)}${CHEV}</button></li>`).join('')}</ol>${kind === 'clear' ? `<p class="where" style="margin:12px 0 0">${esc(P.dates)}</p>` : ''}`; }
  const had = box.contains(document.activeElement), top = box.scrollTop; box.innerHTML = h; box.scrollTop = keep ? top : 0; if (had) (keep ? box.querySelector('.test') : focus ? box.querySelector('h2') : box.querySelector(`[data-f="${draw.was}"]`) || box.querySelector('button'))?.focus({ preventScroll: true }); draw.was = focus; spots(); bar(); layout();
}
function bar() { document.querySelectorAll('#places button').forEach(b => b.setAttribute('aria-pressed', b.dataset.place === id)); document.querySelectorAll('#kinds button').forEach(b => { const on = b.dataset.kind === kind; b.setAttribute('aria-pressed', on); if (on && innerWidth <= 760) { const p = b.parentElement; p.scrollLeft = b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2; } }); $('k').value = Math.round(k * 100); const r = reading(); $('reading').textContent = r; $('k').setAttribute('aria-valuetext', r); $('power').classList.toggle('off', kind === 'clear'); if (kind === 'clear') $('reading').textContent = touch ? 'Drag to look around. Tap some weather to begin.' : 'Drag to look around. Choose some weather to begin.'; $('k').disabled = kind === 'clear'; const url = '#' + [id, kind, focus].filter(Boolean).join('/'); if (location.hash !== url) history.replaceState(null, '', url); }
function spots() { const box = $('spots'); box.innerHTML = focus || kind === 'clear' ? '' : ids().map((f, i) => `<button data-f="${f}" tabindex="-1" title="${esc(PLACES[id].features[f].name)}"><i>${i + 1}</i></button>`).join(''); }
const pv = V3(); function moveSpots() { const wrecked = S.harm?.() > .02 || !!reel.on || bare; $('spots').style.display = wrecked ? 'none' : ''; if (wrecked) return; const phone = innerWidth <= 760, right = phone ? innerWidth - 20 : $('card').getBoundingClientRect().left - 24, low = (phone ? $('card') : $('sky')).getBoundingClientRect().top - 24, high = phone ? 136 : 96, used = []; for (const b of $('spots').children) { const a = S.anchors[b.dataset.f]; pv.set(...a).project(world.cam); let x = (pv.x * .5 + .5) * innerWidth, y = (-pv.y * .5 + .5) * innerHeight; const ok = pv.z < 1 && x > 20 && x < right && y > high && y < low; b.style.visibility = ok ? '' : 'hidden'; if (!ok) continue; for (let n = 0; n < 8; n++) { const hit = used.find(([ux, uy]) => Math.hypot(x - ux, y - uy) < 36); if (!hit) break; const s = x < hit[0] ? -1 : 1; x = hit[0] + s * (n < 4 ? 26 : 38); y = hit[1] + (n % 2 ? 27 : -27); } used.push([x, y]); b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } }
const SCALE = () => `<b>${Math.abs(magnitude(k) - REAL) < .05 ? 'This is the real recording' : 'A real recording, scaled'}.</b> The ground moves as it did at El Centro, California, in 1940 (magnitude 6.9)${Math.abs(magnitude(k) - REAL) < .05 ? '' : ', made ' + (magnitude(k) > REAL ? 'stronger' : 'weaker') + ' to match'}. Shaking also depends on distance and soil.`;
function chip() {
  mend(); let t = reel.on ? `<b>Rendered in Blender.</b> ${esc(FILMS[id][kind][1])} An example, not a prediction.` : reel.sorry ? reel.sorry : S.harm?.() > .015 && !S.wreck?.back ? DAMAGE[id][S.hurtBy] || '' : ''; const v = world.now.wind; if (t) ; else if (kind === 'quake') t = SCALE() + (NOTES[id]?.(kind, v, S) || ''); else if (id === 'bridge') { if (kind === 'heat' || kind === 'snow') t = `<b>${kind === 'heat' ? 'The deck sinks' : 'The deck rises'}.</b> Not to scale. The real range from highest to lowest is up to about 16 ft (5 m), with traffic.`; else if (v > 14) { const m = S.real(S.place.wind(kind, k)); t = `<b>Pushed sideways about ${(m * 3.281).toFixed(0)} ft (${m.toFixed(1)} m).</b> That is our estimate. It is drawn ${S.scale} times larger.`; } }
  else if (id === 'burj') { if (v > 14 && !S.cutGoal) t = '<b>The sway is drawn much larger than life.</b> We found no reliable figure for the real distance. Its natural rhythm is about 11 seconds.'; }
  else if (NOTES[id]) t = NOTES[id](kind, v, S) || '';
  else { if (kind === 'hurricane' && S.off.has('anchor')) t = '<b>An example, not a prediction.</b> The movement is made easy to see.'; }
  const c = $('chip'); if (c.dataset.t !== t) { c.dataset.t = t; c.innerHTML = t; c.hidden = !t; }
}

// ---------- the films made in Blender ----------
// When the slider reaches the strength a film shows, the film takes the place of the live picture. Dragging, or Back to 3D, brings the live picture back.
// For someone who has asked for less motion, a picture from the film waits for Play. After that one press, films start by themselves.
const vid = $('reel').firstElementChild, IC = { pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5.500v13l11-6.500z"/>', again: '<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5"/>' };
const due = () => { const f = FILMS[id]?.[kind]; return !!f && !focus && !busy && !navigator.connection?.saveData && k >= f[2]; };
function cue() { clearTimeout(reel.t); if (!due()) { reel.no = ''; if (reel.on) shut(); return; } const key = id + kind; if (reel.on !== key && reel.no !== key) reel.t = setTimeout(() => { if (due() && !shotMode) roll(); }, 450); }
function roll(asked = false) { const [file, about] = FILMS[id][kind]; reel.on = id + kind; reel.asked = asked; reel.sorry = ''; vid.src = `film/${file}.mp4`; vid.setAttribute('aria-label', about); vid.muted = true; if (asked) reel.yes = true;
  if (still.matches && !reel.yes) { const key = reel.on, im = new Image(); im.onload = () => { if (reel.on === key) { vid.poster = im.src; playing(); shown(); } }; im.src = `film/${file}.jpg`; return; }
  vid.removeAttribute('poster'); vid.play().catch(e => { if (e.name === 'NotAllowedError' && reel.on) shown(); }); }
function shown() { if (!reel.on || $('reel').classList.contains('on')) return; $('reel').classList.add('on'); reel.t2 = setTimeout(() => { reel.full = !!reel.on; }, 700); say(`${FILMS[id][kind][1]} Film without sound.`); }
function shut(sent) { clearTimeout(reel.t); clearTimeout(reel.t2); if (sent) reel.no = reel.on; reel.on = ''; reel.full = false; $('reel').classList.remove('on'); vid.pause(); reel.t2 = setTimeout(() => { if (!reel.on) { vid.removeAttribute('src'); vid.load(); } }, 650); }
function playing() { const [i, t] = vid.ended ? ['again', 'Play again'] : vid.paused ? ['play', 'Play'] : ['pause', 'Pause'], h = `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[i]}</svg>${t}`; if (playing.was !== h) $('play').innerHTML = playing.was = h; }

// ---------- only the picture ----------
function hide(on) { if (on === bare) return; bare = on; document.body.classList.toggle('bare', on); tools(); awake(); layout(true); const b = $(on ? 'unhide' : 'hide'); b.focus({ preventScroll: true }); say(on ? 'Panels hidden. Press H to bring them back.' : 'Panels shown.'); }
function awake() { document.body.classList.remove('idle'); clearTimeout(awake.t); if (bare) awake.t = setTimeout(() => document.body.classList.add('idle'), 2600); }
function tools(harm = S?.harm?.() > .004) { const film = $('reel').classList.contains('on') && !!reel.on; for (const [n, on] of [['play', film], ['live', film], ['again', bare && harm && !film], ['unhide', bare]]) { const b = $(n); if (b.hidden === on) b.hidden = !on; } }
/** Put everything back and let the same weather start again. */
function again() { S.restore(true); if (S.flood) { S.flood.visible = false; S.flood.userData.lev = 0; } world.shook = 0; awake(); }

// ---------- putting it all back ----------
function mend() { const b = $('mend'), harm = !busy && S.harm?.() > .004, hurt = harm && !reel.on; tools(harm); if (b.hidden === hurt) b.hidden = !hurt; }
function restore() { if (reel.on) shut(); if (focus) pick(null, true); S.restore(); setKind('clear'); draw(); goTo(S.home); $('view').focus({ preventScroll: true }); say(`${PLACES[id].name}: everything is back in place.`); }

// ---------- actions ----------
const windy = () => (kind === 'wind' || kind === 'hurricane') && (!focus || ['roof', 'sway'].includes(focus));
function flow() { const on = windy(), key = on ? id + focus + [...S.off] : ''; if (flow.key === key) return; flow.key = key; world.flow.start(on ? S.flowDef() : null); }
/** Where the camera stands when nothing is picked: some weather is best seen from closer by. */
const base = () => S.homes?.[kind] || S.home;
function setKind(n, v) { const was = base(); kind = n; k = v ?? strength[n]; world.setWeather(kind, k); S.refresh(); if (focus && !ids().includes(focus)) pick(null, true); else if (!focus && base() !== was) goTo(base()); flow(); cue(); }
function pick(f, silent) {
  if (f && kind === 'clear') { const b = PLACES[id].features[f].best; kind = b; k = strength[b]; world.setWeather(kind, k); }
  if (focus && S.off.has(focus)) S.set(focus, true);                                       // leaving a feature puts its protection back
  focus = f; world.close = !!f && f !== 'horn'; S.show(f); const v = f ? S.views[f] : base(); goTo(v); world.focus(f && v.box ? v.at : undefined, v.box); if (f) document.body.classList.remove('folded'); flow(); if (!silent) { draw(); const F = f && PLACES[id].features[f]; if (F) say(`${F.name}. ${F.also?.[kind] || F.text}`); } cue();
}
function toggle() { const f = PLACES[id].features[focus]; if (!f?.off) return; const on = S.off.has(focus); S.set(focus, on); flow(); draw(true); say(on ? 'Put back.' : `${f.off[0]}. ${f.offAlso?.[kind] || f.off[1]}`); }
const pause = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); }), NAMES = { house: 'Framing the house', bridge: 'Spinning the cables', burj: 'Stacking the tower', eiffel: 'Riveting the iron', pisa: 'Setting the columns', pyramid: 'Laying the blocks' };
async function open(n, first) {
  if (busy || (n === id && !first)) return; if (reel.on) shut(); busy = true; const fresh = !scenes[n]; if (!first && fresh) document.body.classList.add('busy');
  try {
    if (fresh) { loading.step(NAMES[n], .35); await pause(); const m = await import(`./${n}.js`); await pause(); scenes[n] = m.default(world); }
    if (S) { if (focus && S.off.has(focus)) S.set(focus, true); S.show(null); S.leave?.(); world.scene.remove(S.root); U.uSway.value.set(0, 0, 0, 0); U.uSway2.value.set(0, 0, 0, 0); U.uCut.value = 0; U.uGlowPart.value = 0; }
    focus = null; world.close = false; S = scenes[n]; id = n; world.scene.add(S.root); world.setPlace(S.place); world.flood = S.flood; world.setWeather(kind, k); S.enter(); S.show(null); world.weather(.016); S.update(.016, world.t);
    if (fresh) { loading.step('Mixing light and weather', .6); await pause(); const all = []; world.scene.traverse(o => { if (!o.visible) { all.push(o); o.visible = true; } }); world.r.setRenderTarget(world.lens.main); const c = world.r.compileAsync(world.scene, world.cam); world.r.setRenderTarget(null); all.forEach(o => { o.visible = false; }); await c; await world.lens.prepare(); loading.step('Almost there', .92); await pause(); }
    world.heights(); world.shade(); goTo(S.home, true); flow.key = null; flow(); draw(); place(0); world.render(); last = 0; loading.done(); say(`${PLACES[id].full}. ${PLACES[id].weather[kind][0]}.`);
  } catch (e) { console.error(e); loading.fail(/import|fetch|module/i.test(String(e)) ? 'Part of the page did not load. Check your connection, then try again.' : 'Something went wrong while drawing. Try again, or try another browser.'); } finally { busy = false; }
}
const aim = [0, 0]; function centre(x, y, now) { aim[0] = x; aim[1] = y; if (now || shotMode || still.matches) world.frame(x, y); }
function layout(soft) { if (!world || !S) return; if (bare) return centre(0, 0, soft !== true); const phone = innerWidth <= 760, c = $('card').getBoundingClientRect(), s = $('sky').getBoundingClientRect(), top = phone ? 112 : 62, right = phone ? 0 : innerWidth - c.left, low = innerHeight - (phone ? c.top : s.top); centre(right / 2, (low - top) / 2, soft !== true); }

// ---------- keeping it smooth ----------
/** Which quality level this computer can keep up with. Every 40 pictures the time between two of them is looked at (the average, without
 *  the slowest four, so that one hitch while something new is prepared does not count):
 *  over 19 ms (under 53 a second) goes one level down, over 34 ms two; under 17.6 ms for a while tries one level up, and a level that was too slow
 *  before is only tried again after a much longer wait. If two steps down did not help, the screen or a battery saver sets the pace, not the drawing:
 *  then the level goes back up and that pace becomes the goal. */
const pace = { list: [], log: [], wait: 0, best: 0, goal: 16.7, from: null };
function adapt(ms) {
  if (shotMode || document.hidden || ms > 400) return; pace.list.push(ms); if (pace.list.length < 40) return;
  const a = pace.list.sort((x, y) => x - y).slice(0, 36).reduce((x, y) => x + y) / 36, L = world.level, go = l => { world.setLevel(l); layout(); pace.wait = 0; }; pace.list.length = 0; if (pace.log.push([L, +a.toFixed(1)]) > 60) pace.log.shift(); if (pace.skip) { pace.skip = false; return; }
  if (a > pace.goal * 1.14 && L < LEVELS.length - 1) {
    if (pace.from && L >= pace.from.level + 2 && a > pace.from.ms * .94) { pace.goal = a; pace.best = 0; const l = pace.from.level; pace.from = null; return go(l); }
    pace.from ??= { level: L, ms: a }; pace.best = L + 1; pace.skip = true; go(L + (a > pace.goal * 2 ? 2 : 1));
  } else { if (a < pace.goal * 1.14) pace.from = null; if (a < pace.goal * 1.055 && L > 1 && ++pace.wait > (L > pace.best ? 6 : 40)) { pace.skip = true; go(L - 1); } }
}
function step(dt) { world.shakeIt(dt); place(dt); world.update(dt); S.update(dt, world.t); world.flow.hide = S.harm?.() || 0; }
function frame(now) { requestAnimationFrame(frame); if (!S || busy || shotMode) return; const ms = last ? now - last : 16; last = now; if (!reel.full) adapt(ms); step(Math.min(ms, 60) / 1000); if (Math.abs(world.ox - aim[0]) + Math.abs(world.oy - aim[1]) > .5) world.frame(world.ox + (aim[0] - world.ox) * Math.min(1, ms * .007), world.oy + (aim[1] - world.oy) * Math.min(1, ms * .007)); if (!reel.full) world.render(); if (!focus) moveSpots(); chip(); }
function sized() { if (!world) return; world.resize(); layout(); if (S && home) { const v = focus ? S.views[focus] : base(); goTo(v, true); if (shotMode) { place(0); moveSpots(); world.render(); } } } // changing the size wipes the picture, so a held one has to be drawn again

async function start() {
  loading.step('Checking the sky', .12); await pause(); try { world = new World($('view')); } catch (e) { loading.fail('This page draws in 3D, and WebGL 2 couldn’t start. Turn on hardware acceleration in your browser, or try another one.'); return; }
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); loading.fail('The graphics stopped, often because the device ran short of memory. Try again.'); });
  world.setLevel(touch || innerWidth < 760 ? 4 : 3); world.calm = still.matches; still.addEventListener('change', () => { world.calm = still.matches; });
  $('kinds').innerHTML = WEATHER.map(([n, t]) => `<button data-kind="${n}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>${t}</button>`).join('');
  $('kinds').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || busy) return; setKind(b.dataset.kind); draw(); say(`${PLACES[id].weather[kind][0]}. ${PLACES[id].weather[kind][1]}`); });
  $('k').addEventListener('input', e => { k = e.target.value / 100; strength[kind] = k; world.k = k; bar(); cue(); });
  $('places').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(b.dataset.place); });
  $('inside').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.f) pick(b.dataset.f); else if (b.className === 'film') roll(true); else if (b.className === 'back') pick(null); else toggle(); });
  $('spots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick(b.dataset.f); $('inside').querySelector('h2')?.focus({ preventScroll: true }); } });
  $('mend').addEventListener('click', restore);
  $('hide').addEventListener('click', () => hide(true)); $('unhide').addEventListener('click', () => hide(false)); $('again').addEventListener('click', again); $('live').addEventListener('click', () => { shut(true); $('view').focus({ preventScroll: true }); });
  $('play').addEventListener('click', () => { if (vid.paused) { reel.yes = reel.asked = true; if (vid.ended) vid.currentTime = 0; vid.play().catch(() => {}); } else vid.pause(); }); for (const n of ['play', 'pause', 'ended']) vid.addEventListener(n, playing);
  vid.addEventListener('playing', shown); vid.addEventListener('error', () => { if (reel.on && vid.getAttribute('src')) { const asked = reel.asked; shut(true); if (asked) { reel.sorry = '<b>The film did not load.</b> Check your connection, then try again.'; setTimeout(() => { reel.sorry = ''; }, 7000); } } });
  for (const n of ['pointermove', 'pointerdown', 'keydown']) addEventListener(n, awake, { passive: true });
  $('fold').addEventListener('click', () => { const f = document.body.classList.toggle('folded'); $('fold').setAttribute('aria-expanded', !f); $('fold').firstElementChild.textContent = f ? 'Show explanation' : 'Hide'; layout(); });
  $('about-body').innerHTML = `<h3>What is simplified</h3><ul>${SIMPLE.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` + Object.values(PLACES).map(P => { const used = [...new Set(Object.values(P.features).flatMap(f => f.src))]; const extra = EXTRA[Object.keys(PLACES).find(q => PLACES[q] === P)]; return `<h3>${esc(P.full)}</h3><ul>${[...new Set([...used, ...extra])].map(s => `<li>${link(s)}. ${esc(SOURCES[s][1])}.</li>`).join('')}</ul>`; }).join('') + '<h3>Made with</h3><p>three.js (MIT licence). Everything else, including the models, the weather and the textures, is drawn by this page’s own code. The way things break was worked out with the physics in Blender, which is also free and open.</p>';
  $('about-open').addEventListener('click', () => $('about').showModal()); $('about').addEventListener('click', e => { if (e.target === $('about')) $('about').close(); });
  addEventListener('resize', sized); document.addEventListener('visibilitychange', () => { last = 0; });
  const [p, w, f] = location.hash.slice(1).split('/'); if (WEATHER.some(q => q[0] === w)) { kind = w; k = strength[w]; }
  await open(PLACES[p] ? p : 'bridge', true); if (S && PLACES[id].features[f]) { if (!ids().includes(f)) setKind(PLACES[id].features[f].best); pick(f); goTo(S.views[f], true); }
  requestAnimationFrame(frame); document.body.dataset.ready = 1;
}
window.holdfast = { get world() { return world; }, pace, get S() { return S; }, levels: LEVELS.length - 1, adapt, cam, open, pick, setKind: (n, v) => { setKind(n, v); draw(); }, toggle, restore, hide, state: () => ({ id, kind, k, focus, level: world.level, bare, film: reel.on }),
  /** For the checks: let `sec` seconds pass at once, then draw one frame and keep still. */
  hold(sec, dt = .1) { shotMode = world.held = true; const b = world.sky.bake; world.sky.bake = () => {}; for (let t = 0; t < sec; t += dt) step(dt); world.sky.bake = b; world.sky.bake(world.scene); place(9); step(.01); moveSpots(); chip(); world.render(); }, free() { shotMode = world.held = false; last = 0; } };
start();
