// Experimental, explicitly initiated social sessions on a dedicated encrypted
// RTCDataChannel. No Classic messages, signaling changes, or public discovery.
import { randomIdentityToken, verifyIdentityProof } from './identity.js';
import { socialAdmission } from './social-admission.js';
import { verifyBondCommand } from './dropbond.js';
import { CONTENT_CAPABILITY, DeliveryWindow, validText, parseContent, parseReceipt, DEFAULT_RECEIPT_TIMEOUT } from './communication-core.js';

export const SOCIAL_CHANNEL = 'pairdrop-discovery-social-v2';
export const SOCIAL_CAPABILITIES = Object.freeze(['text-v1']);
const BOND_CAPABILITIES = Object.freeze(['bond-v1','text-v1']);
const PROTOCOL_VERSION = 2;
const CAPABILITY = /^[a-z][a-z0-9-]{0,31}$/;
function parseCapabilities(value) {
    if (!Array.isArray(value) || value.length < 1 || value.length > 8 ||
        value.some(item => typeof item !== 'string' || !CAPABILITY.test(item)) ||
        new Set(value).size !== value.length) return null;
    return [...value].sort();
}
const SCOPE = /^[a-zA-Z0-9._:-]{1,128}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const isToken = value => typeof value === 'string' && HEX64.test(value);
const MAX_FRAME = 32768;
const MAX_PENDING = 16;
const MAX_BUFFERED = 131072;
const encoder = new TextEncoder();
const digest = async (value, crypto) => Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(value)))),
    byte => byte.toString(16).padStart(2, '0')
).join('');

function sdpFingerprint(description) {
    if (typeof description?.sdp !== 'string') throw new Error('Missing negotiated SDP');
    const fingerprints = new Set();
    for (const line of description.sdp.split(/\r?\n/)) {
        const match = /^a=fingerprint:sha-256 ([0-9a-f]{2}(?::[0-9a-f]{2}){31})$/i.exec(line);
        if (match) fingerprints.add(match[1].replaceAll(':', '').toLowerCase());
    }
    if (fingerprints.size !== 1) throw new Error('Ambiguous or missing SHA-256 DTLS fingerprint');
    return [...fingerprints][0];
}

// The trusted caller must supply the actual RTCPeerConnection which created
// this channel. Only a negotiated, dedicated reliable data channel is accepted.
export async function deriveRtcContext(pc, channel, crypto = globalThis.crypto) {
    if (!pc || pc.connectionState !== 'connected' || channel?.readyState !== 'open' ||
        channel.label !== SOCIAL_CHANNEL || channel.ordered !== true ||
        channel.maxPacketLifeTime !== null || channel.maxRetransmits !== null ||
        !Number.isInteger(channel.id) || channel.id < 0 || channel.id > 65534) {
        throw new Error('Dedicated reliable RTC channel required');
    }
    const local = sdpFingerprint(pc.currentLocalDescription);
    const remote = sdpFingerprint(pc.currentRemoteDescription);
    if (local === remote) throw new Error('Identical DTLS fingerprints are not supported');
    const fingerprints = [local, remote].sort();
    const [binding, transportKey] = await Promise.all([
        digest(['PairDrop Discovery RTC binding v2', SOCIAL_CHANNEL, channel.id, ...fingerprints], crypto),
        digest(['PairDrop Discovery local transport admission v1', ...fingerprints], crypto)
    ]);
    return Object.freeze({ binding, transportKey });
}

export async function deriveRtcBinding(pc, channel, crypto = globalThis.crypto) {
    return (await deriveRtcContext(pc, channel, crypto)).binding;
}

export class ProtectedSocialSession extends EventTarget {
    #channel; #crypto; #binding; #identity; #policy; #expectedFingerprint; #lease;
    #remoteCapabilities = null; #negotiated = Object.freeze([]); #capabilities;
    #localNonce = null; #remoteNonce = null; #remoteIdentity = null;
    #localAccepted = false; #remoteAccepted = false; #started = false;
    #state = 'idle'; #tail = Promise.resolve(); #pending = 0;
    #deadline = null; #timer = null; #checking = false; #earlyHello = null;
    #timeoutMs; #onMessage; #onClose; #onError; #delivery;

