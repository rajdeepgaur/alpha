# Alpha

Alpha is an AI assistant for technical analysis of stock charts. Open a chart in Chrome, open Alpha's side panel and press Scan: Alpha screenshots the chart, has an LLM describe it (trend, key levels, a bias and the scenarios that would confirm or break it), saves the scan, and lets you ask follow-up questions about it.

**See it without installing anything:** the [demo page](https://alpha.rajdeepgaur.tech/demo) (`web/public/demo.html` in this repo) shows five real scans with their follow-up chats. No sign-in needed.

![The Alpha demo page: a saved scan with its chart, verdict and scenario matrix](docs/demo-screenshot.png)

> Alpha describes charts. It is not financial advice, and it doesn't tell you to buy or sell anything. You are responsible for following the terms of the chart site you use it on.

## How it fits together

An npm workspaces monorepo with four packages:

| Package | What it is |
| --- | --- |
| `extension/` | The Chrome extension (Manifest V3, Preact, Tailwind). The side panel captures the visible tab, sends it for analysis, shows the result and the chat, and keeps a history of past scans. |
| `server/` | The API (Fastify). Signs users in (Better Auth, Google), sends charts and chat messages to the LLM, validates every answer, and stores users, scans and chats in Postgres (Drizzle ORM). |
| `web/` | The website (static pages built with Vite): home, sign-in, profile, privacy policy and the demo page. The extension signs in through it. |
| `shared/` | Zod schemas and types: the API contract the server, extension and website all import. |

How a scan flows:

1. You sign in on the website with Google. The website hands the extension a bearer token through Chrome's `externally_connectable` messaging.
2. The side panel screenshots the chart tab and posts it to `POST /api/v1/analyze`.
3. The server sends the image to the configured LLM, checks the answer against the shared schemas, saves the scan and returns it.
4. Follow-up questions go to `POST /api/v1/chat`. The server keeps the conversation, so a scan can be reopened later from the history.

Each user gets a daily scan limit and a daily chat limit, set in the server's environment.

## Run it locally

### What you need

- Node.js 22 or later (the server's AI SDK packages need it), and npm
- Google Chrome
- A [Neon](https://neon.tech) Postgres database. The server uses Neon's serverless HTTP driver, so a plain Postgres server won't work as is. The database needs the **pgvector** extension: migration `0000` creates it (`CREATE EXTENSION IF NOT EXISTS vector`), and Neon supports it.
- A Google OAuth client (Google Cloud console → APIs & Services → Credentials → OAuth client ID, type "Web application"), with this authorised redirect URI: `http://localhost:3001/api/auth/callback/google`
- An API key for one LLM provider: Google Gemini, OpenAI or Anthropic. This is optional in development (see below).

### 1. Install

```sh
npm install
npm run build:shared   # the other packages import shared/dist; rebuild it after any change in shared/src
```

### 2. Configure the server

Copy `server/.env.example` to `server/.env` and fill it in. The variables:

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Your Neon connection string. |
| `BETTER_AUTH_SECRET` | 32 or more random characters, e.g. from `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | The server's own base URL: `http://localhost:3001` locally. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Your Google OAuth client. |
| `WEB_ORIGIN` | The website's origin: `http://localhost:5510` locally. Used for CORS and sign-in. |
| `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | Set the key of the provider you want. **The provider follows from the key that is set.** |
| `LLM_PROVIDER` | `gemini`, `openai` or `anthropic`. Needed only if more than one key is set. |
| `LLM_MODEL` | Optional. Replaces the provider's default model (the defaults are in `server/src/services/llm-provider.ts`). |
| `ALLOWED_EMAILS` | Comma-separated emails that may create an account. **Empty means open sign-up**: anyone with a Google account can sign up. |
| `FREE_DAILY_SCAN_LIMIT`, `CHAT_DAILY_LIMIT` | Scans and chat messages each user gets per UTC day (defaults 10 and 50). |
| `PORT`, `NODE_ENV` | Defaults `3001` and `development`. |

With no LLM key set in development, a built-in mock answers scans and chats, so you can try the whole flow for free. In production the server refuses to start without a key. OpenAI and Anthropic keys are paid: set a spending limit with the provider.

The server checks these variables at startup and names any that are missing or wrong.

### 3. Create the tables

```sh
cd server
npm run db:migrate
cd ..
```

### 4. Start the server and the website

In two terminals, from the repo root:

```sh
npm run dev:server   # API on http://localhost:3001
npm run dev:web      # website on http://localhost:5510
```

`web/.env.example` and `extension/.env.example` list their build-time variables (`VITE_API_ORIGIN`, `VITE_WEB_ORIGIN`). In development you don't need either file: the defaults point at the ports above. A production build needs them in `.env.production` (next to the package's `package.json`): `npm run build:extension` fails without `extension/.env.production`, and a website built without `web/.env.production` stops with an error when it loads. To build for local use, copy each `.env.example` to `.env.production` as it is.

### 5. Load the extension

```sh
npm run dev:extension
```

This writes the extension to `extension/dist/` and keeps it up to date as you edit. In Chrome, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `extension/dist`.

The extension's ID is fixed by the public `key` in `extension/manifest.config.ts`, and the server and website expect that ID, so the website can hand the extension its sign-in token. Keep the key as it is, or change the ID in `server/src/lib/auth.ts` and `web/public/js/config.js` to match.

Open a chart, click the Alpha icon to open the side panel, sign in, and press Scan.

### Type-check and build

```sh
npm run build:shared
npm run build:server
npm run build:web
npm run build:extension   # needs extension/.env.production (see step 4)
```

There are no tests or lint scripts yet.

## The hosted version

The hosted version of Alpha is invite-only: its `ALLOWED_EMAILS` lists the people who may sign up. To use Alpha without an invite, run your own copy as above.

## License

The code is released under the [MIT License](LICENSE). It covers the code only.

The chart images in `web/public/app/demo-data/*/chart.webp`, and the chart shown in `docs/demo-screenshot.png`, are screenshots from [TradingView](https://www.tradingview.com). They belong to their owners, are used on the demo page with credit, and are not covered by the MIT License.
