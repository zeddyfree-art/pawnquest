// Ranking: everyone who joined the leaderboard, by rating.
import { useEffect, useState } from 'react';
import { rankOf } from '../../data/ranks';
import { joinLeaderboard, leaveLeaderboard, refreshLeaderboard, useLeaderboard } from '../../store/leaderboard';
import { useSave } from '../../store/save';

export function RankingScreen() {
  const { entries, error, busy } = useLeaderboard();
  const board = useSave((s) => s.board);
  const name = useSave((s) => s.hero?.name);
  const [confirmLeave, setConfirmLeave] = useState(false);
  useEffect(() => void refreshLeaderboard(), []);

  return (
    <div>
      <h1>Ranking</h1>
      {!board && (
        <div className="panel ranking-join">
          <p>
            Join as <b>{name}</b> and see how you compare with your friends. Everyone who plays can see your hero’s name, class, rating, best rating and
            number of wins, draws and losses. You can leave at any time.
          </p>
          <div className="actions left">
            <button className="btn primary" onClick={() => void joinLeaderboard()} disabled={busy}>
              Join the ranking
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!entries && !error && <p className="muted">Loading…</p>}
      {entries?.length === 0 && <p className="muted">Nobody here yet. Be the first!</p>}
      {entries && entries.length > 0 && (
        <ol className="ranking">
          {entries.map((e, i) => (
            <li key={e.id} className={e.id === board?.id ? 'you' : ''}>
              <span className="place">{i + 1}</span>
              <span className="who">
                <b>
                  {e.name}
                  {e.id === board?.id ? ' (you)' : ''}
                </b>
                <small>
                  {rankOf(e.cls, e.peak).name} · best {e.peak}
                </small>
                <small>
                  {e.wins}W {e.draws}D {e.losses}L
                </small>
              </span>
              <span className="score">{e.rating}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="actions">
        <button className="btn" onClick={() => void refreshLeaderboard()} disabled={busy}>
          {busy ? 'Loading…' : 'Refresh'}
        </button>
        {board &&
          (confirmLeave ? (
            <>
              <button
                className="btn danger"
                disabled={busy}
                onClick={() => {
                  setConfirmLeave(false);
                  void leaveLeaderboard();
                }}
              >
                Yes, remove me
              </button>
              <button className="btn" onClick={() => setConfirmLeave(false)}>
                Stay
              </button>
            </>
          ) : (
            <button className="btn" onClick={() => setConfirmLeave(true)}>
              Leave the ranking
            </button>
          ))}
      </div>
    </div>
  );
}
