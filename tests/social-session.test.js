import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { DiscoveryIdentityVault, randomIdentityToken } from '../public/scripts/discovery/identity.js';
import { DiscoveryProtectionPolicy } from '../public/scripts/discovery/protection.js';
import { ProtectedSocialSession, deriveRtcBinding, deriveRtcContext, SOCIAL_CHANNEL } from '../public/scripts/discovery/social-session.js';
import { SocialAdmission, SOCIAL_LIMITS } from '../public/scripts/discovery/social-admission.js';
import { signBondCommand } from '../public/scripts/discovery/dropbond.js';

class MemoryStore {
    records = new Map();
    async get(scope) { return this.records.get(scope); }
    async getOrInsert(scope, candidate) {
        if (!this.records.has(scope)) this.records.set(scope, candidate);
        return this.records.get(scope);
    }
}
class Channel extends EventTarget {
    label = SOCIAL_CHANNEL;
    readyState = 'open';
    ordered = true;
    maxPacketLifeTime = null;
    maxRetransmits = null;
    bufferedAmount = 0;
    id = 4;
    sent = [];
    send(data) {
        if (this.readyState !== 'open') throw new Error('closed');
        this.sent.push(JSON.parse(data));
        queueMicrotask(() => {
            if (this.other.readyState === 'open') this.other.dispatchEvent(new MessageEvent('message', { data }));
        });
    }
    close() {
        if (this.readyState === 'closed') return;
        this.readyState = 'closed';
        this.dispatchEvent(new Event('close'));
        this.other.close();
    }
}
function channels() {
    const a = new Channel(), b = new Channel();
    a.other = b; b.other = a;
    return [a, b];
}
function policy() {
    const settings = { socialEnabled: true, ghost: false };
    const blocks = new Set();
    return {
        settings, blocks,
        policy: new DiscoveryProtectionPolicy({ store: {
            async getSettings() { return settings; },
            async readPolicy(identity) { return { settings, blocked: blocks.has(identity.fingerprint) }; }
        } })
    };
}
async function waitFor(predicate) {
    for (let i = 0; i < 400; i++) {
        if (predicate()) return;
        await delay(5);
    }
    assert.fail('Session state timed out');
}
async function pair(t, { differentBinding = false, pinMismatch = false, preblocked = false, bondsA = false, bondsB = false, contentA = false, contentB = false, receiptTimeoutMs = 15000 } = {}) {
    const [ca, cb] = channels();
    const [ia, ib] = await Promise.all([new DiscoveryIdentityVault({ store: new MemoryStore() }).getOrCreate('local:session'),
        new DiscoveryIdentityVault({ store: new MemoryStore() }).getOrCreate('local:session')]);
    const pa = policy(), pb = policy();
    if (preblocked) pa.blocks.add(ib.fingerprint);
    const binding = randomIdentityToken(webcrypto);
    const a = new ProtectedSocialSession({ channel: ca, binding, transportKey: binding, admission: new SocialAdmission(), identity: ia, policy: pa.policy,
        expectedFingerprint: pinMismatch ? randomIdentityToken(webcrypto) : ib.fingerprint, allowBonds:bondsA, allowContent:contentA, receiptTimeoutMs });
    const b = new ProtectedSocialSession({ channel: cb, binding: differentBinding ? randomIdentityToken(webcrypto) : binding,
        transportKey: binding, admission: new SocialAdmission(),
        identity: ib, policy: pb.policy, expectedFingerprint: ia.fingerprint, allowBonds:bondsB, allowContent:contentB, receiptTimeoutMs });
    t.after(() => { a.close(); b.close(); });
    return { a, b, ca, cb, ia, ib, pa, pb };
}
async function start(pair) {
    await Promise.all([pair.a.start({ allowIdentityDisclosure: true }), pair.b.start({ allowIdentityDisclosure: true })]);
}
async function consent(pair) {
    await start(pair);
    await waitFor(() => pair.a.state === 'awaiting-consent' && pair.b.state === 'awaiting-consent');
    assert.equal(await pair.a.accept(), true);
    assert.equal(await pair.a.sendText('not yet'), false);
    assert.equal(await pair.b.accept(), true);
    await waitFor(() => pair.a.state === 'active' && pair.b.state === 'active');
}

