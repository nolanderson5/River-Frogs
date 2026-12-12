"""News pulse: every 30 minutes (free GitHub Actions). Pulls ESPN's NHL news wire, the league-wide
injury report and Ode to Pain's latest transactions, and writes pulse.json for the app.
No Claude usage. Never touches data.json."""
import json, re, sys, unicodedata, urllib.request, datetime

UA = {'User-Agent': 'Mozilla/5.0 (OdeToPainScout; +https://github.com/nolanderson5/river-frogs)'}
LEAGUE = 'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/2027/segments/0/leagues/1116025547'


def get(url, headers=None):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())


def nz(n):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', n or '').encode('ascii', 'ignore').decode().lower())


def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    try:
        data = json.load(open('data.json'))
    except Exception:
        data = {}
    players = data.get('players') or []
    byname = {nz(p['n']): p['id'] for p in players}
    try:
        old = json.load(open('pulse.json'))
    except Exception:
        old = {}
    out = {'ts': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'news': old.get('news') or [], 'injuries': old.get('injuries') or {}, 'moves': old.get('moves') or []}

    # 1) ESPN NHL news wire
    try:
        js = get('https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/news?limit=60')
        seen = {n['id'] for n in out['news']}
        fresh = []
        for a in js.get('articles') or []:
            aid = str(a.get('id') or a.get('headline'))
            ath = [c.get('description') for c in (a.get('categories') or []) if c.get('type') == 'athlete' and c.get('description')]
            pids = [byname[nz(n)] for n in ath if nz(n) in byname]
            link = ((a.get('links') or {}).get('web') or {}).get('href') or ''
            item = {'id': aid, 't': a.get('published') or a.get('lastModified') or '', 'head': (a.get('headline') or '')[:160],
                    'desc': (a.get('description') or '')[:400], 'url': link, 'pids': pids, 'names': ath[:4], 'type': a.get('type') or ''}
            if aid not in seen:
                fresh.append(item)
        out['news'] = sorted(fresh + out['news'], key=lambda x: x['t'], reverse=True)
        cut = (now - datetime.timedelta(days=4)).isoformat()
        out['news'] = [n for n in out['news'] if n['t'] >= cut[:19]][:120]
        print('ESPN news:', len(fresh), 'new,', len(out['news']), 'kept;', sum(1 for n in out['news'] if n['pids']), 'tagged to players')
    except Exception as e:
        print('news failed:', e)

    # 2) league-wide injury report
    try:
        js = get('https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/injuries')
        inj = {}
        for tm in js.get('injuries') or []:
            for it in tm.get('injuries') or []:
                a = it.get('athlete') or {}
                pid = byname.get(nz(a.get('displayName') or a.get('fullName')))
                if not pid:
                    continue
                det = it.get('details') or {}
                inj[pid] = {'st': it.get('status') or 'Out', 'note': (it.get('shortComment') or '')[:180],
                            'ret': str(det.get('returnDate') or '')[:10], 'type': det.get('type') or '', 'd': (it.get('date') or '')[:10]}
        if inj or js.get('injuries') is not None:
            out['injuries'] = inj
        print('injuries:', len(inj))
    except Exception as e:
        print('injuries failed:', e)

    # 3) Ode to Pain transactions, latest scoring periods
    try:
        base = get(LEAGUE + '?view=mTeam&view=mStatus')
        teams = {t['id']: (t.get('name') or f"{t.get('location', '')} {t.get('nickname', '')}".strip()) for t in base.get('teams') or []}
        sp = int(base.get('scoringPeriodId') or 0)
        espn2pid = {}
        for p in players:
            if p.get('eid'):
                espn2pid[p['eid']] = p['id']
        raw = []
        for per in (sp - 1, sp):
            if per < 1:
                continue
            tj = get(f'{LEAGUE}?view=mTransactions2&scoringPeriodId={per}')
            for t in tj.get('transactions') or []:
                if t.get('status') != 'EXECUTED':
                    continue
                for it in t.get('items') or []:
                    if it.get('type') in ('ADD', 'DROP', 'TRADE'):
                        raw.append((t.get('processDate') or t.get('proposedDate') or 0, it))
        unknown = {it['playerId'] for _, it in raw if it.get('playerId') not in espn2pid}
        if unknown:
            plist = get(f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/2027/players?view=players_wl',
                        {'X-Fantasy-Filter': json.dumps({'filterActive': {'value': True}})})
            for pl in plist if isinstance(plist, list) else []:
                if pl.get('id') in unknown and byname.get(nz(pl.get('fullName'))):
                    espn2pid[pl['id']] = byname[nz(pl['fullName'])]
        mv, keys = [], set()
        for ms, it in raw:
            pid = espn2pid.get(it.get('playerId'))
            if not pid or not ms:
                continue
            ts = datetime.datetime.fromtimestamp(ms / 1000, tz=datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
            fr, to = teams.get(it.get('fromTeamId')), teams.get(it.get('toTeamId'))
            typ = {'ADD': 'add', 'DROP': 'drop', 'TRADE': 'trade'}[it['type']]
            team = to if typ == 'add' else fr
            if not team:
                continue
            k = (ts, pid, typ)
            if k in keys:
                continue
            keys.add(k)
            m = {'t': ts, 'd': (datetime.datetime.fromtimestamp(ms / 1000, tz=datetime.timezone.utc) - datetime.timedelta(hours=6)).date().isoformat(),
                 'id': pid, 'type': typ, 'team': team}
            if typ == 'trade' and to:
                m['to'] = to
            mv.append(m)
        out['moves'] = sorted(mv, key=lambda m: m['t'], reverse=True)[:60]
        print('league moves (last 2 days):', len(out['moves']))
    except Exception as e:
        print('moves failed:', e)

    same = json.dumps({k: v for k, v in out.items() if k != 'ts'}, sort_keys=True) == json.dumps({k: v for k, v in old.items() if k != 'ts'}, sort_keys=True)
    if same:
        print('No changes'); return
    json.dump(out, open('pulse.json', 'w'), separators=(',', ':'))
    print('Wrote pulse.json')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('pulse failed:', e); sys.exit(0)
