// Explicit paired-device social preview. No automatic discovery or public presence.
// The actual RTCPeer owns the DTLS connection and routes the separate data channel.
import { DiscoveryIdentityVault, randomIdentityToken } from './identity.js';
import { IndexedDbProtectionStore, DiscoveryProtectionPolicy } from './protection.js';
import { SOCIAL_CHANNEL, ProtectedSocialSession, deriveRtcContext } from './social-session.js';
import { DropBondController } from './dropbond-controller.js';

const TOKEN = /^[0-9a-f]{64}$/;
const CONTROL_ACTIONS = new Set(['invite', 'accept', 'cancel']);
const PREFIX = 'pairdrop-invite-v2:';
const WINDOW_MS = 60000;
const encoder = new TextEncoder();
const element = id => document.getElementById(id);
async function pairScope(secret) {
    const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(['PairDrop Discovery pair scope v1', secret])));
    return 'pair:' + Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

export class DiscoverySocialController {
    constructor({ peersManager, getPairEntry, translate }) {
        this.peers = peersManager;
        this.getPairEntry = getPairEntry;
        this.t = translate;
        this.panel = element('discovery-protection');
        this.social = element('discovery-social-enabled');
        this.ghost = element('discovery-ghost');
        this.select = element('discovery-social-peer');
        this.status = element('discovery-protection-status');
        this.store = new IndexedDbProtectionStore();
        this.vault = new DiscoveryIdentityVault();
        this.policy = new DiscoveryProtectionPolicy({ store: this.store });
        this.settings = { socialEnabled: false, ghost: false };
        this.ready = false;
        this.viewEnabled = false;
        this.record = null;
        this.attempts = [];
        this.refreshVersion = 0;
        this.writing = false;
        this.pendingSettings = null;
        this.writeFailed = false;
        this.notice = '';
        this.peerSignature = '';
        this.blockSignature = '';
        this.channel = null;
        try {
            if (typeof BroadcastChannel === 'function') {
                this.channel = new BroadcastChannel('pairdrop-discovery-protection-changes-v1');
                this.channel.onmessage = () => { if (this.viewEnabled && this.panel.open) void this.refresh(); };
            }
        } catch { /* fresh policy reads and periodic checks remain available */ }

        this.panel.addEventListener('toggle', () => this.updateRuntime());
        this.social.addEventListener('change', () => void this.writeSettings({ socialEnabled: this.social.checked }));
        this.ghost.addEventListener('change', () => void this.writeSettings({ ghost: this.ghost.checked }));
        this.select.addEventListener('change', () => this.render());
        element('discovery-social-invite').addEventListener('click', () => void this.invite());
        element('discovery-social-accept-invite').addEventListener('click', () => void this.acceptInvite());
        element('discovery-social-consent').addEventListener('click', () => void this.acceptIdentity());
        element('discovery-social-send').addEventListener('click', () => void this.send());
        element('discovery-social-block').addEventListener('click', () => void this.blockCurrent());
        element('discovery-social-close').addEventListener('click', () => this.finish('session-closed', true));
        window.addEventListener('discovery-view-changed', event => this.setViewEnabled(event.detail));
        window.addEventListener('discovery-social-control', event => {
            void this.onControl(event.detail).catch(() => this.finish('session-error'));
        });
        window.addEventListener('discovery-social-channel', event => this.onChannel(event.detail));
        for (const name of ['peer-connected', 'peer-disconnected', 'peer-joined', 'peers', 'room-type-removed', 'peer-display-name-changed']) {
            window.addEventListener(name, () => {
                if (this.record && !this.currentTransport(this.record)) this.finish('session-closed');
                if (this.runtime()) this.render();
            });
        }
        window.addEventListener('translation-loaded', () => {
            this.blockSignature = '';
            this.peerSignature = '';
            if (this.runtime()) void this.refresh();
        });
        window.addEventListener('pagehide', () => this.finish('session-closed'));
        this.panel.hidden = false;
        try { this.bonds = new DropBondController(this); } catch { /* paired chat remains available */ }
    }

