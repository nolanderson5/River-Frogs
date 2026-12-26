"""GM's weekly app audit (free GitHub Actions, no AI).
Opens the app in a phone-sized browser exactly like a user would (with Frogs HQ unlocked), walks every tab,
opens a player card and the Riverbank, and checks for: script errors, slow start, pages wider than the phone,
header buttons that overlap their titles, tap targets that are too small, a growing app file, and functions
nothing calls any more. Saves audit.json (+ phone screenshots in audit/) for the app (the GM's corkboard and
the GM office sheet read it) and keeps GitHub issues in sync:
  - one rolling issue "GM's app audit" with the full checklist, the trend, and open creative ideas;
  - one issue per important finding / creative idea (labels gm-audit / gm-idea), written as a ready-to-do task,
    so any of them can be handed to the GitHub coding agent with one tap. Fixed findings close themselves.
Creative ideas live in ideas.json (Claude adds them when Nolan works with it; anyone can)."""
import json, os, re, sys, time, hashlib, datetime, subprocess, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = os.environ.get('GITHUB_REPOSITORY', 'nolanderson5/River-Frogs')
TOKEN = os.environ.get('GITHUB_TOKEN', '')
FKH = '623558250ddd81be6ac7b135b323484c7ea37477feb4d5b6808bf14dd1736d20'  # public hash already in index.html; unlocks Frogs-only screens for the audit browser
VIEWS = ['home', 'trade', 'players', 'league', 'news', 'settings']
NAMES = {'home': 'Today', 'trade': 'Team', 'players': 'Players', 'league': 'League', 'news': 'News', 'settings': 'Settings'}
ROLL = "GM's app audit"
MAX_NEW_ISSUES = 4
# network noise that only happens in the test browser (ESPN only answers the real github.io address; outside hosts can be slow)
NOISE = re.compile(r'Failed to load resource|net::|CORS policy|Access to fetch|ERR_|Failed to fetch|NetworkError|Load failed', re.I)


def gh(method, path, body=None):
    if not TOKEN:
        return None
    req = urllib.request.Request('https://api.github.com/repos/' + REPO + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': 'Bearer ' + TOKEN, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json'})
    try:
        return json.loads(urllib.request.urlopen(req, timeout=30).read() or b'null')
    except Exception as e:
        print('GitHub API', method, path, 'failed:', e)
        return None


def iid(area, title):
    return hashlib.sha1((area + '|' + title).encode()).hexdigest()[:10]


def item(items, area, sev, title, detail, fix, shot=None):
    items.append({'id': iid(area, title), 'area': area, 'sev': sev, 'title': title, 'detail': detail, 'fix': fix, 'shot': shot})


def dead_functions(src):
    names = re.findall(r'\bfunction\s+([A-Za-z_$][\w$]*)\s*\(', src)
    out = []
    for n in sorted(set(names)):
        if len(re.findall(r'(?<![\w$])' + re.escape(n) + r'(?![\w$])', src)) <= 1:
            out.append(n)
    return out


PROBE = r"""(view)=>{
 const vw=innerWidth,out={overflow:[],overlap:[],small:[]};
 const root=document.getElementById('v-'+view)||document.body;
 const vis=el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&!el.closest('[hidden]')};
 const label=el=>(el.id?'#'+el.id:el.tagName.toLowerCase()+(el.className&&typeof el.className==='string'?'.'+el.className.trim().split(/\s+/).slice(0,2).join('.'):''))+(el.textContent?` “${el.textContent.trim().replace(/\s+/g,' ').slice(0,40)}”`:'');
 if(document.documentElement.scrollWidth>vw+2)out.pageWide=document.documentElement.scrollWidth;
 for(const el of root.querySelectorAll('*')){if(!vis(el))continue;const r=el.getBoundingClientRect();
  if(r.right>vw+3&&!el.closest('.hs,.chips,.seg,.scrollx,[data-scroll],#rbCam,.rbsc,svg,.tbl,table,.hscroll,.strip'))
   {let a=el.parentElement,clip=false;while(a&&a!==document.body){if(/auto|scroll|hidden|clip/.test(getComputedStyle(a).overflowX)){clip=true;break}a=a.parentElement}if(!clip)out.overflow.push(label(el))}}
 for(const sh of root.querySelectorAll('.sh')){if(!vis(sh))continue;const k=[...sh.children].filter(vis);
  for(let i=0;i<k.length;i++)for(let j=i+1;j<k.length;j++){const a=k[i].getBoundingClientRect(),b=k[j].getBoundingClientRect();
   if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.overlap.push(label(sh.querySelector('h2')||sh))}}
 for(const el of root.querySelectorAll('button,a[href],[role=button]')){if(!vis(el)||el.closest('svg,.rbsc'))continue;const r=el.getBoundingClientRect();
  if((r.height<24||r.width<24)&&el.textContent.trim().length<3)out.small.push(label(el))}
 for(const k of ['overflow','overlap','small'])out[k]=[...new Set(out[k])].slice(0,8);
 return out}"""