test('Both verified identities and both local consents are required before content; blocking closes the session', async t => {
    const p = await pair(t);
    assert.equal(await p.a.sendText('no'), false);
    assert.equal(p.ca.sent.length, 0);
    await consent(p);
    assert.equal(p.a.remoteIdentity.fingerprint, p.ib.fingerprint);
    assert.equal(p.b.remoteIdentity.fingerprint, p.ia.fingerprint);
    const received = [];
    p.b.addEventListener('text', event => received.push(event.detail));
    assert.equal(await p.a.sendText('Bonjour 🐱'), true);
    await waitFor(() => received.length === 1);
    assert.deepEqual(received, ['Bonjour 🐱']);
    p.pb.blocks.add(p.ia.fingerprint);
    await p.b.recheckPolicy();
    assert.equal(p.b.state, 'closed');
    await waitFor(() => p.a.state === 'closed');
    assert.equal(await p.a.sendText('blocked'), false);
    assert.equal(p.cb.sent.some(frame => frame.type === 'blocked'), false);
});

test('Ghost, disabled social, blocked identity, channel mismatch and pinned identity mismatch deny sessions', async t => {
    for (const options of [{ differentBinding: true }, { pinMismatch: true }, { preblocked: true }]) {
        const p = await pair(t, options);
        await start(p);
        await waitFor(() => p.a.state === 'closed' && p.b.state === 'closed');
    }
    const ghost = await pair(t);
    ghost.pa.settings.ghost = true;
    await start(ghost);
    await waitFor(() => ghost.b.state === 'closed');
    assert.equal(ghost.ca.sent.length, 0);
    const disabled = await pair(t);
    disabled.pa.settings.socialEnabled = false;
    await start(disabled);
    await waitFor(() => disabled.b.state === 'closed');
    assert.equal(disabled.ca.sent.length, 0);
});

test('An unsolicited or replayed frame closes only the dedicated social session', async t => {
    const p = await pair(t);
    await p.a.start({ allowIdentityDisclosure: true });
    assert.equal(p.b.state, 'idle');
    assert.equal(p.cb.sent.length, 0);
    await p.b.start({ allowIdentityDisclosure: true });
    await waitFor(() => p.a.state === 'awaiting-consent' && p.b.state === 'awaiting-consent');
    const proof = p.ca.sent.find(frame => frame.type === 'proof');
    p.ca.send(JSON.stringify(proof));
    await waitFor(() => p.b.state === 'closed');
    assert.equal(p.a.state, 'closed');
    const premature = await pair(t);
    await start(premature);
    await waitFor(() => premature.b.state === 'awaiting-consent');
    premature.ca.send(JSON.stringify({ version: 2, type: 'text', text: 'not accepted' }));
    await waitFor(() => premature.b.state === 'closed');
});

test('Policy changes deny inbound content even before the periodic revocation check', async t => {
    const p = await pair(t);
    await consent(p);
    let received = false;
    p.b.addEventListener('text', () => { received = true; });
    p.pb.settings.ghost = true;
    await p.a.sendText('must not arrive');
    await waitFor(() => p.b.state === 'closed');
    assert.equal(received, false);
});

test('RTC binding is symmetric, channel-specific and requires negotiated reliable transport', async () => {
    const desc = byte => ({ sdp: 'v=0\r\na=fingerprint:sha-256 ' + Array(32).fill(byte).join(':') + '\r\n' });
    const a = { connectionState: 'connected', currentLocalDescription: desc('AA'), currentRemoteDescription: desc('BB') };
    const b = { ...a, currentLocalDescription: a.currentRemoteDescription, currentRemoteDescription: a.currentLocalDescription };
    const [ca, cb] = channels();
    assert.equal(await deriveRtcBinding(a, ca), await deriveRtcBinding(b, cb));
    cb.id = 5;
    assert.notEqual(await deriveRtcBinding(a, ca), await deriveRtcBinding(b, cb));
    assert.equal((await deriveRtcContext(a, ca)).transportKey, (await deriveRtcContext(b, cb)).transportKey);
    cb.ordered = false;
    await assert.rejects(deriveRtcBinding(b, cb));
    await assert.rejects(deriveRtcBinding({ ...a, currentRemoteDescription: desc('AA') }, ca));
});