    runtime() { return this.viewEnabled && this.panel.open; }
    enabled() { return this.runtime() && this.ready && this.settings.socialEnabled && !this.settings.ghost && !this.writing && !this.writeFailed; }

    setViewEnabled(enabled) {
        this.viewEnabled = enabled === true;
        this.updateRuntime();
    }

    updateRuntime() {
        clearInterval(this.interval);
        if (!this.runtime()) {
            this.refreshVersion++;
            this.ready = false;
            this.finish('session-closed');
            this.render();
            return;
        }
        this.notice = '';
        void this.refresh();
        this.interval = setInterval(() => { void this.refresh(); void this.bonds?.refresh(); }, 1000);
        void this.bonds?.refresh();
    }

    transport(peer) {
        try {
            if (!peer || this.peers.peers[peer._peerId] !== peer) return null;
            return peer.getDiscoveryTransport?.() || null;
        } catch { return null; }
    }

    currentTransport(record) {
        const current = this.transport(record.peer);
        return current && current.connection === record.connection && current.secret === record.secret ? current : null;
    }

    async refresh() {
        if (!this.runtime() || this.writing) return;
        const version = ++this.refreshVersion;
        try {
            const [settings, blocks] = await Promise.all([this.store.getSettings(), this.store.list()]);
            if (version !== this.refreshVersion || !this.runtime() || this.writing) return;
            this.settings = settings;
            this.ready = true;
            this.renderBlocks(blocks);
            if ((!settings.socialEnabled || settings.ghost) && this.record) this.finish('policy-stopped');
            else if (this.record && !this.currentTransport(this.record)) this.finish('session-closed');
            else if (this.record?.session) void this.record.session.recheckPolicy();
        } catch {
            if (version !== this.refreshVersion) return;
            this.ready = false;
            this.notice = 'storage-error';
            this.finish('storage-error');
        }
        this.render();
    }

    notifyChange() {
        try { this.channel?.postMessage('changed'); } catch {}
    }

    async writeSettings(patch) {
        if (!this.ready || this.writing || !this.runtime()) { this.render(); return; }
        // Render the requested state immediately, but never use it for admission.
        // Invalidate all in-flight reads before starting a durable write.
        this.writing = true;
        this.pendingSettings = { ...this.settings, ...patch };
        this.refreshVersion++;
        if (patch.ghost === true || patch.socialEnabled === false) this.finish('policy-stopped');
        this.render();
        try {
            this.settings = await this.store.updateSettings(patch);
            this.writeFailed = false;
            this.notice = '';
            this.notifyChange();
        } catch {
            // A failed privacy change must not leave the local social gate open.
            this.writeFailed = true;
            this.notice = 'storage-error';
            this.finish('storage-error');
        } finally {
            this.pendingSettings = null;
            this.ready = false;
            this.writing = false;
            this.render();
            await this.refresh();
        }
    }

    renderPeers() {
        const entries = Object.values(this.peers.peers)
            .filter(peer => this.transport(peer))
            .map(peer => [peer._peerId, this.peerName(peer)]);
        const signature = JSON.stringify(entries);
        if (signature === this.peerSignature) return;
        this.peerSignature = signature;
        const selected = this.select.value;
        this.select.replaceChildren();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = this.t(entries.length ? 'select-paired' : 'no-paired');
        this.select.append(placeholder);
        for (const [id, name] of entries) {
            const option = document.createElement('option');
            option.value = id;
            option.textContent = name;
            this.select.append(option);
        }
        this.select.value = entries.some(([id]) => id === selected) ? selected : '';
    }

    peerName(peer) {
        return document.getElementById(peer._peerId)?.querySelector('.name')?.textContent.trim() || this.t('unnamed-device');
    }

