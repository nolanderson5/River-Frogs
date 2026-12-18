"""Health check (free GitHub Actions, every morning at 8:15 AM Central).
Makes sure every data source actually updated. If anything is stale it opens (or updates)
one GitHub issue, which GitHub emails to the repo owner, and pings the phone-alert topic if set.
When everything is healthy again it closes the issue."""
import json, os, sys, datetime, urllib.request

REPO = os.environ.get('GITHUB_REPOSITORY', 'nolanderson5/River-Frogs')
TOKEN = os.environ.get('GITHUB_TOKEN', '')
TITLE = 'Ode to Pain Scout: something did not update'


def gh(method, path, body=None):
    req = urllib.request.Request('https://api.github.com/repos/' + REPO + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': 'Bearer ' + TOKEN, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json'})
    return json.loads(urllib.request.urlopen(req, timeout=30).read() or b'null')


def age_h(ts):
    try:
        t = datetime.datetime.fromisoformat(str(ts).replace('Z', '+00:00'))
        if t.tzinfo is None:
            t = t.replace(tzinfo=datetime.timezone.utc)
        return (datetime.datetime.now(datetime.timezone.utc) - t).total_seconds() / 3600
    except Exception:
        return 999


def load(f):
    try:
        return json.load(open(f))
    except Exception:
        return {}


def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    today_ct = (now - datetime.timedelta(hours=6)).date().isoformat()
    d, ai, pu, lb, gl = load('data.json'), load('ai.json'), load('pulse.json'), load('lines.json'), load('gamelog.json')
    checks = [
        ('Stats (data.json, twice a day)', age_h(d.get('updated') or d.get('ts') or d.get('asof')) <= (16 if d.get('updated') else 40),
         f"last update {d.get('updated') or d.get('ts') or d.get('asof') or 'unknown'}"),
        ('Game logs (gamelog.json, twice a day)', (gl.get('last') or '') >= (now - datetime.timedelta(hours=6) - datetime.timedelta(days=2)).date().isoformat(),
         f"has games through {gl.get('last') or 'unknown'}"),
        ('Play-or-sit check (pulse.json gtd)', (pu.get('gtd') or {}).get('date') == today_ct, f"check is for {(pu.get('gtd') or {}).get('date') or 'unknown'}"),
        ('News pulse (pulse.json, every 15 min)', age_h(pu.get('ts')) <= 1.5, f"last run {pu.get('ts') or 'unknown'}"),
        ('Line combos (lines.json, every 2 h)', age_h(lb.get('ts')) <= 30, f"last change {lb.get('ts') or 'unknown'}"),
        ("Starting goalies (in pulse.json)", (pu.get('goalies') or {}).get('date') == today_ct or not (pu.get('goalies') or {}).get('games'),
         f"goalie list is for {(pu.get('goalies') or {}).get('date') or 'unknown'}"),
    ]
    bad = [c for c in checks if not c[1]]
    for name, ok, why in checks:
        print(('OK   ' if ok else 'FAIL ') + name + ' — ' + why)
    if not TOKEN:
        return
    issues = gh('GET', '/issues?state=open&per_page=50') or []
    mine = [i for i in issues if i.get('title') == TITLE]
    if bad:
        body = 'The morning health check found a problem on ' + today_ct + ':\n\n' + '\n'.join(f'- **{n}**: {w}' for n, _, w in bad) + \
               '\n\nEverything else is fine. This issue closes itself once the next check passes.'
        if mine:
            gh('POST', f"/issues/{mine[0]['number']}/comments", {'body': body})
        else:
            gh('POST', '/issues', {'title': TITLE, 'body': body})
        try:
            topic = (json.loads(os.environ.get('NTFY_TOPICS') or '{}') or {}).get('RiverFrogs')
        except Exception:
            topic = None
        if topic:
            try:
                msg = 'Not updating: ' + '; '.join(f"{n.split(' (')[0]} ({w})" for n, _, w in bad) + '. The app is showing older data until this is fixed. Ask Claude to check the bots.'
                urllib.request.urlopen(urllib.request.Request('https://ntfy.sh/' + topic, data=msg.encode(),
                                                              headers={'Title': 'Scout bot problem', 'Tags': 'rotating_light', 'Priority': 'high',
                                                                       'Click': f'https://github.com/{REPO}/actions'}), timeout=20)
            except Exception as e:
                print('ntfy failed:', e)
    else:
        for i in mine:
            gh('POST', f"/issues/{i['number']}/comments", {'body': 'All checks passed on ' + today_ct + '. Closing.'})
            gh('PATCH', f"/issues/{i['number']}", {'state': 'closed'})


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('health check failed:', e); sys.exit(0)
