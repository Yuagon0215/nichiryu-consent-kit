// Server-side reference. The host authenticates actors and supplies a trusted directory.
export const NOTICE = "structured-topics/1";
const vocab = {
  topic: ["study", "housing", "work"],
  goal: ["compare", "plan", "checklist"],
  language: ["ja", "en", "ko"]
};
const check = value => { if (!value) throw new Error("Request denied"); };
const validId = id => typeof id === "string" && /^[a-z0-9_-]{1,48}$/.test(id);
function projection(input) {
  check(input && Object.getPrototypeOf(input) === Object.prototype);
  const keys = Reflect.ownKeys(input);
  check(keys.includes("topic"));
  const out = {};
  for (const key of keys) {
    check(Object.hasOwn(vocab, key));
    const value = Object.getOwnPropertyDescriptor(input, key).value;
    check(vocab[key].includes(value));
    out[key] = value;
  }
  return Object.freeze(out);
}

function eligible(person, owner, topic) {
  return person && validId(person.id) && person.id !== owner &&
    person.adultVerified === true && person.active === true &&
    person.approved === true && person.available === true &&
    Array.isArray(person.topics) && person.topics.includes(topic) &&
    Number.isSafeInteger(person.limit) && Number.isSafeInteger(person.load) &&
    person.load >= 0 && person.load < person.limit;
}

// One instance represents exactly one consultation. No network, transcript or persistence.
export function createSession({ owner, adultVerified, facts, directory, now = Date.now }) {
  check(validId(owner) && adultVerified === true && typeof directory === "function");
  let data = projection(facts);
  let revision = 1;
  let ai, share;
  const previews = new WeakSet();
  function requireOwner(actor) { check(data && actor === owner); }
  function clear() { ai = share = undefined; revision++; }
  function select(fields) {
    check(Array.isArray(fields) && fields.includes("topic") && fields.length <= 3);
    check(new Set(fields).size === fields.length);
    const out = {};
    for (const key of fields) {
      check(typeof key === "string" && Object.hasOwn(data,key));
      out[key] = data[key];
    }
    return Object.freeze(out);
  }
  function candidates() {
    const entries = directory();
    check(Array.isArray(entries) && entries.every(p => validId(p?.id)));
    check(new Set(entries.map(p => p.id)).size === entries.length);
    return entries.filter(p => eligible(p,owner,data.topic)).sort((a,b) =>
      (a.load / a.limit - b.load / b.limit) || a.id.localeCompare(b.id, "en"));
  }
  function clock() {
    const t = now();
    check(Number.isSafeInteger(t) && t >= 0);
    return t;
  }
  function current(grant) {
    const t = clock();
    return grant && grant.issued <= t && t < grant.expires;
  }
  // A preview is read-only. A trusted UI must display destination, fields and notice.
  function preview(actor, { purpose, recipient, fields }) {
    requireOwner(actor);
    if (purpose === "ai-summary") check(recipient === "local-preview");
    else check(purpose === "peer" && candidates().some(p => p.id === recipient));
    const view = Object.freeze({ revision, notice: NOTICE, purpose, recipient, payload: select(fields) });
    previews.add(view);
    return view;
  }
  return Object.freeze({
    preview,
    match(actor) {
      requireOwner(actor);
      return candidates().map(p => p.id);
    },
    approve(actor, view, confirmed) {
      requireOwner(actor);
      check(confirmed === true && previews.has(view) && view.notice === NOTICE && view.revision === revision);
      const fresh = preview(actor, { purpose:view.purpose, recipient:view.recipient,
        fields:Object.keys(view.payload ?? {}) });
      check(JSON.stringify(view) === JSON.stringify(fresh));
      const issued = clock();
      const expires = issued + (fresh.purpose === "peer" ? 3600000 : 60000);
      const grant = { ...fresh, issued, expires };
      if (fresh.purpose === "peer") share = grant;
      else ai = grant;
      revision++; // Reject replay of any earlier preview.
      return expires;
    },
    dispatch(actor, localAdapter) {
      requireOwner(actor);
      check(current(ai) && typeof localAdapter === "function");
      const payload = ai.payload;
      ai = undefined; // One attempt, including exceptions and re-entry.
      return localAdapter(payload);
    },
    read(actor) {
      check(data && current(share) && share.recipient === actor);
      check(candidates().some(p => p.id === actor));
      return share.payload;
    },
    revoke(actor) { requireOwner(actor); clear(); },
    revise(actor, facts) { requireOwner(actor); data = projection(facts); clear(); },
    erase(actor) { requireOwner(actor); clear(); data = undefined; }
  });
}
