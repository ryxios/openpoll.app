# Classroomboard embed: pre-change analysis

This document records the relevant application structure before the embed routes were added.

- All three normal poll pages (`/poll/:id`, `/vote`, and `/moderator`) use
  `CardLayout.astro`. It wraps `Layout.astro`, adds the `Sidebar`, outer `p-4`
  spacing, a dashed page frame, a large page heading, and a card constrained by
  `max-w-lg`, `md:max-w-4xl`, and `lg:max-w-5xl`.
- `PollForm`, `VoteForm`, and `ModeratorForm`, together with their React Query
  wrappers, contain the reusable poll UI. None of them depends directly on the
  normal Astro layout.
- `VoteForm` performs browser-wide redirects to `/poll/:shortId` both after a
  successful vote and when local storage says the visitor already voted.
  Poll-result and moderator links also point to normal `/poll/...` routes.
- Every normal Astro poll page loads its poll server-side through
  `createCaller(...).poll.get(id)`. It obtains the optional Better Auth session
  from the request headers and passes the user into the tRPC caller.
- Moderator mutations are authenticated tRPC procedures and check
  `poll.creatorId === ctx.user.id`. The old moderator page itself does not reject
  anonymous/non-owner page views; the embed moderator route adds an up-front
  session and owner check without weakening the mutation checks.
- `PollForm` and `ModeratorForm` establish SSE through `usePollRealtime`. That
  hook opens `/api/live/:pollId`, listens for `poll_update`, and invokes the
  React Query `refetch` callback. A 30-second query interval is the fallback.
- Fixed layout constraints are concentrated in `CardLayout`. Within poll UI,
  Tailwind uses fixed rem-based headings, gaps, padding, button sizes, checkbox
  sizes, and a 2-column/4-column statistics grid. Embed-only CSS must override
  those dimensions under `html[data-embed='true']`; normal pages retain them.
- No application configuration currently emits `X-Frame-Options` or a CSP
  `frame-ancestors` directive. Frame restriction therefore belongs at the
  deployment proxy if required. Embed messaging still rejects commands unless
  their origin is explicitly configured.
