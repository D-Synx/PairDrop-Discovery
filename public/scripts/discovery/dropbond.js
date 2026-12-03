// DropBond 0.5 foundation: signed bilateral contact consent, not network authorization.
// Not initialized by Classic or Discovery UI. No rendezvous, presence or messaging transport.
import { verifyIdentityProof } from './identity.js';

const HEX = /^[0-9a-f]{64}$/;
const SCOPE = /^[a-zA-Z0-9._:-]{1,128}$/;
const ACTIONS = new Set(['invite', 'accept', 'decline', 'revoke']);
const STATES = new Set(['pending', 'active', 'declined', 'revoked', 'expired']);
const DIRECTIONS = new Set(['incoming','outgoing','unknown']);
export const BOND_INVITE_TTL = 600000;
const token = value => typeof value === 'string' && HEX.test(value);
const scope = value => typeof value === 'string' && SCOPE.test(value);
const timestamp = value => Number.isSafeInteger(value) && value >= 0;
const identity = value => value && scope(value.scope) && token(value.fingerprint);
const terminal = value => ['declined','revoked','expired'].includes(value.state);
const pair = (local, remote) => identity(local) && identity(remote) && local.scope === remote.scope && local.fingerprint !== remote.fingerprint;
const equalPeer = (record, local, remote) => record.scope === local.scope &&
    record.localFingerprint === local.fingerprint && record.peerFingerprint === remote.fingerprint;

function canonical(value) {
    if (!value || value.version !== 1 || !ACTIONS.has(value.action) || !token(value.id) ||
        !scope(value.scope) || !token(value.sender) || !token(value.recipient) ||
        value.sender === value.recipient || !timestamp(value.expiresAt)) return null;
    const {version, action, id, scope: scoped, sender, recipient, expiresAt} = value;
    return Object.freeze({version, action, id, scope:scoped, sender, recipient, expiresAt});
}
async function audience(event, crypto) {
    const bytes = new TextEncoder().encode(JSON.stringify(['PairDrop Discovery DropBond v1',
        event.scope, event.id, event.action, event.sender, event.recipient, event.expiresAt]));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}

// The caller must obtain remote from an already authenticated, intended paired session.
// This signature binds the relationship ID, direction, action and expiry to both scoped keys.
export async function signBondCommand(local, remote, {action,id,expiresAt}, crypto = globalThis.crypto) {
    if (!pair(local,remote) || typeof local.prove !== 'function') throw new TypeError('Verified contact context required');
    const event=canonical({version:1,action,id,expiresAt,scope:local.scope,sender:local.fingerprint,recipient:remote.fingerprint});
    if(!event) throw new TypeError('Invalid DropBond command');
    const proof=await local.prove({audience:await audience(event,crypto),challenge:event.id});
    return Object.freeze({...event,proof});
}

export async function verifyBondCommand(packet, sender, recipient, crypto = globalThis.crypto) {
    try {
        const event=canonical(packet);
        if (!event || !pair(sender,recipient) || event.scope!==sender.scope ||
            event.sender!==sender.fingerprint || event.recipient!==recipient.fingerprint) return null;
        const verified=await verifyIdentityProof(packet.proof,{
            scope:event.scope, audience:await audience(event,crypto), challenge:event.id, fingerprint:event.sender
        },crypto);
        return verified ? event : null;
    } catch { return null; }
}

function normalizeRecord(record) {
    if (!record || !token(record.id) || !scope(record.scope) ||
        !token(record.localFingerprint) || !token(record.peerFingerprint) ||
        record.localFingerprint===record.peerFingerprint || !STATES.has(record.state) ||
        !DIRECTIONS.has(record.direction) || !timestamp(record.expiresAt) ||
        (record.direction==='unknown' && record.state!=='revoked')) throw new Error('Invalid DropBond record');
    const label=record.label===undefined?'':record.label;
    if(typeof label!=='string'||label.length>80)throw new Error('Invalid local contact label');
    const {id,scope:scoped,localFingerprint,peerFingerprint,direction,state,expiresAt}=record;
    return {id,scope:scoped,localFingerprint,peerFingerprint,direction,state,expiresAt,label};
}

