"""python dev/test_page.py [parts] : checks the page in a headless browser. Each part takes under a minute; name one or more, or none for all.
Parts: start, words, sizes, keys, calm, a place (house, bridge, burj, eiffel, pisa, pyramid), seen-, hurt- or films- with a place."""
import sys, time
from edge import Page
bad = 0
PLACES = ("house", "bridge", "burj", "eiffel", "pisa", "pyramid")
def ok(name, good, what=""):
    global bad; bad += not good; print(("ok    " if good else "FAIL  ") + name + (f"  ({what})" if what and not good else ""), flush=True)
READY = "document.body.dataset.ready"; WAIT = "document.getElementById('wait-text').textContent"
def quiet(p, where): e = [l for l in p.logs if l.startswith("error") or "THREE" in l or "Shader" in l]; ok(f"{where}: no errors in the console", not e, e[:3])
def start():
    with Page("index.html", size=(900, 600), flags=["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"], limit=30) as p:
        p.wait("document.body.className==='failed'", 15); time.sleep(1.5); ok("without WebGL the page says so, and keeps saying it", "WebGL" in p.js(WAIT), p.js(WAIT)); ok("and offers to try again", not p.js("document.getElementById('wait-retry').hidden"))
    with Page("LICENSE", size=(900, 600), limit=45) as p:
        p.cmd("Network.enable"); p.cmd("Network.setBlockedURLs", urls=["*js/bridge.js*"]); p.cmd("Page.navigate", url=p.url.replace("LICENSE", "index.html"))
        t = time.time(); seen = ""
        while time.time() - t < 6 and not seen: seen = p.js("document.querySelector('#wait-text')&&document.body.className==='loading'&&getComputedStyle(document.getElementById('wait')).display==='flex'?document.getElementById('wait-text').textContent:''") or ""
        ok("a loading message shows from the start", bool(seen), seen)
        while time.time() - t < 30 and not p.js("document.body.className==='failed'"): time.sleep(.3)
        ok("a missing file gives a clear message", "did not load" in p.js(WAIT), p.js(WAIT))
def words():
    with Page("index.html", limit=58) as p:
        p.wait(READY, 45); ok("opens on the bridge in clear weather", p.js("(s=>s.id==='bridge'&&s.kind==='clear')(holdfast.state())"))
        p.js("document.getElementById('about-open').click()"); ok("sources open", p.js("document.getElementById('about').open")); n = p.js("[...document.querySelectorAll('#about-body a')].filter(a=>a.href.startsWith('https://')&&a.textContent.length>8).length"); ok("with working-looking links", n >= 35, n); p.js("document.getElementById('about').close()")
        p.js("document.querySelector('[data-kind=hurricane]').click()"); r = p.js("(()=>{const k=document.getElementById('k'),o=[];for(const v of [0,15,40,60,80,100]){k.value=v;k.dispatchEvent(new Event('input'));o.push(document.getElementById('reading').textContent)}return o})()")
        def cat(m): return 5 if m >= 157 else 4 if m >= 130 else 3 if m >= 111 else 2 if m >= 96 else 1 if m >= 74 else 0
        ok("hurricane categories match the official scale", all(("Category %d" % cat(int(t.split()[0])) in t) or (cat(int(t.split()[0])) == 0 and "below" in t) for t in r), r); ok("the slider goes from weak to strong", int(r[-1].split()[0]) >= 157 and int(r[0].split()[0]) < 80, r)
        p.js("holdfast.S.restore(true);holdfast.setKind('hurricane',.2);holdfast.hold(8)"); c = p.js("document.getElementById('chip').textContent"); ok("exaggerated movement is labelled with the real figure", "estimate" in c and "6 times larger" in c, c); ok("and never beyond the published limit of 27.7 ft", p.js("holdfast.S.real(90)") <= 8.45)
        p.js("document.querySelector('[data-kind=quake]').click()"); q = p.js("(()=>{const k=document.getElementById('k'),o=[];for(const v of [0,60,77,100]){k.value=v;k.dispatchEvent(new Event('input'));o.push(document.getElementById('reading').textContent)}return o})()"); ok("the earthquake is on the Richter scale, up to the largest ever measured", all("Richter" in t for t in q) and "Richter 3" in q[0] and "Richter 9.5" in q[-1] and "El Centro" in q[1], q)
        g = p.js("(async()=>{const w=holdfast.world,{ground,size}=await import('/js/quake.js');holdfast.setKind('quake',.6);holdfast.hold(4);const s=size(6.9),r=ground(w.shook);return [s,...w.ground.map((v,i)=>Math.abs(v-r[i]*s))]})()"); ok("at 6.9 the ground moves exactly as recorded at El Centro", abs(g[0] - 1) < .02 and max(g[1:]) < 1e-3, g); p.js("holdfast.S.restore(true)")
        p.js("holdfast.setKind('storm',1)"); f = p.js("""(()=>{const w=holdfast.world,t=[];let up=false;for(let i=0;i<1200;i++){w.update(.05);const a=w.flash.intensity>.12;if(a&&!up)t.push(i*.05);up=a}return t})()"""); gaps = [b - a for a, b in zip(f, f[1:])]; ok("lightning happens", len(f) > 3, len(f)); ok("lightning never flashes quickly (over a second apart)", all(g > 1 for g in gaps), [round(g, 2) for g in sorted(gaps)[:4]])
        quiet(p, "words")
