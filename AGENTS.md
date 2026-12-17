# Ode to Pain Scout: start here (for any AI or developer)

This is a fantasy hockey web app for the ESPN league "Ode to Pain". The owner is Nolan (team: RiverFrogs). It is hosted on GitHub Pages from this repo's `main` branch (https://nolanderson5.github.io/River-Frogs/). Phones load it from there.

**Read `CLAUDE.md` before changing anything.** It is the full manual: every feature, where it lives in the code, and what Nolan asked for or rejected.

## Rules you must follow

1. **The app is one file: `index.html`.** All the HTML, CSS and JavaScript live in it. The script runs inside one block `{ ... }`, so `let`/`const` names are not reachable from the browser console; function declarations are.
2. **Every time `index.html` changes**, set `const BUILD='<unix time>'` inside it AND write the same number to `version.txt`. Phones compare the two and reload when they differ; skip this and people stay on the old version.
3. **Work in a pull request, then merge to `main`.** That is what the live app serves. Commit small, clear changes. The bots commit to `main` every 10 minutes, so only touch the files your change needs, or the pull request will conflict.
4. **Don't edit data files by hand.** `data.json`, `pulse.json`, `live.json`, `lines.json`, `gamelog.json` and `history.json` are written by the bots in `scripts/` (GitHub Actions in `.github/workflows/`). Change the script instead. `ai.json` is old Claude research (optional now); the free bots in `news_pulse.py` do the daily work (ESPN Fantasy news, play-or-sit, trade-rumor headlines).
5. **Never put secrets in the repo.** ESPN cookies (ESPN_S2, SWID) and the ntfy topics live in GitHub secrets. The "Frogs HQ" passphrase is never stored; only its SHA-256 hash is in the code.
6. **Keep the style Nolan wants:** clean, professional, ESPN- or Apple-like. Write plain, simple wording in the app. No gimmicks: he removed scouting missions, talking frogs, Santa hats, sparklines and "last 10". Check `CLAUDE.md` before adding something similar.
7. **After each change, add a short note to `CLAUDE.md`** saying what changed and why, so the next person (or AI) knows.

## Testing a change

- Serve the folder locally (`python3 -m http.server 8765`) and open `http://localhost:8765/index.html`.
- Frogs-only features need "Frogs HQ" unlocked in Settings (Nolan has the passphrase).
- Check the browser console for errors, and look at the screen in a phone-sized window (about 390×844) and sideways (844×390).

## Things only Claude can do

- The Claude artifact copy of the app (slug 0082ea56-ac18-4ab9-bd35-059e648ec6d2) is published from Claude. Other tools can skip it; phones use GitHub.
- The optional 6:35 AM research task that writes `ai.json` runs on Nolan's Claude plan.

## The GM's weekly app audit and the ideas queue

- `scripts/app_audit.py` + `.github/workflows/app-audit.yml` (Sundays 7:17 AM CT, or run it by hand from Actions) open the app in a phone-sized browser with Frogs HQ unlocked, walk every tab, a player card and the Riverbank, and check for script errors, a slow start, pages wider than the phone, overlapping headers, tiny tap targets, file size and unused functions. They write `audit.json` + screenshots in `audit/` (bot files — don't edit by hand) and keep GitHub issues in sync: one rolling issue "GM's app audit", plus one task issue per important finding (label `gm-audit`, closed automatically once fixed) and per creative idea (label `gm-idea`).
- `ideas.json` is the creative-ideas queue. Claude adds ideas there when Nolan works with it; any tool may. Each idea needs id, title, why, task (written so a coding agent can do it), by, added, status ("open"/"done"). When you ship an idea, set its status to "done".
- If you are handed a `gm-audit` or `gm-idea` issue: do exactly the task, follow the rules above, and say in the PR which issue it fixes.
