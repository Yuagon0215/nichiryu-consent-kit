# Nichiryu Consent Kit

[日本語](README.ja.md) · [Design](ARCHITECTURE.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

A small Node.js reference for peer-support tools. Let someone use a local summary adapter with two fields and share just **one** of those fields with an eligible mentor. No chat transcripts, accounts, network calls, model credentials or runtime dependencies are required.

**Local release candidate 0.1.0-rc.1.** Use synthetic data only. Licensing awaits owner approval. See [distribution status](DISTRIBUTION.md).

## Try it

With Node.js 24 and npm, from the extracted directory:

```sh
npm run demo
npm test
```

The demo chooses invented codes for a study plan. The local adapter receives `{topic:"study", goal:"plan"}`. The mentor receives `{topic:"study"}`. Revocation blocks the next read. The adapter formats a string locally. No AI service is contacted.

## Integrate a decision

```js
import {createSession} from "./src/policy.mjs";
const session = createSession({
  owner:"learner", adultVerified:true, facts:{topic:"study",goal:"plan"},
  directory:()=>[{id:"mentor", adultVerified:true, active:true, approved:true,
    available:true, load:0, limit:2, topics:["study"]}]
});
const view = session.preview("learner", {
  purpose:"peer", recipient:"mentor", fields:["topic"]
});
// Display the purpose, chosen recipient, field values, duration and notice.
// This example simulates an affirmative decision by the authenticated learner.
session.approve("learner",view,true);
console.log(session.read("mentor"));
session.revoke("learner");
```

Keep the original frozen preview in the trusted server process. Authenticate each action independently. Never use client-provided actor IDs, age flags or approval flags as identity evidence. Use an explicit confirmation screen. A stale, copied or cross-session preview is rejected. Each instance holds one case, one single-use local processing grant and at most one current peer grant.

## Check recipient access in PostgreSQL

On Linux or macOS, provide PostgreSQL 16 or 17 server and client tools (`initdb`, `pg_ctl`, `psql`) on PATH. Run as an ordinary user:

```sh
npm run test:rls
```

This creates its own temporary socket-only cluster, provisions stand-ins for Supabase roles and `auth.uid()`, exercises the sample row policy and shuts down. Never apply the test harness to an existing database. The SQL example is independent of the in-memory demo. Integration with hosted Supabase, production identity verification and data retention are outside the test.

## Where it helps

Use the examples to test whether adding a field to a summary broadens a mentor's access, whether a retry sends a second request, and whether a changed recipient can still read an old projection. The controlled vocabulary is deliberately small. See the [contract](ARCHITECTURE.md) before adapting the design.
