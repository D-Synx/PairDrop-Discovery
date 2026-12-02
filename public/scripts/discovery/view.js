// Optional local presentation layer. No network requests beyond bundled assets.
class DiscoveryView {
    constructor() {
        this.toggle = document.getElementById('discovery-view-toggle');
        this.workspace = document.getElementById('discovery-workspace');
        this.peers = document.querySelector('x-peers');
        this.name = document.getElementById('display-name');
        this.avatar = document.getElementById('discovery-avatar');
        this.preview = document.getElementById('discovery-avatar-preview');
        this.count = document.getElementById('discovery-peer-count');
        this.radarNumber = document.getElementById('discovery-radar-number');
        this.dots = document.getElementById('discovery-radar-dots');
        this.localName = document.getElementById('discovery-local-name');
        this.avatarIds = ['cat', 'fox', 'wolf', 'panda', 'otter', 'owl'];

        this.avatar.value = this.validAvatar(this.readPreference('discovery.avatar'));
        this.updateAvatar();
        this.avatar.addEventListener('change', () => {
            this.updateAvatar();
            this.writePreference('discovery.avatar', this.avatar.value);
        });
        document.getElementById('discovery-edit-name').addEventListener('click', () => {
            this.name.scrollIntoView({ block: 'nearest' });
            this.name.focus();
        });
        this.toggle.addEventListener('click', () => this.setEnabled(!this.enabled));
        Events.on('translation-loaded', () => this.updateLabels());
        // Count only connected peers actually represented in Classic's live device list.
        this.peerObserver = new MutationObserver(() => this.renderPeers());
        this.peerObserver.observe(this.peers, { childList: true });
        this.nameObserver = new MutationObserver(() => this.renderName());
        this.nameObserver.observe(this.name, { attributes: true, attributeFilter: ['placeholder'], childList: true, characterData: true, subtree: true });
        this.renderName();
        this.renderPeers();
        this.toggle.hidden = false;
        this.setEnabled(this.readPreference('discovery.view') === 'discovery', false);
    }

    readPreference(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }

    writePreference(key, value) {
        try { localStorage.setItem(key, value); } catch { /* Classic still works */ }
    }

    validAvatar(value) {
        return this.avatarIds.includes(value) ? value : 'cat';
    }

    updateAvatar() {
        this.avatar.value = this.validAvatar(this.avatar.value);
        this.preview.src = 'images/discovery/avatars/' + this.avatar.value + '.svg';
    }

    updateLabels() {
        this.toggle.textContent = Localization.getTranslation(this.enabled ? 'discovery.switch-classic' : 'discovery.switch-discovery');
    }

    setEnabled(enabled, persist = true) {
        this.enabled = Boolean(enabled);
        this.workspace.hidden = !this.enabled;
        document.body.classList.toggle('discovery-view', this.enabled);
        this.toggle.setAttribute('aria-pressed', String(this.enabled));
        this.updateLabels();
        if (persist) this.writePreference('discovery.view', this.enabled ? 'discovery' : 'classic');
        Events.fire('resize');
        Events.fire('redraw-canvas');
    }

    renderName() {
        this.localName.textContent = this.name.textContent.trim() || this.name.getAttribute('placeholder') || '';
    }

    renderPeers() {
        const count = this.peers.querySelectorAll(':scope > x-peer').length;
        this.count.textContent = String(count);
        this.radarNumber.textContent = String(count);
        // All markers lie on the same ring: illustrative arrangement, not physical distance.
        const visible = Math.min(count, 24);
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < visible; i++) {
            const angle = -Math.PI / 2 + i * Math.PI * 2 / visible;
            const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            dot.setAttribute('cx', String(120 + 76 * Math.cos(angle)));
            dot.setAttribute('cy', String(120 + 76 * Math.sin(angle)));
            dot.setAttribute('r', '5');
            dot.setAttribute('class', 'discovery-dot');
            fragment.appendChild(dot);
        }
        this.dots.replaceChildren(fragment);
    }
}