// Only called after signature verification, with a pinned local and remote identity.
// A local "active" record means both signed consent commands were observed locally.
// It is NEVER permission to establish an Internet session or send files/messages.
export function reduceVerifiedBond(records, event, {local,remote,now,capacity=512,localConsent=false,policyAllowed=false} = {}) {
    if (!Array.isArray(records) || !pair(local,remote) || !timestamp(now) ||
        !Number.isSafeInteger(capacity) || capacity<1 || capacity>4096 || records.length>capacity) throw new Error('Invalid ledger context');
    const next=records.map(normalizeRecord);
    if(new Set(next.map(x=>x.id)).size!==next.length)throw new Error('Duplicate bond ID');
    // Expiration is persisted by the store and never converted back to pending.
    for(const entry of next) if(entry.state==='pending' && entry.expiresAt<=now) entry.state='expired';
    const result=(accepted=false,reason='refused')=>({accepted,reason,records:next.map(x=>Object.freeze({...x}))});
    const command=canonical(event);
    if(!command || command.scope!==local.scope) return result();
    const outgoing=command.sender===local.fingerprint && command.recipient===remote.fingerprint;
    const incoming=command.sender===remote.fingerprint && command.recipient===local.fingerprint;
    if(!outgoing && !incoming) return result();
    if(outgoing && localConsent!==true) return result(false,'local-consent-required');
    if(['invite','accept'].includes(command.action) && policyAllowed!==true) return result(false,'policy-denied');
    const existing=next.find(x=>x.id===command.id);
    if(existing && (!equalPeer(existing,local,remote) || existing.expiresAt!==command.expiresAt)) return result(false,'binding-mismatch');
    const fresh=command.expiresAt>now && command.expiresAt-now<=BOND_INVITE_TTL;
    if(command.action==='invite'){
        if(!fresh || existing) return result(false,'expired-or-replayed');
        if(next.some(x=>equalPeer(x,local,remote)&&!terminal(x)))return result(false,'relationship-exists');
        if(next.length>=capacity)return result(false,'capacity');
        next.push({id:command.id,scope:local.scope,localFingerprint:local.fingerprint,peerFingerprint:remote.fingerprint,
            direction:outgoing?'outgoing':'incoming',state:'pending',expiresAt:command.expiresAt});
        return result(true,'invited');
    }
    if(command.action==='revoke'){
        // A signed revocation may arrive before the corresponding invite. Preserve
        // a tombstone for a fresh ID rather than permit an out-of-order invitation.
        if(!existing){
            if(!fresh || next.length>=capacity)return result(false,'unknown-or-capacity');
            next.push({id:command.id,scope:local.scope,localFingerprint:local.fingerprint,peerFingerprint:remote.fingerprint,
                direction:'unknown',state:'revoked',expiresAt:command.expiresAt});
            return result(true,'revoked');
        }
        if(terminal(existing))return result(false,'terminal');
        existing.state='revoked';
        return result(true,'revoked');
    }
    if(!existing || existing.state!=='pending' || !fresh) return result(false,'not-pending');
    // Only the recipient of the original invitation may accept or decline it.
    if(outgoing !== (existing.direction==='incoming'))return result(false,'wrong-actor');
    existing.state=command.action==='accept'?'active':'declined';
    return result(true,existing.state);
}

