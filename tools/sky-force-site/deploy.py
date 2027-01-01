"""Uploads the stand-alone site to Cloudflare Pages: files go to a KV store, worker.js serves them.
Usage: CLOUDFLARE_API_TOKEN=... python3 tools/sky-force-site/deploy.py [--new-key]   (--new-key replaces the link of the private page)
(In a Claude cloud session with Cloudflare connected any dummy token works: the proxy adds the real one.)"""
import hashlib, json, os, pathlib, secrets, subprocess, sys, tempfile, uuid, urllib.request, urllib.error, urllib.parse
HERE = pathlib.Path(__file__).parent; NAME = 'sholtim-bashamaim'; API = 'https://api.cloudflare.com/client/v4'; TOK = os.environ.get('CLOUDFLARE_API_TOKEN', 'dummy')
def call(method, path, body=None, ctype='application/json'):
    if isinstance(body, (dict, list)): body = json.dumps(body).encode()
    q = urllib.request.Request(API + path, data=body, method=method, headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': ctype})
    try: r = json.load(urllib.request.urlopen(q, timeout=90))
    except urllib.error.HTTPError as e: sys.exit(f'{method} {path}: {e.code} {e.read().decode()[:500]}')
    if not r['success']: sys.exit(f'{method} {path}: {r["errors"]}')
    return r['result']
def form(parts):
    b = uuid.uuid4().hex; o = b''
    for name, fn, ct, data in parts:
        o += f'--{b}\r\nContent-Disposition: form-data; name="{name}"'.encode() + (f'; filename="{fn}"\r\nContent-Type: {ct}'.encode() if fn else b'') + b'\r\n\r\n' + data + b'\r\n'
    return o + f'--{b}--\r\n'.encode(), 'multipart/form-data; boundary=' + b
A = '/accounts/' + call('GET', '/accounts')[0]['id']
ns = next((n['id'] for n in call('GET', A + '/storage/kv/namespaces?per_page=100') if n['title'] == NAME), None) or call('POST', A + '/storage/kv/namespaces', {'title': NAME})['id']
have = {k['name']: (k.get('metadata') or {}).get('hash') for k in call('GET', f'{A}/storage/kv/namespaces/{ns}/keys?limit=1000')}
with tempfile.TemporaryDirectory() as d:
    subprocess.run([sys.executable, HERE / 'build.py', d], check=True)
    files = {str(f.relative_to(d)): f.read_bytes() for f in pathlib.Path(d).rglob('*') if f.is_file()}
for k in sorted(files, key=lambda k: k == 'index.html'):  # the page last, once its files are there
    h = hashlib.sha256(files[k]).hexdigest()[:16]
    if have.get(k) == h: continue
    call('PUT', f'{A}/storage/kv/namespaces/{ns}/values/{urllib.parse.quote(k, safe="")}', *form([('value', 'f', 'application/octet-stream', files[k]), ('metadata', None, None, json.dumps({'hash': h}).encode())])); print('sent', k, len(files[k]))
call('GET', f'{A}/workers/scripts/sky-force-counter/settings')  # counter.js; it is uploaded once, see README.md
cfg = {'analytics_engine_datasets': {'HITS': {'dataset': 'sky_force_hits'}}, 'kv_namespaces': {'FILES': {'namespace_id': ns}}, 'durable_object_namespaces': {'COUNTER': {'namespace_id': next(x['id'] for x in call('GET', A + '/workers/durable_objects/namespaces?per_page=100') if x.get('script') == 'sky-force-counter')}}, 'compatibility_date': '2026-11-01'}
old = call('GET', f'{A}/pages/projects/{NAME}')['deployment_configs']['production'].get('env_vars') or {}
if 'STATS_KEY' not in old or '--new-key' in sys.argv:  # the secret link: shown once, never stored here
    key = secrets.token_urlsafe(24); cfg['env_vars'] = {'STATS_KEY': {'type': 'secret_text', 'value': key}}; print(f'private page: https://{NAME}.pages.dev/stats/{key}')
call('PATCH', f'{A}/pages/projects/{NAME}', {'deployment_configs': {'production': cfg}})
r = call('POST', f'{A}/pages/projects/{NAME}/deployments', *form([('manifest', None, None, b'{}'), ('branch', None, None, b'main'), ('_worker.js', '_worker.js', 'application/javascript+module', (HERE / 'worker.js').read_bytes())]))
print('deployed', r['url'], r['latest_stage'])
