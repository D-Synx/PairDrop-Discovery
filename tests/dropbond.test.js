import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {DiscoveryIdentityVault,randomIdentityToken} from '../public/scripts/discovery/identity.js';
import {signBondCommand,verifyBondCommand,reduceVerifiedBond,BOND_INVITE_TTL} from '../public/scripts/discovery/dropbond.js';

class MemoryStore {
    records=new Map();
    async get(scope){return this.records.get(scope);}
    async getOrInsert(scope,candidate){if(!this.records.has(scope))this.records.set(scope,candidate);return this.records.get(scope);}
}
const make=scope=>new DiscoveryIdentityVault({store:new MemoryStore(),crypto:webcrypto}).getOrCreate(scope);
async function fixture(){
    const [a,b,c]=await Promise.all([make('pair:fixture'),make('pair:fixture'),make('pair:fixture')]);
    const id=randomIdentityToken(webcrypto),now=1000,expiresAt=now+BOND_INVITE_TTL;
    const sign=(sender,recipient,action,overrides={})=>signBondCommand(sender,recipient,{action,id,expiresAt,...overrides},webcrypto);
    const verify=(packet,sender,recipient)=>verifyBondCommand(packet,sender,recipient,webcrypto);
    const apply=(records,event,local,remote,extra={})=>reduceVerifiedBond(records,event,{local,remote,now,policyAllowed:true,localConsent:true,...extra});
    return {a,b,c,id,now,expiresAt,sign,verify,apply};
}
test('DropBond command signature binds action, recipient, scope, ID and expiry',async()=>{
    const {a,b,c,sign,verify}=await fixture();
    const command=await sign(a,b,'invite');
    assert.ok(await verify(command,a,b));
    for(const patch of [{action:'accept'},{recipient:c.fingerprint},{scope:'pair:other'},{id:randomIdentityToken(webcrypto)},{expiresAt:command.expiresAt+1}]){
        assert.equal(await verify({...command,...patch},a,b),null);
    }
    assert.equal(await verify(command,c,b),null);
    assert.equal(await verify(command,a,c),null);
});
test('Both local ledgers require the original recipient to accept; replays are harmless',async()=>{
    const {a,b,sign,verify,apply}=await fixture();
    const invite=await verify(await sign(a,b,'invite'),a,b);
    let ra=apply([],invite,a,b),rb=apply([],invite,b,a);
    assert.equal(ra.records[0].direction,'outgoing');
    assert.equal(rb.records[0].direction,'incoming');
    assert.equal(apply([],invite,a,b,{localConsent:false}).accepted,false);
    assert.equal(apply([],invite,b,a,{policyAllowed:false}).accepted,false);
    const wrong=await verify(await sign(a,b,'accept'),a,b);
    assert.equal(apply(ra.records,wrong,a,b).accepted,false);
    assert.equal(apply(rb.records,wrong,b,a).accepted,false);
    const accept=await verify(await sign(b,a,'accept'),b,a);
    assert.equal(apply(rb.records,accept,b,a,{localConsent:false}).accepted,false);
    ra=apply(ra.records,accept,a,b);rb=apply(rb.records,accept,b,a);
    assert.equal(ra.records[0].state,'active');assert.equal(rb.records[0].state,'active');
    assert.equal(apply(ra.records,accept,a,b).accepted,false);
    assert.equal(apply(rb.records,invite,b,a).accepted,false);
});
test('Revocation works while policy is closed and prevents delayed invitation resurrection',async()=>{
    const {a,b,sign,verify,apply}=await fixture();
    const revoke=await verify(await sign(a,b,'revoke'),a,b);
    const tombstone=apply([],revoke,b,a,{policyAllowed:false});
    assert.equal(tombstone.records[0].state,'revoked');
    const invite=await verify(await sign(a,b,'invite'),a,b);
    assert.equal(apply(tombstone.records,invite,b,a).accepted,false);
    const pending=apply([],invite,a,b);
    assert.equal(apply(pending.records,revoke,a,b,{policyAllowed:false}).records[0].state,'revoked');
});
test('Expired invitations and duplicate contact relationships fail closed',async()=>{
    const {a,b,sign,verify,apply,expiresAt}=await fixture();
    const invite=await verify(await sign(a,b,'invite'),a,b);
    assert.equal(apply([],invite,a,b,{now:expiresAt}).accepted,false);
    const pending=apply([],invite,a,b);
    const second=await verify(await sign(a,b,'invite',{id:randomIdentityToken(webcrypto)}),a,b);
    assert.equal(apply(pending.records,second,a,b).reason,'relationship-exists');
    const accept=await verify(await sign(b,a,'accept'),b,a);
    const expired=apply(pending.records,accept,a,b,{now:expiresAt});
    assert.equal(expired.accepted,false);assert.equal(expired.records[0].state,'expired');
    assert.equal(apply(expired.records,invite,a,b,{now:1000}).accepted,false);
});
