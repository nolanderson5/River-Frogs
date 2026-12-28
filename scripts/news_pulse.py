"""News pulse: every 30 minutes (free GitHub Actions). Pulls ESPN's NHL news wire, the league-wide
injury report and Ode to Pain's latest transactions, and writes pulse.json for the app.
No Claude usage. Never touches data.json."""
import json, re, sys, unicodedata, urllib.request, urllib.parse, datetime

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
    out = {'ts': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'news': old.get('news') or [], 'injuries': old.get('injuries') or {}, 'moves': old.get('moves') or [], 'goalies': old.get('goalies'), 'roster': old.get('roster')}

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

    # 1b) ESPN Fantasy player news (the blurbs in the ESPN fantasy app's player card), keyed by ESPN player id.
    #     One league-wide call first; then a rotating batch of rostered players so every rostered player is
    #     re-checked every couple of hours. pulse.json pnews = {eid: [{t, h, s, src, url}]} newest first, max 4, last 7 days.
    def strip_html(x):
        return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', x or '')).strip()
    def parse_feed(js, want=None):
        got = {}
        for a in (js.get('feed') or js.get('articles') or js.get('items') or []):
            ids = set()
            for k in ('playerId', 'athleteId'):
                if a.get(k):
                    ids.add(str(a[k]))
            for c in a.get('categories') or []:
                if c.get('type') == 'athlete' and (c.get('athleteId') or (c.get('athlete') or {}).get('id')):
                    ids.add(str(c.get('athleteId') or c['athlete']['id']))
            if want and not ids:
                ids.add(str(want))
            h = strip_html(a.get('headline') or a.get('title'))[:200]
            body = strip_html(a.get('story') or a.get('description') or '')[:600]
            if not h and not body:
                continue
            t = a.get('published') or a.get('lastModified') or ''
            src = 'RotoWire via ESPN' if 'roto' in str(a.get('type') or a.get('source') or '').lower() else 'ESPN Fantasy'
            url = ((a.get('links') or {}).get('web') or {}).get('href') or ''
            for i in ids:
                got.setdefault(i, []).append({'t': t, 'h': h, 's': body, 'src': src, 'url': url})
        return got
    try:
        pn = {k: v for k, v in (old.get('pnews') or {}).items()}
        cut7 = (now - datetime.timedelta(days=7)).strftime('%Y-%m-%dT%H:%M')
        def merge(d):
            for i, items in d.items():
                cur = pn.get(i) or []
                keys = {(x['t'], x['h']) for x in cur}
                cur += [x for x in items if (x['t'], x['h']) not in keys]
                pn[i] = sorted([x for x in cur if x['t'][:16] >= cut7], key=lambda x: x['t'], reverse=True)[:4]
        n0 = 0
        try:
            d = parse_feed(get('https://site.api.espn.com/apis/fantasy/v2/games/fhl/news/players?limit=100&days=3'))
            n0 = sum(len(v) for v in d.values()); merge(d)
        except Exception as e:
            print('fantasy news (league-wide) failed:', str(e)[:80])
        owner = ((out.get('roster') or {}).get('owner')) or ((data.get('league') or {}).get('owner')) or {}
        eids = [str(p['eid']) for p in players if p.get('eid') and p['id'] in owner]
        frogs = [str(p['eid']) for p in players if p.get('eid') and owner.get(p['id']) == 'RiverFrogs']
        k = int(now.timestamp() // 600) % max(1, (len(eids) + 29) // 30)
        batch = list(dict.fromkeys(frogs + eids[k * 30:(k + 1) * 30]))
        n1 = 0
        for e in batch:
            try:
                d = parse_feed(get(f'https://site.api.espn.com/apis/fantasy/v2/games/fhl/news/players?playerId={e}&limit=4'), want=e)
                d = {e: d.get(e) or []}
                n1 += len(d[e]); merge(d)
            except Exception:
                pass
        out['pnews'] = {i: v for i, v in pn.items() if v}
        print('ESPN fantasy player news:', n0, 'league-wide items,', n1, 'items from', len(batch), 'player checks;', len(out['pnews']), 'players with news')
    except Exception as e:
        print('fantasy player news failed:', str(e)[:80])
        out['pnews'] = old.get('pnews') or {}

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

    # 5) every team's current roster and lineup slots (IR = slot 8), so moves show up within 15 minutes
    try:
        rj = get(LEAGUE + '?view=mRoster&view=mTeam')
        tn = {t['id']: (t.get('name') or f"{t.get('location', '')} {t.get('nickname', '')}".strip()) for t in rj.get('teams') or []}
        e2p = {p['eid']: p['id'] for p in players if p.get('eid')}
        own, slots = {}, {}
        for t in rj.get('teams') or []:
            for e in (t.get('roster') or {}).get('entries') or []:
                pl = ((e.get('playerPoolEntry') or {}).get('player') or {})
                pid = e2p.get(pl.get('id')) or byname.get(nz(pl.get('fullName')))
                if not pid:
                    continue
                own[pid] = tn.get(t['id'], '')
                slots[pid] = e.get('lineupSlotId')
        if len(own) >= 100:
            out['roster'] = {'ts': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'owner': own, 'ir': sorted(p for p, sl in slots.items() if sl == 8)}
        print('rosters:', len(own), 'players,', len(out['roster']['ir']) if out.get('roster') else 0, 'on IR')
    except Exception as e:
        print('rosters failed:', e)

    # 4) Daily Faceoff starting goalies (today + tomorrow); confirmations land through the day
    try:
        ct = now - datetime.timedelta(hours=6)
        days = [ct.date(), ct.date() + datetime.timedelta(days=1)]
        res = []
        for i, day in enumerate(days):
            url = 'https://www.dailyfaceoff.com/starting-goalies/' + ('' if i == 0 else day.isoformat())
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'})
                html = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
                m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
                pp = json.loads(m.group(1))['props']['pageProps']
            except Exception as e:
                print('goalies', day, 'failed:', e); continue
            if str(pp.get('date'))[:10] != day.isoformat():
                print('goalies: page date', pp.get('date'), 'is not', day); continue

            def side(g, k):
                n = g.get(k + 'GoalieName') or ''
                sn = (g.get(k + 'NewsStrengthName') or '').lower()
                st = 'confirmed' if 'confirm' in sn else 'likely' if ('likely' in sn or 'expect' in sn) else 'projected'
                o = {'n': n, 'id': byname.get(nz(n), ''), 'st': st}
                note = (g.get(k + 'NewsDetails') or '').strip()
                if note:
                    o.update({'note': note[:220], 'src': (g.get(k + 'NewsSourceName') or '')[:60], 'url': g.get(k + 'NewsSourceUrl') or '', 'at': (g.get(k + 'NewsCreatedAt') or '')[:19]})
                return o
            games = [{'t': (g.get('dateGmt') or g.get('date') or '')[:19], 'a': g.get('awayTeamAbbreviation'), 'h': g.get('homeTeamAbbreviation'),
                      'ag': side(g, 'away'), 'hg': side(g, 'home')} for g in pp.get('data') or []]
            res.append({'date': day.isoformat(), 'games': sorted(games, key=lambda x: x['t'])})
        if res:
            g0 = next((r for r in res if r['date'] == days[0].isoformat()), None)
            g1 = next((r for r in res if r['date'] == days[1].isoformat()), None)
            og = out['goalies'] or {}
            if not g0 and og.get('date') == days[0].isoformat():
                g0 = {'date': og['date'], 'games': og.get('games') or []}
            out['goalies'] = {**(g0 or {'date': days[0].isoformat(), 'games': []}), 'src': 'Daily Faceoff', 'url': 'https://www.dailyfaceoff.com/starting-goalies/',
                              'next': g1 or (og.get('next') if (og.get('next') or {}).get('date') == days[1].isoformat() else None)}
            c = sum(1 for g in out['goalies']['games'] for k in ('ag', 'hg') if g[k]['st'] == 'confirmed')
            print('goalies:', len(out['goalies']['games']), 'games today,', c, 'confirmed; tomorrow', len((g1 or {}).get('games') or []))
    except Exception as e:
        print('goalies failed:', e)

    # 6b) trade talk (no AI): ESPN NHL wire + ESPN Fantasy blurbs that mention trades / insiders.
    #     pulse.json rumors = [{date "Mon D", players, teams, headline, text, source, url, heat, fantasy}] last 10 days, max 25.
    try:
        TR = re.compile(r"\b(trade (talk|rumou?rs?|board|bait|market|request|target|interest|chatter)|on the trade block|on the block|shopping|being shopped|could be traded|could be moved|available in a trade|trade deadline|32 thoughts|insider trading|asking price|trade(d)? to|acquired?|interest in|would like to move|wants out|requested a trade)\b", re.I)
        STRONG = re.compile(r"\b(trade (talk|rumou?rs?|board|bait|market|request|chatter)|on the trade block|on the block|being shopped|could be traded|could be moved|requested a trade|wants out|32 thoughts|insider trading|asking price)\b", re.I)
        HOT = re.compile(r"\b(acquired?|traded to|deal (is )?(close|done|finalized)|requested a trade|wants out|being shopped|on the block)\b", re.I)
        rum, seenh = [], set()
        abbr = {p['n']: p['t'] for p in players}
        def add_r(t, head, text, names, url, src):
            k = (head or '')[:80].lower()
            if not head or k in seenh:
                return
            seenh.add(k)
            try:
                dt = datetime.datetime.fromisoformat(t.replace('Z', '+00:00'))
            except Exception:
                return
            if dt < now - datetime.timedelta(days=10):
                return
            txt = (head + ' ' + text)
            rum.append({'t': t, 'date': dt.strftime('%b ') + str(dt.day), 'players': names[:4], 'teams': sorted({abbr[n] for n in names if n in abbr})[:3],
                        'headline': head[:160], 'text': text[:280], 'source': src, 'url': url, 'heat': 'hot' if HOT.search(txt) else 'warm', 'fantasy': ''})
        for n in out.get('news') or []:
            if TR.search(n.get('head') or '') or STRONG.search(n.get('desc') or ''):
                add_r(n.get('t') or '', n.get('head') or '', n.get('desc') or '', n.get('names') or [], n.get('url') or '', 'ESPN')
        byeid = {str(p.get('eid')): p['n'] for p in players if p.get('eid')}
        for e, items in (out.get('pnews') or {}).items():
            for x in items:
                if STRONG.search(x['h'] + ' ' + x['s']) or re.search(r'\b(traded|acquired) (to|from|by)\b', x['h'], re.I):
                    add_r(x['t'], x['h'], x['s'], [byeid[e]] if e in byeid else [], x.get('url') or '', x.get('src') or 'ESPN Fantasy')
        # insider trade talk from Google News RSS (free, no key): headlines + links from Sportsnet (Friedman), TSN (Insider Trading),
        # Daily Faceoff, The Hockey News, etc. Only the headline and source are kept; players are tagged by name match.
        import email.utils, html as _html, xml.etree.ElementTree as ET
        full_names = sorted({p['n'] for p in players if len(p['n']) > 6}, key=len, reverse=True)
        INS_SRC = re.compile(r'sportsnet|tsn|daily faceoff|hockey news|the athletic|espn|nhl\.com|nhltraderumors|bleacher', re.I)
        for q in ('NHL trade rumors', 'Friedman 32 Thoughts', 'TSN Insider Trading', 'NHL trade board'):
            try:
                req = urllib.request.Request('https://news.google.com/rss/search?q=' + urllib.parse.quote(q + ' when:10d') + '&hl=en-US&gl=US&ceid=US:en', headers=UA)
                root = ET.fromstring(urllib.request.urlopen(req, timeout=30).read())
            except Exception as e:
                print('rumor feed failed:', q, str(e)[:60]); continue
            for it in root.iter('item'):
                title = _html.unescape(it.findtext('title') or '')
                src = (it.find('source').text if it.find('source') is not None else '') or ''
                head = re.sub(r'\s+-\s+[^-]+$', '', title).strip() if src else title
                if not INS_SRC.search(src) or re.search(r'what to watch|nhl tonight|how to watch|odds|picks|prediction|betting|best bets|power rankings', head, re.I):
                    continue
                try:
                    dt = email.utils.parsedate_to_datetime(it.findtext('pubDate') or '')
                except Exception:
                    continue
                names = [n for n in full_names if n.lower() in head.lower()][:4]
                add_r(dt.strftime('%Y-%m-%dT%H:%M:%SZ'), head, '', names, it.findtext('link') or '', src)
        out['rumors'] = [{k: v for k, v in r.items() if k != 't'} for r in sorted(rum, key=lambda r: r['t'], reverse=True)[:25]]
        print('trade talk:', len(out['rumors']), 'items')
    except Exception as e:
        print('trade talk failed:', str(e)[:80])
        out['rumors'] = old.get('rumors') or []

    # 7) play-or-sit check for River Frogs players whose team plays today (replaces the morning Claude check).
    #    Reads ESPN Fantasy news (pnews), the injury report and the latest line combos. Same shape as ai.json gtd.
    try:
        from zoneinfo import ZoneInfo
        import os
        today = os.environ.get('OTP_TODAY') or datetime.datetime.now(ZoneInfo('America/Chicago')).date().isoformat()
        day = next((d for d in (data.get('sched') or []) if d.get('d') == today), None)
        playing = {t for g in (day or {}).get('g', []) for t in g}
        owner = ((out.get('roster') or {}).get('owner')) or ((data.get('league') or {}).get('owner')) or {}
        inj_all = {**(data.get('injuries') or {}), **(out.get('injuries') or {})}
        try:
            lj = json.load(open('lines.json')).get('lines') or {}
        except Exception:
            lj = {}
        def in_lines(p):
            L = lj.get(p['t']) or {}
            names = {nz(n) for grp in ('f', 'd') for row in (L.get(grp) or []) for n in row} | {nz(n) for n in (L.get('g') or [])}
            return (nz(p['n']) in names) if names else None
        OUT = re.compile(r"\b(will not play|won't play|wont play|ruled out|will miss|is out|be out|(?<!cut )(?<!carved )(?<!looking )(?<!look )(?<!watch )out (for|against|vs\.?|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|scratched|healthy scratch|won't dress|will not dress|not expected to play|not in the lineup|placed on (ir|injured reserve|long-term)|sidelined|won't suit up)\b", re.I)
        IN = re.compile(r"\b(will play|expected to play|will return|set to return|returns? to the lineup|will be in the lineup|in the lineup|cleared to play|will dress|will make his return|expected to suit up|will suit up|good to go|activated)\b", re.I)
        UNS = re.compile(r"\b(game-time decision|questionable|day-to-day|uncertain|doubtful|status .* in question|undecided|will be evaluated|morning skate)\b", re.I)
        # a healthy goalie Daily Faceoff has as the confirmed or likely starter is playing, whatever a story says
        # (Dec 28: "Skinner might have his work cut out for him" was read as OUT on a night he was confirmed)
        gls = out.get('goalies') or old.get('goalies') or {}
        def starting(d):
            for block in (gls, gls.get('next') or {}):
                if block.get('date') == d:
                    return {(g.get(k) or {}).get('id') for g in block.get('games') or [] for k in ('ag', 'hg')
                            if (g.get(k) or {}).get('st') in ('confirmed', 'likely')}
            return set()
        cut = (now - datetime.timedelta(hours=30)).strftime('%Y-%m-%dT%H:%M')
        def check(today):
          day = next((d for d in (data.get('sched') or []) if d.get('d') == today), None)
          playing = {t for g in (day or {}).get('g', []) for t in g}
          res = {}
          sure = starting(today)
          for p in players:
              if owner.get(p['id']) != 'RiverFrogs' or p['t'] not in playing:
                  continue
              inj = inj_all.get(p['id']) or {}
              st = str(inj.get('st') or '').lower()
              if not inj and p['id'] in sure:
                  continue
              il = in_lines(p)
              # healthy: only the headline counts, the story often talks about a hurt teammate ("while Parekh is out")
              words = (lambda x: x['h'] + ' ' + x['s']) if inj else (lambda x: x['h'])
              news = [x for x in ((out.get('pnews') or {}).get(str(p.get('eid'))) or []) if x.get('t', '')[:16] >= cut]
              flagged = bool(inj) or il is False or any(UNS.search(words(x)) or OUT.search(words(x)) for x in news)
              if not flagged:
                  continue
              call, why, url = None, '', f"https://www.espn.com/nhl/player/_/id/{p.get('eid')}" if p.get('eid') else 'https://www.espn.com/nhl/injuries'
              wd = datetime.date.fromisoformat(today).strftime('%A').lower()
              days_ = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
              for x in news:  # newest first
                  txt = words(x)
                  named = [d for d in days_ if re.search(r'\b' + d + r'\b', x['h'].lower())]
                  if named and wd not in named:
                      continue  # about another day's game
                  o, i, u = OUT.search(txt), IN.search(txt), UNS.search(txt)
                  if o and not i:
                      call = 'out'
                  elif i and not o:
                      call = 'in'
                  elif o or i or u:
                      call = 'unsure'
                  if call:
                      why = (x['h'] or x['s'])[:180] + f" ({x.get('src') or 'ESPN'})"
                      url = x.get('url') or url
                      break
              if not call:
                  if inj and ('out' in st or 'reserve' in st) and (not inj.get('ret') or inj['ret'] > today):
                      call, why = 'out', f"{'On injured reserve' if 'reserve' in st else 'Listed ' + str(inj.get('st'))}{(' (' + inj['type'] + ')') if inj.get('type') else ''}" + (f", expected back {inj['ret']}." if inj.get('ret') else '.') + ' No word today that he plays.'
                  elif inj and il is False:
                      call, why = 'out', f"{'On injured reserve' if 'reserve' in st else 'Listed ' + str(inj.get('st') or 'injured')} and missing from {p['t']}'s latest lines. Not official."
                  elif inj:
                      call, why = 'unsure', f"Listed {inj.get('st') or 'day-to-day'} but still in {p['t']}'s latest lines. Waiting on morning skate news."
                  # healthy and only missing from the lines read: not a real flag (Dec 21: Wyatt Johnston was flagged
                  # while he was on DAL's top line — the lines read was stale/incomplete)
              if not call:
                  continue
              res[p['id']] = {'play': call, 'why': why, 'url': url, 'by': 'bot'}
          return res
        res = check(today)
        tmr = (datetime.date.fromisoformat(today) + datetime.timedelta(days=1)).isoformat()
        out['gtd'] = {'date': today, 'players': res, 'ts': now.strftime('%Y-%m-%dT%H:%M:%SZ'),
                      'next': {'date': tmr, 'players': check(tmr)}}
        print('play-or-sit:', ', '.join(f"{k}={v['play']}" for k, v in res.items()) or 'nobody to check', '| tomorrow:', ', '.join(f"{k}={v['play']}" for k, v in out['gtd']['next']['players'].items()) or 'nobody')
    except Exception as e:
        print('play-or-sit failed:', str(e)[:80])
        if old.get('gtd'):
            out['gtd'] = old['gtd']

    strip = lambda o: {k: ({kk: vv for kk, vv in v.items() if kk != 'ts'} if k in ('roster', 'gtd') and v else v) for k, v in o.items() if k != 'ts'}
    same = json.dumps(strip(out), sort_keys=True) == json.dumps(strip(old), sort_keys=True)
    if same:
        print('No changes'); return
    json.dump(out, open('pulse.json', 'w'), separators=(',', ':'))
    print('Wrote pulse.json')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('pulse failed:', e); sys.exit(0)