def place(name):
    with Page(f"index.html#{name}", size=(960, 600), limit=75) as p:
        p.wait(READY, 50); r = p.js("""(async()=>{const out=[],h=holdfast,c=document.getElementById('view'),{PLACES,WEATHER}=await import('/js/features.js'),id=h.state().id,g=h.world.r.getContext(),W=c.width,H=c.height;
          const grab=()=>{h.world.render();const a=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a);const s=[];for(let i=0;i<a.length;i+=4*97)s.push((a[i]+a[i+1]+a[i+2])/3);return s},diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
          h.hold(1);const base=grab();h.hold(6,.2);out.push(['still','clear',+diff(base,grab()).toFixed(2)]);for(const [k] of WEATHER){if(k==='clear')continue;h.S.restore(true);h.setKind(k,.8);h.hold(6,.2);const d=diff(base,grab());out.push(['weather',k,+d.toFixed(1)])}
          h.S.restore(true);h.setKind('clear');for(const f in PLACES[id].features){const F=PLACES[id].features[f];h.S.restore(true);h.setKind(F.best,Math.min(.9,{hurricane:.4,tsunami:.4,flood:.4}[F.best]||.9));h.pick(f);h.hold(5,.2);const a=grab();let d=null;if(F.off){h.toggle();h.hold(5,.2);d=+diff(a,grab()).toFixed(2);h.toggle()}const t=document.getElementById('inside').textContent;out.push(['feature',f,d,t.includes(F.name)&&t.includes('Source')&&h.S.off.size===0])}h.pick(null);return out})()""")
        calm = r.pop(0)[2]                                                    # how much the picture changes by itself in clear weather
        for x in r:
            if x[0] == "weather": ok(f"{name}: {x[1]} changes the picture", x[2] > (max(.3, calm * 1.5) if x[1] == "quake" else 5), [x[2], calm])
            else: ok(f"{name}: {x[1]} explains itself" + (" and taking it away shows" if x[2] is not None else ""), x[3] and (x[2] is None or x[2] > .25), x[2:])
        if name == 'house': ok('house: the strongest hurricane is Category 5', p.js("holdfast.S.place.wind('hurricane',1)*2.2369") >= 157)
        quiet(p, name)
STANDS_OUT = """(async(a,b,m)=>{const px=async s=>{const i=await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+s)).blob()),c=new OffscreenCanvas(i.width,i.height).getContext('2d');c.drawImage(i,0,0);return c.getImageData(0,0,i.width,i.height).data};
  const A=await px(a),B=await px(b);let n=0;for(let i=0;i<A.length;i+=4)if(Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))>14)n++;return n})"""
def standing_out(p):
    """How many pixels on the real screen change when the structure alone is taken out of the scene: none if it can't be told from its background."""
    see = lambda on: (p.js(f"holdfast.S.subject.forEach(g=>{{g.visible={on}}});holdfast.world.render()"), p.cmd("Page.captureScreenshot", format="jpeg", quality=20), p.cmd("Page.captureScreenshot", format="jpeg", quality=92)["data"])[2]
    a, b = see("true"), see("false"); see("true"); return p.js(f"{STANDS_OUT}('{a}','{b}')")
