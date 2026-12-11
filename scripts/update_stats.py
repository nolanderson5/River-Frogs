"""Daily stats refresh for Ode to Pain Scout. Runs free on GitHub Actions (league public as of Dec 11).

Downloads NHL stats, MoneyPuck advanced stats, the NHL schedule and (if public)
the ESPN league, then rewrites the stats parts of data.json. Fields written by
the Claude morning sweep (news, rumors, lines, linechg, goalies, briefing) are
kept as they are.
"""
import csv, io, json, os, re, sys, time, traceback, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data.json')
STATUS = os.path.join(ROOT, 'status.json')
SEASON, MP_SEASON, ESPN_SEASON = '20262027', '2026', '2027'
LEAGUE_ID = '1116025547'
SC = {'G': 4, 'A': 2, 'PIM': .5, 'PPP': 1, 'SHP': 2, 'HAT': 3, 'SOG': .5, 'HIT': .25, 'BLK': .5, 'PM': 0}
GS = {'W': 3, 'GA': -1.5, 'SV': .3, 'SO': 3, 'OTL': 1}
W0 = {'trend': .5, 'due': .8, 'pp': .4, 'shots': .15, 'chances': .3}
UA = {'User-Agent': 'Mozilla/5.0 (OdeToPainScout; +https://github.com/nolanderson5/river-frogs)'}
log = []


def chicago_today():
    # America/Chicago without tz database: CST is UTC-6, CDT (Mar–Nov) UTC-5
    now = datetime.now(timezone.utc)
    y = now.year
    mar = datetime(y, 3, 8 + (6 - datetime(y, 3, 8).weekday()) % 7, 8, tzinfo=timezone.utc)
    nov = datetime(y, 11, 1 + (6 - datetime(y, 11, 1).weekday()) % 7, 7, tzinfo=timezone.utc)
    off = -5 if mar <= now < nov else -6
    return (now + timedelta(hours=off)).date()


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode('utf-8')
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def stats(report, exp, sort='points', extra='', cap=1200):
    out, start = [], 0
    while start < cap:
        q = {'isAggregate': 'false', 'isGame': 'false', 'start': start, 'limit': 100,
             'sort': json.dumps([{'property': sort, 'direction': 'DESC'}, {'property': 'playerId', 'direction': 'ASC'}]), 'cayenneExp': exp}
        if extra:
            q.update(dict(urllib.parse.parse_qsl(extra)))
        url = f'https://api.nhle.com/stats/rest/en/{report}?' + urllib.parse.urlencode(q)
        js = json.loads(get(url))
        rows = js.get('data', [])
        out += rows
        if len(rows) < 100 or len(out) >= js.get('total', 0):
            break
        start += 100
    seen, uniq = set(), []
    for r in out:
        if r.get('playerId') not in seen:
            seen.add(r.get('playerId')); uniq.append(r)
    return uniq


slug = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
team = lambda t: (t or '').split(',')[-1].strip()
offW = lambda g, a, ppp, sog: 4 * g + 2 * a + ppp + .5 * sog


def f(x, d=0.0):
    try:
        return float(x)
    except Exception:
        return d


