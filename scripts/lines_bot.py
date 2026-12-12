"""Line combos bot (free GitHub Actions, several times a day).
Reads Daily Faceoff's line-combination pages for all 32 teams and writes lines.json:
  lines   = {TEAM: {upd, f:[[LW,C,RW]x4], d:[[LD,RD]x3], pp1, pp2, g, src, url, at}}
  linechg = real promotions/demotions vs the last run (kept 2 days)
No Claude usage. Never touches data.json or ai.json."""
import json, re, sys, time, unicodedata, urllib.request, datetime

UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'}
SLUGS = {'ANA': 'anaheim-ducks', 'BOS': 'boston-bruins', 'BUF': 'buffalo-sabres', 'CGY': 'calgary-flames', 'CAR': 'carolina-hurricanes',
         'CHI': 'chicago-blackhawks', 'COL': 'colorado-avalanche', 'CBJ': 'columbus-blue-jackets', 'DAL': 'dallas-stars', 'DET': 'detroit-red-wings',
         'EDM': 'edmonton-oilers', 'FLA': 'florida-panthers', 'LAK': 'los-angeles-kings', 'MIN': 'minnesota-wild', 'MTL': 'montreal-canadiens',
         'NSH': 'nashville-predators', 'NJD': 'new-jersey-devils', 'NYI': 'new-york-islanders', 'NYR': 'new-york-rangers', 'OTT': 'ottawa-senators',
         'PHI': 'philadelphia-flyers', 'PIT': 'pittsburgh-penguins', 'SJS': 'san-jose-sharks', 'SEA': 'seattle-kraken', 'STL': 'st-louis-blues',
         'TBL': 'tampa-bay-lightning', 'TOR': 'toronto-maple-leafs', 'UTA': 'utah-mammoth', 'VAN': 'vancouver-canucks', 'VGK': 'vegas-golden-knights',
         'WSH': 'washington-capitals', 'WPG': 'winnipeg-jets'}
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']


def nz(n):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', n or '').encode('ascii', 'ignore').decode().lower())


def fetch(slug):
    req = urllib.request.Request(f'https://www.dailyfaceoff.com/teams/{slug}/line-combinations', headers=UA)
    html = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    return json.loads(m.group(1))['props']['pageProps']['combinations']


def level(x, name):
    """Where a player sits: ('F', 1..4) / ('D', 1..3) and PP unit."""
    ev = pp = None
    for i, l in enumerate(x.get('f') or []):
        if name in l: ev = ('F', i + 1)
    for i, l in enumerate(x.get('d') or []):
        if name in l: ev = ('D', i + 1)
    if name in (x.get('pp1') or []): pp = 1
    elif name in (x.get('pp2') or []): pp = 2
    return ev, pp


ORD = {1: '1st', 2: '2nd', 3: '3rd', 4: '4th'}


def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    ct = now - datetime.timedelta(hours=6)
    today = f'{MON[ct.month - 1]} {ct.day}'
    try:
        names = {nz(p['n']): p['n'] for p in json.load(open('data.json')).get('players') or []}
    except Exception:
        names = {}
    try:
        old = json.load(open('lines.json'))
    except Exception:
        old = {}
    first = not old.get('lines')
    if first:
        try:
            old = {'lines': json.load(open('ai.json')).get('lines') or {}, 'linechg': []}
        except Exception:
            old = {'lines': {}, 'linechg': []}
    prev = old.get('lines') or {}
    out, chg, ok = {}, [], 0
    for team, slug in SLUGS.items():
        try:
            c = fetch(slug)
        except Exception as e:
            print(team, 'failed:', e)
            if team in prev: out[team] = prev[team]
            continue
        g = {}
        for p in c.get('players') or []:
            n = names.get(nz(p.get('name')), p.get('name'))
            g.setdefault(p.get('groupIdentifier'), []).append((p.get('positionIdentifier') or '', n))
        def grp(k, order):
            return [n for _, n in sorted(g.get(k) or [], key=lambda t: order.index(t[0]) if t[0] in order else 9)]
        at = (c.get('updatedAt') or '')[:19]
        try:
            u = datetime.datetime.fromisoformat(at) - datetime.timedelta(hours=6)
            upd = f'{MON[u.month - 1]} {u.day}'
        except Exception:
            upd = today
        x = {'upd': upd, 'at': at,
             'f': [grp(f'f{i}', ['lw', 'c', 'rw']) for i in range(1, 5) if g.get(f'f{i}')],
             'd': [grp(f'd{i}', ['ld', 'rd']) for i in range(1, 4) if g.get(f'd{i}')],
             'pp1': grp('pp1', [f'sk{i}' for i in range(1, 6)]), 'pp2': grp('pp2', [f'sk{i}' for i in range(1, 6)]),
             'g': grp('g', ['g1', 'g2', 'g3']), 'ir': grp('ir', [f'ir{i}' for i in range(1, 9)]),
             'src': (c.get('sourceName') or 'Daily Faceoff').strip(), 'url': c.get('source') or f'https://www.dailyfaceoff.com/teams/{slug}/line-combinations'}
        if not x['f']:
            if team in prev: out[team] = prev[team]
            continue
        ok += 1
        out[team] = x
        o = prev.get(team)
        # only compare when Daily Faceoff actually posted a new version
        if o and not first and (o.get('at') or '') != at:
            for n in {n for l in x['f'] + x['d'] for n in l} | set(x['pp1']) | set(x['pp2']):
                (e0, p0), (e1, p1) = level(o, n), level(x, n)
                if e0 and e1 and e0[0] == e1[0] and e0[1] != e1[1]:
                    a, b = sorted((e0[1], e1[1]))
                    if not (e1[0] == 'F' and a >= 3):  # ignore 3rd/4th-line shuffles
                        unit = 'line' if e1[0] == 'F' else 'pair'
                        chg.append({'team': team, 'player': n, 'from': f'{ORD[e0[1]]} {unit}', 'to': f'{ORD[e1[1]]} {unit}',
                                    'dir': 'up' if e1[1] < e0[1] else 'down', 'date': today, 'src': x['src'], 'url': x['url']})
                if (p0 == 1) != (p1 == 1) and (p0 or p1):
                    chg.append({'team': team, 'player': n, 'from': 'PP1' if p0 == 1 else ('PP2' if p0 == 2 else 'no PP'),
                                'to': 'PP1' if p1 == 1 else ('PP2' if p1 == 2 else 'no PP'), 'dir': 'up' if p1 == 1 else 'down',
                                'date': today, 'src': x['src'], 'url': x['url']})
        time.sleep(0.6)
    if ok < 8:
        print('Only', ok, 'teams loaded; keeping the old file'); return
    keep_days = {today, f'{MON[(ct - datetime.timedelta(days=1)).month - 1]} {(ct - datetime.timedelta(days=1)).day}'}
    seen = {(c['team'], c['player'], c['to']) for c in chg}
    for c in old.get('linechg') or []:
        if c.get('date') in keep_days and (c['team'], c['player'], c['to']) not in seen and not any(z['player'] == c['player'] for z in chg):
            chg.append(c)
    res = {'lines': out, 'linechg': chg[:60]}
    if json.dumps(res, sort_keys=True) == json.dumps({'lines': old.get('lines'), 'linechg': old.get('linechg')}, sort_keys=True):
        print('No changes'); return
    res['ts'] = now.strftime('%Y-%m-%dT%H:%M:%SZ')
    json.dump(res, open('lines.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print('Wrote lines.json:', ok, 'teams,', len(chg), 'line changes')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('lines bot failed:', e); sys.exit(0)