def run_browser(items, stats):
    from playwright.sync_api import sync_playwright
    shots = ROOT / 'audit'
    shots.mkdir(exist_ok=True)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8799'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.5)
    errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=os.environ['PW_CHROME']) if os.environ.get('PW_CHROME') else p.chromium.launch()
            ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, timezone_id='America/Chicago')
            ctx.add_init_script("localStorage.setItem('rf-hub-v1',JSON.stringify({team:'RiverFrogs',fk:'%s'}))" % FKH)
            pg = ctx.new_page()
            cur = {'v': 'start'}
            pg.on('pageerror', lambda e: NOISE.search(str(e)) or errs.append((cur['v'], str(e).split('\n')[0][:200])))
            pg.on('console', lambda m: m.type == 'error' and not NOISE.search(m.text) and errs.append((cur['v'], m.text[:200])))
            t0 = time.time()
            pg.goto('http://localhost:8799/index.html#home', wait_until='load')
            pg.wait_for_function("document.querySelector('#v-home')&&document.querySelector('#v-home').innerText.length>200", timeout=20000)
            stats['ready_ms'] = int((time.time() - t0) * 1000)
            pg.wait_for_timeout(2500)
            for v in VIEWS:
                cur['v'] = NAMES[v]
                pg.evaluate("v=>{location.hash='#'+v}", v)
                pg.wait_for_timeout(2600)
                r = pg.evaluate(PROBE, v)
                shot = f'audit/{v}.jpg'
                pg.screenshot(path=str(ROOT / shot), type='jpeg', quality=60)
                if r.get('pageWide'):
                    item(items, NAMES[v], 'high', f'{NAMES[v]} tab is wider than the phone',
                         f"The page scrolls sideways ({r['pageWide']} px on a 390 px phone).",
                         f"On the {NAMES[v]} tab, find what pushes the page wider than 390 px ({', '.join(r['overflow'][:4]) or 'see screenshot'}) and make it fit (wrap text, min-width:0, or a horizontal scroller).", shot)
                elif r['overflow']:
                    item(items, NAMES[v], 'med', f'Something runs off the edge on {NAMES[v]}',
                         'Cut off on a 390 px phone: ' + '; '.join(r['overflow'][:5]),
                         f"On the {NAMES[v]} tab, make these fit inside a 390 px wide screen: {'; '.join(r['overflow'][:5])}.", shot)
                for h in r['overlap']:
                    item(items, NAMES[v], 'med', f'Header buttons overlap a title on {NAMES[v]}', 'Overlapping: ' + h,
                         f"In the section header {h} on the {NAMES[v]} tab, the title and its buttons overlap on a 390 px phone. Let the title shrink/wrap (min-width:0) and keep the buttons from shrinking (flex:none).", shot)
                if r['small']:
                    item(items, NAMES[v], 'low', f'Small tap targets on {NAMES[v]}', 'Under 24 px: ' + '; '.join(r['small'][:6]),
                         f"Make these buttons on the {NAMES[v]} tab at least 32 px tall/wide (padding, not bigger icons): {'; '.join(r['small'][:6])}.", shot)
            # a player card
            cur['v'] = 'Player card'
            pg.evaluate("()=>{location.hash='#trade'}")
            pg.wait_for_timeout(1500)
            opened = pg.evaluate("()=>{const r=document.querySelector('#v-trade [data-id]');if(!r)return false;r.click();return true}")
            pg.wait_for_timeout(2500)
            if opened:
                pg.screenshot(path=str(ROOT / 'audit/card.jpg'), type='jpeg', quality=55)
                pg.keyboard.press('Escape')
                pg.wait_for_timeout(600)
            # the Riverbank in Explore
            cur['v'] = 'Riverbank'
            pg.evaluate("()=>{try{rbFull(true)}catch(e){}}")
            pg.wait_for_timeout(3000)
            pg.screenshot(path=str(ROOT / 'audit/riverbank.jpg'), type='jpeg', quality=55)
            pg.evaluate("()=>{try{rbFull(false)}catch(e){}}")
            stats['heap_mb'] = round(pg.evaluate("()=>performance.memory?performance.memory.usedJSHeapSize/1048576:0"), 1)
            b.close()
    finally:
        srv.terminate()
    seen = set()
    for where, msg in errs:
        key = re.sub(r'\d+', '#', msg)[:120]
        if key in seen:
            continue
        seen.add(key)
        item(items, where, 'high', f'Script error on {where}: {msg[:70]}', msg,
             f"Fix this JavaScript error that appears on {where}: `{msg}`. Reproduce by opening the app at 390×844 with Frogs HQ unlocked.")
    stats['errors'] = len(seen)


