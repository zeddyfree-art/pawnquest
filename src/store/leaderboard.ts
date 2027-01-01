// The leaderboard: a small Cloudflare Worker (see worker/). Nothing is sent until you choose to join; then your
// hero's name, class, rating, best rating and win/draw/loss counts go there after every game. Scores come from the
// player's own browser, so it is a board for friends, not a cheat-proof one.
import { create } from 'zustand';
import type { Entry, RankedEntry } from '../../worker/src/entry';
import { useSave, type SaveData } from './save';

export const LEADERBOARD_URL = ((import.meta.env.VITE_LEADERBOARD_URL as string | undefined) ?? '').trim().replace(/\/+$/, '');

export const useLeaderboard = create<{ entries: RankedEntry[] | null; error: string | null; busy: boolean }>()(() => ({ entries: null, error: null, busy: false }));

export function entryOf(s: Pick<SaveData, 'hero' | 'rating' | 'peak' | 'history'>): Entry | null {
  if (!s.hero) return null;
  const rated = s.history.filter((g) => !g.unrated && !g.practice);
  const n = (score: number) => rated.filter((g) => g.score === score).length;
  return { name: s.hero.name, cls: s.hero.cls, rating: s.rating, peak: s.peak, wins: n(1), draws: n(0.5), losses: n(0) };
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(LEADERBOARD_URL + path, { ...init, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(res.status === 429 ? 'Too many requests: try again in a minute.' : `The leaderboard answered with an error (${res.status}).`);
  return res;
}
const message = (e: unknown) => (e instanceof TypeError || (e instanceof DOMException && e.name === 'TimeoutError') ? 'The leaderboard cannot be reached. Are you online?' : e instanceof Error ? e.message : String(e));

/** What was last sent, so the same score is not sent twice. */
let sent = '';
// One request at a time, so an older score never lands after a newer one, nor after leaving.
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(job: () => Promise<T>): Promise<T> => {
  const p = queue.then(job, job);
  queue = p.catch(() => {});
  return p;
};

const send = () =>
  inTurn(async () => {
    const s = useSave.getState();
    const entry = entryOf(s);
    if (!LEADERBOARD_URL || !s.board || !entry) return;
    const body = JSON.stringify(entry);
    const key = s.board.id + body;
    if (key === sent) return;
    await call(`/scores/${s.board.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.board.secret}` }, body });
    sent = key;
  });

export async function refreshLeaderboard(): Promise<void> {
  useLeaderboard.setState({ busy: true });
  try {
    await send();
    const { entries } = (await (await call('/scores')).json()) as { entries: RankedEntry[] };
    useLeaderboard.setState({ entries, error: null, busy: false });
  } catch (e) {
    useLeaderboard.setState({ error: message(e), busy: false });
  }
}

const hex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function joinLeaderboard(): Promise<void> {
  if (!useSave.getState().board) useSave.setState({ board: { id: hex(8), secret: hex(32) } });
  await refreshLeaderboard();
}

/** Takes your entry off the board; only forgets it here once the server has. */
export async function leaveLeaderboard(): Promise<void> {
  useLeaderboard.setState({ busy: true });
  try {
    await inTurn(async () => {
      const board = useSave.getState().board;
      if (!board) return;
      await call(`/scores/${board.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${board.secret}` } });
      useSave.setState({ board: undefined });
      sent = '';
    });
  } catch (e) {
    useLeaderboard.setState({ error: message(e), busy: false });
    return;
  }
  await refreshLeaderboard();
}

/** Keeps your entry up to date: at the start, and shortly after a game or a change to your hero. */
export function initLeaderboard() {
  if (!LEADERBOARD_URL) return;
  const quiet = () => void send().catch(() => {}); // offline: it goes along with the next change or visit
  quiet();
  let t: ReturnType<typeof setTimeout> | undefined;
  useSave.subscribe((s, p) => {
    if (s.history === p.history && s.hero === p.hero && s.rating === p.rating && s.board === p.board) return;
    clearTimeout(t);
    t = setTimeout(quiet, 1500);
  });
  addEventListener('online', quiet);
}
