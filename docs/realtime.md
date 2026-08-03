# Self-hosted realtime architecture

## Legacy architecture found before migration

- `src/pages/api/live/[id].ts` proxied WebSocket upgrades to a Cloudflare Durable Object through the `POLL_HUB` binding.
- `PollForm.tsx` opened a WebSocket, parsed `poll_update` messages, and maintained a manual five-second reconnect loop. It also polled every ten seconds.
- `ModeratorForm.tsx` did not open a realtime connection and refreshed only after mutations made by that view.
- The `vote`, `editPollOption`, `deletePollOption`, and `selectCurrentPollOption` mutations called the Durable Object after their database writes.
- The tRPC request context passed `locals.runtime.env` solely to expose `POLL_HUB` to these mutations.
- `src/env.d.ts` declared the Durable Object namespace and the optional Cloudflare runtime locals.
- `src/pages/api/test-do.ts` and `src/pages/test-websocket.astro` were Cloudflare-specific diagnostic routes.
- Root `wrangler.jsonc`, generated Cloudflare worker types, and the standalone `openpoll-do/` project are not used by the self-hosted Node build. They remain in the repository as legacy/alternative deployment material.

## Current Node architecture

`src/lib/realtime.ts` owns poll-specific in-memory listener sets. Mutations publish only an event type, poll short ID, and timestamp after a successful database operation. The bus neither stores nor caches poll data.

`GET /api/live/:pollId` validates the ID, checks that the poll exists, and opens an SSE stream. It sends a `connected` event immediately, forwards changes as `poll_update`, emits keep-alive comments every 15 seconds, and removes its listener and timer when the request closes.

Poll and moderator views each maintain one native `EventSource` connection. Browsers handle SSE reconnection automatically. Each event triggers only the relevant tRPC poll refetch; a 30-second query interval is retained as fallback.

## Event contract

```text
event: poll_update
data: {"type":"vote","pollId":"abc123","timestamp":1785790000000}
```

Supported event types are `vote`, `poll_updated`, `option_added`, `option_updated`, `option_deleted`, `poll_opened`, `poll_closed`, `results_changed`, and `poll_reset`. Only event types backed by existing mutations are currently emitted.

## Deployment limitation

The bus is process-local. This architecture therefore supports exactly one Node server instance. Multi-instance deployment requires external Pub/Sub (for example Redis) so every process receives every poll event.
