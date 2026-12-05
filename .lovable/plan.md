# Restrict ideas and voting access

## Goal
Keep the shared ideas board available to signed-in members while preventing anonymous access, unauthorized idea creation, and exposure of individual votes.

## Work
- Replace the ideas read and create rules: signed-in members can read the shared board; only database admins can create ideas as themselves.
- Limit vote-row access to each voter, and provide counts through an authenticated aggregate-only database function.
- Update the community and admin voting screens to use the aggregate counts while retaining each person's own vote controls.
- Re-run the security scan and mark only findings confirmed fixed.

## Technical details
- Reuse the existing server-side admin-role check; restrict the aggregate function to authenticated callers and set an explicit search path.
- No new tables; preserve the existing ideas and votes data.