    renderBlocks(blocks) {
        const signature = JSON.stringify(blocks);
        if (signature === this.blockSignature) return;
        this.blockSignature = signature;
        const list = element('discovery-blocklist');
        list.replaceChildren();
        element('discovery-blocklist-empty').hidden = blocks.length > 0;
        for (const block of blocks) {
            const row = document.createElement('li');
            const fingerprint = document.createElement('span');
            fingerprint.className = 'discovery-fingerprint';
            fingerprint.textContent = block.fingerprint;
            fingerprint.title = block.scope;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = this.t('unblock-peer');
            button.addEventListener('click', async () => {
                button.disabled = true;
                try {
                    await this.store.unblock(block);
                    this.notifyChange();
                    this.notice = '';
                } catch { this.notice = 'storage-error'; }
                await this.refresh();
                if (button.isConnected) button.disabled = false;
            });
            row.append(fingerprint, button);
            list.append(row);
        }
    }

    render() {
        this.bonds?.render();
        const gate = this.enabled();
        if (this.lastNativeGate !== gate) {
            this.lastNativeGate = gate;
            window.dispatchEvent(new CustomEvent('discovery-native-policy-changed', { detail: gate }));
        }
        const displayed = this.pendingSettings || this.settings;
        this.social.checked = displayed.socialEnabled;
        this.ghost.checked = displayed.ghost;
        this.social.disabled = this.ghost.disabled = !this.ready || this.writing;
        this.renderPeers();
        this.select.disabled = !this.enabled() || !!this.record;
        element('discovery-social-invite').disabled = this.select.disabled || !this.select.value;
        const status = this.writing ? 'protection-saving' : this.writeFailed ? 'storage-error'
            : this.notice || (!this.ready ? 'protection-loading' : this.settings.ghost
            ? 'ghost-active' : this.settings.socialEnabled ? 'social-ready' : 'social-off');
        this.status.textContent = this.t(status);
        const r = this.record;
        element('discovery-social-session').hidden = !r;
        if (!r) return;
        element('discovery-social-partner').textContent = this.peerName(r.peer);
        const state = r.session?.state || r.state;
        element('discovery-social-status').textContent = this.t(state === 'awaiting-consent' && r.accepted ? 'waiting-consent' : 'state-' + state);
        const fingerprint = r.session?.remoteIdentity;
        element('discovery-social-fingerprint').hidden = !fingerprint;
        element('discovery-social-fingerprint').textContent = fingerprint ? this.t('verified-key') + ': ' + fingerprint.fingerprint : '';
        element('discovery-social-accept-invite').hidden = state !== 'incoming';
        element('discovery-social-consent').hidden = state !== 'awaiting-consent' || r.accepted;
        element('discovery-social-block').hidden = !fingerprint;
        element('discovery-social-chat').hidden = state !== 'active';
        element('discovery-social-send').disabled = !!r.sending || state !== 'active';
    }

    reserve(peer) {
        const now = performance.now();
        this.attempts = this.attempts.filter(entry => entry.at > now - WINDOW_MS);
        if (this.attempts.length >= 12 || this.attempts.filter(entry => entry.id === peer._peerId).length >= 3) return false;
        this.attempts.push({ id: peer._peerId, at: now });
        return true;
    }

    newRecord(peer, token, state) {
        if (this.record || !this.enabled() || !this.reserve(peer)) return null;
        const transport = this.transport(peer);
        if (!transport) return null;
        const record = { peer, token, state, ...transport, accepted: false };
        this.record = record;
        this.notice = '';
        record.timer = setTimeout(() => { if (this.record === record && record.session?.state !== 'active') this.finish('session-timeout'); }, WINDOW_MS);
        this.render();
        return record;
    }

    async permitted(record) {
        if (this.record !== record || !this.enabled() || !this.currentTransport(record)) return false;
        try {
            const [entry, allowed] = await Promise.all([this.getPairEntry(record.secret), this.policy.canAdvertiseSocial()]);
            return !!entry && allowed && this.record === record && this.enabled() && !!this.currentTransport(record);
        } catch { return false; }
    }

    async invite() {
        if (!this.enabled() || this.record) return;
        const peer = this.peers.peers[this.select.value];
        if (!this.transport(peer)) return;
        const r = this.newRecord(peer, randomIdentityToken(), 'checking');
        if (!r) { this.notice = 'invite-limited'; this.render(); return; }
        try {
            if (!await this.permitted(r)) { if (this.record === r) this.finish('policy-stopped'); return; }
            r.state = 'outgoing';
            if (!peer.sendDiscoveryControl('invite', r.token)) return this.finish('session-error');
            this.render();
        } catch { if (this.record === r) this.finish('session-error'); }
    }

