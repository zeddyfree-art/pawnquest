// The leaderboard's server: one Durable Object with a small SQLite table.
//   GET    /scores        the best 100, by rating
//   PUT    /scores/:id    add or update your entry (Authorization: Bearer <secret>; the first one claims the id)
//   DELETE /scores/:id    take your entry off
// Only a hash of each secret is kept.
import { DurableObject } from 'cloudflare:workers';
import { parseEntry, type Entry, type RankedEntry } from './entry';

interface Env {
  BOARD: DurableObjectNamespace<Board>;
  WRITES: RateLimit;
  ALLOWED_ORIGINS: string;
}

const MAX_PLAYERS = 2000;

export class Board extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, secret TEXT NOT NULL, name TEXT NOT NULL, cls TEXT NOT NULL, rating INTEGER NOT NULL, peak INTEGER NOT NULL, wins INTEGER NOT NULL, draws INTEGER NOT NULL, losses INTEGER NOT NULL, updated INTEGER NOT NULL)',
    );
  }

  top(): RankedEntry[] {
    return this.ctx.storage.sql
      .exec('SELECT id, name, cls, rating, peak, wins, draws, losses FROM players ORDER BY rating DESC, peak DESC, wins DESC, id LIMIT 100')
      .toArray() as unknown as RankedEntry[];
  }

  private secretOf(id: string): string | undefined {
    return this.ctx.storage.sql.exec('SELECT secret FROM players WHERE id = ?', id).toArray()[0]?.secret as string | undefined;
  }

  /** The HTTP status of the answer. */
  save(id: string, secret: string, e: Entry): number {
    const known = this.secretOf(id);
    if (known !== undefined && known !== secret) return 403;
    const sql = this.ctx.storage.sql;
    if (known === undefined && (sql.exec('SELECT COUNT(*) AS n FROM players').one().n as number) >= MAX_PLAYERS) return 507;
    sql.exec('INSERT OR REPLACE INTO players VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, secret, e.name, e.cls, e.rating, e.peak, e.wins, e.draws, e.losses, Date.now());
    return 204;
  }

  remove(id: string, secret: string): number {
    const known = this.secretOf(id);
    if (known !== undefined && known !== secret) return 403;
    this.ctx.storage.sql.exec('DELETE FROM players WHERE id = ?', id);
    return 204;
  }
}

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function handle(req: Request, env: Env): Promise<Response> {
  const path = new URL(req.url).pathname;
  const board = env.BOARD.get(env.BOARD.idFromName('main'));
  if (path === '/scores' && req.method === 'GET') return Response.json({ entries: await board.top() }, { headers: { 'Cache-Control': 'no-store' } });
  const id = /^\/scores\/([0-9a-f]{16})$/.exec(path)?.[1];
  if (!id) return new Response('Not found', { status: 404 });
  if (req.method !== 'PUT' && req.method !== 'DELETE') return new Response('Method not allowed', { status: 405 });
  if (!(await env.WRITES.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'unknown' })).success) return new Response('Too many requests', { status: 429 });
  const secret = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!secret) return new Response('Unauthorized', { status: 401 });
  const hash = await sha256(secret);
  if (req.method === 'DELETE') return new Response(null, { status: await board.remove(id, hash) });
  const body = await req.text();
  let entry: Entry | null = null;
  try {
    entry = body.length <= 1000 ? parseEntry(JSON.parse(body)) : null;
  } catch {
    // not JSON
  }
  if (!entry) return new Response('Bad entry', { status: 400 });
  return new Response(null, { status: await board.save(id, hash, entry) });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(' ').includes(origin);
    const res = req.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await handle(req, env);
    const out = new Response(res.body, res);
    out.headers.set('Vary', 'Origin');
    if (allowed) {
      out.headers.set('Access-Control-Allow-Origin', origin);
      out.headers.set('Access-Control-Allow-Methods', 'GET, PUT, DELETE');
      out.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      out.headers.set('Access-Control-Max-Age', '86400');
    }
    return out;
  },
} satisfies ExportedHandler<Env>;
