# Pressure Party

A multiplayer hot-potato rare-answer trivia game for 2–12 players. Create a private room, share the six-character code, and pass the pressure with valid unused answers before the hidden fuse runs out. Rare answers charge your reward meter for extra lives, and the last surviving player wins.

## Local setup

You need Node.js 22.13 or later, npm, and PostgreSQL.

```sh
npm ci
cp .env.example .env
```

Set `DATABASE_URL` in `.env`, then run migrations, seed the question catalog, and start the dev server:

```sh
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — start the development server
- `npm run build` — production build
- `npm run lint` — run ESLint
- `npm run typecheck` — generate Prisma client and typecheck
- `npm test` — run unit tests
- `npm run db:seed` — seed the question catalog
- `npm run db:verify` — verify seeded database questions
