# The Sky Force site

`game/` is the game. `deploy.py` builds it (`build.py`) and puts it on https://sholtim-bashamaim.pages.dev, served by `worker.js`.
`stats.py` prints the visit counts. The private page lives at `/stats/<secret>`; the secret is stored only in the Pages project,
and `deploy.py --new-key` replaces it (a new link is printed once, the old one stops working).

`counter.js` is a separate Worker, `sky-force-counter`, without a public address. After a change to it, from this folder:

    curl -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
      https://api.cloudflare.com/client/v4/accounts/<account>/workers/scripts/sky-force-counter \
      -F 'metadata={"main_module":"counter.js","compatibility_date":"2026-11-01","bindings":[{"type":"durable_object_namespace","name":"SELF","class_name":"Counter"}]};type=application/json' \
      -F 'counter.js=@counter.js;type=application/javascript+module'