    async onControl({ peer, connection, frame } = {}) {
        if (!frame || frame.version !== 2 || !CONTROL_ACTIONS.has(frame.action) ||
            typeof frame.token !== 'string' || !TOKEN.test(frame.token) || this.transport(peer)?.connection !== connection) return;
        if (frame.action === 'invite') {
            const r = this.newRecord(peer, frame.token, 'checking');
            if (!r) return;
            if (!await this.permitted(r)) { if (this.record === r) this.finish('policy-stopped'); return; }
            r.state = 'incoming';
            this.render();
            return;
        }
        const r = this.record;
        if (!r || r.peer !== peer || r.connection !== connection || r.token !== frame.token) return;
        if (frame.action === 'cancel') { this.finish('session-closed'); return; }
        if (frame.action !== 'accept' || r.state !== 'outgoing' || r.channel) return;
        r.state = 'connecting';
        this.render();
        if (!await this.permitted(r)) { if (this.record === r) this.finish('policy-stopped'); return; }
        try {
            const channel = connection.createDataChannel(SOCIAL_CHANNEL, { ordered: true, protocol: PREFIX + r.token });
            this.attachChannel(r, channel);
        } catch { if (this.record === r) this.finish('session-error'); }
    }

    async acceptInvite() {
        const r = this.record;
        if (!r || r.state !== 'incoming') return;
        r.state = 'checking';
        this.render();
        if (!await this.permitted(r)) { if (this.record === r) this.finish('policy-stopped'); return; }
        r.state = 'waiting-channel';
        try {
            if (!r.peer.sendDiscoveryControl('accept', r.token)) return this.finish('session-error');
            this.render();
        } catch { if (this.record === r) this.finish('session-error'); }
    }

    onChannel(offer) {
        const r = this.record;
        if (!r || !this.enabled() || r.state !== 'waiting-channel' || r.channel ||
            r.peer !== offer.peer || r.connection !== offer.connection || !this.currentTransport(r) ||
            offer.channel.protocol !== PREFIX + r.token) return;
        offer.handled = true;
        this.attachChannel(r, offer.channel);
    }

    attachChannel(r, channel) {
        if (this.record !== r) { channel.close(); return; }
        r.channel = channel;
        r.state = 'connecting';
        let buffered = null;
        let preparing = false;
        const failed = () => { if (this.record === r) this.finish('session-error'); };
        const capture = event => {
            if (buffered !== null || typeof event.data !== 'string' || event.data.length > 32768) { failed(); return; }
            buffered = event.data;
        };
        const prepare = async () => {
            if (preparing || this.record !== r) return;
            preparing = true;
            try {
                if (!await this.permitted(r)) return failed();
                const scope = await pairScope(r.secret);
                const [identity, context] = await Promise.all([this.vault.getOrCreate(scope), deriveRtcContext(r.connection, channel)]);
                if (!await this.permitted(r) || channel.readyState !== 'open') return failed();
                channel.removeEventListener('message', capture);
                channel.removeEventListener('close', failed);
                channel.removeEventListener('error', failed);
                const policy = {
                    canAdvertiseSocial: async () => {
                        if (this.record !== r || !this.enabled() || !this.currentTransport(r)) return false;
                        return this.permitted(r);
                    },
                    assessVerifiedPeer: async identity => {
                        if (this.record !== r || !this.enabled() || !this.currentTransport(r)) return 'deny';
                        const [entry,decision] = await Promise.all([this.getPairEntry(r.secret),this.policy.assessVerifiedPeer(identity)]);
                        return entry && this.record === r && this.enabled() && this.currentTransport(r) ? decision : 'deny';
                    }
                };
                r.localIdentity = identity;
                const session = new ProtectedSocialSession({ ...context, channel, identity, policy, initialFrame: buffered, allowBonds: !!this.bonds, allowContent: true });
                r.session = session;
                session.addEventListener('bond-command',event=>{void this.bonds?.receive(r,event.detail);});
                session.addEventListener('statechange', () => {
                    if (session.state === 'active') clearTimeout(r.timer);
                    this.render();
                });
                session.addEventListener('sessionclosed', () => { if (this.record === r) this.finish('session-closed'); });
                session.addEventListener('text', event => {
                    if (this.record === r) this.appendMessage(this.peerName(r.peer), event.detail);
                });
                if (session.state === 'closed' || !await session.start({ allowIdentityDisclosure: true })) return failed();
                this.render();
            } catch { failed(); }
        };
        r.cleanup = () => {
            channel.removeEventListener('message', capture);
            channel.removeEventListener('open', prepare);
            channel.removeEventListener('close', failed);
            channel.removeEventListener('error', failed);
        };
        channel.addEventListener('message', capture);
        channel.addEventListener('close', failed);
        channel.addEventListener('error', failed);
        if (channel.readyState === 'open') void prepare();
        else channel.addEventListener('open', prepare, { once: true });
        this.render();
    }