    constructor({ channel, binding, transportKey, identity, policy, expectedFingerprint, crypto = globalThis.crypto,
        admission = socialAdmission, timeoutMs = 60000, initialFrame = null, allowBonds = false, allowContent = false, receiptTimeoutMs = DEFAULT_RECEIPT_TIMEOUT } = {}) {
        super();
        if (!channel || channel.readyState !== 'open' || channel.label !== SOCIAL_CHANNEL ||
            channel.ordered !== true || channel.maxPacketLifeTime !== null || channel.maxRetransmits !== null ||
            !isToken(binding) || !isToken(transportKey) || typeof admission?.reserve !== 'function' ||
            !identity || typeof identity.scope !== 'string' || !SCOPE.test(identity.scope) ||
            !isToken(identity.fingerprint) || typeof identity.prove !== 'function' ||
            typeof policy?.canAdvertiseSocial !== 'function' || typeof policy?.assessVerifiedPeer !== 'function' ||
            (expectedFingerprint !== undefined && !isToken(expectedFingerprint)) ||
            !Number.isSafeInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000) {
            throw new TypeError('Invalid protected session configuration');
        }
        this.#channel = channel;
        this.#binding = binding;
        this.#identity = identity;
        this.#policy = policy;
        this.#expectedFingerprint = expectedFingerprint;
        this.#crypto = crypto;
        this.#timeoutMs = timeoutMs;
        const capabilities = allowBonds === true ? BOND_CAPABILITIES : SOCIAL_CAPABILITIES;
        this.#capabilities = Object.freeze([...capabilities, ...(allowContent === true ? [CONTENT_CAPABILITY] : [])].sort());
        this.#delivery = new DeliveryWindow({timeoutMs:receiptTimeoutMs});
        this.#lease = admission.reserve(transportKey);
        this.#onMessage = event => this.#receive(event.data);
        this.#onClose = () => this.close('transport-closed');
        this.#onError = () => this.close('transport-error');
        channel.addEventListener('message', this.#onMessage);
        channel.addEventListener('close', this.#onClose);
        channel.addEventListener('error', this.#onError);
        // Bound the lifetime of an unstarted or unconsented session as well.
        this.#deadline = setTimeout(() => this.close('consent-timeout'), timeoutMs);
        if (!this.#lease) this.close('admission-limited');
        else if (initialFrame !== null) this.#receive(initialFrame);
    }

    get state() { return this.#state; }
    get remoteIdentity() { return this.#remoteIdentity; }
    get negotiatedCapabilities() { return this.#negotiated; }

    #setState(state) {
        if (this.#state === state) return;
        this.#state = state;
        this.dispatchEvent(new Event('statechange'));
    }

    #queue(work) {
        if (this.#state === 'closed') return Promise.resolve(false);
        if (this.#pending >= MAX_PENDING) {
            this.close('overloaded');
            return Promise.resolve(false);
        }
        this.#pending++;
        const task = this.#tail.then(async () => {
            if (this.#state === 'closed') return false;
            return await work();
        }).catch(() => {
            this.close('protocol-error');
            return false;
        }).finally(() => { this.#pending--; });
        this.#tail = task;
        return task;
    }

    #send(frame) {
        if (this.#state === 'closed' || this.#channel.readyState !== 'open') return false;
        const encoded = JSON.stringify({ version: PROTOCOL_VERSION, ...frame });
        const bytes = encoder.encode(encoded).length;
        if (bytes > MAX_FRAME || this.#channel.bufferedAmount + bytes > MAX_BUFFERED) {
            this.close('overloaded');
            return false;
        }
        this.#channel.send(encoded);
        return true;
    }

    async #allowed() {
        if (this.#state === 'closed') return false;
        let timer;
        const allowed = await Promise.race([
            Promise.resolve().then(async () => this.#remoteIdentity
                ? await this.#policy.assessVerifiedPeer(this.#remoteIdentity) === 'consent-required'
                : await this.#policy.canAdvertiseSocial() === true).catch(() => false),
            new Promise(resolve => { timer = setTimeout(() => resolve(false), 2000); })
        ]).finally(() => clearTimeout(timer));
        if (!allowed) this.close('policy-denied');
        return allowed && this.#state !== 'closed';
    }

    // Explicit consent to disclose the scoped identity, separate from permission
    // to communicate. Merely creating a transport never sends a public key.
    start({ allowIdentityDisclosure = false } = {}) {
        if (this.#started || this.#state !== 'idle') return Promise.resolve(false);
        if (allowIdentityDisclosure !== true) { this.close('disclosure-refused'); return Promise.resolve(false); }
        this.#started = true;
        return this.#queue(async () => {
            if (!await this.#allowed()) return false;
            this.#localNonce = randomIdentityToken(this.#crypto);
            this.#setState('handshake');
            if (!this.#send({ type: 'hello', scope: this.#identity.scope, nonce: this.#localNonce, capabilities: this.#capabilities })) return false;
            if (this.#earlyHello) {
                const hello = this.#earlyHello;
                this.#earlyHello = null;
                await this.#handle(hello);
            }
            if (this.#state === 'closed') return false;
            this.#timer = setInterval(() => { void this.recheckPolicy(); }, 1000);
            return true;
        });
    }

    async #audience(verifierNonce, proverNonce, verifierCapabilities, proverCapabilities) {
        return digest(['PairDrop Discovery social proof v2', this.#binding,
            this.#identity.scope, verifierNonce, proverNonce, verifierCapabilities, proverCapabilities], this.#crypto);
    }

    #receive(raw) {
        if (this.#state === 'closed') return;
        if (typeof raw !== 'string' || raw.length > MAX_FRAME || encoder.encode(raw).length > MAX_FRAME) {
            this.close('invalid-frame'); return;
        }
        let frame;
        try { frame = JSON.parse(raw); } catch { this.close('invalid-frame'); return; }
        if (!frame || typeof frame !== 'object' || Array.isArray(frame) || frame.version !== PROTOCOL_VERSION || typeof frame.type !== 'string') {
            this.close('invalid-frame'); return;
        }
        if (!this.#started) {
            // At most one bounded hello is accepted before local disclosure consent.
            if (frame.type !== 'hello' || this.#earlyHello || frame.scope !== this.#identity.scope || !isToken(frame.nonce) || !parseCapabilities(frame.capabilities)) {
                this.close('unexpected-frame'); return;
            }
            this.#earlyHello = frame;
            return;
        }
        void this.#queue(() => this.#handle(frame));
    }

    async #handle(frame) {
        switch (frame.type) {
            case 'hello': {
                if (this.#state !== 'handshake' || this.#remoteNonce || frame.scope !== this.#identity.scope ||
                    !isToken(frame.nonce) || frame.nonce === this.#localNonce) return this.close('invalid-hello');
                const remoteCapabilities = parseCapabilities(frame.capabilities);
                if (!remoteCapabilities || !this.#capabilities.some(capability => remoteCapabilities.includes(capability))) {
                    return this.close('incompatible-capabilities');
                }
                this.#remoteCapabilities = remoteCapabilities;
                this.#remoteNonce = frame.nonce;
                if (!await this.#allowed()) return;
                const audience = await this.#audience(this.#remoteNonce, this.#localNonce, this.#remoteCapabilities, this.#capabilities);
                const proof = await this.#identity.prove({ audience, challenge: this.#remoteNonce });
                if (!await this.#allowed()) return;
                this.#send({ type: 'proof', proof });
                return;
            }
            case 'proof': {
                if (this.#state !== 'handshake' || !this.#remoteNonce || this.#remoteIdentity) return this.close('unexpected-proof');
                const audience = await this.#audience(this.#localNonce, this.#remoteNonce, this.#capabilities, this.#remoteCapabilities);
                const verified = await verifyIdentityProof(frame.proof, {
                    scope: this.#identity.scope, audience, challenge: this.#localNonce,
                    fingerprint: this.#expectedFingerprint
                }, this.#crypto);
                if (this.#state === 'closed') return;
                if (!verified || verified.fingerprint === this.#identity.fingerprint) return this.close('identity-rejected');
                this.#remoteIdentity = verified;
                if (!await this.#allowed()) return;
                if (!this.#lease.bindIdentity(verified)) return this.close('admission-limited');
                this.#negotiated = Object.freeze(this.#capabilities.filter(capability => this.#remoteCapabilities.includes(capability)));
                this.#setState('awaiting-consent');
                return;
            }
            case 'consent': {
                if (this.#state !== 'awaiting-consent' || this.#remoteAccepted || !this.#remoteIdentity) return this.close('unexpected-consent');
                if (!await this.#allowed()) return;
                this.#remoteAccepted = true;
                this.#activateIfReady();
                return;
            }
            case 'text': {
                // Older clients retain their original framing. A negotiated
                // content peer cannot bypass sequence/receipt rules with v1 text.
                if (this.#negotiated.includes(CONTENT_CAPABILITY) || !validText(frame.text))
                    return this.close('unexpected-content');
                if (!await this.#admitContent('text-v1')) return;
                this.dispatchEvent(new CustomEvent('text', { detail: frame.text }));
                return;
            }
            case 'content': {
                const content = parseContent(frame);
                if (!content || !this.#negotiated.includes('text-v1')) return this.close('invalid-content');
                if (!await this.#admitContent(CONTENT_CAPABILITY)) return;
                if (!this.#delivery.receive(content.id)) return this.close('invalid-content-sequence');
                this.dispatchEvent(new CustomEvent('text', { detail: content.text }));
                // A receipt means the authenticated peer's protocol accepted the
                // message for dispatch. No read status or remote storage claim.
                if (this.#state === 'active' && await this.#allowed()) {
                    if (!this.#send({type:'receipt',id:content.id})) this.close('transport-closed');
                }
                return;
            }
            case 'receipt': {
                const id = parseReceipt(frame);
                if (this.#state !== 'active' || !this.#negotiated.includes(CONTENT_CAPABILITY) ||
                    id === null) return this.close('invalid-receipt');
                // Valid receipt IDs are bounded by actual outgoing frames and
                // must advance in order. Duplicates/forged future ACKs close.
                if (!await this.#allowed()) return;
                if (!this.#delivery.confirm(id)) return this.close('invalid-receipt-sequence');
                return;
            }
            case 'bond': {
                if (!frame.command || typeof frame.command !== 'object') return this.close('unexpected-content');
                if (!await this.#admitContent('bond-v1')) return;
                if (!await verifyBondCommand(frame.command,this.#remoteIdentity,this.#identity,this.#crypto)) {
                    return this.close('invalid-bond-proof');
                }
                if (!await this.#allowed()) return;
                this.dispatchEvent(new CustomEvent('bond-command',{detail:frame.command}));
                return;
            }
            default: this.close('unknown-frame');
        }
    }

    async #admitContent(capability) {
        if (this.#state !== 'active' || !this.#negotiated.includes(capability)) {
            this.close('unexpected-content'); return false;
        }
        if (!this.#lease.allowText('in')) { this.close('rate-limited'); return false; }
        return this.#allowed();
    }

    #activateIfReady() {
        if (this.#state !== 'awaiting-consent' || !this.#localAccepted || !this.#remoteAccepted) return;
        clearTimeout(this.#deadline);
        this.#deadline = null;
        this.#setState('active');
    }

    accept() {
        return this.#queue(async () => {
            if (this.#state !== 'awaiting-consent' || this.#localAccepted || !await this.#allowed()) return false;
            if (!this.#send({ type: 'consent' })) return false;
            this.#localAccepted = true;
            this.#activateIfReady();
            return true;
        });
    }

    async sendText(text) {
        // Preserve the existing boolean API for integrations and older tests.
        return !!await this.sendTrackedText(text);
    }

    sendTrackedText(text) {
        if (!validText(text) || this.#state !== 'active') return Promise.resolve(false);
        return this.#queue(async () => {
            if (this.#state !== 'active' || !this.#negotiated.includes('text-v1') || !await this.#allowed()) return false;
            const tracked = this.#negotiated.includes(CONTENT_CAPABILITY);
            if (tracked && !this.#delivery.available) return false;
            if (!this.#lease.allowText('out')) return false;
            if (!tracked) {
                return this.#send({type:'text',text}) ? Object.freeze({id:null,receipt:null}) : false;
            }
            const ticket = this.#delivery.issue();
            if (!ticket) return false;
            if (!this.#send({type:'content',id:ticket.id,kind:'text',body:{text}})) {
                this.close('transport-closed');
                return false;
            }
            return ticket;
        });
    }

    sendBondCommand(command) {
        if(this.#state!=='active'||!this.#negotiated.includes('bond-v1'))return Promise.resolve(false);
        return this.#queue(async()=>{
            if(this.#state!=='active'||!await this.#allowed())return false;
            if(!await verifyBondCommand(command,this.#identity,this.#remoteIdentity,this.#crypto))return false;
            if(!await this.#allowed()||!this.#lease.allowText('out'))return false;
            return this.#send({type:'bond',command});
        });
    }

    async recheckPolicy() {
        if (!this.#started || this.#state === 'closed' || this.#checking) return false;
        this.#checking = true;
        try { return await this.#queue(() => this.#allowed()); }
        finally { this.#checking = false; }
    }

    close(reason = 'local-close') {
        if (this.#state === 'closed') return;
        clearTimeout(this.#deadline);
        clearInterval(this.#timer);
        this.#earlyHello = null;
        this.#delivery.close();
        this.#channel.removeEventListener('message', this.#onMessage);
        this.#channel.removeEventListener('close', this.#onClose);
        this.#channel.removeEventListener('error', this.#onError);
        this.#lease?.release();
        this.#setState('closed');
        // No remote reason or block notification. Only close this social channel.
        if (this.#channel.readyState !== 'closed') this.#channel.close();
        this.dispatchEvent(new CustomEvent('sessionclosed', { detail: reason }));
    }
}
