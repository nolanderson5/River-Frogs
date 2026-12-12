"""League history (free GitHub Actions, once a week + on demand).
Builds history.json: every past Ode to Pain season ESPN will give us — teams, managers, records,
final finish, champion, and every matchup score — plus the uploaded team logos (saved to logos/).
ESPN hides past seasons and uploaded logos from logged-out visitors, so this uses the league
member's ESPN login cookies from the GitHub secrets ESPN_S2 and SWID when they're set.
No Claude usage."""
import json, os, sys, time, urllib.request, datetime

LEAGUE_ID = '1116025547'
CUR = 2027
BASE = 'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl'
UA = {'User-Agent': 'Mozilla/5.0 (OdeToPainScout; +https://github.com/nolanderson5/river-frogs)'}


def headers():
    h = dict(UA)
    s2, swid = os.environ.get('ESPN_S2', '').strip(), os.environ.get('SWID', '').strip()
    if s2 and swid:
        h['Cookie'] = f'espn_s2={s2}; SWID={swid}'
    return h


def get(url, raw=False):
    req = urllib.request.Request(url, headers=headers())
    with urllib.request.urlopen(req, timeout=40) as r:
        b = r.read()
        return (b, r.headers.get('Content-Type', '')) if raw else json.loads(b)


def season(yr):
    views = '?view=mTeam&view=mMatchupScore&view=mSettings&view=mDraftDetail&view=mRoster'
    for url in (f'{BASE}/seasons/{yr}/segments/0/leagues/{LEAGUE_ID}{views}', f'{BASE}/leagueHistory/{LEAGUE_ID}?seasonId={yr}{views.replace("?", "&")}'):
        try:
            js = get(url)
            if isinstance(js, list):
                js = js[0] if js else None
            if js and js.get('teams'):
                return js
        except Exception as e:
            print(yr, url.split('?')[0][-40:], 'failed:', str(e)[:60])
    return None


def pack(js, yr):
    mem = {m.get('id'): (m.get('firstName') or m.get('displayName') or '').strip() for m in js.get('members') or []}
    teams = []
    for t in js.get('teams') or []:
        rec = (t.get('record') or {}).get('overall') or {}
        teams.append({'id': t['id'], 'name': (t.get('name') or f"{t.get('location', '')} {t.get('nickname', '')}").strip(),
                      'abbrev': t.get('abbrev') or '', 'logo': t.get('logo') or '', 'oid': (t.get('owners') or [None])[0],
                      'mgr': [mem.get(o) for o in t.get('owners') or [] if mem.get(o)][:2],
                      'w': rec.get('wins', 0), 'l': rec.get('losses', 0), 't': rec.get('ties', 0),
                      'pf': round(rec.get('pointsFor', 0) or 0, 1), 'pa': round(rec.get('pointsAgainst', 0) or 0, 1),
                      'seed': t.get('playoffSeed'), 'final': t.get('rankCalculatedFinal') or t.get('rankFinal') or None})
    games = []
    for g in js.get('schedule') or []:
        h, a = g.get('home') or {}, g.get('away') or {}
        if g.get('winner') in (None, 'UNDECIDED') or 'teamId' not in h or 'teamId' not in a:
            continue
        po = g.get('playoffTierType') not in (None, 'NONE')
        if po and g.get('playoffTierType') != 'WINNERS_BRACKET':
            continue  # skip consolation games
        games.append([g.get('matchupPeriodId'), h['teamId'], round(h.get('totalPoints', 0) or 0, 1), a['teamId'], round(a.get('totalPoints', 0) or 0, 1), 1 if po else 0])
    done = any(t['final'] for t in teams)
    # end-of-season rosters with each player's fantasy points for that team, and the draft
    names, rosters = {}, {}
    for t in js.get('teams') or []:
        r = []
        for e in (t.get('roster') or {}).get('entries') or []:
            pe = e.get('playerPoolEntry') or {}
            pl = pe.get('player') or {}
            if pl.get('id') is None:
                continue
            names[pl['id']] = pl.get('fullName') or ''
            r.append([pl.get('fullName') or '', round(pe.get('appliedStatTotal') or 0, 1), {1: 'C', 2: 'LW', 3: 'RW', 4: 'D', 5: 'G'}.get(pl.get('defaultPositionId'), '')])
        if r:
            rosters[t['id']] = sorted(r, key=lambda x: -x[1])
    picks = []
    for p in ((js.get('draftDetail') or {}).get('picks') or []):
        picks.append([p.get('roundId'), p.get('overallPickNumber'), p.get('teamId'), p.get('playerId'), 1 if p.get('keeper') else 0])
    if picks:
        missing = [p[3] for p in picks if p[3] not in names]
        if missing:
            try:
                req = urllib.request.Request(f'{BASE}/seasons/{yr}/players?view=players_wl', headers={**headers(), 'X-Fantasy-Filter': json.dumps({'filterActive': None})})
                with urllib.request.urlopen(req, timeout=60) as r_:
                    for pl in json.loads(r_.read()):
                        if pl.get('id') in missing:
                            names[pl['id']] = pl.get('fullName') or ''
            except Exception as e:
                print(yr, 'player names failed:', str(e)[:60])
        pts = {n: v for r in rosters.values() for n, v, _ in r}
        picks = [[rd, ov, tid, names.get(pid, ''), kp, pts.get(names.get(pid, ''))] for rd, ov, tid, pid, kp in picks]
    return {'yr': yr, 'done': done, 'teams': teams, 'games': games, 'rosters': {str(k): v for k, v in rosters.items()}, 'draft': picks}


