// Optional native preview. Detected observations are not authenticated peers.
import { NativeDiscoveryBridge, createAndroidWifiAdapter, createAndroidBleAdapter } from './native-bridge.js';
import { DiscoveryCoordinator } from './discovery-engine.js';

const el = id => document.getElementById(id);
const svg = 'http://www.w3.org/2000/svg';
async function bounded(check, ms = 1000) {
    let timer;
    try {
        return await Promise.race([Promise.resolve().then(check), new Promise(resolve => { timer = setTimeout(() => resolve(false), ms); })]) === true;
    } catch { return false; }
    finally { clearTimeout(timer); }
}

export class NativeDiscoveryController {
    static mount({ social, translate }) {
        const bridge = NativeDiscoveryBridge.fromEnvironment();
        if (!bridge) return null;
        return new NativeDiscoveryController({ bridge, social, translate });
    }

    constructor({ bridge, social, translate }) {
        this.bridge = bridge;
        this.social = social;
        this.t = translate;
        this.panel = el('discovery-native-panel');
        this.status = el('discovery-native-status');
        this.startButton = el('discovery-native-start');
        this.stopButton = el('discovery-native-stop');
        this.choices = [el('discovery-native-wifi'), el('discovery-native-ble')];
        this.list = el('discovery-native-list');
        this.dots = el('discovery-native-dots');
        this.count = el('discovery-native-count');
        this.panel.hidden = false;
        this.gate = false;
        this.gateUntil = 0;
        this.allowing = false;
        this.pageActive = true;
        this.version = 0;
        this.checking = false;
        this.coordinator = null;
        this.busy = false;
        this.signature = null;
        this.notice = '';
        this.startButton.addEventListener('click', () => void this.start());
        this.stopButton.addEventListener('click', () => void this.stop());
        for (const choice of this.choices) choice.addEventListener('change', () => this.render());
        window.addEventListener('discovery-native-policy-changed', event => {
            if (event.detail !== true) this.deny();
            else void this.tick();
        });
        window.addEventListener('discovery-view-changed', event => {
            if (event.detail !== true) this.deny();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.deny(); else void this.tick();
        });
        window.addEventListener('pagehide', () => { this.pageActive = false; this.deny(); });
        window.addEventListener('pageshow', () => { this.pageActive = true; void this.tick(); });
        window.addEventListener('translation-loaded', () => { this.signature = null; this.render(); });
        this.interval = setInterval(() => { void this.tick(); this.render(); }, 1000);
        this.render();
        void this.tick();
    }

    localGate() { return this.pageActive && !document.hidden && this.social.enabled() === true; }
    gateOpen() { return this.gate && performance.now() < this.gateUntil && this.localGate(); }
    async allowed() {
        return this.localGate() && await bounded(() => this.social.policy.canAdvertiseSocial()) && this.localGate();
    }

    deny() {
        this.version++;
        const wasActive = this.gate || this.allowing || this.coordinator?.state === 'running' || this.coordinator?.state === 'starting';
        this.gate = false;
        this.gateUntil = 0;
        // No denial flood while an already-inactive page checks its policy.
        if (wasActive) void this.bridge.setPagePolicy(false);
        if (this.coordinator) void this.coordinator.stop();
        this.render();
    }

    async tick() {
        if (this.gate && !this.gateOpen()) this.deny();
        if (this.checking || !this.localGate()) return;
        this.checking = true;
        const version = this.version;
        try {
            const allowed = await this.allowed();
            if (version !== this.version) return;
            if (!allowed) {
                this.deny();
                return;
            }
            const sentAt = performance.now();
            this.allowing = true;
            const granted = await this.bridge.setPagePolicy(true);
            if (version !== this.version || !this.localGate() ||
                !granted || performance.now() >= sentAt + 3500) {
                // Invalidate a delayed positive response, and close both native
                // operations and the local rendering gate before any new renewal.
                this.deny();
                return;
            }
            this.gate = true;
            this.gateUntil = sentAt + 3500;
            this.render();
        } finally { this.allowing = false; this.checking = false; }
    }

    async start() {
        if (this.busy || !this.gateOpen() ||
            (this.coordinator && this.coordinator.state !== 'idle')) return;
        const adapters = [];
        if (this.choices[0].checked) adapters.push(createAndroidWifiAdapter(this.bridge));
        if (this.choices[1].checked) adapters.push(createAndroidBleAdapter(this.bridge));
        if (!adapters.length) return;
        this.busy = true;
        this.notice = '';
        this.coordinator = new DiscoveryCoordinator({ adapters, canScan: async () => this.gateOpen() && await this.allowed() && this.gateOpen() });
        this.render();
        try {
            if (!await this.coordinator.start({ allowScan: true })) this.notice = 'native-refused';
        } catch { this.notice = 'native-refused'; }
        finally { this.busy = false; this.render(); }
    }

    async stop() {
        this.notice = '';
        if (this.coordinator) {
            const stopped = await this.coordinator.stop();
            if (!stopped) this.notice = 'native-faulted';
        }
        this.render();
    }

    render() {
        const state = this.coordinator?.state || 'idle';
        const active = state === 'running' || state === 'starting' || state === 'stopping';
        this.choices.forEach(choice => { choice.disabled = active || this.busy || state === 'faulted'; });
        this.startButton.disabled = !this.gateOpen() || active || this.busy || state === 'faulted' || !this.choices.some(c => c.checked);
        this.stopButton.disabled = !active;
        const key = state === 'faulted' ? 'native-faulted' : !this.gateOpen() ? 'native-policy-off' :
            state === 'running' ? 'native-running' : active ? 'native-working' : this.notice || 'native-ready';
        const status = this.t(key);
        if (this.status.textContent !== status) this.status.textContent = status;

        // Never render stale results while policy is closed, nor create x-peer cards.
        const items = this.gateOpen() && state === 'running' ? this.coordinator.snapshot() : [];
        const signature = JSON.stringify(items.map(x => [x.transport,x.token,x.proximity]));
        if (signature === this.signature) return;
        this.signature = signature;
        this.count.textContent = String(items.length);
        const fragment = document.createDocumentFragment(), marks = document.createDocumentFragment();
        items.forEach((item, index) => {
            const row = document.createElement('li');
            row.textContent = (index + 1) + '. ' + this.t(item.transport === 'ble' ? 'native-ble' : 'native-wifi') +
                ' · ' + this.t('native-signal-' + item.proximity);
            fragment.append(row);
            if (index >= 8) return;
            // Outer ring positions are schematic and do not encode distance/bearing.
            const angle = -Math.PI / 2 + index * 2 * Math.PI / Math.min(items.length,8);
            const x = 120 + 100*Math.cos(angle), y = 120 + 100*Math.sin(angle);
            const mark = document.createElementNS(svg,'rect');
            mark.setAttribute('x',String(x-3)); mark.setAttribute('y',String(y-3));
            mark.setAttribute('width','6'); mark.setAttribute('height','6');
            mark.setAttribute('transform','rotate(45 '+x+' '+y+')');
            mark.setAttribute('class','discovery-native-observation');
            marks.append(mark);
        });
        this.list.replaceChildren(fragment);
        this.dots.replaceChildren(marks);
    }
}
