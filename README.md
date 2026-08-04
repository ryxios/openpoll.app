# OpenPoll

![OpenPoll](/public/og-image.jpg)

OpenPoll is a free and open-source application for creating and sharing polls. This fork targets a simple, single-server self-hosting setup with Astro, React, tRPC, Better Auth, Drizzle ORM, and a local libSQL/SQLite database. An external Turso database remains supported.

The original project is available on [GitHub](https://github.com/julianfbeck/openpoll.app).

## Requirements

- Node.js 22
- pnpm 9 (managed through Corepack)
- Docker with Docker Compose for container deployment

## Local development

```bash
corepack enable
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

Set `TURSO_URL` to a writable development path such as `file:./data/openpoll.db` when developing outside Docker. Generate a strong `BETTER_AUTH_SECRET` before starting the application.

## Configuration

| Variable                                | Purpose                                                           | Example                                    |
| --------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| `BETTER_AUTH_URL`                       | Public origin used by Better Auth and OAuth callbacks             | `https://poll.example.ch`                  |
| `BETTER_AUTH_SECRET`                    | Secret used to sign authentication data                           | generated secret                           |
| `ALLOW_SIGNUP`                          | Enables email/password account registration when set to `true`    | `true` for initial setup                   |
| `TURSO_URL`                             | Local libSQL file URL or remote Turso URL                         | `file:/data/openpoll.db`                   |
| `TURSO_AUTH_TOKEN`                      | Turso token; leave empty for a local file                         | empty                                      |
| `GITHUB_CLIENT_ID`                      | Optional GitHub OAuth application client ID                       | empty                                      |
| `GITHUB_CLIENT_SECRET`                  | Optional GitHub OAuth application secret                          | empty                                      |
| `PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS` | Comma-separated parent origins allowed to exchange embed messages | `http://localhost:27123,app://obsidian.md` |
| `HOST`                                  | Server bind address                                               | `0.0.0.0`                                  |
| `PORT`                                  | Server port                                                       | `4321`                                     |

Do not commit `.env` or production credentials. `BETTER_AUTH_URL` must match the address or domain actually used in the browser, including `https://` in production. Cookies are secure when this URL uses HTTPS and remain usable over HTTP on a local network.

### Initial local account

Start OpenPoll once with `ALLOW_SIGNUP=true`, open `/sign-up`, and create the first account. Email/password registration signs the new user in automatically. Afterwards set `ALLOW_SIGNUP=false` and restart the container. `/sign-up` then returns 404 while existing users can continue to sign in at `/sign-in`.

GitHub OAuth is optional. The provider is registered and displayed only when both GitHub variables are set. A local `file:` database does not use `TURSO_AUTH_TOKEN`.

## Docker

Copy the environment template, set at least a strong auth secret, and start the service:

```bash
cp .env.example .env
docker compose up -d --build
```

The container runs as the unprivileged `node` user, applies Drizzle migrations, and then starts the standalone Astro server on port 4321. The bind-mounted data directory is:

```text
./data/openpoll.db
```

Ensure that `./data` is writable by the container user. The same configuration accepts a remote `libsql://` Turso URL and token instead of the local file URL.

## GitHub OAuth

Configure the OAuth application with the same public origin as `BETTER_AUTH_URL`:

```text
Homepage URL:
https://poll.example.ch

Authorization callback URL:
https://poll.example.ch/api/auth/callback/github
```

GitHub login is disabled when either GitHub credential is empty. Email/password authentication remains available independently.

## Reverse proxy

Terminate HTTPS at the reverse proxy and forward traffic to port 4321. Forward the original host and protocol. The SSE endpoint under `/api/live/` needs its own streaming-friendly configuration:

```nginx
location /api/live/ {
    proxy_pass http://openpoll:4321;
    proxy_http_version 1.1;

    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
}
```

Response buffering and caching must remain disabled for SSE. Do not force compression if the proxy buffers compressed responses, and use long read and send timeouts. A Cloudflare proxy or another upstream proxy can influence long-lived connections depending on its timeout and buffering configuration. Healthchecks must use a normal HTTP route such as `/sign-in`, never `/api/live/:pollId`, because an SSE response intentionally stays open.

Use a separate general `location /` block for the rest of the application. Set `BETTER_AUTH_URL` to the HTTPS public URL rather than the internal container address.

## Database migrations

Schema changes are generated and applied with Drizzle:

```bash
pnpm db:generate
pnpm db:migrate
```

The Docker entrypoint runs `drizzle-kit migrate` before every application start and exits immediately if a migration fails.

## Backup

Back up the complete `./data` directory. For a consistent SQLite backup, briefly stop OpenPoll or use SQLite's backup API. Litestream can be added later but is not part of this single-container setup.

## Realtime architecture

Poll and moderator views receive lightweight Server-Sent Events and then reload the current poll state through the existing tRPC query. A 30-second background poll remains as a fallback for interrupted connections, suspended browser tabs, and proxies that interfere with streaming.

The current realtime implementation uses an in-memory event bus and works with exactly one OpenPoll server instance. With multiple parallel instances, a mutation and an SSE client can reach different processes. Replace the internal event bus with an external Pub/Sub service such as Redis before horizontally scaling the application.

The legacy `openpoll-do/` directory is retained only as historical or alternative Cloudflare deployment code. The self-hosted Node application does not import it, does not use `POLL_HUB`, and does not require Cloudflare runtime bindings. See [`docs/realtime.md`](docs/realtime.md) for the migration analysis and event contract.

## Classroomboard embeds

OpenPoll provides layout-free views for iframes and Obsidian webviews:

```text
/embed/poll/:shortId
/embed/poll/:shortId/vote
/embed/poll/:shortId/moderator
/embed/poll/:shortId/results
```

The result, voting, and moderator views reuse the normal React poll components
and realtime endpoint. The moderator view requires a valid Better Auth session
and ownership of the poll.

`/embed/poll/:shortId/results` is a separate, completely read-only presentation
view. It contains no voting, sharing, authentication, or moderator controls and
supports `view=bars`, `view=pie`, and `view=donut`. Percentages are calculated
from the sum of option selections, while poll submissions and selected answers
are displayed as separate totals.

Supported query parameters are:

| Parameter        | Values                    | Default | Meaning                                                                    |
| ---------------- | ------------------------- | ------- | -------------------------------------------------------------------------- |
| `scale`          | `0.75`–`2`                | `1`     | Scales text, controls, and spacing without CSS transforms                  |
| `compact`        | `true`, `false`, `1`, `0` | `false` | Reduces spacing and card padding                                           |
| `transparent`    | `true`, `false`, `1`, `0` | `false` | Makes the page, root, and cards transparent                                |
| `showHeader`     | `true`, `false`, `1`, `0` | `true`  | Shows the poll question (and the moderator status indicator)               |
| `showStatistics` | `true`, `false`, `1`, `0` | `true`  | Shows total votes, views, and sharing cards; answer results remain visible |

The read-only results route additionally supports:

| Parameter         | Values                    | Default |
| ----------------- | ------------------------- | ------- |
| `view`            | `bars`, `pie`, `donut`    | `bars`  |
| `showQuestion`    | `true`, `false`, `1`, `0` | `true`  |
| `showEventName`   | `true`, `false`, `1`, `0` | `false` |
| `showStatus`      | `true`, `false`, `1`, `0` | `true`  |
| `showTotalVotes`  | `true`, `false`, `1`, `0` | `true`  |
| `showVoteCounts`  | `true`, `false`, `1`, `0` | `true`  |
| `showPercentages` | `true`, `false`, `1`, `0` | `true`  |
| `showLegend`      | `true`, `false`, `1`, `0` | `true`  |

The authenticated management API for Classroomboard is documented in
[`docs/classroomboard-api.md`](docs/classroomboard-api.md).

Examples:

```text
https://poll.example.ch/embed/poll/abc123/results?view=bars&scale=1.2
https://poll.example.ch/embed/poll/abc123/results?view=pie&transparent=true
https://poll.example.ch/embed/poll/abc123/results?view=donut&showStatus=false
```

Example:

```html
<iframe
  class="classroom-openpoll-frame"
  src="https://poll.example.ch/embed/poll/abc123?transparent=true&compact=true&scale=1.2"
  title="OpenPoll"
  allow="clipboard-write"
></iframe>
```

```css
.classroom-openpoll-frame {
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
  background: transparent;
}
```

Configure the exact origins observed in the deployed parent environments; do
not guess them:

```dotenv
PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS=https://classroom.example.ch,app://obsidian.md
```

This is intentionally a public setting and must never contain secrets. OpenPoll
sends `openpoll:ready`, `openpoll:updated`, `openpoll:voted`, and throttled
`openpoll:height-changed` messages only to configured origins. It accepts only
the visual `openpoll:set-scale`, `openpoll:set-compact`, and `openpoll:refresh`
commands from those origins. The read-only results view also accepts
`openpoll:set-results-view` with `bars`, `pie`, or `donut`, changing the local
visualization without navigation or a database mutation. Unknown sources,
commands, poll IDs, payloads, and origins are ignored. No database-changing command is exposed through
`postMessage`; future remote moderation requires an authenticated API.
The wildcard origin `*` is ignored even if it is accidentally configured.
The standalone Node server reads this variable at container runtime, so one
image can be configured for different verified parent origins.

```ts
iframe.contentWindow?.postMessage(
  {
    source: 'classroomboard',
    type: 'openpoll:set-scale',
    pollId: 'abc123',
    payload: { scale: 1.4 }
  },
  'https://poll.example.ch'
);

iframe.contentWindow?.postMessage(
  {
    source: 'classroomboard',
    type: 'openpoll:set-results-view',
    pollId: 'abc123',
    payload: { view: 'pie' }
  },
  'https://poll.example.ch'
);
```

Listen for height changes only after checking the OpenPoll origin:

```ts
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://poll.example.ch') return;
  if (event.data?.source !== 'openpoll') return;
  if (event.data?.type !== 'openpoll:height-changed') return;

  const height = Number(event.data.payload?.height);
  if (Number.isFinite(height)) iframe.style.height = `${height}px`;
});
```

OpenPoll itself uses zero body margin and does not compensate for host padding.
The Classroomboard plugin should remove padding only for its display view, for
example (using the actual view type):

```css
.workspace-leaf-content[data-type='classroom-screen-display'] .view-content {
  padding: 0;
}
```

The application currently does not emit `X-Frame-Options` or a CSP
`frame-ancestors` directive. If the reverse proxy adds frame protection, its
allowlist must contain the verified Classroomboard/Obsidian origin; never use a
wildcard or `ALLOWALL`. Verify whether the installed Obsidian version reports
`app://obsidian.md` or another origin before production configuration.