def seen(name, strengths=(None,), save=None):
    with Page(f"index.html#{name}", size=(960, 600), limit=75) as p:
        p.wait(READY, 50); p.js("holdfast.hold(1)"); full = standing_out(p); ok(f"{name}: clearly visible in clear weather", full > 5000, full)
        for kind in ("wind", "rain", "hurricane", "storm", "heat", "snow", "fog", "quake", "tsunami", "flood"):
            for k in strengths:
                p.js(f"holdfast.S.restore(true);document.querySelector('[data-kind={kind}]').click();" + (f"holdfast.setKind('{kind}',{k});" if k is not None else "") + "holdfast.hold(9,.15)"); part = standing_out(p) / full; low = .2 if kind in ("tsunami", "flood") else .4 if k == 1 else .6      # deep water rightly hides much of a house
                ok(f"{name}: stands out from its background in {kind}" + (" at the strength it opens with" if k is None else f" at {k}") + f" ({part:.0%} of clear weather)", part > low)
                if save: p.shot(f"{save}/{name}-{kind}-{'default' if k is None else k}.jpg", 70)
        p.js("document.querySelector('[data-kind=fog]').click();holdfast.hold(5)"); p.size(1100, 700); time.sleep(.6); n = standing_out(p); ok(f"{name}: still there after the window changes size", n > full * .3, n); quiet(p, name)
def hurt(name):
    """Every place breaks in the strongest disasters and not in mild ones, says that the damage is an example, and can be put back."""
    with Page(f"index.html#{name}", size=(960, 600), limit=85) as p:
        p.wait(READY, 50); p.js("holdfast.hold(1.5)"); ok(f"{name}: the recorded movements loaded", p.js("Object.keys(holdfast.S.wreck.modes).sort().join()") == "quake,water,wind"); ok(f"{name}: no numbers in clear weather", p.js("document.querySelectorAll('#spots button,#card .num').length") == 0); ok(f"{name}: nothing to restore yet", p.js("document.getElementById('mend').hidden"))
        for kind, mild, strong in (("hurricane", 0, 1), ("quake", .25, 1), ("tsunami", 0, 1), ("flood", 0, None)):
            p.js(f"holdfast.setKind('{kind}',{mild});holdfast.hold(7,.1)"); a = p.js("holdfast.S.harm()"); ok(f"{name}: a mild {kind} breaks nothing", a < .004, a)
            if strong is None: p.js("holdfast.S.restore(true);holdfast.setKind('clear');holdfast.hold(4,.1)"); continue
            p.js(f"holdfast.setKind('{kind}',{strong});holdfast.hold(12,.05)"); a = p.js("[holdfast.S.harm(),document.getElementById('mend').hidden,document.getElementById('chip').hidden?'':document.getElementById('chip').textContent,holdfast.S.wreck.loose]"); ok(f"{name}: the strongest {kind} does damage ({a[0]:.0%} of the pieces)", a[0] > (.5 if name == "house" else .02), a); ok(f"{name}: and the page says it is an example", any(w in a[2] for w in ("not a prediction", "Imagined", "Movie")), a[2][:80])
            p.js("document.getElementById('mend').click();holdfast.hold(9,.05)"); a = p.js("[holdfast.S.harm(),holdfast.state().kind,document.getElementById('mend').hidden,holdfast.S.wreck.loose,Math.max(...Array.from(holdfast.S.wreck.d).filter((v,i)=>i%12<3).map(Math.abs))]"); ok(f"{name}: Restore puts every piece back after the {kind}", a[0] == 0 and a[1] == "clear" and a[2] is True and a[3] == 0 and a[4] == 0, a)
        quiet(p, f"{name} breaking")
