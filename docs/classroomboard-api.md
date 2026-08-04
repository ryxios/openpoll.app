# Classroomboard API

The Classroomboard API is a machine-oriented management API. Public result
embeds remain separate and never receive an API key. Moderator pages continue
to require a normal Better Auth session.

## Existing API analysis

Before Phase 6, OpenPoll had no separate API-key table. A single key lived in
the nullable `user.api_key` column, so it was directly assigned to a user, but
stored in plaintext. The authenticated settings tRPC router returned that whole
key and rotated it to another short plaintext value. The documentation layout
also inserted the key into browser HTML. This was the principal secret-storage
risk; the layout no longer does so and new users no longer receive a plaintext
key automatically.

Two legacy REST handlers existed: `POST /api/poll/create` and
`GET /api/poll/:id`. Both parsed a Bearer header independently and queried the
plaintext user column. The create handler logged only a generic message and
derived links from `BETTER_AUTH_URL` or the request URL; it did not hard-code an
OpenPoll domain. Both handlers now use the same centralized hashed/legacy key
authentication and owner-scoped poll service as the Classroomboard API.

The normal UI uses Better Auth sessions through authenticated tRPC procedures.
Poll creation, selecting the current option, and editing/deleting options were
tRPC mutations; voting and view tracking were public tRPC procedures. Dedicated
open, close, reset, and whole-poll delete operations did not exist. Public poll
queries and result embeds remain intentionally separate from this owner-only
management API.

## Authentication and API keys

Send the key only in the HTTP header:

```http
Authorization: Bearer op_xxxxxxxxxxxxxxxxx
```

Hashed API keys can be generated in OpenPoll Settings or, with a normal signed-in
user session, through `POST /api/classroomboard/api-keys`:

```json
{ "name": "Classroomboard MacBook" }
```

The response contains the plaintext key exactly once. OpenPoll stores a SHA-256
hash, a short display prefix, the owner, timestamps, and an optional revocation
timestamp in `apiKeys`. The token contains 32 cryptographically random bytes and
uses the `op_` prefix.

Before this migration, OpenPoll stored one plaintext `user.api_key` per user and
displayed it repeatedly. Those legacy keys remain valid temporarily so upgrades
do not break existing integrations. Creating or rotating a hashed key clears the
owner's legacy plaintext key. Operators should ask every user to rotate once;
the legacy compatibility lookup can then be removed in a later migration.

A key can manage only polls whose `creatorId` matches the key owner. Unknown and
foreign poll IDs both return `404` so ownership information is not leaked.

## Public origin and CORS

Generated URLs prefer `PUBLIC_APP_URL`, then `BETTER_AUTH_URL`, and finally the
request origin. No application domain is hard-coded.

Cross-origin access is disabled unless the exact origin appears in the
comma-separated `CLASSROOMBOARD_ALLOWED_ORIGINS` setting. For compatibility,
`PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS` is also read. Allowed origins receive
support for `Authorization`, `Content-Type`, and `GET`, `POST`, `DELETE`, and
`OPTIONS`; a wildcard is never emitted.

## Create a poll

`POST /api/classroomboard/polls`

```bash
curl -X POST "https://poll.example.ch/api/classroomboard/polls" \
  -H "Authorization: Bearer op_xxxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{
    "event": "Einstieg Bindung",
    "question": "Welche Aussage passt am besten?",
    "options": ["A", "B", "C"],
    "isLocked": false
  }'
```

`question` is required. The request accepts 2–12 distinct, non-empty options.
`event` is optional; `isLocked` defaults to `false`. The `urls` response object
contains normal, voting, moderator, embed, and `bars`, `pie`, and `donut` result
embed URLs.

## Get a poll

`GET /api/classroomboard/polls/:shortId`

```bash
curl "https://poll.example.ch/api/classroomboard/polls/abc123" \
  -H "Authorization: Bearer op_xxxxxxxxxxxxxxxxx"
```

The response contains poll totals, option totals, and all generated URLs.

## Open and close voting

```bash
curl -X POST "https://poll.example.ch/api/classroomboard/polls/abc123/open" \
  -H "Authorization: Bearer op_xxxxxxxxxxxxxxxxx"

curl -X POST "https://poll.example.ch/api/classroomboard/polls/abc123/close" \
  -H "Authorization: Bearer op_xxxxxxxxxxxxxxxxx"
```

Opening sets `isLocked=false` and publishes `poll_opened`. Closing sets
`isLocked=true` and publishes `poll_closed` after the database update succeeds.

## Reset votes

```bash
curl -X POST "https://poll.example.ch/api/classroomboard/polls/abc123/reset" \
  -H "Authorization: Bearer op_xxxxxxxxxxxxxxxxx"
```

The poll total and only that poll's option totals are reset atomically. A
`poll_reset` event is published after commit.

## Delete a poll

```bash
curl -X DELETE "https://poll.example.ch/api/classroomboard/polls/abc123" \
  -H "Authorization: Bearer op_xxxxxxxxxxxxxxxxx"
```

Option rows are deleted before the owned poll row, then `poll_deleted` is
published. The foreign-key cascade remains a second layer of protection.

## Result embed

```html
<iframe
  src="https://poll.example.ch/embed/poll/abc123/results?view=bars&transparent=true&scale=1.2"
  title="OpenPoll Ergebnisse"
></iframe>
```

The iframe URL is public and must never contain the API key.

## Errors

Errors use one JSON shape:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "API key is required."
  }
}
```

Malformed JSON and invalid poll payloads return `400`, missing or invalid
credentials return `401`, revoked hashed keys return `403`, and unavailable or
foreign polls return `404`. Error messages and logs never include the token.

## Current limitations

- The API does not implement rate limiting yet.
- Key listing/revocation has only the minimal data model and rotation flow.
- CSV export is deferred; it is not required for the Classroomboard control flow.
- Realtime publication is process-local and requires external Pub/Sub before
  running multiple OpenPoll instances.
