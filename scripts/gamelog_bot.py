"""Game logs (free GitHub Actions, twice a day).
Pulls every player's per-game stats from the NHL stats API (including hits and blocks, which
ESPN's game log leaves out) and writes gamelog.json, keyed by NHL player id:
  skaters: [date, opp, home(1/0), G, A, PPP, SHP, SOG, PIM, HIT, BLK, TOI-seconds, +/-]
  goalies: [date, opp, home(1/0), decision W/L/O/'', SA, SV, GA, SO(1/0), TOI-seconds, started(1/0)]
Only new days are fetched after the first run. No Claude usage."""
import json, sys, time, urllib.parse, urllib.request, datetime

SEASON = '20262027'
UA = {'User-Agent': 'Mozilla/5.0 (OdeToPainScout; +https://github.com/nolanderson5/river-frogs)'}


def get(url):
    for i in range(3):
        try:
            return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read())
        except Exception:
            if i == 2:
                raise
            time.sleep(3 * (i + 1))


def rows(report, since):
    # the NHL API stops at 10,000 rows per query, so ask one week at a time
    out, d0, end = [], datetime.date.fromisoformat(since), datetime.date.today() + datetime.timedelta(days=1)
    while d0 <= end:
        d1 = d0 + datetime.timedelta(days=7)
        # NHL.com's canonical date-range form (Dec 17 2026: other forms get 'Unsupported request'); inclusive, so stop the day before d1
        out += rows_window(report, f'gameDate<="{(d1 - datetime.timedelta(days=1)).isoformat()} 23:59:59" and gameDate>="{d0.isoformat()}" and gameTypeId=2')
        d0 = d1
    return out


def rows_window(report, exp):
    out, start = [], 0
    while True:
        srt = json.dumps([{'property': 'gameDate', 'direction': 'ASC'}, {'property': 'playerId', 'direction': 'ASC'}], separators=(',', ':'))
        pairs = [('isAggregate', 'false'), ('isGame', 'true'), ('sort', srt), ('start', str(start)), ('limit', '100'), ('factCayenneExp', 'gamesPlayed>=1'), ('cayenneExp', exp)]
        js = get(f'https://api.nhle.com/stats/rest/en/{report}?' + '&'.join(f'{k}={urllib.parse.quote(v, safe="")}' for k, v in pairs))
        data = js.get('data') or []
        out += data
        start += 100
        if len(data) < 100 or start >= (js.get('total') or 0) or start >= 9900:
            break
        time.sleep(0.15)
    return out


def main():
    try:
        old = json.load(open('gamelog.json'))
    except Exception:
        old = {}
    if old.get('v') != 2:
        old = {}  # rebuild once (first version was cut off at 10,000 rows)
    sk, gk = old.get('s') or {}, old.get('g') or {}
    last = old.get('last') or '2026-09-01'
    # re-pull the last 2 days too, so late stat corrections land
    since = (datetime.date.fromisoformat(last) - datetime.timedelta(days=2)).isoformat()
    summ = rows('skater/summary', since)
    real = {(r['playerId'], r['gameId']): r for r in rows('skater/realtime', since)}
    goal = rows('goalie/summary', since)
    newest = last
    for r in summ:
        pid, gid = str(r['playerId']), r['gameId']
        x = real.get((r['playerId'], gid), {})
        row = [r['gameDate'][:10], r.get('opponentTeamAbbrev') or '', 1 if r.get('homeRoad') == 'H' else 0,
               r.get('goals') or 0, r.get('assists') or 0, r.get('ppPoints') or 0, r.get('shPoints') or 0, r.get('shots') or 0,
               r.get('penaltyMinutes') or 0, x.get('hits') or 0, x.get('blockedShots') or 0, round(r.get('timeOnIcePerGame') or 0), r.get('plusMinus') or 0]
        lst = [g for g in sk.get(pid, []) if g[0] != row[0]]
        sk[pid] = sorted(lst + [row], key=lambda g: g[0])
        newest = max(newest, row[0])
    for r in goal:
        pid = str(r['playerId'])
        dec = 'W' if r.get('wins') else 'L' if r.get('losses') else 'O' if r.get('otLosses') else ''
        row = [r['gameDate'][:10], r.get('opponentTeamAbbrev') or '', 1 if r.get('homeRoad') == 'H' else 0, dec,
               r.get('shotsAgainst') or 0, r.get('saves') or 0, r.get('goalsAgainst') or 0, 1 if r.get('shutouts') else 0,
               round(r.get('timeOnIce') or 0), 1 if r.get('gamesStarted') else 0]
        lst = [g for g in gk.get(pid, []) if g[0] != row[0]]
        gk[pid] = sorted(lst + [row], key=lambda g: g[0])
        newest = max(newest, row[0])
    if not summ and not goal and old:
        print('No new games'); return
    out = {'v': 2, 'ts': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'last': newest, 's': sk, 'g': gk}
    json.dump(out, open('gamelog.json', 'w'), separators=(',', ':'))
    print(f'gamelog.json: {len(sk)} skaters, {len(gk)} goalies, through {newest}; pulled {len(summ)} skater games, {len(goal)} goalie games since {since}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('gamelog failed:', e); sys.exit(0)
