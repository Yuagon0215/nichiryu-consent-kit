# Decision boundaries

## Data flow

1. A trusted host authenticates the actor, checks adult status and passes a case-local pseudonym, approved structured facts, and a trusted directory into `createSession`. A caller must never be allowed to set their own identity or eligibility. The host must also handle authentication changes, age uncertainty, legal requirements and case ownership.
2. Accept only `topic` (study, housing, work), optional `goal` (compare, plan, checklist) and optional `language` (ja, en, ko). Extra keys and unrecognized values are rejected. There is no automatic anonymization of free text. Even a combination of category codes can be sensitive.
3. `match(owner)` filters adult, active, approved, available, in-topic peers with free capacity. The ratio of current load to capacity orders results, then pseudonym breaks ties. Invalid counts or ambiguous IDs cannot grant access. This is a suggestion. Make capacity reservations transactional in a real system.
4. `preview` constructs an immutable allowlisted projection. Topic is mandatory. Retain the exact preview object server-side. Associate an opaque, expiring handle with the signed-in approval flow. Never accept an arbitrary preview reconstructed from JSON. The caller supplies explicit consent after showing the preview. Host UI should show notice, purpose, recipient, fields and expiry, with an equally accessible decline path.
5. The local summary grant targets only `local-preview`. `dispatch` consumes it before calling a trusted synchronous function. An error or nested call cannot reuse the grant. The peer grant targets one chosen peer. The peer receives only the approved projection. Separate purposes can coexist. Use a fresh preview for every approval.
6. Revocation, editing or erasure clears both grants and invalidates prior previews. A replacement peer supersedes the previous one. Changing the notice requires a new version and invalidating existing sessions. A host must revoke sessions on account status changes. Eligibility is rechecked at read time. A temporary pause does not itself revoke an outstanding grant permanently.

## Independent SQL example

The JS example is in memory. The optional SQL model stores just one recipient projection per grant ID. The role `authenticated` has read access to five columns and no mutation grants. An RLS predicate checks the authenticated subject, revocation flag and validity window. The owner ID is not selectable. Tests stand in for verified JWT claims using an isolated SQL session. Do not expose such a session to clients.

For persistence, keep the authoritative consent and revision on a trusted server. Revalidate eligibility and revoke superseded rows in the same transaction as any replacement. Delete projections when the case or account is removed, handle caches and backups independently, and keep privileged keys off clients. The SQL model alone cannot enforce an external directory, prove consent or delete copies. Table owners with administrative privileges and roles with BYPASSRLS require separate controls.

## Limits

The reference assumes a single trusted process, a trustworthy clock, local adapters, synthetic cases, and no other writers. Grant lifetimes start at confirmation. Once a recipient reads a value, revocation cannot retrieve that copy. An erased session refuses further operations but cannot securely wipe heap memory, caller-held previews or external logs. No real AI integration, free-text moderation, access-token issuance, identity proofing, safeguarding workflow or emergency service is included.
