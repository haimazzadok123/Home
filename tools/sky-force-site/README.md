# The Sky Force site

`game/` is the game. `deploy.py` builds it (`build.py`) and puts it on https://sholtim-bashamaim.pages.dev, served by `worker.js`.
`stats.py` prints the visit counts. The private page lives at `/stats/<secret>`; the secret is stored only in the Pages project,
and `deploy.py --new-key` replaces it (a new link is printed once, the old one stops working).

`counter.js` is a separate Worker, `sky-force-counter`, without a public address. After a change to it, from this folder:

    curl -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
      https://api.cloudflare.com/client/v4/accounts/<account>/workers/scripts/sky-force-counter \
      -F 'metadata={"main_module":"counter.js","compatibility_date":"2026-11-01","bindings":[{"type":"durable_object_namespace","name":"SELF","class_name":"Counter"}]};type=application/json' \
      -F 'counter.js=@counter.js;type=application/javascript+module'

## Privacy

`game/privacy.html` (linked at the bottom of the menu) promises: nothing stored in the browser, nothing loaded from other companies, only an anonymous count of visits.
Keep it true: choices live in memory only (`store` in the game), fonts and three.js are served from `game/lib/`, and `worker.js` sends a content security policy that blocks
requests to any other address. When something new is collected, loaded or stored, change the page and its date first. The one exception is the owner's own mark (`?me=1`).
