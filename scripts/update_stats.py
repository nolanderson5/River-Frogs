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


def get(url, tries=3, headers=None):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={**UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode('utf-8')
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def nhl_exp(exp):
    # Dec 17 2026: api.nhle.com/stats rejects anything not written the way NHL.com writes it ("Unsupported request (SEASON/CANONICAL_ORDER/...)").
    # Season filter must be a range in this order: gameTypeId=2 and seasonId<=X and seasonId>=X. Date filter: gameDate<="D 23:59:59" and gameDate>="D" and gameTypeId=2.
    m = re.fullmatch(r'\s*seasonId=(\d+) and gameTypeId=2\s*', exp)
    if m:
        return f'gameTypeId=2 and seasonId<={m[1]} and seasonId>={m[1]}'
    m = re.fullmatch(r'\s*gameDate>="([\d-]+)" and gameTypeId=2\s*', exp)
    if m:
        return f'gameDate<="{chicago_today().isoformat()} 23:59:59" and gameDate>="{m[1]}" and gameTypeId=2'
    return exp


def nhl_url(report, exp, sort, start, limit=100, agg='false', game='false'):
    # parameters in NHL.com's own order, compact sort JSON
    srt = json.dumps([{'property': sort, 'direction': 'DESC'}, {'property': 'playerId', 'direction': 'ASC'}] if sort != 'playerId' else [{'property': 'playerId', 'direction': 'ASC'}], separators=(',', ':'))
    pairs = [('isAggregate', agg), ('isGame', game), ('sort', srt), ('start', str(start)), ('limit', str(limit)), ('factCayenneExp', 'gamesPlayed>=1'), ('cayenneExp', nhl_exp(exp))]
    return f'https://api.nhle.com/stats/rest/en/{report}?' + '&'.join(f'{k}={urllib.parse.quote(v, safe="")}' for k, v in pairs)


def stats(report, exp, sort='points', extra='', cap=1200):
    out, start = [], 0
    ex = dict(urllib.parse.parse_qsl(extra)) if extra else {}
    while start < cap:
        url = nhl_url(report, exp, sort, start, agg=ex.get('isAggregate', 'false'), game=ex.get('isGame', 'false'))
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


IR_SLOT = 8  # ESPN hockey lineupSlotId for injured reserve (0 C, 1 LW, 2 RW, 3 F, 4 D, 5 G, 6 UTIL, 7 bench, 8 IR)
ESPN_POS = {1: 'C', 2: 'L', 3: 'R', 4: 'D', 5: 'G'}


def note_first(first, d, g):
    """Remember the earliest start time (UTC) of each game day and which game it is."""
    t = g.get('startTimeUTC')
    if not t:
        return
    e = first.setdefault(d, {})
    e.setdefault('tm', {})[g['awayTeam']['abbrev'] + '@' + g['homeTeam']['abbrev']] = t  # every game's start time
    if 't0' not in e or t < e['t0']:
        e['t0'] = t
        e['f0'] = [g['awayTeam']['abbrev'], g['homeTeam']['abbrev']]


def rescue(nm, pl, pool, norm, build_skater, build_goalie, players):
    """A fantasy-rostered player who isn't in our kept list (usually injured, so few games).
    Build him from the full NHL stats, or as an empty card if he hasn't played this season."""
    hit = pool.get(norm(nm))
    if hit:
        p = build_skater(hit[1]) if hit[0] == 'S' else build_goalie(hit[1])
    else:
        t, nhl, pos = '', None, ESPN_POS.get(pl.get('defaultPositionId'))
        try:
            js = json.loads(get('https://search.d3.nhle.com/api/v1/search/player?' + urllib.parse.urlencode({'culture': 'en-us', 'limit': 5, 'q': nm, 'active': 'true'}), tries=1))
            m = next((x for x in js if norm(x.get('name', '')) == norm(nm)), None)
            if m:
                t, nhl = m.get('teamAbbrev') or '', int(m.get('playerId')) if m.get('playerId') else None
                pos = pos or m.get('positionCode')
        except Exception:
            pass
        if not pos:
            return None
        if pos == 'G':
            p = {'id': slug(nm), 'nhl': nhl, 'n': nm, 't': t, 'pos': 'G', 'sl': 'G', 'gp': 0, 'rem': 0,
                 's': {'W': 0, 'GA': 0, 'SV': 0, 'SO': 0, 'OTL': 0, 'L': 0, 'GP': 0}, 'svp': 0}
        else:
            p = {'id': slug(nm), 'nhl': nhl, 'n': nm, 't': t, 'pos': 'D' if pos == 'D' else 'F', 'sl': pos, 'gp': 0, 'rem': 0, 'toi': 0,
                 's': {k: 0 for k in SC}, 'est': True}
        p['stub'] = 1
    if any(x['id'] == p['id'] for x in players):
        return p['id']
    players.append(p)
    return p['id']


def ics(season, today):
    """Calendar feed: every day's first puck drop, with a 30-minute heads-up for the streaming cutoff."""
    T = today.isoformat()
    now = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ode to Pain Scout//Puck drop//EN', 'CALSCALE:GREGORIAN',
           'X-WR-CALNAME:OTP Scout - first puck drop', 'X-PUBLISHED-TTL:PT12H', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H']
    for d in (season or {}).get('days', []):
        if d['d'] < T or not d.get('t0'):
            continue
        st = datetime.fromisoformat(d['t0'].replace('Z', '+00:00'))
        a, h = d.get('f0') or ['', '']
        n = len(d.get('g', []))
        out += ['BEGIN:VEVENT', f"UID:puckdrop-{d['d']}@odetopain-scout", f'DTSTAMP:{now}',
                f"DTSTART:{st.strftime('%Y%m%dT%H%M%SZ')}", f"DTEND:{(st + timedelta(minutes=15)).strftime('%Y%m%dT%H%M%SZ')}",
                f'SUMMARY:First puck drop: {a} @ {h} (streaming cutoff)',
                f"DESCRIPTION:{n} NHL game{'s' if n != 1 else ''} today. Set your lineup and streamers before this one starts.",
                'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Streaming cutoff in 30 minutes',
                'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT']
    out.append('END:VCALENDAR')
    return '\r\n'.join(out) + '\r\n'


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
    # hat tricks: the NHL's season totals don't list them, so count 3+ goal games in our own game logs
    hats = {}
    try:
        for _id, rows in (json.load(open('gamelog.json')).get('s') or {}).items():
            hats[int(_id)] = sum(1 for x in rows if x[3] >= 3)
        log.append(f'Hat tricks: {sum(hats.values())}')
    except Exception as e:
        log.append(f'Hat tricks failed (season points will be low): {e}')
    # backup for the last-14-days line: the NHL's aggregate query sometimes leaves out or undercounts players who did play (e.g. Josh Doan, Dec 14),
    # and a missing line made the app call them "not playing". Fill the gaps from our own game logs.
    try:
        _gl = (json.load(open('gamelog.json')).get('s') or {})
        for _id, rows in _gl.items():
            _pid = int(_id)
            rr = [x for x in rows if x[0] >= since]
            if _pid in rec and rec[_pid].get('gamesPlayed', 0) >= len(rr):
                continue
            if rr:
                rec[_pid] = {'gamesPlayed': len(rr), 'goals': sum(x[3] for x in rr), 'assists': sum(x[4] for x in rr), 'ppPoints': sum(x[5] for x in rr),
                             'shots': sum(x[7] for x in rr), 'timeOnIcePerGame': sum(x[11] for x in rr) / len(rr)}
    except Exception as e:
        print('recent backup from game logs failed:', e)
    gl = stats('goalie/summary', base, 'gamesStarted')
    bios = {}
    for rep_, srt in (('skater/bios', 'playerId'), ('goalie/bios', 'playerId')):
        try:
            for r in stats(rep_, base, srt):
                bios[r.get('playerId')] = r
        except Exception as e:
            log.append(f'{rep_} unavailable: {str(e)[:60]}')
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
    summ_all = list(summ)  # everyone, so injured guys on fantasy rosters (IR) can still be found later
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

    def build_skater(r):
        pid = r['playerId']; t = team(r.get('teamAbbrevs')); gp = r['gamesPlayed']; Tg = max(tgp.get(t, gp), gp)
        rl = real.get(pid, {})
        p = {'id': slug(r['skaterFullName']), 'nhl': pid, 'n': r['skaterFullName'], 't': t,
             'pos': 'D' if r.get('positionCode') == 'D' else 'F', 'sl': r.get('positionCode'), 'gp': gp,
             'rem': round((82 - Tg) * min(1, gp / Tg)), 'toi': round(f(r.get('timeOnIcePerGame'))),
             's': {'G': r.get('goals', 0), 'A': r.get('assists', 0), 'PIM': r.get('penaltyMinutes', 0), 'PPP': r.get('ppPoints', 0),
                   'SHP': r.get('shPoints', 0), 'HAT': hats.get(pid, 0), 'SOG': r.get('shots', 0), 'HIT': int(f(rl.get('hits'))),
                   'BLK': int(f(rl.get('blockedShots'))), 'PM': r.get('plusMinus', 0)}, 'est': pid not in real}
        q = pp.get(pid)
        if q and f(q.get('ppTimeOnIcePerGame')) > 0:
            pct = round(f(q.get('ppTimeOnIcePctPerGame')) * 100)
            p['pp'] = {'toi': round(f(q.get('ppTimeOnIcePerGame'))), 'pct': pct, 'u': 'PP1' if pct >= 60 else 'PP2' if pct >= 20 else None}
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
        return p

    def build_goalie(r):
        pid = r['playerId']; t = team(r.get('teamAbbrevs')); gs = r.get('gamesStarted', 0); Tg = max(tgp.get(t, r['gamesPlayed']), r['gamesPlayed'])
        p = {'id': slug(r['goalieFullName']), 'nhl': pid, 'n': r['goalieFullName'], 't': t, 'pos': 'G', 'sl': 'G', 'gp': gs,
             'rem': round((82 - Tg) * gs / max(1, Tg)),
             's': {'W': r.get('wins', 0), 'GA': r.get('goalsAgainst', 0), 'SV': r.get('saves', 0), 'SO': r.get('shutouts', 0),
                   'OTL': r.get('otLosses', 0), 'L': r.get('losses', 0), 'GP': r['gamesPlayed']},
             'svp': round(f(r.get('savePct')), 3)}
        a = mpg.get(str(pid), {}).get('all')
        if a:
            xg, ga, hrs = f(a.get('xGoals')), f(a.get('goals')), max(f(a.get('icetime')) / 3600, .01)
            p['adv'] = {'gsax': round(xg - ga, 1), 'gsax60': round((xg - ga) / hrs, 2)}
        return p

    for r in keep:
        players.append(build_skater(r))
    for r in gl:
        if r.get('gamesStarted', 0) >= 1:
            players.append(build_goalie(r))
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
        first = {}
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
                    note_first(first, d, g)
        sched = [dict({'d': k, 'g': v}, **first.get(k, {})) for k, v in sorted(sched.items())]
        log.append(f'Schedule: {len(sched)} days')
    except Exception as e:
        log.append(f'Schedule failed: {e}'); sched = prev.get('sched') or []

    # ---------- full-season schedule for the week planner ----------
    ss, sfirst = {}, {}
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
                        note_first(sfirst, day['date'], g)
            d0 += timedelta(days=7)
        days = sorted(ss)
        first = datetime.fromisoformat(days[0]).date()
        season = {'w1': (first - timedelta(days=first.weekday())).isoformat(), 'days': [dict({'d': k, 'g': ss[k]}, **sfirst.get(k, {})) for k in days]}
        log.append(f'Season schedule: {len(days)} game days from {days[0]}')
    except Exception as e:
        log.append(f'Season schedule failed: {str(e)[:80]}'); season = prev.get('season')

    # ---------- ESPN league (only works once the league is public) ----------
    league = None
    acquired = {}
    espn_moves = []
    espn_info = {}
    espn_cand = {}  # pid -> [(matched_by_espn_id, info)]; two ESPN players can share a name
    draft = prev.get('draft') or {}
    try:
        url = (f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/{ESPN_SEASON}/segments/0/leagues/{LEAGUE_ID}'
               '?view=mRoster&view=mTeam&view=mMatchupScore&view=mDraftDetail&view=mSettings')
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
        # every NHL player, including injured guys with few games, for rostered players we didn't keep
        pool = {}
        for r in summ_all:
            pool.setdefault(norm(r['skaterFullName']), ('S', r))
        for r in gl:
            pool.setdefault(norm(r['goalieFullName']), ('G', r))
        owner, miss, inj, slots, espn2pid = {}, [], {}, {}, {}
        for tm in js.get('teams', []):
            for ent in (tm.get('roster') or {}).get('entries', []):
                pl = ((ent.get('playerPoolEntry') or {}).get('player') or {})
                nm = pl.get('fullName')
                if not nm:
                    continue
                pid = full.get(norm(nm))
                if not pid:
                    parts = nm.split(); c = short.get(norm(parts[0][:1] + parts[-1]), [])
                    pid = c[0] if len(c) == 1 else None
                if not pid:
                    pid = rescue(nm, pl, pool, norm, build_skater, build_goalie, players)
                    if pid:
                        full[norm(nm)] = pid
                if not pid:
                    miss.append(nm); continue
                owner[pid] = teams[tm['id']]
                acquired[pid] = ent.get('acquisitionDate')
                if pl.get('id') is not None:
                    espn2pid[pl['id']] = pid
                sl = ent.get('lineupSlotId')
                slots[sl] = slots.get(sl, 0) + 1
                st = pl.get('injuryStatus') or ('OUT' if pl.get('injured') else None)
                rec_ = {}
                if sl == IR_SLOT:
                    rec_['ir'] = 1
                if st and st not in ('ACTIVE', 'NORMAL'):
                    rec_['st'] = st
                if rec_:
                    inj[pid] = rec_
        if miss:
            log.append(f'ESPN names not matched ({len(miss)}): ' + ', '.join(miss[:15]))
        log.append(f'ESPN lineup slots: {dict(sorted(slots.items(), key=lambda x: str(x[0])))}; injured/IR: {len(inj)}')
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
                        scores[teams[side['teamId']]] = round(f(pts), 2)
        # ---------- team identity + season story: logos, managers, records, results, rivalry history ----------
        tinfo, results, hist = {}, [], []
        try:
            mem = {m.get('id'): (m.get('firstName') or m.get('displayName') or '').strip() for m in js.get('members') or []}
            for tm in js.get('teams', []):
                trec = ((tm.get('record') or {}).get('overall') or {})
                tinfo[teams[tm['id']]] = {
                    'id': tm['id'], 'abbrev': tm.get('abbrev') or '', 'logo': tm.get('logo') or '', 'oid': (tm.get('owners') or [None])[0],
                    'mgr': [mem.get(o) for o in (tm.get('owners') or []) if mem.get(o)][:2],
                    'w': trec.get('wins', 0), 'l': trec.get('losses', 0), 't': trec.get('ties', 0),
                    'pf': round(f(trec.get('pointsFor', 0)), 1), 'pa': round(f(trec.get('pointsAgainst', 0)), 1),
                    'div': tm.get('divisionId'), 'seed': tm.get('playoffSeed'), 'streak': f"{(trec.get('streakType') or '')[:1]}{trec.get('streakLength') or ''}"}
            # logos saved in the repo (logos/<ESPN team id>.png|jpg|svg) win: ESPN hides uploaded logos from logged-out viewers
            for nm_, t_ in tinfo.items():
                for ext in ('png', 'jpg', 'jpeg', 'svg', 'webp'):
                    if os.path.exists(f"logos/{t_['id']}.{ext}"):
                        t_['logo'] = f"logos/{t_['id']}.{ext}"; break
            for g in js.get('schedule', []):
                h, aw = g.get('home') or {}, g.get('away') or {}
                if g.get('winner') in (None, 'UNDECIDED') or h.get('teamId') not in teams or aw.get('teamId') not in teams:
                    continue
                results.append([g.get('matchupPeriodId'), teams[h['teamId']], round(f(h.get('totalPoints', 0)), 2), teams[aw['teamId']], round(f(aw.get('totalPoints', 0)), 2), str(g.get('winner'))[:1]])  # H / A / T: ESPN breaks level scores
            # earlier seasons (team ids stay the same, so map them to this year's names)
            for yr in range(int(ESPN_SEASON) - 1, int(ESPN_SEASON) - 6, -1):
                hj = None
                for u in (f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/{yr}/segments/0/leagues/{LEAGUE_ID}?view=mMatchupScore&view=mTeam',
                          f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/leagueHistory/{LEAGUE_ID}?seasonId={yr}&view=mMatchupScore&view=mTeam'):
                    try:
                        hj = json.loads(get(u, tries=1))
                        if isinstance(hj, list):
                            hj = hj[0] if hj else None
                        if hj and hj.get('schedule'):
                            break
                    except Exception as e:
                        log.append(f'history {yr}: {str(e)[:60]}')
                        hj = None
                if not hj:
                    break
                n0 = len(hist)
                for g in hj.get('schedule', []) or []:
                    h, aw = g.get('home') or {}, g.get('away') or {}
                    if g.get('winner') in (None, 'UNDECIDED') or h.get('teamId') not in teams or aw.get('teamId') not in teams:
                        continue
                    hist.append([yr, g.get('matchupPeriodId'), teams[h['teamId']], round(f(h.get('totalPoints', 0)), 1), teams[aw['teamId']], round(f(aw.get('totalPoints', 0)), 1), 1 if g.get('playoffTierType') not in (None, 'NONE') else 0])
                if len(hist) == n0:
                    break
            log.append(f'ESPN teams: {len(tinfo)} with logos {sum(1 for t in tinfo.values() if t["logo"])}; results this season {len(results)}; past-season games {len(hist)}')
        except Exception as e:
            log.append(f'team info failed: {e}')
        # ---------- recent activity: ESPN's transaction log for the last ~3 weeks ----------
        try:
            base = url.split('?')[0]
            sp = int(js.get('scoringPeriodId') or 0)
            raw = []
            # first run with the season ledger: backfill every scoring period once; after that, the last ~3 weeks
            for per in range(1 if not prev.get('ledger') else max(1, sp - 21), sp + 1):
                try:
                    tj = json.loads(get(f'{base}?view=mTransactions2&scoringPeriodId={per}', tries=1))
                except Exception:
                    continue
                for t in tj.get('transactions') or []:
                    if t.get('status') != 'EXECUTED':
                        continue
                    for it in t.get('items') or []:
                        if it.get('type') in ('ADD', 'DROP', 'TRADE'):
                            raw.append((t.get('processDate') or t.get('proposedDate') or 0, it))
            names_seen = []
            dpicks = [x for x in ((js.get('draftDetail') or {}).get('picks') or []) if x.get('playerId')]
            unknown = sorted({it['playerId'] for _, it in raw if it.get('playerId') not in espn2pid} | {x['playerId'] for x in dpicks if x['playerId'] not in espn2pid})
            if unknown:
                plist = []
                pbase = f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/{ESPN_SEASON}/players?view=players_wl'
                for hdr in ({'X-Fantasy-Filter': json.dumps({'filterActive': {'value': True}})}, None):
                    try:
                        plist = json.loads(get(pbase, tries=1, headers=hdr)); break
                    except Exception as e:
                        log.append(f'player list failed: {str(e)[:60]}')
                log.append(f'player list returned {len(plist) if isinstance(plist, list) else 0}')
                want = set(unknown)
                for pl in plist if isinstance(plist, list) else []:
                    if pl.get('id') not in want:
                        continue
                    nm = pl.get('fullName')
                    pid = full.get(norm(nm)) if nm else None
                    if not pid and nm:
                        parts = nm.split(); c = short.get(norm(parts[0][:1] + parts[-1]), [])
                        pid = c[0] if len(c) == 1 else None
                    if not pid and nm:
                        pid = rescue(nm, pl, pool, norm, build_skater, build_goalie, players)
                        if pid:
                            full[norm(nm)] = pid
                    if pid:
                        espn2pid[pl['id']] = pid
                    elif nm:
                        names_seen.append(nm)
            log.append('Activity names not in player list: ' + ', '.join(names_seen[:25]))
            log.append(f'ESPN activity: {len(unknown)} unknown players, {sum(1 for u in unknown if u in espn2pid)} resolved by lookup')
            for ms, it in raw:
                pid = espn2pid.get(it.get('playerId'))
                if not pid or not ms:
                    continue
                d = (datetime.fromtimestamp(ms / 1000, tz=timezone.utc) - timedelta(hours=6)).date().isoformat()
                fr, to = teams.get(it.get('fromTeamId')), teams.get(it.get('toTeamId'))
                if it['type'] == 'ADD' and to:
                    espn_moves.append({'d': d, 'id': pid, 'type': 'add', 'team': to})
                elif it['type'] == 'DROP' and fr:
                    espn_moves.append({'d': d, 'id': pid, 'type': 'drop', 'team': fr})
                elif it['type'] == 'TRADE' and fr and to:
                    espn_moves.append({'d': d, 'id': pid, 'type': 'trade', 'team': fr, 'to': to})
            log.append(f'ESPN activity: {len(raw)} transaction items, {len(espn_moves)} matched to players')
            for x in dpicks:
                pid = espn2pid.get(x['playerId'])
                if pid:
                    draft[pid] = {'r': x.get('roundId'), 'o': x.get('overallPickNumber'), 'team': teams.get(x.get('teamId'), ''), 'k': 1 if x.get('keeper') else 0}
            log.append(f'ESPN draft: {len(dpicks)} picks, {len(draft)} matched')
        except Exception as e:
            log.append(f'ESPN activity unavailable: {str(e)[:80]}')
        # ---------- ESPN projections + ownership (credible, in this league's exact scoring) ----------
        try:
            kplayers = []
            for off in range(0, 1000, 100):
                flt = {'players': {'filterStatus': {'value': ['FREEAGENT', 'WAIVERS', 'ONTEAM']}, 'limit': 100, 'offset': off,
                                   'sortPercOwned': {'sortPriority': 1, 'sortAsc': False}}}
                try:
                    kj = json.loads(get(f"{url.split('?')[0]}?view=kona_player_info", tries=2, headers={'X-Fantasy-Filter': json.dumps(flt)}))
                except Exception as e:
                    log.append(f'ESPN players page {off} failed: {str(e)[:60]}'); break
                page = kj.get('players') or []
                kplayers += page
                if len(page) < 100:
                    break
            log.append(f'ESPN player pages: {len(kplayers)} players, {sum(1 for e in kplayers if (e.get("player") or {}).get("stats"))} with stats')
            n_es = 0
            for e in kplayers:
                pl = e.get('player') or {}
                pid = espn2pid.get(pl.get('id'))
                nm = pl.get('fullName')
                if not pid and nm:
                    pid = full.get(norm(nm))
                    if not pid:
                        parts = nm.split(); c = short.get(norm(parts[0][:1] + parts[-1]), [])
                        pid = c[0] if len(c) == 1 else None
                if not pid:
                    continue
                own = pl.get('ownership') or {}
                pj = act = None
                for st in pl.get('stats') or []:
                    if str(st.get('seasonId')) == str(ESPN_SEASON) and st.get('statSplitTypeId') == 0:
                        if st.get('statSourceId') == 1:
                            pj = st.get('appliedAverage')
                        elif st.get('statSourceId') == 0:
                            act = st.get('appliedAverage')
                rt = ((e.get('ratings') or {}).get('0') or {})
                byid = espn2pid.get(pl.get('id')) == pid
                espn_cand.setdefault(pid, []).append((byid, {k: v for k, v in {'own': round(own.get('percentOwned') or 0, 1), 'chg': round(own.get('percentChange') or 0, 1),
                                  'pj': round(pj, 2) if pj else None, 'act': round(act, 2) if act else None,
                                  'rk': rt.get('totalRanking') or None, 'prk': rt.get('positionalRanking') or None}.items() if v is not None}))
                n_es += 1
            log.append(f'ESPN projections/ownership: {n_es} players')
        except Exception as e:
            log.append(f'ESPN projections unavailable: {str(e)[:80]}')
        if teams and owner:
            me = next((n for n in teams.values() if 'riverfrogs' in n.lower().replace(' ', '')), None)
            # playoff format + each matchup week's real dates (ESPN scoring periods are days; anchor on today's period)
            po = None
            try:
                ss = ((js.get('settings') or {}).get('scheduleSettings')) or {}
                spn = int(js.get('scoringPeriodId') or 0)
                pday = lambda i: (today - timedelta(days=spn - int(i))).isoformat()
                mp, raw = {}, ss.get('matchupPeriods') or {}
                # hockey leagues usually list matchup periods as ids, not day-level scoring periods: only date them when they really are days
                if spn and raw and max((int(x) for v in raw.values() for x in (v or [0])), default=0) > len(raw):
                    for k, v in raw.items():
                        v = [int(x) for x in v or []]
                        if v:
                            mp[str(k)] = [pday(min(v)), pday(max(v))]
                po = {'teams': ss.get('playoffTeamCount'), 'len': ss.get('playoffMatchupPeriodLength') or 1,
                      'reg': ss.get('matchupPeriodCount'), 'n': len(raw) or None, 'mp': mp,
                      'divs': [{'id': d.get('id'), 'name': d.get('name') or ''} for d in ss.get('divisions') or []],
                      'rule': ss.get('playoffSeedingRule')}
                log.append(f"Playoffs: {po['teams']} teams, rounds of {po['len']} week(s) after week {po['reg']}; {len(mp)} matchup periods dated; {len(po['divs'])} divisions, seeding rule {po['rule']}")
            except Exception as e:
                log.append(f'playoff settings failed: {str(e)[:60]}')
            league = {'me': me, 'owner': owner, 'inj': inj, 'matchups': matchups, 'scores': scores, 'weeks': allwk, 'cur': cur,
                      'teams': tinfo, 'results': results, 'hist': hist, 'po': po or (prev.get('league') or {}).get('po')}
            log.append(f'ESPN: {len(teams)} teams, {len(owner)} rostered players')
        else:
            log.append('ESPN: no roster data (league probably private)')
    except Exception as e:
        log.append(f'ESPN unavailable: {str(e)[:80]}')

    # ---------- league transactions: diff rosters against the last refresh ----------
    moves = prev.get('moves') or []
    ledger = prev.get('ledger') or []
    try:
        old = ((prev.get('league') or {}).get('owner')) or {}
        new = (league or {}).get('owner') or {}
        if old and new and len(new) >= .8 * len(old):
            ids = {p['id'] for p in players}
            have = {(m['d'], m['id'], m['type'], m['team']) for m in moves}
            for pid, tm in old.items():
                if any(m['id'] == pid and m['d'] >= (today - timedelta(days=2)).isoformat() for m in espn_moves):
                    continue
                if pid in ids and new.get(pid) != tm:
                    if new.get(pid):
                        rec_ = {'d': T, 'id': pid, 'type': 'trade', 'team': tm, 'to': new[pid]}
                    else:
                        rec_ = {'d': T, 'id': pid, 'type': 'drop', 'team': tm}
                    if (rec_['d'], pid, rec_['type'], tm) not in have:
                        moves.append(rec_)
            for pid, tm in new.items():
                if any(m['id'] == pid and m['d'] >= (today - timedelta(days=2)).isoformat() for m in espn_moves):
                    continue
                if pid in ids and not old.get(pid) and (T, pid, 'add', tm) not in have:
                    moves.append({'d': T, 'id': pid, 'type': 'add', 'team': tm})
        have = {(m['d'], m['id'], m['type'], m['team']) for m in moves}
        for m in espn_moves:
            k = (m['d'], m['id'], m['type'], m['team'])
            if k not in have:
                have.add(k); moves.append(m)
        moves.sort(key=lambda m: m['d'])
        cut = (today - timedelta(days=30)).isoformat()
        moves = [m for m in moves if m['d'] >= cut][-300:]
        log.append(f'League moves logged: {len(moves)} in the last 30 days')
        # season-long ledger (never trimmed) for the app's move report card
        lk = lambda m: (m['d'], m['id'], m['type'], m['team'])
        ledger = list(prev.get('ledger') or []); lh = {lk(m) for m in ledger}
        for m in list(moves) + espn_moves:
            if lk(m) not in lh:
                lh.add(lk(m)); ledger.append(m)
        # trades ESPN's log leaves out (Dec 28: Johnston, Byram, Hutson and Stankoven): replay draft + moves, and where the last owner
        # isn't today's owner, add the missing move on the day ESPN says he was acquired
        def in_order(moves, start):
            """ESPN gives a day, not a time: put one player's moves of one day in the order that is possible (nobody drops a player he doesn't have)."""
            out, own, groups = [], dict(start), {}
            for m in sorted(moves, key=lambda m: m['d']):
                groups.setdefault((m['d'], m['id']), []).append(m)
            for (_, pid), q in groups.items():
                while q:
                    o = own.get(pid) or ''
                    ok = lambda m: (m.get('team') or '').strip() == o if m['type'] == 'drop' else (not o if m['type'] == 'add' else True)
                    m = q.pop(next((i for i, m in enumerate(q) if ok(m)), 0)); tm = (m.get('team') or '').strip()
                    own[pid] = ('' if tm == o else o) if m['type'] == 'drop' else ((m.get('to') or '').strip() or tm)
                    out.append(m)
            return out
        held = {pid: (x.get('team') or '').strip() for pid, x in (draft or prev.get('draft') or {}).items()}
        drafted = dict(held); ledger = in_order(ledger, drafted)
        for m in ledger:
            tm = (m.get('team') or '').strip()
            if m['type'] == 'add':
                held[m['id']] = tm
            elif m['type'] == 'trade':
                held[m['id']] = (m.get('to') or '').strip()
            elif held.get(m['id']) == tm:
                held[m['id']] = ''
        fixed = []
        for pid, tm in ((league or {}).get('owner') or {}).items():
            was, ms = held.get(pid) or '', acquired.get(pid)
            if was == tm.strip() or not ms or any(m['id'] == pid and m['d'] >= (today - timedelta(days=2)).isoformat() for m in ledger):
                continue
            d = (datetime.fromtimestamp(ms / 1000, tz=timezone.utc) - timedelta(hours=6)).date().isoformat()
            m = {'d': d, 'id': pid, 'type': 'trade', 'team': was, 'to': tm} if was else {'d': d, 'id': pid, 'type': 'add', 'team': tm}
            if lk(m) not in lh:
                lh.add(lk(m)); ledger.append(m); fixed.append(f"{pid} {was or 'nobody'} -> {tm.strip()} {d}")
        log.append('Moves missing from ESPN log: ' + ('; '.join(fixed) or 'none'))
        ledger = in_order(ledger, drafted)
        log.append(f'Season ledger: {len(ledger)} moves')
    except Exception as e:
        log.append(f'Move tracking skipped: {e}')

    # ---------- self-grading picks ----------
    weights = {**W0, **(prev.get('weights') or {})}
    try:
        _ai = json.load(open('ai.json'))
    except Exception:
        _ai = {}
    try:
        _lb = json.load(open('lines.json'))
    except Exception:
        _lb = {}
    lines = _lb.get('lines') or _ai.get('lines') or prev.get('lines') or {}
    pp1 = {slug(n) for x in lines.values() for n in (x.get('pp1') or [])}
    pp2 = {slug(n) for x in lines.values() for n in (x.get('pp2') or [])}
    inlu = {slug(n) for x in lines.values() if x.get('pp1') for l in (x.get('f') or []) + (x.get('d') or []) for n in l}  # in tonight's lineup, so the posted PP units decide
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
        isp1 = p['id'] in pp1 or (p['id'] not in pp2 and p['id'] not in inlu and p.get('pp', {}).get('u') == 'PP1')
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
    chg = {slug(c.get('player', '')) for c in (_lb.get('linechg') or _ai.get('linechg') or prev.get('linechg') or []) if c.get('dir') == 'up'}
    sk = [p for p in players if p['pos'] != 'G' and p['gp'] >= 10]
    isadd = lambda p: p['_vor'] >= .2 or (p['_brk'] > 1 and p['_vor'] > -.4) or p['id'] in chg
    lists = {'add': sorted([p for p in sk if p['_free']], key=lambda p: -((2 if isadd(p) else 0) + p['_vor'] + .4 * p['_sig']['trend']))[:8],
             'brk': sorted([p for p in sk if p['_brk'] > .6 and not p['_elite']], key=lambda p: -p['_brk'])[:8],
             'sell': sorted([p for p in sk if p['_vor'] > 0 and p['_sell'] > .4 and not p['_elite']], key=lambda p: -p['_sell'])[:8]}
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

    # ---------- league-wide injury report (ESPN), so free agents show injuries too ----------
    injuries = prev.get('injuries') or {}
    try:
        import unicodedata
        nz = lambda n: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', n or '').encode('ascii', 'ignore').decode().lower())
        byname = {nz(p['n']): p['id'] for p in players}
        js = json.loads(get('https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/injuries', tries=2))
        got = {}
        for tm in js.get('injuries', []):
            for it in tm.get('injuries', []):
                a = it.get('athlete') or {}
                pid = byname.get(nz(a.get('displayName') or a.get('fullName')))
                if not pid:
                    continue
                det = it.get('details') or {}
                got[pid] = {'st': it.get('status') or (it.get('type') or {}).get('description') or 'Out',
                            'note': (it.get('shortComment') or '')[:180],
                            'ret': str(det.get('returnDate') or '')[:10],
                            'type': det.get('type') or ''}
        if got or js.get('injuries') is not None:
            injuries = got
        log.append(f'Injury report: {len(got)} players')
    except Exception as e:
        log.append(f'Injury report failed, keeping the last one: {e}')

    # ---------- jersey numbers (NHL team rosters; last known number kept if a call fails) ----------
    prev_no = {p['id']: p['no'] for p in (prev.get('players') or []) if p.get('no') is not None}
    nums = {}; ros = {}
    try:
        from concurrent.futures import ThreadPoolExecutor
        def fetch_ros(t):
            try:
                j = json.loads(get(f'https://api-web.nhle.com/v1/roster/{t}/current', tries=2))
            except Exception:
                return {}
            for grp in ('forwards', 'defensemen', 'goalies'):
                for x in (j.get(grp) or []):
                    if x.get('id'):
                        ros[x['id']] = (f"{(x.get('firstName') or {}).get('default', '')} {(x.get('lastName') or {}).get('default', '')}".strip(), t, x.get('positionCode') or 'C')
            return {x['id']: x.get('sweaterNumber') for grp in ('forwards', 'defensemen', 'goalies') for x in (j.get(grp) or []) if x.get('id')}
        with ThreadPoolExecutor(8) as ex:
            for m in ex.map(fetch_ros, sorted({p['t'] for p in players if p.get('t')})):
                nums.update(m)
    except Exception as e:
        log.append(f'Jersey numbers failed: {e}')
    for p in players:
        n = nums.get(p.get('nhl'))
        if n is not None:
            p['no'] = n
        elif p['id'] in prev_no:
            p['no'] = prev_no[p['id']]

    # ---------- search index: every NHL player this season who isn't in `players` (3 games or fewer, depth players, call-ups, fresh roster adds) ----------
    # idx = [{nhl, n, t, pos, sl, gp, s, no}] — same stat keys as players[] so the app can score them with the league's settings
    idx = prev.get('idx') or []
    try:
        have = {p.get('nhl') for p in players}; ix = {}
        for r in summ_all:
            if r['playerId'] not in have:
                q = build_skater(r); ix[r['playerId']] = {k: q[k] for k in ('nhl', 'n', 't', 'pos', 'sl', 'gp', 's')}
        for r in gl:
            if r['playerId'] not in have:
                q = build_goalie(r); ix[r['playerId']] = {k: q[k] for k in ('nhl', 'n', 't', 'pos', 'sl', 'gp', 's')}
        for i, (nm, t, sl) in ros.items():
            if i in have:
                continue
            if i in ix:
                ix[i]['t'] = t  # current team, after a trade or call-up
            elif nm:
                ix[i] = {'nhl': i, 'n': nm, 't': t, 'pos': sl if sl in ('D', 'G') else 'F', 'sl': sl, 'gp': 0, 's': {}}
        for i, q in ix.items():
            if nums.get(i) is not None:
                q['no'] = nums[i]
        if len(ix) >= 50:
            idx = sorted(ix.values(), key=lambda q: -q['gp'])
        log.append(f'Search index: {len(ix)} more NHL players')
    except Exception as e:
        log.append(f'Search index failed, keeping the last one: {e}')

    # ---------- career lines for the card back (NHL regular seasons; once a day, carried over otherwise) ----------
    # players[].car = [[season "2025-26", team, gp, g, a, pts, ppp, sog]] (goalies: [season, team, gp, w, sv%, gaa, so]), newest first, max 6
    prev_car = {p['id']: p['car'] for p in (prev.get('players') or []) if p.get('car')}
    car_ts = prev.get('car_ts')
    # players[].bio = {c: birth country (3 letters), city, st: state/province, ht: inches, wt: lb, gp/g/a/pts: NHL career regular-season totals} — same landing call; the app uses it for real touches in each player's Keep room (flag, hometown, milestones)
    prev_bio = {p['id']: p['bio'] for p in (prev.get('players') or []) if p.get('bio')}
    if not (car_ts == T and len(prev_car) > 100 and len(prev_bio) > 100):
        from concurrent.futures import ThreadPoolExecutor
        own_ids = set(((league or {}).get('owner') or {}).keys())
        want = [p for p in players if p.get('nhl') and not p.get('stub')]
        want.sort(key=lambda p: (p['id'] not in own_ids, -(p.get('gp') or 0)))
        want = want[:450]
        def fetch_car(p):
            try:
                j = json.loads(get(f'https://api-web.nhle.com/v1/player/{p["nhl"]}/landing', tries=2))
            except Exception:
                return p['id'], None, None
            ct = ((j.get('careerTotals') or {}).get('regularSeason')) or {}
            bio = {k: v for k, v in {'c': j.get('birthCountry'), 'city': (j.get('birthCity') or {}).get('default'), 'st': (j.get('birthStateProvince') or {}).get('default'),
                   'ht': j.get('heightInInches'), 'wt': j.get('weightInPounds'), 'gp': ct.get('gamesPlayed'), 'g': ct.get('goals'), 'a': ct.get('assists'), 'pts': ct.get('points'),
                   'w': ct.get('wins'), 'so': ct.get('shutouts')}.items() if v not in (None, '')}
            rows = {}
            for r in j.get('seasonTotals') or []:
                if r.get('leagueAbbrev') != 'NHL' or r.get('gameTypeId') != 2:
                    continue
                sid = str(r.get('season') or '')
                if len(sid) != 8:
                    continue
                key = f'{sid[:4]}-{sid[6:]}'
                tm = ((r.get('teamCommonName') or {}).get('default')) or ((r.get('teamName') or {}).get('default')) or ''
                if p['pos'] == 'G':
                    row = [key, tm, r.get('gamesPlayed') or 0, r.get('wins') or 0, round(r.get('savePctg') or 0, 3), round(r.get('goalsAgainstAvg') or 0, 2), r.get('shutouts') or 0]
                else:
                    row = [key, tm, r.get('gamesPlayed') or 0, r.get('goals') or 0, r.get('assists') or 0, r.get('points') or 0, r.get('powerPlayPoints') if r.get('powerPlayPoints') is not None else (r.get('powerPlayGoals') or 0), r.get('shots') or 0]
                if key in rows:  # traded mid-season: add the lines up, keep the last team
                    o = rows[key]
                    if p['pos'] == 'G':
                        o[2] += row[2]; o[3] += row[3]; o[6] += row[6]; o[1] = tm
                    else:
                        for i in range(2, 8):
                            o[i] += row[i]
                        o[1] = tm
                else:
                    rows[key] = row
            car = sorted(rows.values(), key=lambda x: x[0], reverse=True)[:6]
            return p['id'], (car or None), (bio or None)
        got = {}; gotb = {}
        try:
            with ThreadPoolExecutor(8) as ex:
                for pid, c, b in ex.map(fetch_car, want):
                    if c:
                        got[pid] = c
                    if b:
                        gotb[pid] = b
        except Exception as e:
            log.append(f'Career lines failed: {str(e)[:80]}')
        if len(got) > 100:
            prev_car.update(got); car_ts = T
        prev_bio.update(gotb)
        log.append(f'Career lines: {len(got)} players refreshed')
    for p in players:
        if prev_car.get(p['id']):
            p['car'] = prev_car[p['id']]
        if prev_bio.get(p['id']):
            p['bio'] = prev_bio[p['id']]

    # ---------- NHL EDGE tracking (once a day; carried over otherwise) ----------
    prev_edge = {p['id']: p['edge'] for p in (prev.get('players') or []) if p.get('edge')}
    fresh = prev.get('edge_ts') == T and len(prev_edge) > 100
    edge_ts = prev.get('edge_ts')
    if not fresh:
        from concurrent.futures import ThreadPoolExecutor
        def pc_(x):
            return round(float(x), 3) if x is not None else None
        def fetch_edge(p):
            if not p.get('nhl') or p.get('stub'):
                return p['id'], None
            kind = 'goalie' if p['pos'] == 'G' else 'skater'
            try:
                j = json.loads(get(f'https://api-web.nhle.com/v1/edge/{kind}-detail/{p["nhl"]}/{SEASON}/2', tries=2))
            except Exception:
                return p['id'], None
            if kind == 'skater':
                ss, sp, z = j.get('topShotSpeed') or {}, (j.get('skatingSpeed') or {}), j.get('zoneTimeDetails') or {}
                sm, b20 = sp.get('speedMax') or {}, sp.get('burstsOver20') or {}
                dist = j.get('totalDistanceSkated') or {}
                hd = next((x for x in (j.get('sogSummary') or []) if x.get('locationCode') == 'high'), {})
                e = {'spd': pc_(sm.get('imperial')), 'spdP': pc_(sm.get('percentile')), 'b20': b20.get('value'), 'b20P': pc_(b20.get('percentile')),
                     'sht': pc_(ss.get('imperial')), 'shtP': pc_(ss.get('percentile')), 'dist': pc_(dist.get('imperial')), 'distP': pc_(dist.get('percentile')),
                     'oz': pc_(z.get('offensiveZoneEvPctg')), 'ozP': pc_(z.get('offensiveZoneEvPercentile')),
                     'hd': hd.get('shots'), 'hdP': pc_(hd.get('shotsPercentile')), 'hdG': hd.get('goals')}
            else:
                st = j.get('stats') or {}
                g9 = st.get('gamesAbove900') or {}
                hi = next((x for x in (j.get('shotLocationSummary') or []) if x.get('locationCode') == 'high'), {})
                e = {'q': pc_(g9.get('value')), 'qP': pc_(g9.get('percentile')), 'hdsv': pc_(hi.get('savePctg')), 'hdsvP': pc_(hi.get('savePctgPercentile')),
                     'hdsvL': pc_(hi.get('savePctgLeagueAvg'))}
            e = {k: v for k, v in e.items() if v is not None}
            return p['id'], (e or None)
        got = {}
        try:
            with ThreadPoolExecutor(8) as ex:
                for pid, e in ex.map(fetch_edge, players):
                    if e:
                        got[pid] = e
        except Exception as e:
            log.append(f'EDGE failed: {str(e)[:80]}')
        if len(got) > 100:
            prev_edge.update(got); edge_ts = T
        log.append(f'NHL EDGE: {len(got)} players refreshed')
    for p in players:
        if prev_edge.get(p['id']):
            p['edge'] = prev_edge[p['id']]

    try:
        inv = {v: k for k, v in espn2pid.items()}
        for p in players:
            if inv.get(p['id']) is not None:
                p['eid'] = inv[p['id']]
    except Exception:
        pass
    bad = []
    for p in players:
        cands = espn_cand.get(p['id']) or []
        if not cands:
            continue
        # guard against same-name mix-ups (e.g. two Elias Petterssons): pick the ESPN entry whose
        # actual average matches ours; an entry matched by ESPN id (from a league roster) is trusted
        mine = None
        st = p.get('s') or {}
        if p['pos'] != 'G' and (p.get('gp') or 0) >= 5:
            mine = sum(SC[k] * st.get(k, 0) for k in SC) / p['gp']
        def gap(c):
            return abs(mine - c[1]['act']) if (mine is not None and c[1].get('act') is not None) else 0
        cands.sort(key=lambda c: (not c[0], gap(c)))
        byid, e = cands[0]
        if not byid and len(cands) > 1:
            byid, e = min(cands, key=gap)
        if not byid and gap((byid, e)) > .5:
            bad.append(p['n']); continue
        p['espn'] = e
        espn_info[p['id']] = e
    if bad:
        log.append('ESPN match skipped (name mix-up): ' + ', '.join(bad[:10]))
    # sanity check: our fantasy pts/game vs ESPN's actual average in this league's scoring
    def _ppg(p):
        st = p.get('s') or {}
        if p['pos'] == 'G':
            n = st.get('GP') or p.get('gp') or 0
            tot = 3 * st.get('W', 0) - 1.5 * st.get('GA', 0) + .3 * st.get('SV', 0) + 3 * st.get('SO', 0) + 1 * st.get('OTL', 0)
        else:
            n = p.get('gp') or 0
            tot = sum(SC[k] * st.get(k, 0) for k in SC)
        return tot / n if n else None
    gaps = sorted([(abs(_ppg(p) - p['espn']['act']), p['n'], round(_ppg(p), 2), p['espn']['act']) for p in players
                   if p.get('espn', {}).get('act') and _ppg(p) is not None and (p.get('gp') or 0) >= 10])
    diffs = [g[0] for g in gaps]
    if gaps:
        log.append('Biggest scoring gaps vs ESPN: ' + '; '.join(f'{n} ours {a} espn {b}' for _, n, a, b in gaps[-5:]))
    if diffs:
        diffs.sort(); log.append(f'Scoring check vs ESPN: median gap {diffs[len(diffs)//2]:.2f} pts/g, 90th pct {diffs[int(len(diffs)*.9)]:.2f} over {len(diffs)} players')
    nb = 0
    for p in players:
        b = bios.get(p.get('nhl'))
        bd = (b or {}).get('birthDate')
        if bd:
            y, m_, d_ = map(int, bd[:10].split('-'))
            p['age'] = today.year - y - ((today.month, today.day) < (m_, d_)); nb += 1
            if b.get('draftRound'):
                p['nd'] = [b.get('draftYear'), b.get('draftRound'), b.get('draftOverall')]
    log.append(f'Ages for {nb} players')
    for p in players:
        for k in [k for k in p if k.startswith('_')]:
            del p[k]

    # Opponents (Dec 26): fantasy points each NHL team gives up to skaters per game vs the league average, from gamelog.json.
    # Pulled toward average by 10 games. +0.08 = gives up 8% more than normal. The app's oppAdj() uses half of it.
    oppf = prev.get('oppf') or {}
    try:
        gave = {}
        for rows in (json.load(open('gamelog.json')).get('s') or {}).values():
            for x in rows:
                g_, a_, ppp, shp, sog, pim, hit, blk = x[3:11]
                pts = 4*g_ + 2*a_ + ppp + 2*shp + .5*sog + .5*pim + .25*hit + .5*blk + (3 if g_ >= 3 else 0)
                t_ = gave.setdefault(x[1], {}); t_[x[0]] = t_.get(x[0], 0) + pts
        avg = [sum(v.values()) / len(v) for v in gave.values() if len(v) >= 5]
        if len(avg) >= 30:
            lg = sum(avg) / len(avg)
            oppf = {t_: round((sum(v.values()) + 10*lg) / (len(v) + 10) / lg - 1, 4) for t_, v in gave.items()}
            log.append(f'Opponent strength: {len(oppf)} teams')
    except Exception as e:
        log.append(f'Opponent strength failed: {str(e)[:80]}')

    out = dict(prev)
    out.update({'asof': T, 'oppf': oppf, 'updated': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'players': players, 'idx': idx, 'sched': sched, 'season': season, 'weights': weights, 'picks': picks, 'report': report, 'injuries': injuries, 'moves': moves, 'ledger': ledger, 'draft': draft, 'edge_ts': edge_ts, 'car_ts': car_ts,
                'league': league if league else (prev.get('league') if prev.get('league_ts', '') >= (today - timedelta(days=2)).isoformat() else None),
                'note': 'NHL stats API and MoneyPuck advanced stats, refreshed automatically each morning.'})
    if league:
        out['league_ts'] = T
    if len(players) < 250:
        raise RuntimeError(f'only {len(players)} players built; keeping the old data')
    json.dump(out, open(DATA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    log.append(f'Wrote {len(players)} players, {len(picks)} picks')
    if season and any(d.get('t0') for d in season.get('days', [])):
        open(os.path.join(ROOT, 'puckdrop.ics'), 'w', encoding='utf-8', newline='').write(ics(season, today))
        log.append('Wrote puckdrop.ics')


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
