import {createSession} from "./src/policy.mjs";

const directory = () => [
  {id:"mentor-a", adultVerified:true, active:true, approved:true, available:true,
    topics:["study"], load:1, limit:3}
];
const owner = "learner";
const session = createSession({owner, adultVerified:true, directory,
  facts:{topic:"study",goal:"plan",language:"ja"}});
const ai = session.preview(owner, {
  purpose:"ai-summary", recipient:"local-preview", fields:["topic","goal"]
});
console.log("Local processing preview", ai.payload);
session.approve(owner, ai, true); // Scripted approval for an invented case.
console.log("Local adapter", session.dispatch(owner, p => [p.topic,p.goal].join(" / ")));
const [peer] = session.match(owner);
const share = session.preview(owner, { purpose:"peer", recipient:peer, fields:["topic"] });
session.approve(owner, share, true);
console.log("Peer view", session.read(peer));
session.revoke(owner);
let denied = false;
try { session.read(peer); } catch { denied = true; }
if (!denied) throw new Error("Revocation failed");
console.log("Access after revocation: denied");
