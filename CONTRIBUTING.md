# Contributing

Only contribute code you have the right to share under the [MIT License](LICENSE). For a proposed change, describe one supported decision and the matching rejection case using invented labels only.

Run `npm test`, `npm run demo` and `npm run test:rls`. Include runtime versions and skipped checks. Add cases in `test/policy.test.mjs` for changes to purposes, scope, eligibility or lifetime. For SQL changes test both an intended recipient and a bystander in `test/rls.sql`. Do not introduce secrets or production fixtures. Review notice versioning and whether old approvals must expire before expanding any field set.
