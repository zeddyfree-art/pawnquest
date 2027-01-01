# The leaderboard

A Cloudflare Worker with one SQLite Durable Object (works on the free plan; no database to create by hand). Players
join from the **Ranking** tab; before that the game sends nothing. It stores the hero's name, class, rating, best
rating and win/draw/loss counts, and a hash of a secret that lets only that player change or remove the entry.
Ratings are worked out in the player's browser, so someone technical could fake one: it is a board for friends.

## Setting it up (once)

1. In Cloudflare: **My Profile → API Tokens → Create Token → Edit Cloudflare Workers**. Copy the token, and your
   account ID (on the Workers & Pages page). Opening Workers & Pages once also gives you a `workers.dev` address.
2. In this repository on GitHub, **Settings → Secrets and variables → Actions → Secrets**: add
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. **Actions → Deploy leaderboard → Run workflow**. Its log ends with the address, like
   `https://pawnquest-leaderboard.<your-name>.workers.dev`.
4. The address of this repository's own board is in `.github/workflows/deploy.yml`. For another one, add a
   `LEADERBOARD_URL` **variable** on the same settings page and run **Build & deploy** again.

Or from a computer: `cd worker && npm ci && npx wrangler login && npm run deploy`, then step 4.

## Developing

`npm run dev` here (port 8787), and in the main folder `VITE_LEADERBOARD_URL=http://localhost:8787 npm run dev`.
`ALLOWED_ORIGINS` in `wrangler.jsonc` lists the sites that may use the board.