export class IndexedDbDropBondStore {
    constructor({indexedDB=globalThis.indexedDB,databaseName='pairdrop-discovery-bonds-v1',
        crypto=globalThis.crypto,policy=null,capacity=512,now=Date.now}={}){
        if(!indexedDB || !Number.isSafeInteger(capacity) || capacity<1 || capacity>4096 || typeof now!=='function')throw new Error('Invalid bond store');
        Object.assign(this,{indexedDB,databaseName,crypto,policy,capacity,now});
        this.opening=null;
    }
    async open(){
        if(!this.opening){
            const opening=new Promise((resolve,reject)=>{
                const request=this.indexedDB.open(this.databaseName,1);
                let blocked=false;
                request.onupgradeneeded=()=>request.result.createObjectStore('bonds',{keyPath:'id'});
                request.onblocked=()=>{blocked=true;reject(new Error('DropBond storage blocked'));};
                request.onerror=()=>reject(request.error||new Error('DropBond storage unavailable'));
                request.onsuccess=()=>{
                    const db=request.result;
                    if(blocked){db.close();return;}
                    db.onversionchange=()=>{db.close();if(this.opening===opening)this.opening=null;};
                    resolve(db);
                };
            });
            this.opening=opening;
            opening.catch(()=>{if(this.opening===opening)this.opening=null;});
        }
        return this.opening;
    }
    async transaction(change){
        const db=await this.open();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction('bonds','readwrite');
            const store=tx.objectStore('bonds');
            let result,error;
            tx.oncomplete=()=>resolve(result);
            tx.onabort=()=>reject(error||tx.error||new Error('Bond transaction aborted'));
            tx.onerror=()=>reject(error||tx.error||new Error('Bond transaction failed'));
            const request=store.getAll(undefined,this.capacity+1);
            request.onsuccess=()=>{
                try{
                    if(request.result.length>this.capacity)throw new Error('Bond capacity exceeded');
                    const before=request.result.map(normalizeRecord), now=this.now();
                    if(!timestamp(now))throw new Error('Invalid clock');
                    const changed=change(before,now);
                    const byId=new Map(before.map(x=>[x.id,x]));
                    for(const record of changed.records){
                        const old=byId.get(record.id);
                        if(!old)store.add(record);
                        else if(old.state!==record.state||old.label!==record.label)store.put(record);
                    }
                    result=changed.value;
                }catch(e){error=e;tx.abort();}
            };
        });
    }
    async applySigned(packet,{local,remote,localConsent=false,isCurrent=()=>true}={}){
        if(!pair(local,remote))return {accepted:false,reason:'identity-context-required'};
        const outgoing=packet?.sender===local.fingerprint;
        const event=await verifyBondCommand(packet,outgoing?local:remote,outgoing?remote:local,this.crypto);
        if(!event)return {accepted:false,reason:'invalid-proof'};
        let allowed=false;
        if(['invite','accept'].includes(event.action)){
            try{allowed=await this.policy?.assessVerifiedPeer(remote)==='consent-required';}catch{}
        }
        // The separate privacy DB can change while this local consent transaction
        // commits. Always re-check live policy when a future session is admitted.
        return this.transaction((records,now)=>{
            if(isCurrent()!==true)return {records,value:{accepted:false,reason:'session-ended'}};
            const r=reduceVerifiedBond(records,event,{local,remote,now,capacity:this.capacity,localConsent,policyAllowed:allowed});
            return {records:r.records,value:{accepted:r.accepted,reason:r.reason}};
        });
    }
    // Local revocation is always possible, even offline or with Ghost enabled.
    // It does not imply the other endpoint has received the signed revocation.
    async revokeLocal(id){
        if(!token(id))throw new TypeError('Invalid bond ID');
        return this.transaction(records=>{
            const record=records.find(x=>x.id===id);
            if(!record||terminal(record))return {records,value:false};
            return {records:records.map(x=>x.id===id?{...x,state:'revoked'}:x),value:true};
        });
    }
    async rename(id,label){
        if(!token(id)||typeof label!=='string'||label.length>80)throw new TypeError('Invalid contact label');
        return this.transaction(records=>{
            const record=records.find(x=>x.id===id);
            if(!record)return {records,value:false};
            return {records:records.map(x=>x.id===id?{...x,label:label.trim()}:x),value:true};
        });
    }
    async list(){
        return this.transaction((records,now)=>{
            const next=records.map(record=>({...record,state:record.state==='pending'&&record.expiresAt<=now?'expired':record.state}));
            return {records:next,value:next.map(record=>Object.freeze(record))};
        });
    }
    async close(){const opening=this.opening;this.opening=null;if(opening)(await opening).close();}
}