test('Capabilities are authenticated and incompatible offers disclose no public key', async t => {
    const p = await pair(t);
    await consent(p);
    assert.deepEqual(p.a.negotiatedCapabilities, ['text-v1']);
    assert.deepEqual(p.b.negotiatedCapabilities, ['text-v1']);
    const incompatible = await pair(t);
    await incompatible.b.start({ allowIdentityDisclosure: true });
    incompatible.ca.send(JSON.stringify({ version: 2, type: 'hello', scope: 'local:session',
        nonce: randomIdentityToken(), capabilities: ['future-v1'] }));
    await waitFor(() => incompatible.b.state === 'closed');
    assert.equal(incompatible.cb.sent.some(frame => frame.type === 'proof'), false);
    const tampered = await pair(t);
    const send = tampered.ca.send.bind(tampered.ca);
    tampered.ca.send = data => {
        const frame = JSON.parse(data);
        if (frame.type === 'hello') frame.capabilities.push('future-v1');
        send(JSON.stringify(frame));
    };
    await start(tampered);
    await waitFor(() => tampered.a.state === 'closed' && tampered.b.state === 'closed');
});

test('Social text throttling refuses local excess and closes a flooding inbound session', async t => {
    const p = await pair(t);
    await consent(p);
    const received = [];
    p.b.addEventListener('text', event => received.push(event.detail));
    for (let i = 0; i < SOCIAL_LIMITS.textsPerIdentity; i++) {
        assert.equal(await p.a.sendText('message ' + i), true);
        await waitFor(() => received.length === i + 1);
    }
    assert.equal(await p.a.sendText('excess'), false);
    assert.equal(p.a.state, 'active');
    p.ca.send(JSON.stringify({ version: 2, type: 'text', text: 'flood' }));
    await waitFor(() => p.b.state === 'closed');
    assert.equal(received.length, SOCIAL_LIMITS.textsPerIdentity);
});


test('DropBond capability interoperates with older text-only sessions without sending contact commands',async t=>{
    const p=await pair(t,{bondsA:true});
    await consent(p);
    assert.deepEqual(p.a.negotiatedCapabilities,['text-v1']);
    assert.deepEqual(p.b.negotiatedCapabilities,['text-v1']);
    const command=await signBondCommand(p.ia,p.ib,{action:'invite',id:randomIdentityToken(),expiresAt:Date.now()+60000});
    assert.equal(await p.a.sendBondCommand(command),false);
    assert.equal(p.ca.sent.some(frame=>frame.type==='bond'),false);
    assert.equal(await p.a.sendText('compatible'),true);
});

test('Signed contact frames require mutual consent, authentic recipient binding and current policy',async t=>{
    const p=await pair(t,{bondsA:true,bondsB:true});
    const command=await signBondCommand(p.ia,p.ib,{action:'invite',id:randomIdentityToken(),expiresAt:Date.now()+60000});
    assert.equal(await p.a.sendBondCommand(command),false);
    await consent(p);
    assert.deepEqual(p.a.negotiatedCapabilities,['bond-v1','text-v1']);
    const received=[];
    p.b.addEventListener('bond-command',e=>received.push(e.detail));
    assert.equal(await p.a.sendBondCommand({...command,action:'accept'}),false);
    assert.equal(await p.a.sendBondCommand(command),true);
    await waitFor(()=>received.length===1);
    assert.deepEqual(received[0],command);
    p.pb.settings.ghost=true;
    await p.a.sendBondCommand(command);
    await waitFor(()=>p.b.state==='closed');
    assert.equal(received.length,1);
});

test('Forged inbound contact command closes the dedicated channel without dispatching',async t=>{
    const p=await pair(t,{bondsA:true,bondsB:true});
    await consent(p);
    let received=false;
    p.b.addEventListener('bond-command',()=>received=true);
    const command=await signBondCommand(p.ia,p.ib,{action:'invite',id:randomIdentityToken(),expiresAt:Date.now()+60000});
    p.ca.send(JSON.stringify({version:2,type:'bond',command:{...command,recipient:p.ia.fingerprint}}));
    await waitFor(()=>p.b.state==='closed');
    assert.equal(received,false);
});


