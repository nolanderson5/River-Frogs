"""Assistant GM morning memo (free GitHub Actions, daily ~9 AM Central). River Frogs only.
Finds buy-low trade targets and the best waiver upgrade, then pushes a short memo to the
Frogs' private ntfy channel (GitHub secret NTFY_TOPICS -> "RiverFrogs"). It never writes the
memo to the repo or the public Actions log, so it stays between the AGM and the Frogs."""
import json, os, sys, urllib.request

TEAM = 'RiverFrogs'
W = {'G': 4, 'A': 2, 'PIM': .5, 'PPP': 1, 'SHP': 2, 'SOG': .5, 'HIT': .25, 'BLK': .5}


def load(f):
    try:
        return json.load(open(f))
    except Exception:
        return {}


def main():
    try:
        topic = (json.loads(os.environ.get('NTFY_TOPICS') or '{}') or {}).get(TEAM)
    except Exception:
        topic = None
    if not topic:
        print('No Frogs channel set; skipping'); return
    d, pu = load('data.json'), load('pulse.json')
    owner = (pu.get('roster') or {}).get('owner') or (d.get('league') or {}).get('owner') or {}
    draft = d.get('draft') or {}
    rows = []
    for p in d.get('players') or []:
        s, gp = p.get('s') or {}, p.get('gp') or 0
        if p.get('pos') == 'G' or gp < 6:
            continue
        ppg = sum(W[k] * (s.get(k) or 0) for k in W) / gp
        r = p.get('rec') or {}
        rg = r.get('gp') or 0
        phys = ((s.get('HIT') or 0) * .25 + (s.get('BLK') or 0) * .5 + (s.get('PIM') or 0) * .5) / gp
        rec = ((r.get('g', 0) * 4 + r.get('a', 0) * 2 + r.get('ppp', 0) + r.get('sog', 0) * .5) / rg + phys) if rg >= 3 else None
        pj = (p.get('espn') or {}).get('pj')
        val = .55 * ppg + .45 * pj if pj else ppg
        due = ((p.get('adv') or {}).get('ixg') or 0) - (s.get('G') or 0)
        rows.append({'p': p, 'ppg': ppg, 'rec': rec, 'val': val, 'due': due, 'own': owner.get(p['id']), 'gp': gp})
    rows.sort(key=lambda x: -x['val'])
    for i, x in enumerate(rows):
        x['rank'] = i + 1
    mine = [x for x in rows if x['own'] == TEAM]
    lines = []
    # buy-low: good players elsewhere in a slump the numbers say won't last
    bl = [x for x in rows if x['own'] and x['own'] != TEAM and x['gp'] >= 15 and x['rank'] <= 150 and x['rec'] is not None
          and (x['ppg'] - x['rec'] >= 1.2 or x['due'] >= 2.5)]
    bl.sort(key=lambda x: -((x['ppg'] - x['rec']) + max(0, x['due']) * .35))
    for x in bl[:2]:
        why = []
        if x['ppg'] - x['rec'] >= 1.2:
            why.append(f"{x['rec']:.1f} pts/g lately vs {x['ppg']:.1f} on the year")
        if x['due'] >= 2.5:
            why.append(f"owed ~{round(x['due'])} goals by his chances")
        lines.append(f"🛒 Buy low: {x['p']['n']} ({x['own']}): {', '.join(why)}.")
    # waiver: best free agent vs your weakest player who isn't protected
    def protected(x):
        dr = draft.get(x['p']['id']) or {}
        return dr.get('k') == 1 or (dr.get('r') or 99) <= 6 or (x['p'].get('age') or 99) <= 23 or x['rank'] <= 60
    weak = sorted([x for x in mine if not protected(x)], key=lambda x: x['val'])
    fa = [x for x in rows if not x['own'] and x['gp'] >= 8]
    if weak and fa and fa[0]['val'] - weak[0]['val'] >= .4:
        lines.append(f"🔁 Waiver move: {fa[0]['p']['n']} ({fa[0]['val']:.1f}) over {weak[0]['p']['n']} ({weak[0]['val']:.1f}).")
    # slumping Frogs worth a look
    cold = [x for x in mine if x['rec'] is not None and x['ppg'] - x['rec'] >= 1.5]
    if cold:
        lines.append(f"🥶 Cooling off: {' and '.join(x['p']['n'] for x in cold[:2])}. Check {'their cards' if len(cold[:2]) > 1 else 'his card'} before setting your lineup.")
    if not lines:
        print('Nothing worth a memo today'); return
    body = '\n'.join(lines) + '\n\nTap for the GM office.'
    req = urllib.request.Request('https://ntfy.sh/' + topic, data=body.encode('utf-8'),
                                 headers={'Title': 'Your Assistant GM: morning memo', 'Tags': 'briefcase', 'Click': 'https://nolanderson5.github.io/River-Frogs/'})
    urllib.request.urlopen(req, timeout=20)
    print(f'Memo sent ({len(lines)} items)')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('agm failed:', type(e).__name__); sys.exit(0)
