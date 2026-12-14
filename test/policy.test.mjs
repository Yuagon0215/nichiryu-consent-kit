import test from "node:test";
import assert from "node:assert/strict";
import {createSession} from "../src/policy.mjs";

const owner = "a";
const facts = {topic:"study",goal:"plan",language:"ja"};
const eligible = {id:"b",adultVerified:true,active:true,approved:true,available:true,
  topics:["study"],load:1,limit:3};
function fixture() {
  let t = 1000;
  const peers = [{...eligible},{...eligible,id:"c",load:0}];
  const options = {owner,adultVerified:true,facts,directory:()=>peers,now:()=>t};
  const s = createSession(options);
  const ai = () => s.preview(owner,{purpose:"ai-summary",recipient:"local-preview",fields:["topic","goal"]});
  const peer = (id="b") => s.preview(owner,{purpose:"peer",recipient:id,fields:["topic"]});
  return {s,peers,options,ai,peer,setTime:n=>{t=n;}};
}
const deny = f => assert.throws(f,/Request denied/);

test("unverified ages and non-booleans are refused",()=>{
  for (const adultVerified of [false,undefined,null,1,"true"])
    deny(()=>createSession({...fixture().options,adultVerified}));
});
test("only known labels can enter a session",()=>{
  for (const value of [{...facts,name:"example"},{...facts,goal:"free text"},
    {...facts,contact:"example"}, {}, JSON.parse('{"topic":"study","__proto__":{}}')])
    deny(()=>createSession({...fixture().options,facts:value}));
});
test("no outbound call without a current explicit decision",()=>{
  const {s,ai} = fixture();
  let called = 0;
  for (const yes of [false,0,"yes",undefined]) deny(()=>s.approve(owner,ai(),yes));
  deny(()=>s.dispatch(owner,()=>called++));
  assert.equal(called,0);
});
test("copied, stale or cross-session previews cannot be used",()=>{
  const {s,ai} = fixture(), v = ai();
  deny(()=>s.approve(owner,{...v,notice:"old"},true));
  deny(()=>s.approve(owner,fixture().ai(),true));
  s.approve(owner,v,true);
  deny(()=>s.approve(owner,v,true));
});
test("unselected fields and identifiers never reach the adapter",()=>{
  const {s,ai}=fixture();
  s.approve(owner,ai(),true);
  assert.deepEqual(s.dispatch(owner,x=>x),{topic:"study",goal:"plan"});
  deny(()=>s.dispatch(owner,()=>{}));
});
test("exceptions consume a consent",()=>{
  const {s,ai}=fixture();
  s.approve(owner,ai(),true);
  assert.throws(()=>s.dispatch(owner,()=>{throw Error("offline");}),/offline/);
  deny(()=>s.dispatch(owner,()=>{}));
});
test("dispatch rejects nested dispatch",()=>{
  const {s,ai}=fixture();
  s.approve(owner,ai(),true);
  s.dispatch(owner,()=>deny(()=>s.dispatch(owner,()=>{})));
});
test("both consent clocks expire at the boundary",()=>{
  for(const time of [999,3601000]){
    const {s,ai,peer,setTime}=fixture();
    s.approve(owner,ai(),true); s.approve(owner,peer(),true);
    setTime(time);
    deny(()=>s.dispatch(owner,()=>{})); deny(()=>s.read("b"));
  }
  const {s,ai,setTime}=fixture(); s.approve(owner,ai(),true);
  setTime(61000); deny(()=>s.dispatch(owner,()=>{}));
});
test("the two purposes are independent",()=>{
  const {s,ai,peer}=fixture();
  s.approve(owner,ai(),true); deny(()=>s.read("b"));
  s.revoke(owner); s.approve(owner,peer(),true);
  deny(()=>s.dispatch(owner,()=>{}));
  assert.deepEqual(s.read("b"),{topic:"study"});
  deny(()=>s.read("c"));
});
test("a new recipient replaces the previous grant",()=>{
  const {s,peer}=fixture();
  s.approve(owner,peer(),true);s.approve(owner,peer("c"),true);
  deny(()=>s.read("b"));assert.deepEqual(s.read("c"),{topic:"study"});
});
test("eligibility is checked at preview, confirmation and read",()=>{
  const {s,peers,peer}=fixture();
  const v=peer();
  peers[0].approved=false;
  deny(()=>s.approve(owner,v,true));deny(()=>peer());
  peers[0].approved=true;s.approve(owner,peer(),true);
  peers[0].available=false;deny(()=>s.read("b"));
});
test("rank eligible peers by load without exposing directory fields",()=>{
  const {s,peers}=fixture();
  assert.deepEqual(s.match(owner),["c","b"]);
  for(const field of [{active:false},{load:3},{load:-1},{load:NaN},{adultVerified:false},
    {topics:["work"]},{id:owner},{available:undefined},{approved:"true"}]){
    peers[0]={...eligible,...field};
    assert.deepEqual(s.match(owner),["c"]);
  }
  peers[0]={...eligible,id:"c"};deny(()=>s.match(owner));
});
test("a peer cannot change the case or consent",()=>{
  const {s,ai}=fixture();
  for (const op of [()=>s.match("b"),()=>s.approve("b",ai(),true),
    ()=>s.erase("b"),()=>s.revise("b",facts),()=>s.revoke("b")]) deny(op);
});
test("the approved projection is immutable",()=>{
  const {s,peer}=fixture();const v=peer();
  assert.throws(()=>{v.payload.topic="work";},TypeError);
  s.approve(owner,v,true);assert.ok(Object.isFrozen(s.read("b")));
});
test("edits, revocation and erasure invalidate grants and previews",()=>{
  for(const op of ["revise","revoke","erase"]){
    const {s,ai,peer}=fixture();
    s.approve(owner,ai(),true);s.approve(owner,peer(),true);const old=ai();
    s[op](owner,facts);
    deny(()=>s.read("b"));deny(()=>s.dispatch(owner,()=>{}));deny(()=>s.approve(owner,old,true));
    if(op==="erase") deny(()=>s.match(owner));
  }
});
test("unknown scopes, external endpoints and hidden fields fail closed",()=>{
  const {s}=fixture();
  for(const spec of [{purpose:"bulk"},{recipient:"remote"},{fields:["topic","email"]},
    {fields:["goal"]},{fields:["topic","topic"]}])
    deny(()=>s.preview(owner,{purpose:"ai-summary",recipient:"local-preview",fields:["topic"],...spec}));
});