def main():
    try:
        old = json.load(open('history.json'))
    except Exception:
        old = {}
    seasons = {s['yr']: s for s in old.get('seasons') or []}
    logged_in = 'Cookie' in headers()
    print('ESPN login:', 'yes' if logged_in else 'no (past seasons and uploaded logos are usually locked)')
    # past seasons: fetch any we don't have yet (finished seasons never change)
    misses = 0
    for yr in range(CUR - 1, CUR - 21, -1):
        if yr in seasons and seasons[yr].get('done') and 'draft' in seasons[yr]:
            continue
        js = season(yr)
        if not js:
            misses += 1
            if misses >= 2:
                break
            continue
        misses = 0
        seasons[yr] = pack(js, yr)
        print(yr, len(seasons[yr]['teams']), 'teams', len(seasons[yr]['games']), 'games')
        time.sleep(0.5)
    # this season's uploaded logos (ESPN only serves them with a login)
    saved = 0
    if logged_in:
        os.makedirs('logos', exist_ok=True)
        try:
            cur = get(f'{BASE}/seasons/{CUR}/segments/0/leagues/{LEAGUE_ID}?view=mTeam')
            for t in cur.get('teams') or []:
                u = t.get('logo') or ''
                if 'mystique-api' not in u:
                    continue
                try:
                    b, ct = get(u, raw=True)
                    ext = 'png' if 'png' in ct else 'jpg' if 'jpe' in ct else 'svg' if 'svg' in ct else 'webp' if 'webp' in ct else 'png'
                    for e in ('png', 'jpg', 'svg', 'webp'):
                        if e != ext and os.path.exists(f"logos/{t['id']}.{e}"):
                            os.remove(f"logos/{t['id']}.{e}")
                    p = f"logos/{t['id']}.{ext}"
                    if not os.path.exists(p) or open(p, 'rb').read() != b:
                        open(p, 'wb').write(b); saved += 1
                except Exception as e:
                    print('logo', t['id'], 'failed:', str(e)[:60])
        except Exception as e:
            print('logos failed:', e)
    out = {'ts': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'login': logged_in,
           'seasons': [seasons[y] for y in sorted(seasons, reverse=True)]}
    if json.dumps(out['seasons'], sort_keys=True) == json.dumps(old.get('seasons'), sort_keys=True) and old.get('login') == logged_in and not saved:
        print('No changes'); return
    json.dump(out, open('history.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print('history.json:', len(out['seasons']), 'past seasons; logos updated:', saved)


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('history failed:', e); sys.exit(0)