def main():
    today = chicago_today()
    T = today.isoformat()
    prev = json.load(open(DATA, encoding='utf-8')) if os.path.exists(DATA) else {}
    base = f'seasonId={SEASON} and gameTypeId=2'

    # ---------- NHL stats ----------
    summ = stats('skater/summary', base)
    real = {r['playerId']: r for r in stats('skater/realtime', base, 'hits')}
    pp = {r['playerId']: r for r in stats('skater/powerplay', base, 'ppTimeOnIcePerGame')}
    since = (today - timedelta(days=14)).isoformat()
    rec = {r['playerId']: r for r in stats('skater/summary', f'gameDate>="{since}" and gameTypeId=2', extra='isAggregate=true&isGame=true')}
    gl = stats('goalie/summary', base, 'gamesStarted')
    log.append(f'NHL: {len(summ)} skaters, {len(gl)} goalies, {len(rec)} recent')

    # ---------- MoneyPuck advanced ----------
    mp, mpg = {}, {}
    try:
        for row in csv.DictReader(io.StringIO(get(f'https://moneypuck.com/moneypuck/playerData/seasonSummary/{MP_SEASON}/regular/skaters.csv'))):
            mp.setdefault(str(row.get('playerId')), {})[row.get('situation')] = row
        for row in csv.DictReader(io.StringIO(get(f'https://moneypuck.com/moneypuck/playerData/seasonSummary/{MP_SEASON}/regular/goalies.csv'))):
            mpg.setdefault(str(row.get('playerId')), {})[row.get('situation')] = row
        log.append(f'MoneyPuck: {len(mp)} skaters, {len(mpg)} goalies')
    except Exception as e:
        log.append(f'MoneyPuck failed: {e}')

    # keep players who matter: top 300 by points + top 120 D + anyone with 10+ hits/blocks per 10 gp is covered by pts mostly
    summ = [r for r in summ if r.get('gamesPlayed', 0) >= 3]
    by_pts = summ[:320]
    dmen = [r for r in summ if r.get('positionCode') == 'D'][:120]
    grind = sorted(summ, key=lambda r: -(f(real.get(r['playerId'], {}).get('hits')) * .25 + f(real.get(r['playerId'], {}).get('blockedShots')) * .5) / max(1, r['gamesPlayed']))[:60]
    keep, seen = [], set()
    for r in by_pts + dmen + grind:
        if r['playerId'] not in seen:
            seen.add(r['playerId']); keep.append(r)

    tgp = {}
    for r in summ:
        t = team(r.get('teamAbbrevs')); tgp[t] = max(tgp.get(t, 0), r['gamesPlayed'])
    for r in gl:
        t = team(r.get('teamAbbrevs')); tgp[t] = max(tgp.get(t, 0), r['gamesPlayed'])

    players = []
    for r in keep:
        pid = r['playerId']; t = team(r.get('teamAbbrevs')); gp = r['gamesPlayed']; Tg = max(tgp.get(t, gp), gp)
        rl = real.get(pid, {})
        p = {'id': slug(r['skaterFullName']), 'nhl': pid, 'n': r['skaterFullName'], 't': t,
             'pos': 'D' if r.get('positionCode') == 'D' else 'F', 'sl': r.get('positionCode'), 'gp': gp,
             'rem': round((82 - Tg) * min(1, gp / Tg)), 'toi': round(f(r.get('timeOnIcePerGame'))),
             's': {'G': r.get('goals', 0), 'A': r.get('assists', 0), 'PIM': r.get('penaltyMinutes', 0), 'PPP': r.get('ppPoints', 0),
                   'SHP': r.get('shPoints', 0), 'HAT': 0, 'SOG': r.get('shots', 0), 'HIT': int(f(rl.get('hits'))),
                   'BLK': int(f(rl.get('blockedShots'))), 'PM': r.get('plusMinus', 0)}, 'est': pid not in real}
        q = pp.get(pid)
        if q and f(q.get('ppTimeOnIcePerGame')) > 0:
            pct = round(f(q.get('ppTimeOnIcePctPerGame')) * 100)
            p['pp'] = {'toi': round(f(q.get('ppTimeOnIcePerGame'))), 'pct': pct, 'u': 'PP1' if pct >= 60 else 'PP2'}
        q = rec.get(pid)
        if q and q.get('gamesPlayed', 0) >= 1:
            p['rec'] = {'gp': q['gamesPlayed'], 'g': q.get('goals', 0), 'a': q.get('assists', 0), 'ppp': q.get('ppPoints', 0),
                        'sog': q.get('shots', 0), 'toi': round(f(q.get('timeOnIcePerGame')))}
        m = mp.get(str(pid), {})
        a, e = m.get('all'), m.get('5on5')
        if a:
            hrs = max(f(a.get('icetime')) / 3600, .01)
            ofg, ofs, oag, oas = (f(a.get(k)) for k in ('OnIce_F_goals', 'OnIce_F_shotsOnGoal', 'OnIce_A_goals', 'OnIce_A_shotsOnGoal'))
            adv = {'ixg': round(f(a.get('I_F_xGoals')), 2),
                   'icf60': round(f(a.get('I_F_shotAttempts')) / hrs, 1),
                   'hd60': round(f(a.get('I_F_highDangerShots')) / hrs, 2),
                   'sc60': round((f(a.get('I_F_mediumDangerShots')) + f(a.get('I_F_highDangerShots'))) / hrs, 2),
                   'ipp': round(f(a.get('I_F_points')) / ofg, 3) if ofg > 0 else None}
            if e:
                eg, es, eag, eas = (f(e.get(k)) for k in ('OnIce_F_goals', 'OnIce_F_shotsOnGoal', 'OnIce_A_goals', 'OnIce_A_shotsOnGoal'))
                adv['xgf'] = round(f(e.get('onIce_xGoalsPercentage')), 3) if e.get('onIce_xGoalsPercentage') else None
                adv['cf'] = round(f(e.get('onIce_corsiPercentage')), 3) if e.get('onIce_corsiPercentage') else None
                if es > 0 and eas > 0:
                    adv['pdo'] = round(eg / es + 1 - eag / eas, 3)
            p['adv'] = adv
        players.append(p)

    for r in gl:
        pid = r['playerId']; t = team(r.get('teamAbbrevs')); gs = r.get('gamesStarted', 0); Tg = max(tgp.get(t, r['gamesPlayed']), r['gamesPlayed'])
        if gs < 1:
            continue
        p = {'id': slug(r['goalieFullName']), 'nhl': pid, 'n': r['goalieFullName'], 't': t, 'pos': 'G', 'sl': 'G', 'gp': gs,
             'rem': round((82 - Tg) * gs / max(1, Tg)),
             's': {'W': r.get('wins', 0), 'GA': r.get('goalsAgainst', 0), 'SV': r.get('saves', 0), 'SO': r.get('shutouts', 0),
                   'OTL': r.get('otLosses', 0), 'L': r.get('losses', 0), 'GP': r['gamesPlayed']},
             'svp': round(f(r.get('savePct')), 3)}
        a = mpg.get(str(pid), {}).get('all')
        if a:
            xg, ga, hrs = f(a.get('xGoals')), f(a.get('goals')), max(f(a.get('icetime')) / 3600, .01)
            p['adv'] = {'gsax': round(xg - ga, 1), 'gsax60': round((xg - ga) / hrs, 2)}
        players.append(p)
    # unique ids
    seen = set(); uniq = []
    for p in players:
        if p['id'] in seen:
            continue
        seen.add(p['id']); uniq.append(p)
    players = uniq

    # ---------- schedule (this Monday through next Sunday) ----------
    mon = today - timedelta(days=today.weekday())
    sched = {}
    try:
        for start in (mon, mon + timedelta(days=7)):
            js = json.loads(get(f'https://api-web.nhle.com/v1/schedule/{start.isoformat()}'))
            for day in js.get('gameWeek', []):
                d = day.get('date')
                if not (mon.isoformat() <= d <= (mon + timedelta(days=13)).isoformat()):
                    continue
                for g in day.get('games', []):
                    if g.get('gameType', 2) != 2:
                        continue
                    sched.setdefault(d, []).append([g['awayTeam']['abbrev'], g['homeTeam']['abbrev']])
        sched = [{'d': k, 'g': v} for k, v in sorted(sched.items())]
        log.append(f'Schedule: {len(sched)} days')
    except Exception as e:
        log.append(f'Schedule failed: {e}'); sched = prev.get('sched') or []

    # ---------- full-season schedule for the week planner ----------
    ss = {}
    try:
        start = datetime(2026, 9, 28).date()
        end = datetime(2027, 4, 25).date()
        d0 = start
        while d0 <= end:
            js = json.loads(get(f'https://api-web.nhle.com/v1/schedule/{d0.isoformat()}'))
            for day in js.get('gameWeek', []):
                for g in day.get('games', []):
                    if g.get('gameType', 2) == 2:
                        ss.setdefault(day['date'], []).append([g['awayTeam']['abbrev'], g['homeTeam']['abbrev']])
            d0 += timedelta(days=7)
        days = sorted(ss)
        first = datetime.fromisoformat(days[0]).date()
        season = {'w1': (first - timedelta(days=first.weekday())).isoformat(), 'days': [{'d': k, 'g': ss[k]} for k in days]}
        log.append(f'Season schedule: {len(days)} game days from {days[0]}')
    except Exception as e:
        log.append(f'Season schedule failed: {str(e)[:80]}'); season = prev.get('season')

    # ---------- ESPN league (only works once the league is public) ----------
    league = None
    try:
        url = (f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/{ESPN_SEASON}/segments/0/leagues/{LEAGUE_ID}'
               '?view=mRoster&view=mTeam&view=mMatchupScore')
        js = json.loads(get(url, tries=1))
        teams = {}
        for tm in js.get('teams', []):
            nm = tm.get('name') or f"{tm.get('location', '')} {tm.get('nickname', '')}".strip() or f"Team {tm.get('id')}"
            teams[tm['id']] = nm
        import unicodedata
        norm = lambda n: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower())
        full = {norm(p['n']): p['id'] for p in players}
        short = {}
        for p in players:
            parts = p['n'].split()
            short.setdefault(norm(parts[0][:1] + parts[-1]), []).append(p['id'])
        owner, miss = {}, []
        for tm in js.get('teams', []):
            for ent in (tm.get('roster') or {}).get('entries', []):
                nm = (((ent.get('playerPoolEntry') or {}).get('player') or {}).get('fullName'))
                if not nm:
                    continue
                pid = full.get(norm(nm))
                if not pid:
                    parts = nm.split(); c = short.get(norm(parts[0][:1] + parts[-1]), [])
                    pid = c[0] if len(c) == 1 else None
                if pid:
                    owner[pid] = teams[tm['id']]
                else:
                    miss.append(nm)
        if miss:
            log.append(f'ESPN names not matched ({len(miss)}): ' + ', '.join(miss[:15]))
        cur = (js.get('status') or {}).get('currentMatchupPeriod') or js.get('scoringPeriodId')
        matchups, scores, allwk = [], {}, {}
        for g in js.get('schedule', []):
            h, aw = g.get('home') or {}, g.get('away') or {}
            if h.get('teamId') in teams and aw.get('teamId') in teams and g.get('matchupPeriodId'):
                allwk.setdefault(str(g['matchupPeriodId']), []).append([teams[h['teamId']], teams[aw['teamId']]])
        for g in js.get('schedule', []):
            if g.get('matchupPeriodId') != cur:
                continue
            h, aw = g.get('home') or {}, g.get('away') or {}
            if h.get('teamId') in teams and aw.get('teamId') in teams:
                matchups.append([teams[h['teamId']], teams[aw['teamId']]])
                for side in (h, aw):
                    pts = side.get('totalPointsLive', side.get('totalPoints'))
                    if pts is not None:
                        scores[teams[side['teamId']]] = round(f(pts), 1)
        if teams and owner:
            me = next((n for n in teams.values() if 'riverfrogs' in n.lower().replace(' ', '')), None)
            league = {'me': me, 'owner': owner, 'matchups': matchups, 'scores': scores, 'weeks': allwk, 'cur': cur}
            log.append(f'ESPN: {len(teams)} teams, {len(owner)} rostered players')
        else:
            log.append('ESPN: no roster data (league probably private)')
    except Exception as e:
        log.append(f'ESPN unavailable: {str(e)[:80]}')

    # ---------- self-grading picks ----------
    weights = {**W0, **(prev.get('weights') or {})}
    lines = prev.get('lines') or {}
    pp1 = {slug(n) for x in lines.values() for n in (x.get('pp1') or [])}
    pp2 = {slug(n) for x in lines.values() for n in (x.get('pp2') or [])}
    for p in players:
        if p['pos'] == 'G':
            p['_ppg'] = sum(p['s'].get(k, 0) * w for k, w in GS.items()) / max(1, p['gp']); continue
        s, gp = p['s'], max(1, p['gp'])
        p['_ppg'] = sum(s.get(k, 0) * w for k, w in SC.items()) / gp
        offS = offW(s['G'], s['A'], s['PPP'], s['SOG']) / gp
        r = p.get('rec')
        trend = offW(r['g'], r['a'], r['ppp'], r['sog']) / r['gp'] - offS if r and r['gp'] >= 4 else 0
        xg = p.get('adv', {}).get('ixg')
        if xg is None:
            xg = s['SOG'] * (.05 if p['pos'] == 'D' else .11)
        due = (xg - s['G']) * 4 / gp
        isp1 = p['id'] in pp1 or (p['id'] not in pp2 and p.get('pp', {}).get('u') == 'PP1')
        sc60 = p.get('adv', {}).get('sc60')
        p['_sig'] = {'trend': round(trend, 3), 'due': round(due, 3), 'pp': 1 if isp1 else 0, 'shots': round(s['SOG'] / gp - 2, 3),
                     'chances': round((sc60 - (2.5 if p['pos'] == 'F' else 1.2)) / 2, 3) if sc60 is not None else 0}
        p['_offS'] = offS
        p['_brk'] = sum(weights.get(k, 0) * v for k, v in p['_sig'].items())
        p['_sell'] = -due * .9 - trend * .4
    for k, n in (('F', 120), ('D', 66), ('G', 30)):
        q = sorted([p for p in players if p['pos'] == k and p['gp'] >= (6 if k == 'G' else 8)], key=lambda p: -p['_ppg'])
        rep = q[min(n, len(q)) - 1]['_ppg'] if q else 0
        for i, p in enumerate(sorted([p for p in players if p['pos'] == k], key=lambda p: -p['_ppg'])):
            p['_vor'] = p['_ppg'] - rep
            p['_elite'] = i < (36 if k == 'F' else 24 if k == 'D' else 12)
            p['_free'] = (p['id'] not in league['owner']) if league else i >= n + 6

    picks = prev.get('picks') or []
    have = {(x['d'], x['id'], x['type']) for x in picks}
    chg = {slug(c.get('player', '')) for c in (prev.get('linechg') or []) if c.get('dir') == 'up'}
    sk = [p for p in players if p['pos'] != 'G' and p['gp'] >= 10]
    isadd = lambda p: p['_vor'] >= .2 or (p['_brk'] > 1 and p['_vor'] > -.4) or p['id'] in chg
    lists = {'add': sorted([p for p in sk if p['_free']], key=lambda p: -((2 if isadd(p) else 0) + p['_vor'] + .4 * p['_sig']['trend']))[:8],
             'brk': sorted([p for p in sk if p['_brk'] > .6 and not p['_elite']], key=lambda p: -p['_brk'])[:8],
             'sell': sorted([p for p in sk if p['_vor'] > 0 and p['_sell'] > .4], key=lambda p: -p['_sell'])[:8]}
    for t, arr in lists.items():
        for p in arr:
            if (T, p['id'], t) not in have:
                picks.append({'d': T, 'id': p['id'], 'n': p['n'], 'type': t, 'base': round(p['_offS'], 3), 'sig': p['_sig']})
    byid = {p['id']: p for p in players}
    for x in picks:
        if x.get('res'):
            continue
        age = (today - datetime.fromisoformat(x['d']).date()).days
        if age < 14:
            continue
        p = byid.get(x['id']); r = p.get('rec') if p else None
        if not r or r['gp'] < 4:
            if age > 20:
                x['res'] = 'void'
            continue
        now = offW(r['g'], r['a'], r['ppp'], r['sog']) / r['gp']
        x['after'] = round(now, 3)
        x['res'] = ('hit' if now >= x['base'] + .3 else 'miss') if x['type'] in ('add', 'brk') else ('hit' if now <= x['base'] - .3 else 'miss')
    picks = picks[-400:]
    graded = [x for x in picks if x.get('res') in ('hit', 'miss')]
    by = {t: [sum(1 for x in graded if x['type'] == t and x['res'] == 'hit'), sum(1 for x in graded if x['type'] == t)] for t in ('add', 'brk', 'sell')}
    note = 'Picks are logged every morning and graded after 14 days.'
    up = [x for x in graded if x['type'] in ('add', 'brk')]
    if len(up) >= 20:
        changed = []
        for k in weights:
            hv = [x['sig'].get(k, 0) for x in up if x['res'] == 'hit']; mv = [x['sig'].get(k, 0) for x in up if x['res'] == 'miss']
            if hv and mv:
                hm, mm = sum(hv) / len(hv), sum(mv) / len(mv)
                if hm - mm > .1:
                    weights[k] = min(1.5, round(weights[k] * 1.1, 3)); changed.append(f'{k} up')
                elif mm - hm > .1:
                    weights[k] = max(.05, round(weights[k] * .9, 3)); changed.append(f'{k} down')
        hits = sum(1 for x in up if x['res'] == 'hit')
        note = f'Add/breakout calls are hitting {round(100 * hits / len(up))}% of the time.' + (f" Model re-weighted: {', '.join(changed)}." if changed else ' No weight changes today.')
    elif graded:
        note = f'{len(graded)} picks graded so far; the model starts re-weighting itself after 20 add/breakout grades.'
    report = {'graded': len(graded), 'hits': sum(1 for x in graded if x['res'] == 'hit'), 'by': by, 'note': note}

    for p in players:
        for k in [k for k in p if k.startswith('_')]:
            del p[k]

    out = dict(prev)
    out.update({'asof': T, 'players': players, 'sched': sched, 'season': season, 'weights': weights, 'picks': picks, 'report': report,
                'league': league if league else (prev.get('league') if prev.get('league_ts', '') >= (today - timedelta(days=2)).isoformat() else None),
                'note': 'NHL stats API and MoneyPuck advanced stats, refreshed automatically each morning.'})
    if league:
        out['league_ts'] = T
    if len(players) < 250:
        raise RuntimeError(f'only {len(players)} players built; keeping the old data')
    json.dump(out, open(DATA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    log.append(f'Wrote {len(players)} players, {len(picks)} picks')


if __name__ == '__main__':
    ok = True
    try:
        main()
    except Exception:
        ok = False
        log.append(traceback.format_exc()[-1500:])
    json.dump({'ok': ok, 'ran': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'log': log}, open(STATUS, 'w'), indent=1)
    print('\n'.join(log))
    sys.exit(0 if ok else 1)
