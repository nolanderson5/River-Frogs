# Ode to Pain Scout

**A live fantasy hockey app for my 12-team keeper league. It costs $0 a month to run.**

👉 **Live app:** https://nolanderson5.github.io/River-Frogs/ (it works best added to a phone's Home Screen)

<p>
<img src="docs/screens/today.jpg" width="200" alt="Today tab">
<img src="docs/screens/matchup.jpg" width="200" alt="Matchup screen">
<img src="docs/screens/pond.jpg" width="200" alt="The Riverbank, rink view">
<img src="docs/screens/card.jpg" width="200" alt="Player card">
</p>

## Why I built it

My league ("Ode to Pain") runs on ESPN. ESPN tells you *what happened*, but it doesn't help you make the calls that win a week: who to stream tonight, whether a hurt player is worth holding, which trade both sides would actually accept, or how your keeper choices stack up. I wanted one app that answers those questions from real data in real time, on my phone, and that informs decisions without making them for you.

## What it does

- **Today:** one "Today's call" line (like *"Add a D before 6:00 PM"*), a compact live matchup card with win probability, a streamer desk that counts open lineup spots against adds left, starting goalies with start odds, and the news that matters.
- **Matchup screen:** live scoring from ESPN every 30 seconds, side-by-side lineups by slot, a night-by-night "Can I still win?" breakdown, and the opponent's moves this week.
- **Players:** free agents in ESPN's own order next to our ranking, a week-by-week streaming plan, and a watch list that notices line changes, injuries and drops.
- **Team:** an ESPN-style roster, a trade checker plus trade ideas that are realistic for both sides, keeper planning under our league's rules, a playoff planner, and a report card for every add/drop.
- **Player cards:** hockey-card style, with game logs, NHL EDGE tracking (skating speed, shot speed), power-play role, an injury read, and a keep-or-cut helper.
- **The Riverbank:** a small animated world where every player on my roster is a frog in his NHL team's colors. It's driven entirely by real data. Players warm up before their games, skate on a pond rink during them (real shots, hits and goals from the play-by-play), walk home to a castle afterward, rehab in a recovery room as their real return date gets closer, and live in rooms ranked by how valuable they are.

## How it works

The whole thing runs on free tools: GitHub Pages for hosting and GitHub Actions for scheduled data jobs. There's no server, no database and no paid API.

```mermaid
flowchart LR
  subgraph Sources["Free public data"]
    NHL["NHL stats + EDGE API"]
    ESPN["ESPN league + fantasy news"]
    DFO["Daily Faceoff lines + goalies"]
    WX["Open-Meteo weather"]
  end
  subgraph Bots["GitHub Actions (scheduled, free)"]
    S["Daily stats<br/>(2x a day)"]
    P["News pulse<br/>(every 10 min)"]
    L["Line combos<br/>(every 2 h)"]
    G["Game logs"]
    H["Health check<br/>+ weekly app audit"]
  end
  subgraph Repo["GitHub repo = the database"]
    J["data.json · pulse.json · lines.json<br/>gamelog.json · live.json"]
  end
  App["The app (one HTML file)<br/>on GitHub Pages"]
  NHL --> S & G
  ESPN --> P
  DFO --> L & P
  WX --> P
  S & P & L & G --> J
  H -.checks.-> J
  J --> App
  ESPN -- "live scores, rosters,<br/>every 30 s – 2 min" --> App
```

- **Bots write JSON, the app reads it.** Ten scheduled workflows (about 2,400 lines of Python) pull stats for 500+ players, line combos, starting goalies, injuries, ESPN fantasy news and transactions, then commit the results as JSON files. Git history doubles as an audit log.
- **The phone goes straight to ESPN for anything time-critical.** GitHub's scheduler can run late, so live scores (every 30 s), rosters (every 2 min) and the free-agent list come from ESPN directly, with the bots' files as a backup.
- **Fast start.** The app keeps the last data it saw on the phone, so it opens in about a second and refreshes in the background. It only re-renders the tab you're looking at.
- **It watches itself.** A daily health check flags any data source that has gone stale. A weekly audit opens the app in a headless browser, walks every tab, and files GitHub issues for script errors, slow loads or layout overflow. An in-app "Live check" shows which live feeds are working on that phone.
- **Self-updating.** Every release bumps a build number, and phones reload themselves when the live version changes.

## Decisions I'm proud of

- **Zero cost, on purpose.** I moved every daily job that used AI over to deterministic bots, so the app runs forever for free and gives the same answer every time.
- **Inform, don't dictate.** League members (including my dad) would follow a to-do list too literally, so I removed it. Every recommendation shows its reasoning and leaves the call to the manager.
- **Fixing data problems where they start.** When the NHL's stats API started rejecting requests and data silently froze for two days, I fixed the requests *and* made failures loud: failed runs now go red, the health check sends a push alert, and the app shows a "stats are N days old" banner.
- **Product feel over feature count.** I cut features that tested as gimmicky (scouting missions, frog chatter, a trophy for the week's top player), folded long sections behind "Show more", and kept one job per screen.

## Tech

Vanilla JavaScript, HTML and CSS in a single file (no framework, no build step); hand-drawn SVG for all the art; Web Audio for sound; Python 3 for the bots; GitHub Actions + GitHub Pages; Playwright for automated testing and the weekly audit.

Built with [Claude](https://claude.ai) as my AI coding partner. I set the product direction, made the design calls and tested everything on real game nights.

---

*Data comes from public NHL, ESPN, Daily Faceoff and Open-Meteo endpoints. This is a personal, non-commercial project and isn't affiliated with the NHL or ESPN.*