def films(name):
    """Moving the slider to the strength a film shows puts the film in the picture; anything else brings the live picture back."""
    with Page(f"index.html#{name}", size=(1100, 700), limit=90) as p:
        p.wait(READY, 50); on = "document.getElementById('reel').classList.contains('on')&&document.querySelector('#reel video').currentTime>.3"; off = f"!document.getElementById('reel').classList.contains('on')"; slide = lambda v: p.js(f"(k=>{{k.value={v};k.dispatchEvent(new Event('input'))}})(document.getElementById('k'))")
        ok(f"{name}: no film is loaded before it is needed", p.js("!document.querySelector('#reel video').getAttribute('src')")); all_ = p.js(f"import('/js/features.js').then(m=>Object.entries(m.FILMS['{name}']).map(([k,v])=>[k,v[2]]))")
        for n, (kind, at) in enumerate(all_):
            p.js(f"document.querySelector('[data-kind={kind}]').click()"); slide(at * 100 - 4); time.sleep(.8); ok(f"{name}, {kind}: no film below its strength", p.js(off)); slide(100)
            try: p.wait(on, 20)
            except Exception: pass
            time.sleep(.2); r = p.js("(v=>[v.videoWidth,v.duration,v.error&&v.error.message,document.getElementById('chip').textContent,v.muted,!document.getElementById('play').hidden&&!document.getElementById('live').hidden,document.getElementById('mend').hidden])(document.querySelector('#reel video'))"); ok(f"{name}, {kind}: the film plays by itself at full strength", p.js(on) and r[0] == 1280 and r[1] > 8 and r[2] is None and r[4], r); ok(f"{name}, {kind}: and says what it is", "Blender" in r[3] and "not a prediction" in r[3], r[3]); ok(f"{name}, {kind}: with buttons to pause it and to leave", r[5] and r[6], r)
            if n == 0:
                p.js("document.getElementById('play').click()"); time.sleep(.3); ok("Pause stops the film", p.js("document.querySelector('#reel video').paused") and "Play" in p.js("document.getElementById('play').textContent")); p.js("document.getElementById('live').click()"); time.sleep(1); ok("Back to 3D shows the live picture, already damaged", p.js(off) and p.js("holdfast.S.harm()") > .02 and not p.js("document.getElementById('mend').hidden")); slide(99); time.sleep(.9); ok("and the film does not push itself back in", p.js(off))
                p.js("document.querySelector('#card .film').click()"); p.wait(on, 20); ok("Watch the film brings it back", p.js(on)); p.js("document.querySelector('#reel video').playbackRate=8"); p.wait("document.querySelector('#reel video').ended", 20); time.sleep(.3); ok("at the end it can be played again", "Play again" in p.js("document.getElementById('play').textContent"))
                for t, x in (("mousePressed", 380), ("mouseMoved", 470), ("mouseReleased", 470)): p.cmd("Input.dispatchMouseEvent", type=t, x=x, y=380, button="left", buttons=1, clickCount=1)
                ok("dragging goes back to the live picture", p.js("holdfast.state().film") == "")
            else: slide(at * 100 - 8); time.sleep(.3); ok(f"{name}, {kind}: turning it down goes back to the live picture", p.js("holdfast.state().film") == "")
            p.js("holdfast.restore()")
        p.js("document.querySelector('[data-kind=rain]').click()"); ok(f"{name}: no film button where there is no film", p.js("!document.querySelector('#card .film')")); quiet(p, f"{name} films")
