/* A small counter for the Sky Force site: one Durable Object with totals per day, hour, event, country and device.
   It has no public address of its own; only the site's worker.js can reach it. */
import { DurableObject } from 'cloudflare:workers';
export class Counter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS hits (day TEXT, hour INTEGER, event TEXT, country TEXT, device TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, hour, event, country, device)) WITHOUT ROWID');
  }
  async fetch(req) {
    if (req.method === 'POST') {
      const h = await req.json();
      this.sql.exec('INSERT INTO hits VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', h.day, h.hour, h.event, h.country, h.device);
      return new Response(null, { status: 204 });
    }
    const q = s => this.sql.exec(s).toArray(), sums = "SUM(CASE event WHEN 'open' THEN n ELSE 0 END) open, SUM(CASE event WHEN 'play' THEN n ELSE 0 END) play";
    return Response.json({
      days: q(`SELECT day k, ${sums} FROM hits GROUP BY day ORDER BY day DESC LIMIT 400`),
      countries: q(`SELECT country k, ${sums} FROM hits GROUP BY country ORDER BY play DESC, open DESC LIMIT 60`),
      devices: q(`SELECT device k, ${sums} FROM hits GROUP BY device`),
      hours: q(`SELECT day, hour k, ${sums} FROM hits WHERE day >= date('now', '-2 days') GROUP BY day, hour`),
    });
  }
}
export default { fetch: () => new Response('Not found', { status: 404 }) };
