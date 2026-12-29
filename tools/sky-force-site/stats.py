"""Visits to the stand-alone Sky Force site, from its own counter (kept for three months), days in Israel time.
Usage: python3 tools/sky-force-site/stats.py"""
import json, os, urllib.error, urllib.request
API = 'https://api.cloudflare.com/client/v4'; H = {'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'dummy')}
def call(path, body=None):
    try: return json.load(urllib.request.urlopen(urllib.request.Request(API + path, data=body and body.encode(), headers=H), timeout=40))
    except urllib.error.HTTPError as e: raise SystemExit(f'{e.code} {e.read().decode()[:400]}')
A = '/accounts/' + call('/accounts')['result'][0]['id'] + '/analytics_engine/sql'
if not any(t['dataset'] == 'sky_force_hits' for t in call(A, 'SHOW TABLES')['data']): raise SystemExit('nothing counted yet')
for name, by in (('day', "formatDateTime(timestamp, '%Y-%m-%d', 'Asia/Jerusalem')"), ('country', 'blob2'), ('device', 'blob3')):
    t = {}
    for r in call(A, f'SELECT {by} AS k, blob1 AS e, SUM(_sample_interval) AS n FROM sky_force_hits GROUP BY k, e')['data']: t.setdefault(r['k'], {})[r['e']] = int(r['n'])
    print(f'by {name}: ' + ' | '.join(f"{k}: opened {v.get('open', 0)}, played {v.get('play', 0)}" for k, v in sorted(t.items(), key=lambda x: x[0] if name == 'day' else -x[1].get('open', 0))))