def sizes():
    with Page("index.html#house", size=(390, 844), mobile=True, limit=75) as p:
        p.wait(READY, 50)
        for w, h in ((390, 844), (320, 568), (740, 360), (761, 900), (820, 1180), (960, 600), (1366, 768), (1920, 1080)):
            p.size(w, h, mobile=w < 900); time.sleep(.7)
            for step in ("", "holdfast.setKind('hurricane');holdfast.pick('straps')", "holdfast.pick(null)", "holdfast.setKind('hurricane',1);holdfast.hold(6,.1)", "document.querySelector('#card .film').click();new Promise(r=>{const v=document.querySelector('#reel video');v.addEventListener('playing',()=>setTimeout(()=>{holdfast.hold(.1);r()},80),{once:true})})", "holdfast.hide(true);holdfast.hold(.1)", "holdfast.hide(false);holdfast.S.restore(true);holdfast.setKind('clear');holdfast.hold(.1)"):
                p.js(step or "0"); q = p.js("""(()=>{const W=innerWidth,H=innerHeight,o=[],see=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&s.visibility!=='hidden'?r:null};
                for(const e of document.querySelectorAll('header>*,#card,#sky,#chip,#mend,#tools')){const r=see(e);if(r&&(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1))o.push((e.id||e.tagName)+' sticks out')}
                for(const e of document.querySelectorAll('button')){const r=see(e);if(r&&(r.height<43.5||r.width<43.5))o.push(e.textContent.trim().slice(0,14)+' '+Math.round(r.width)+'x'+Math.round(r.height));if(r&&e.scrollWidth>e.clientWidth+1)o.push(e.textContent.trim().slice(0,14)+' is cut off')}
                if(document.body.classList.contains('bare')){for(const q of ['header','#card','#sky','#chip','#mend','#spots'])if(see(document.querySelector(q)))o.push(q+' is not hidden');if(!see(document.getElementById('unhide')))o.push('no way back');return o}
                if(document.getElementById('hide').innerText.trim()!=='Hide most UI')o.push('the eye has no words');const c=see(document.getElementById('card')),s=see(document.getElementById('sky')),hd=see(document.querySelector('header')),pl=see(document.getElementById('places'));if(c.bottom>s.top+1&&c.left<s.right-1&&c.top<s.bottom)o.push('card covers weather');if(c.top<pl.bottom-1&&c.left<pl.right&&c.right>pl.left)o.push('card covers places');for(const id of ['mend','tools']){const m=see(document.getElementById(id));if(m)for(const [n,e] of [['card',c],['weather',s],['places',pl]])if(m.left<e.right-1&&m.right>e.left+1&&m.top<e.bottom-1&&m.bottom>e.top+1)o.push(id+' covers '+n)}if(document.documentElement.scrollWidth>W+1)o.push('page scrolls sideways');
                const b=document.getElementById('inside');if(b.scrollWidth>b.clientWidth+1)o.push('card scrolls sideways');return o})()"""); ok(f"{w}x{h} {'close-up' if 'straps' in step else 'only the picture' if 'hide(true)' in step else 'film' if 'film' in step else 'list'}: everything fits and is big enough to press", not q, q[:4])
        quiet(p, "sizes")
def keys():
    with Page("index.html", limit=58) as p:
        p.wait(READY, 45)
        def press(k, code=None, vk=0, text=None):
            for t in ("keyDown", "keyUp"): p.cmd("Input.dispatchKeyEvent", type=t, key=k, code=code or k, windowsVirtualKeyCode=vk, **({"text": text} if text and t == "keyDown" else {}))
            time.sleep(.08)
        seen = []
        for _ in range(40):
            press("Tab", vk=9); e = p.js("(e=>e.dataset.place||e.dataset.kind||e.dataset.f||e.id||e.textContent)(document.activeElement)")
            if e in seen: break
            seen.append(e)
        ok("Tab reaches the view, places, features and weather", all(k in seen for k in ("view", "house", "burj", "about-open", "bracing", "hurricane", "fog")), seen); ring = p.js("getComputedStyle(document.activeElement).outlineStyle"); ok("and shows where you are", ring != "none", ring)
        p.js("document.querySelector('[data-kind=hurricane]').focus()"); press("Enter", vk=13, text="\r"); ok("Enter chooses weather", p.js("holdfast.state().kind") == "hurricane")
        p.js("document.querySelector('#inside [data-f=bracing]').focus()"); press("Enter", vk=13, text="\r"); ok("Enter opens a feature", p.js("holdfast.state().focus") == "bracing"); ok("and moves on to its heading", p.js("document.activeElement.tagName") == "H2")
        press("Tab", vk=9); press("Enter", vk=13, text="\r"); ok("Enter takes the protection away", p.js("holdfast.S.off.has('bracing')")); ok("and keeps your place", p.js("document.activeElement.className").startswith("test"))
        press("Escape", vk=27); ok("Escape goes back and puts it right", p.js("holdfast.state().focus") is None and p.js("holdfast.S.off.size") == 0); ok("to the same line of the list", p.js("document.activeElement.dataset.f") == "bracing")
        p.js("document.getElementById('k').focus()"); a = p.js("holdfast.state().k"); press("ArrowRight", vk=39); ok("arrows move the slider", p.js("holdfast.state().k") > a)
        p.js("document.getElementById('view').focus()"); time.sleep(2.2); a = p.js("[holdfast.cam.a,holdfast.cam.r]"); press("ArrowLeft", vk=37); press("+", "Equal", 187); b = p.js("[holdfast.cam.a,holdfast.cam.r]"); ok("arrows turn the view and + zooms", a[0] != b[0] and b[1] < a[1], [a, b])
        x = p.js("holdfast.cam.a"); p.cmd("Input.dispatchMouseEvent", type="mousePressed", x=400, y=400, button="left", clickCount=1, buttons=1); p.cmd("Input.dispatchMouseEvent", type="mouseMoved", x=500, y=400, button="left", buttons=1); p.cmd("Input.dispatchMouseEvent", type="mouseReleased", x=500, y=400, button="left", clickCount=1); ok("dragging turns the view", abs(p.js("holdfast.cam.a") - x) > .2)
        see = "['header','#card','#sky','#spots'].filter(q=>document.querySelector(q).getClientRects().length).length"; press("h", "KeyH", 72); ok("H hides every panel", p.js(see) == 0 and p.js("holdfast.state().bare")); ok("and the way back has the focus", p.js("document.activeElement.id") == "unhide"); press("Escape", vk=27); ok("Escape brings them back", p.js(see) >= 3 and p.js("document.activeElement.id") == "hide")
        p.js("document.getElementById('hide').click();holdfast.setKind('quake',.91)"); p.wait("holdfast.S.harm()>.02&&!document.getElementById('again').hidden", 40); p.js("document.getElementById('again').click()"); ok("Play again starts the same weather over", p.js("holdfast.S.harm()") < .02 and p.js("holdfast.state().kind") == "quake"); p.wait("holdfast.S.harm()>.02", 20); ok("and it breaks again", True); quiet(p, "keys")
