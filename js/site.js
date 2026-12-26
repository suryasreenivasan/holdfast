// What the Eiffel Tower, the Tower of Pisa and the Great Pyramid share: windows on far houses, and the parts of a place that are always the same.
import { THREE, U, material, clamp } from './kit.js';
import { mud } from './water.js';
import { Wreck, Puffs, ruin } from './pieces.js';
import { group } from './show.js';

/** Walls with rows of windows for whole towns. Colour comes from the geometry; `tall` and `wide` are the size of one window bay in metres. */
export const windows = (wide = 2.6, tall = 3.5, o = {}) => material({ skin: 'concrete', grain: 5, bump: .6, stain: .6, lit: true, tint: true, roughness: .85, ao: false, porous: .4, ...o, surf: `{ float a=abs(gn.x)>abs(gn.z)?vRp.z:vRp.x; vec2 q=vec2(a/${wide.toFixed(2)},vRp.y/${tall.toFixed(2)}),f=fwidth(q),c=abs(fract(q)-.5); float w=step(c.x,.22)*step(c.y,.32); w=mix(w,.26,smoothstep(.15,.5,max(f.x,f.y)))*step(abs(gn.y),.4)*(1.-vTint.a); vec3 pane=vec3(.055,.065,.075)*(.6+.8*h21(floor(q))); diffuseColor.rgb*=.86+.26*tex(vec2(a,vRp.y)*.03); diffuseColor.rgb=mix(diffuseColor.rgb,pane,w*.82); roughnessFactor=mix(roughnessFactor,.2,w); glow=vec3(1.,.60,.27)*lits(q,w,.45)*uLamp*.62*step(abs(gn.y),.5); }` });

/**
 * Everything a place needs besides its model.
 *  o.pieces, o.dress: the pieces that can come loose and the meshes that follow them; o.ground: below this height a piece has landed
 *  o.wave: settings of the water; o.ruin: speeds, depth at full strength and where to measure it; o.puff: size of the dust clouds, o.dust: its colour
 *  o.refresh(S, on), o.move(S, dt, t): what this place does itself
 */
export function site(world, o) {
  const { root, pieces, dress, off = new Set() } = o, ex = {}, wreck = new Wreck(pieces, o.id, o.ground ?? 3), dust = new Puffs(o.puff || 10, 150), flood = mud(o.wave); wreck.dress(...dress); root.add(dust.m, flood); const SPRAY = [1, .97, .9], tone = p => o.dust[p.g] || o.dust.all;
  wreck.onfree = p => { if (!o.quiet?.includes(p.g)) dust.add(...p.c, flood.visible && p.c[1] < 14 ? SPRAY : tone(p), 1, .6); };
  wreck.onland = (p, i, x, z) => { if (!o.quiet?.includes(p.g)) for (let q = 0; q < 2; q++) dust.add(x, (o.ground ?? 3) + 1, z, flood.visible ? SPRAY : tone(p), 1.7, 1.3); };
  const S = {
    id: o.id, wreck, flood, root, off, ex, subject: o.subject, place: o.place, home: o.home, homes: o.homes, reach: o.reach, views: o.views, anchors: o.anchors, scale: 1,
    harm: () => wreck.back ? 0 : wreck.share(), restore(quick) { if (quick) { wreck.reset(); world.heights(); world.shade(); } else wreck.restore(); },
    floor: (x, z) => (o.low?.(x, z) ?? 2) + (flood.visible ? flood.depth(z) * 1.3 : 0),
    give(id, ...list) { const g = ex[id] = group(...list); g.visible = false; root.add(g); return g; },
    show(id) { S.focus = id; for (const k in ex) ex[k].visible = k === id; const v = S.views[id]; S.cutGoal = v?.cut ? 1 : 0; flood.material.visible = !v?.cut; if (v?.cut) { U.uCutA.value.set(...v.cut[0]); U.uCutB.value.set(...v.cut[1]); } S.refresh(); },
    set(id, on) { if (on) off.delete(id); else off.add(id); if (wreck.loose) S.restore(true); S.refresh(); world.shade(); },
    enter() { U.tPc.value = wreck.tex; wreck.load(['wind', 'quake', 'water']).catch(e => console.warn('No breaking here:', e.message)); S.refresh(); },
    refresh() { o.refresh?.(S, id => !off.has(id)); },
    update(dt, t) { U.uCut.value = S.cutGoal || 0; if (S.kindWas !== world.kind) { S.kindWas = world.kind; S.refresh(); } o.move?.(S, dt, t); shatter(dt); },
    flowDef: () => o.flow?.(S) || null,
  };
  const shatter = ruin(S, world, wreck, flood, dust, { weak: p => o.weak?.(S, p) || 0, ...o.ruin }); return S;
}
/** Wind lines that bend around something `R` metres wide in the middle. */
export const around = (world, { R, high, from, speed = 30, open = 0, color = '#ffffff', width = .3, alpha = .5 }) => ({ seed: r => { const d = world.place.windDir, s = r(-1, 1) * R * 2.6; return { x: -d.x * from - d.z * s, y: r(2, high), z: -d.z * from + d.x * s }; }, life: 9, step: .1, width, alpha, color, flow: (p, v, t) => {
  const d = world.place.windDir, x = p.x * d.x + p.z * d.z, s = -p.x * d.z + p.z * d.x, W = (typeof R === 'number' ? R : R(p.y)) * (1 - open), r2 = Math.max(x * x + s * s, W * W * .7), k = clamp(W * W / r2) * (1 - open); let vx = speed * (1 - k * (x * x - s * s) / r2), vs = -speed * k * 2 * x * s / r2; if (Math.abs(s) < W && x > -W) vs += Math.sign(s || 1) * speed * .4; if (x > W) vs += Math.sin(x * .9 / R + t * 2 + p.y) * speed * .22; v.set(d.x * vx - d.z * vs, Math.sin(t + p.x * .05) * speed * .03, d.z * vx + d.x * vs); } });