def main():
    items, stats = [], {}
    src = (ROOT / 'index.html').read_text()
    prev = {}
    try:
        prev = json.loads((ROOT / 'audit.json').read_text())
    except Exception:
        pass
    size = round(len(src.encode()) / 1024)
    stats['size_kb'] = size
    if size > 900:
        item(items, 'Speed', 'med' if size < 1300 else 'high', f'The app file is big ({size} KB)',
             f"index.html is {size} KB" + (f" (was {prev['stats']['size_kb']} KB last week)" if prev.get('stats', {}).get('size_kb') else '') + '. Phones parse all of it on every open.',
             'Remove code for features that were removed (see the unused-functions finding) and any duplicated helpers, then re-test every tab.')
    dead = dead_functions(src + (ROOT / 'riverbank.js').read_text())
    stats['dead'] = len(dead)
    if dead:
        item(items, 'Code', 'low' if len(dead) < 15 else 'med', f'{len(dead)} functions nothing calls any more',
             'Unused: ' + ', '.join(dead[:25]) + ('…' if len(dead) > 25 else ''),
             'Delete these unused functions from index.html (double-check each name has no other use, e.g. in HTML attributes or strings): ' + ', '.join(dead[:40]) + '. Then test every tab for errors.')
    try:
        run_browser(items, stats)
    except Exception as e:
        print('Browser part failed:', e)
        stats['browser_error'] = str(e)[:200]
    ready = stats.get('ready_ms')
    if ready and ready > 4000:
        item(items, 'Speed', 'med' if ready < 7000 else 'high', f'Slow start ({ready / 1000:.1f} s to show Today)',
             f'The Today tab took {ready / 1000:.1f} s to fill on a fresh load (test machine, local files).',
             'Find what blocks the first render on load (big synchronous loops, building the Riverbank before the Team tab is opened) and defer it until after Today is shown.')
    sev_w = {'high': 15, 'med': 6, 'low': 2}
    score = max(0, 100 - sum(sev_w[i['sev']] for i in items))
    prev_ids = {i['id'] for i in prev.get('items', [])}
    for i in items:
        i['new'] = i['id'] not in prev_ids
    ideas = []
    try:
        ideas = [x for x in json.loads((ROOT / 'ideas.json').read_text()).get('ideas', []) if x.get('status', 'open') == 'open']
    except Exception:
        pass
    now = datetime.datetime.now(datetime.timezone.utc)
    hist = (prev.get('history') or [])[-11:] + [{'d': now.strftime('%Y-%m-%d'), 'score': score}]
    out = {'ts': now.isoformat(timespec='seconds'), 'score': score, 'prev_score': prev.get('score'), 'stats': stats,
           'items': sorted(items, key=lambda i: ['high', 'med', 'low'].index(i['sev'])), 'ideas': ideas, 'history': hist}
    (ROOT / 'audit.json').write_text(json.dumps(out, indent=1))
    print(f"Audit score {score}/100 · {len(items)} findings · {len(ideas)} open ideas · {stats}")
    sync_issues(out)