def calm():
    with Page("index.html#bridge/hurricane", still=True, size=(960, 600), limit=58) as p:
        p.wait(READY, 45); time.sleep(1); ok("reduced motion is noticed", p.js("holdfast.world.calm") is True); ok("the camera jumps instead of flying", p.js("(()=>{holdfast.pick('bracing');const a=holdfast.cam.r;return new Promise(r=>setTimeout(()=>r(Math.abs(holdfast.cam.r-a)<1e-6),600))})()")); d = p.js("""(async()=>{const h=holdfast,g=h.world.r.getContext(),c=g.canvas,s=()=>{h.world.render();const a=new Uint8Array(c.width*c.height*4);g.readPixels(0,0,c.width,c.height,g.RGBA,g.UNSIGNED_BYTE,a);return a};h.hold(12);const a=s();h.hold(2);const b=s();let d=0;for(let i=0;i<a.length;i+=4)d+=Math.abs(a[i]-b[i]);return d/(a.length/4)})()"""); ok("nothing keeps moving", d < .8, d)
        p.js("holdfast.setKind('storm',1)"); m = p.js("(()=>{let m=0;for(let i=0;i<800;i++){holdfast.world.update(.05);m=Math.max(m,holdfast.world.flash.intensity)}return m})()"); ok("no lightning flashes", m < .12, m)
        p.js("holdfast.free();holdfast.setKind('tsunami',1)"); reel = "document.getElementById('reel').classList.contains('on')"; v = "document.querySelector('#reel video')"
        p.wait(reel, 15); time.sleep(1.5); ok("a picture from the film shows, and waits", p.js(f"{v}.paused&&{v}.currentTime===0&&{v}.poster.endsWith('bridge-tsunami.jpg')") and p.js("document.getElementById('play').textContent") == "Play" and not p.js("document.getElementById('play').hidden"))
        p.js("document.getElementById('play').click()"); p.wait(f"{v}.currentTime>.3", 20); ok("Play starts it", True); p.js("holdfast.setKind('quake',1)"); p.wait(f"{reel}&&{v}.currentSrc.endsWith('bridge-quake.mp4')&&{v}.currentTime>.3", 20); ok("and the next film starts by itself", True); quiet(p, "calm")
parts = {**{f"hurt-{n}": (lambda n=n: hurt(n)) for n in PLACES}, **{f"films-{n}": (lambda n=n: films(n)) for n in PLACES}, **{f"seen-{n}": (lambda n=n: seen(n)) for n in PLACES}, "start": start, "words": words, **{n: (lambda n=n: place(n)) for n in PLACES}, "sizes": sizes, "keys": keys, "calm": calm}
if __name__ == "__main__":
    for n in sys.argv[1:] or parts: print("--", n); parts[n]()
    sys.exit(bool(bad))