    async acceptIdentity() {
        const r = this.record;
        if (!r?.session || r.session.state !== 'awaiting-consent' || r.accepted) return;
        r.accepted = true;
        this.render();
        if (!await r.session.accept() && this.record === r) {
            r.accepted = false;
            this.render();
        }
    }

    appendMessage(name, text) {
        const log = element('discovery-social-log');
        const line = document.createElement('p');
        line.textContent = name + ': ' + text;
        log.append(line);
        while (log.childElementCount > 30) log.firstElementChild.remove();
        log.scrollTop = log.scrollHeight;
        return line;
    }

    deliveryLabel(line,state) {
        let label=line.querySelector('.discovery-message-delivery');
        if(!label){
            label=document.createElement('span');
            label.className='discovery-message-delivery';
            label.setAttribute('aria-live','polite');
            line.append(label);
        }
        label.dataset.deliveryState=state;
        label.dataset.i18nKey='discovery.delivery-'+state;
        label.dataset.i18nAttrs='text';
        label.textContent=this.t('delivery-'+state);
    }

    async send() {
        const r = this.record;
        const input = element('discovery-social-text');
        const value = input.value;
        if (!r?.session || !value || r.sending) return;
        const button = element('discovery-social-send');
        r.sending=true;
        button.disabled = true;
        try {
            const sent = await r.session.sendTrackedText(value);
            if (this.record !== r) return;
            if (sent) {
                const line=this.appendMessage(this.t('social-you'), value);
                this.deliveryLabel(line,sent.receipt?'pending':'unconfirmed');
                if(sent.receipt)void sent.receipt.then(state=>{
                    if(this.record===r&&line.isConnected)this.deliveryLabel(line,state);
                });
                if (input.value === value) input.value = '';
                this.notice = '';
            } else this.notice = 'message-not-sent';
            this.render();
        } finally {
            r.sending=false;
            if(this.record===r||!this.record)button.disabled=false;
        }
    }

    async blockCurrent() {
        const r = this.record;
        const identity = r?.session?.remoteIdentity;
        if (!identity || this.writing) return;
        // Prevent new admissions throughout the block transaction. Never send a block reason.
        this.writing = true;
        this.refreshVersion++;
        this.finish('session-closed');
        try {
            await this.store.block(identity);
            this.notifyChange();
            this.notice = 'peer-blocked';
        } catch {
            this.writeFailed = true;
            this.notice = 'storage-error';
        } finally {
            this.ready = false;
            this.writing = false;
            this.render();
            await this.refresh();
        }
    }

    finish(notice = '', notify = false) {
        const r = this.record;
        this.record = null;
        if (r) {
            clearTimeout(r.timer);
            r.cleanup?.();
            if (notify && !r.session && this.currentTransport(r)) {
                try { r.peer.sendDiscoveryControl('cancel', r.token); } catch {}
            }
            try { if (r.session) r.session.close(); else r.channel?.close(); } catch {}
            element('discovery-social-log').replaceChildren();
            element('discovery-social-text').value = '';
            this.notice = notice;
        }
        this.render();
    }
}