def sync_issues(a):
    if not TOKEN:
        print('No GITHUB_TOKEN: skipping issues.')
        return
    open_issues = []
    for page in (1, 2):
        r = gh('GET', f'/issues?state=open&per_page=100&page={page}') or []
        open_issues += r
        if len(r) < 100:
            break
    by_title = {i['title']: i for i in open_issues}
    made = 0
    wanted = set()
    for it in [x for x in a['items'] if x['sev'] in ('high', 'med')]:
        t = 'GM audit: ' + it['title']
        wanted.add(t)
        if t in by_title or made >= MAX_NEW_ISSUES:
            continue
        body = (f"**Found by the weekly app audit** ({it['area']}, {it['sev']})\n\n{it['detail']}\n\n### Task\n{it['fix']}\n\n"
                f"### Done when\n- The next audit no longer reports this (it closes this issue by itself).\n- No new errors on any tab at 390×844.\n\n"
                f"Follow AGENTS.md and CLAUDE.md (bump BUILD + version.txt, add a note to CLAUDE.md, work in a pull request)."
                + (f"\n\nScreenshot: `{it['shot']}` in the repo." if it.get('shot') else ''))
        gh('POST', '/issues', {'title': t, 'body': body, 'labels': ['gm-audit']})
        made += 1
    for i in open_issues:
        if i['title'].startswith('GM audit: ') and i['title'] not in wanted and any(l.get('name') == 'gm-audit' for l in i.get('labels', [])):
            gh('POST', f"/issues/{i['number']}/comments", {'body': 'The latest audit no longer finds this. Closing.'})
            gh('PATCH', f"/issues/{i['number']}", {'state': 'closed'})
    for idea in a['ideas']:
        t = 'GM idea: ' + idea['title']
        if t in by_title or made >= MAX_NEW_ISSUES + 2:
            continue
        gh('POST', '/issues', {'title': t, 'labels': ['gm-idea'], 'body': f"**Creative idea** (from {idea.get('by', 'Claude')}, {idea.get('added', '')})\n\n**Why:** {idea.get('why', '')}\n\n### Task\n{idea.get('task', '')}\n\n"
                               "Follow AGENTS.md and CLAUDE.md (bump BUILD + version.txt, add a note to CLAUDE.md, work in a pull request). When it ships, set this idea's status to \"done\" in ideas.json."})
        made += 1
    trend = ' → '.join(str(h['score']) for h in a['history'][-6:])
    lines = [f"**App score: {a['score']}/100** (trend {trend})", '',
             f"Start: {a['stats'].get('ready_ms', '?')} ms · file {a['stats'].get('size_kb')} KB · script errors {a['stats'].get('errors', '?')} · unused functions {a['stats'].get('dead')}", '', '### Findings']
    for it in a['items']:
        lines.append(f"- [ ] {'🆕 ' if it.get('new') else ''}**{it['title']}** ({it['sev']}) — {it['detail'][:220]}")
    if not a['items']:
        lines.append('- Nothing found this week.')
    lines += ['', '### Creative ideas queue'] + ([f"- **{x['title']}** — {x.get('why', '')}" for x in a['ideas']] or ['- (empty — ask Claude for ideas; they go in ideas.json)'])
    lines += ['', 'Each important finding and idea has its own issue (labels `gm-audit`, `gm-idea`) written as a task you can hand to the GitHub coding agent. Screenshots are in `audit/`.']
    body = '\n'.join(lines)
    if ROLL in by_title:
        gh('PATCH', f"/issues/{by_title[ROLL]['number']}", {'body': body})
    else:
        gh('POST', '/issues', {'title': ROLL, 'body': body, 'labels': ['gm-audit']})


if __name__ == '__main__':
    main()
