# Ode to Pain Scout — notes for future edits

- The app is one file: `index.html`. Data lives in `data.json`.
- Every time `index.html` changes, set `const BUILD='<unix time>'` in index.html AND write the same value to `version.txt`. Phones compare the two on open and reload themselves when they differ; forgetting this leaves people on a cached old version.
- Publish every index.html change to both places: push to GitHub (main) and publish to the Claude artifact (slug 0082ea56-ac18-4ab9-bd35-059e648ec6d2).
- `scripts/update_stats.py` (free GitHub Actions, twice daily) owns stats, schedule, ESPN league, injuries, moves, draft, ages, picks, NHL EDGE tracking (players[].edge, refreshed once a day; edge_ts), and ESPN projections + ownership (players[].espn). The app blends its own projection 55/45 with ESPN (25% when ESPN is far off real production). The Claude task also writes `experts` on Sundays (spot-checks of the shortlist against expert rankings). The 6:35 AM Claude scheduled task only writes lines, linechg, news, goalies, rumors, briefing.
- Live scores: `scripts/live_scores.py` + `.github/workflows/live-scores.yml` write `live.json` every 10 min during game hours (free). The app reads ESPN directly every 30 s during games (ESPN allows this origin) and uses live.json as backup and for the week history.
- Protected players (protectedWhy): never suggested as drops — Untouchables, Elite tier, kept last year, top-4 keeper candidates, age ≤23 with keeper upside, rounds 1–6 picks. Keepers and young risers are also never offered in trade ideas.
- Keeper rules: 2 keepers per team; keeping costs 2 rounds earlier than this year's round; undrafted pickups count as the last round (22); rounds 1–2 can't be kept.
