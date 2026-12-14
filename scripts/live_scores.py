"""Tiny live-score job: grabs only this week's ESPN matchup scores and writes live.json.
Runs every 10 minutes during game hours (see .github/workflows/live-scores.yml). Free, no Claude usage."""
import json, urllib.request, datetime, sys

LEAGUE_ID = '1116025547'
ESPN_SEASON = 2027
URL = (f'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/{ESPN_SEASON}/segments/0/leagues/{LEAGUE_ID}'
       '?view=mTeam&view=mMatchupScore&view=mScoreboard&view=mBoxscore')
UA = {'User-Agent': 'Mozilla/5.0 (OdeToPainScout; +https://github.com/nolanderson5/river-frogs)'}


def main():
    req = urllib.request.Request(URL, headers=UA)
    js = json.loads(urllib.request.urlopen(req, timeout=30).read())
    teams = {}
    for tm in js.get('teams', []):
        teams[tm['id']] = tm.get('name') or f"{tm.get('location', '')} {tm.get('nickname', '')}".strip() or f"Team {tm['id']}"
    cur = (js.get('status') or {}).get('currentMatchupPeriod') or js.get('scoringPeriodId')
    scores, matchups = {}, []
    for g in js.get('schedule', []):
        if g.get('matchupPeriodId') != cur:
            continue
        h, aw = g.get('home') or {}, g.get('away') or {}
        if h.get('teamId') in teams and aw.get('teamId') in teams:
            matchups.append([teams[h['teamId']], teams[aw['teamId']]])
            for side in (h, aw):
                pts = side.get('totalPointsLive', side.get('totalPoints'))
                if pts is not None:
                    scores[teams[side['teamId']]] = round(float(pts), 2)
    # tonight's player points, per fantasy team (best effort)
    stars, lns = {}, {}
    try:
        for g in js.get('schedule', []):
            if g.get('matchupPeriodId') != cur:
                continue
            for side in (g.get('home') or {}, g.get('away') or {}):
                tm = teams.get(side.get('teamId'))
                ents = ((side.get('rosterForCurrentScoringPeriod') or {}).get('entries')) or []
                rows = []
                for e in ents:
                    pe = e.get('playerPoolEntry') or {}
                    pts = pe.get('appliedStatTotal')
                    nm = (pe.get('player') or {}).get('fullName')
                    if nm and pts:
                        rows.append([nm, round(float(pts), 1), 1 if e.get('lineupSlotId') in (7, 8) else 0])
                if tm and rows:
                    stars[tm] = sorted(rows, key=lambda r: -r[1])[:6]
                # full lineup for the app's matchup screen when it can't reach ESPN itself: [espn id, slot, pts today]
                if tm:
                    lns[tm] = [[(e.get('playerPoolEntry') or {}).get('player', {}).get('id'), e.get('lineupSlotId'),
                                round(float((e.get('playerPoolEntry') or {}).get('appliedStatTotal') or 0), 2)] for e in ents]
        print('stars teams:', len(stars), (list(stars.items())[:1]))
    except Exception as e:
        print('stars failed', e)
    if not scores:
        print('No scores found; leaving live.json alone'); return
    try:
        old = json.load(open('live.json'))
    except Exception:
        old = {}
    if old.get('scores') == scores and old.get('cur') == cur and old.get('stars') == stars and old.get('ln') == lns:
        print('Scores unchanged'); return
    ts = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    hist = old.get('hist') if old.get('cur') == cur else []
    hist = (hist or [])
    if not hist or hist[-1].get('s') != scores:
        hist.append({'t': ts, 's': scores})
    out = {'ts': ts, 'cur': cur, 'scores': scores, 'matchups': matchups, 'stars': stars, 'ln': lns, 'sp': js.get('scoringPeriodId'), 'hist': hist[-500:]}
    json.dump(out, open('live.json', 'w'), separators=(',', ':'))
    print('Wrote live.json', out['ts'], len(scores), 'teams')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('Live score fetch failed:', e); sys.exit(0)
