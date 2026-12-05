# Import improvements
- [x] Add a clearly visible Excel template download in the import tab.
- [x] Support Excel Transactions sheets and robust CSV parsing.
- [x] Correct Add to Existing dispatches and validate transaction fields without silent reassignment.
- [x] Run regression tests (8 passed) and confirm a clean build.
- [ ] Verify signed-in upload and read-back in the interface — blocked by unavailable authentication for this external Supabase project.

## Security follow-up
- [ ] Limit idea creation to database admins and keep shared ideas behind sign-in.
- [ ] Restrict vote records to their owners and expose aggregate counts only.
- [ ] Update voting screens and verify the three publish-blocking findings.