test('Common content envelope confirms protocol reception and orders IDs independently in both directions',async t=>{
    const p=await pair(t,{contentA:true,contentB:true,bondsA:true,bondsB:true});
    await consent(p);
    assert.deepEqual(p.a.negotiatedCapabilities,['bond-v1','content-v1','text-v1']);
    const incoming=[];
    p.b.addEventListener('text',e=>incoming.push(e.detail));
    const first=await p.a.sendTrackedText('Bonjour 🐱'), second=await p.a.sendTrackedText('Deuxième');
    assert.equal(first.id,1);assert.equal(second.id,2);
    assert.equal(await first.receipt,'received');assert.equal(await second.receipt,'received');
    assert.deepEqual(incoming,['Bonjour 🐱','Deuxième']);
    const reverse=await p.b.sendTrackedText('Reply');
    assert.equal(reverse.id,1);assert.equal(await reverse.receipt,'received');
    assert.equal(p.ca.sent.filter(f=>f.type==='content').length,2);
    assert.equal(p.cb.sent.filter(f=>f.type==='receipt').length,2);
});

test('Content-capable clients fall back to the original text protocol with older peers',async t=>{
    const p=await pair(t,{contentA:true});
    await consent(p);
    const received=[];
    p.b.addEventListener('text',e=>received.push(e.detail));
    assert.deepEqual(p.a.negotiatedCapabilities,['text-v1']);
    const sent=await p.a.sendTrackedText('legacy');
    assert.equal(sent.id,null);assert.equal(sent.receipt,null);
    await waitFor(()=>received.length===1);
    assert.equal(received[0],'legacy');
    assert.equal(p.ca.sent.some(f=>f.type==='content'),false);
    assert.equal(await p.b.sendText('reverse legacy'),true);
});

test('Duplicate content is not delivered twice; unnegotiated and malformed frames fail closed',async t=>{
    const p=await pair(t,{contentA:true,contentB:true});
    await consent(p);
    const incoming=[];
    p.b.addEventListener('text',e=>incoming.push(e.detail));
    const sent=await p.a.sendTrackedText('once');
    assert.equal(await sent.receipt,'received');
    p.ca.send(JSON.stringify(p.ca.sent.find(f=>f.type==='content')));
    await waitFor(()=>p.b.state==='closed');
    assert.deepEqual(incoming,['once']);
    const legacy=await pair(t);
    await consent(legacy);
    legacy.ca.send(JSON.stringify({version:2,type:'content',id:1,kind:'text',body:{text:'unsupported'}}));
    await waitFor(()=>legacy.b.state==='closed');
    const invalid=await pair(t,{contentA:true,contentB:true});
    await consent(invalid);
    invalid.ca.send(JSON.stringify({version:2,type:'content',id:1,kind:'file',body:{bytes:'bad'}}));
    await waitFor(()=>invalid.b.state==='closed');
});

test('No receipt is emitted when Ghost denies an incoming message; unresolved sends settle on close',async t=>{
    const p=await pair(t,{contentA:true,contentB:true});
    await consent(p);
    let received=false;
    p.b.addEventListener('text',()=>{received=true;});
    p.pb.settings.ghost=true;
    const sent=await p.a.sendTrackedText('denied');
    assert.ok(sent);
    assert.equal(await sent.receipt,'unconfirmed');
    assert.equal(received,false);
    assert.equal(p.cb.sent.some(f=>f.type==='receipt'),false);
    assert.equal(p.a.state,'closed');
});

test('Unconfirmed receipts time out; forged future receipt closes the session',async t=>{
    const p=await pair(t,{contentA:true,contentB:true,receiptTimeoutMs:100});
    await consent(p);
    const original=p.cb.send.bind(p.cb);
    p.cb.send=data=>{if(JSON.parse(data).type!=='receipt')original(data);};
    const sent=await p.a.sendTrackedText('no acknowledgement');
    assert.equal(await sent.receipt,'unconfirmed');
    assert.equal(p.a.state,'active');
    original(JSON.stringify({version:2,type:'receipt',id:2}));
    await waitFor(()=>p.a.state==='closed');
});

test('Tracked messages cannot bypass the bounded unconfirmed window',async t=>{
    const p=await pair(t,{contentA:true,contentB:true});
    await consent(p);
    const original=p.cb.send.bind(p.cb);
    p.cb.send=data=>{if(JSON.parse(data).type!=='receipt')original(data);};
    const tickets=[];
    for(let i=0;i<16;i++){
        tickets.push(await p.a.sendTrackedText('bounded '+i));
        assert.ok(tickets[i]);
    }
    assert.equal(await p.a.sendTrackedText('excess'),false);
    assert.equal(p.a.state,'active');
    p.a.close();
    assert.deepEqual(await Promise.all(tickets.map(x=>x.receipt)),Array(16).fill('unconfirmed'));
});
