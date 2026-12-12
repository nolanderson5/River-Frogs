"""Phone alerts (free, runs after every news pulse).
Sends push notifications through ntfy (free iPhone/Android app) for one fantasy team:
  - your goalie confirmed to start, or confirmed NOT starting
  - one of your players gets hurt, or comes off the injury report
  - one of your players is promoted/demoted (line or power play)
  - a good player is dropped in Ode to Pain (worth a waiver look)
Config (GitHub secret NTFY_TOPICS): JSON {"RiverFrogs": "<topic>", "Other Team": "<topic>"}.
State lives in alerts_state.json so nothing is sent twice. No Claude usage."""
import json, os, sys, datetime, urllib.request


def load(f, dflt):
    try:
        return json.load(open(f))
    except Exception:
        return dflt


def send(topic, title, msg, tags='hockey', click='https://nolanderson5.github.io/River-Frogs/'):
    req = urllib.request.Request('https://ntfy.sh/' + topic, data=msg.encode('utf-8'),
                                 headers={'Title': title.encode('utf-8').decode('latin-1', 'ignore'), 'Tags': tags, 'Click': click})
    urllib.request.urlopen(req, timeout=20)


def main():
    try:
        topics = json.loads(os.environ.get('NTFY_TOPICS') or '{}')
    except Exception:
        topics = {}
    if not topics:
        print('No NTFY_TOPICS set; nothing to send'); return
    now = datetime.datetime.now(datetime.timezone.utc)
    today = (now - datetime.timedelta(hours=6)).date().isoformat()
    d, pu, lb = load('data.json', {}), load('pulse.json', {}), load('lines.json', {})
    st = load('alerts_state.json', {})
    sent = {k: v for k, v in (st.get('sent') or {}).items() if v >= (now - datetime.timedelta(days=4)).date().isoformat()}
    first = not st.get('seeded')  # first run: remember the current state, send nothing
    players = {p['id']: p for p in d.get('players') or []}
    owner = (d.get('league') or {}).get('owner') or {}
    byname = {p['n']: p['id'] for p in players.values()}
    gl = pu.get('goalies') or {}
    inj = pu.get('injuries') or {}
    prev_inj = st.get('inj') or {}
    out = {t: [] for t in topics}

    def once(key, team, title, msg, tags='hockey'):
        if key in sent:
            return
        sent[key] = today
        if not first:
            out[team].append((title, msg, tags))

    for team in topics:
        mine = {pid for pid, o in owner.items() if o == team}
        # goalies
        if gl.get('date') == today:
            for g in gl.get('games') or []:
                try:
                    t = datetime.datetime.fromisoformat(g['t']).replace(tzinfo=datetime.timezone.utc) - datetime.timedelta(hours=6)
                    when = t.strftime('%-I:%M %p')
                except Exception:
                    when = ''
                for side, tmabbr, opp, at in (('ag', g['a'], g['h'], 'at'), ('hg', g['h'], g['a'], 'vs')):
                    z = g.get(side) or {}
                    if z.get('st') != 'confirmed':
                        continue
                    for pid in mine:
                        p = players.get(pid) or {}
                        if p.get('pos') != 'G' or p.get('t') != tmabbr:
                            continue
                        if pid == z.get('id'):
                            once(f'gs|{today}|{pid}', team, f"🥅 {p['n']} starts today", f"Confirmed {at} {opp}, {when}. Source: {z.get('src') or 'Daily Faceoff'}.", 'white_check_mark')
                        else:
                            once(f'gn|{today}|{pid}', team, f"🥅 {p['n']} is NOT starting", f"{z.get('n')} is confirmed for {tmabbr} {at} {opp}, {when}. Make sure {p['n'].split()[-1]} isn't in your lineup.", 'warning')
        # injuries on your roster
        for pid in mine:
            p = players.get(pid)
            if not p:
                continue
            a, b = prev_inj.get(pid), inj.get(pid)
            if b and (not a or a.get('st') != b.get('st')):
                ret = f" Expected back around {b['ret']}." if b.get('ret') else ''
                once(f"inj|{pid}|{b.get('st')}|{b.get('d')}", team, f"🚑 {p['n']}: {b.get('st')}", f"{b.get('type') or 'Injury'}.{ret}", 'ambulance')
            elif a and not b and pid in prev_inj:
                once(f"back|{pid}|{today}", team, f"✅ {p['n']} is off the injury report", 'Check your lineup.', 'white_check_mark')
        # line / power-play changes for your players
        for c in lb.get('linechg') or []:
            pid = byname.get(c.get('player'))
            if pid in mine:
                once(f"ln|{pid}|{c.get('to')}|{c.get('date')}", team, f"{'📈' if c.get('dir') == 'up' else '📉'} {c['player']}: {c.get('from')} → {c.get('to')}",
                     f"{c.get('team')} lines via {c.get('src') or 'Daily Faceoff'}.", 'chart_with_upwards_trend' if c.get('dir') == 'up' else 'chart_with_downwards_trend')
        # good players dropped in the league
        for m in pu.get('moves') or []:
            if m.get('type') != 'drop' or m.get('d', '') < (now - datetime.timedelta(days=1)).date().isoformat():
                continue
            p = players.get(m.get('id'))
            if not p or owner.get(p['id']):
                continue  # already picked back up
            e = p.get('espn') or {}
            good = (e.get('pj') or 0) >= (4.0 if p.get('pos') == 'G' else 3.4) or (e.get('own') or 0) >= 50
            if good and m.get('team') != team:
                once(f"drop|{p['id']}|{m.get('d')}", team, f"🔔 {p['n']} was dropped", f"{m.get('team')} cut him. ESPN projects {e.get('pj', 0):.1f} pts/game; {e.get('own', 0):.0f}% rostered in ESPN leagues. Worth a waiver look.", 'bell')

    for team, msgs in out.items():
        for title, msg, tags in msgs[:6]:
            try:
                send(topics[team], title, msg, tags); print('sent to', team, '|', title)
            except Exception as e:
                print('send failed:', e)
    new = {'seeded': True, 'sent': sent, 'inj': inj}
    if json.dumps(new, sort_keys=True) != json.dumps(st, sort_keys=True):
        json.dump(new, open('alerts_state.json', 'w'), separators=(',', ':'))
        print('state saved', '(seeded, nothing sent)' if first else '')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('alerts failed:', e); sys.exit(0)
