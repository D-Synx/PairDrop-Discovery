// Optional local presentation layer. No network requests beyond bundled assets.
class DiscoveryView {
    constructor() {
        this.toggle = document.getElementById('discovery-view-toggle');
        this.brand = document.getElementById('discovery-brand');
        this.tools = document.getElementById('discovery-tools');
        this.menuControls = document.getElementById('discovery-menu-controls');
        this.expand = document.getElementById('expand');
        this.headerTools = [...this.toggle.parentElement.children].filter(element =>
            element !== this.expand && element.matches('.icon-button, #theme-wrapper'));
        this.workspace = document.getElementById('discovery-workspace');
        this.pairAction = this.workspace.querySelector('[data-discovery-pair]');
        this.shareAction = this.workspace.querySelector('.discovery-shortcut[data-discovery-target]');
        this.peers = document.querySelector('x-peers');
        this.name = document.getElementById('display-name');
        this.avatar = document.getElementById('discovery-avatar');
        this.preview = document.getElementById('discovery-avatar-preview');
        this.count = document.getElementById('discovery-peer-count');
        this.dots = document.getElementById('discovery-radar-dots');
        this.markers = document.getElementById('discovery-radar-markers');
        this.morePeers = document.getElementById('discovery-radar-more');
        this.markerByPeer = new Map();
        this.selectedPeer = null;
        this.showDetails = document.getElementById('discovery-show-details');
        this.showDetails.checked = this.readPreference('discovery.show-details') === 'true';
        this.showDetails.addEventListener('change', () => {
            this.writePreference('discovery.show-details', String(this.showDetails.checked));
            this.updateDetails();
        });
        this.localName = document.getElementById('discovery-local-name');
        this.avatarIds = Array.from(this.avatar.options, option => option.value);
        this.nav = document.getElementById('discovery-nav');
        this.center = document.getElementById('center');
        this.avatarGrid = document.getElementById('discovery-avatar-grid');
        this.renderAvatarGallery();
        this.navButtons = Array.from(this.nav.querySelectorAll('[data-discovery-target]'));
        this.navButtons.forEach(button => button.addEventListener('click', () => this.goToSection(button)));
        this.workspace.querySelectorAll('[data-discovery-target]').forEach(button => {
            button.addEventListener('click', () => this.goToSection(button));
        });
        this.pairAction.addEventListener('click', () => {
            if (!Dialog.anyDialogShown()) document.getElementById('pair-device').click();
        });
        this.menuControls.addEventListener('click', event => {
            if (event.target.closest('.icon-button')) this.tools.open = false;
        });
        this.menuControls.addEventListener('keydown', event => {
            if (event.target.matches('[role="button"]') && ['Enter', ' '].includes(event.key)) {
                event.preventDefault();
                event.target.click();
            }
        });
        document.addEventListener('pointerdown', event => {
            if (this.tools.open && !this.tools.contains(event.target)) this.tools.open = false;
        });
        document.addEventListener('keydown', event => {
            if (this.tools.open && event.key === 'Escape') {
                this.tools.open = false;
                this.tools.querySelector('summary').focus();
            }
        });
        // Desktop rail fits exactly inside the existing scrollable workspace.
        this.layoutObserver = new ResizeObserver(() => this.updateRailGeometry());
        this.layoutObserver.observe(this.center);

        this.avatar.value = this.validAvatar(this.readPreference('discovery.avatar'));
        this.updateAvatar();
        this.avatar.addEventListener('change', () => {
            this.updateAvatar();
            this.writePreference('discovery.avatar', this.avatar.value);
        });
        document.getElementById('discovery-edit-name').addEventListener('click', () => {
            document.body.classList.add('discovery-editing-name');
            this.name.scrollIntoView({ block: 'nearest' });
            this.name.focus();
        });
        this.name.addEventListener('blur', () => document.body.classList.remove('discovery-editing-name'));
        this.toggle.addEventListener('click', () => this.setEnabled(!this.enabled));
        Events.on('translation-loaded', () => {
            this.updateLabels();
            this.updateAvatarLabels();
            this.renderPeers();
        });
        Events.on('header-changed', () => this.updateRailGeometry());
        // Count only connected peers actually represented in Classic's live device list.
        this.peerObserver = new MutationObserver(() => this.renderPeers());
        this.peerObserver.observe(this.peers, { childList: true, subtree: true, characterData: true });
        this.nameObserver = new MutationObserver(() => this.renderName());
        this.nameObserver.observe(this.name, { attributes: true, attributeFilter: ['placeholder'], childList: true, characterData: true, subtree: true });
        // Effects are decorative and never participate in peer discovery.
        try {
            if (typeof DiscoveryRadarEffects === 'function') this.radarEffects = new DiscoveryRadarEffects();
        } catch (error) {
            console.warn('Discovery radar effects unavailable', error);
        }
        this.renderName();
        this.renderPeers();
        this.toggle.hidden = false;
        const savedView = this.readPreference('discovery.view');
        const bundledDefault = window.PairDropDiscoveryNative &&
            /^pd-[0-9a-f]{40}\.appassets\.androidplatform\.net$/.test(location.hostname);
        this.setEnabled(savedView === 'discovery' || (savedView === null && bundledDefault === true), false);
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
        this.avatarGrid.querySelectorAll('button[data-avatar]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.avatar === this.avatar.value));
        });
    }

    renderAvatarGallery() {
        const fragment = document.createDocumentFragment();
        for (const id of this.avatarIds) {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.avatar = id;
            button.setAttribute('aria-pressed', 'false');
            const image = document.createElement('img');
            image.src = 'images/discovery/avatars/' + id + '.svg';
            image.alt = '';
            image.width = 52;
            image.height = 52;
            const label = document.createElement('span');
            button.append(image, label);
            button.addEventListener('click', () => {
                this.avatar.value = id;
                this.updateAvatar();
                this.writePreference('discovery.avatar', id);
            });
            fragment.appendChild(button);
        }
        this.avatarGrid.replaceChildren(fragment);
        this.updateAvatarLabels();
    }

    updateAvatarLabels() {
        for (const button of this.avatarGrid.querySelectorAll('button[data-avatar]')) {
            button.querySelector('span').textContent = Localization.getTranslation('discovery.' + button.dataset.avatar);
        }
    }

    updateRailGeometry() {
        if (!this.enabled) return;
        const bounds = this.center.getBoundingClientRect();
        this.nav.style.setProperty('--discovery-nav-top', Math.max(0, bounds.top) + 'px');
        this.nav.style.setProperty('--discovery-nav-height', Math.max(0, bounds.height) + 'px');
    }

    goToSection(button) {
        const target = document.getElementById(button.dataset.discoveryTarget);
        if (!target || !this.enabled || Dialog.anyDialogShown()) return;
        const disclosure = target.matches('summary') ? target.parentElement : null;
        const parentDisclosure = disclosure?.parentElement.closest('details');
        if (disclosure?.hidden || parentDisclosure?.hidden) return;
        if (parentDisclosure) parentDisclosure.open = true;
        if (disclosure) disclosure.open = true;
        this.markSection(disclosure ? 'discovery-chat-heading' : target.id);
        if (target.id === 'discovery-heading') this.center.scrollTop = 0;
        else target.scrollIntoView({ block: 'start', behavior: 'instant' });
        target.focus({ preventScroll: true });
    }

    markSection(id) {
        this.navButtons.forEach(button => {
            if (button.dataset.discoveryTarget === id) button.setAttribute('aria-current', 'location');
            else button.removeAttribute('aria-current');
        });
    }

    updateDetails() {
        document.body.classList.toggle('discovery-hide-details', this.enabled && !this.showDetails.checked);
    }

    selectPeer(peer) {
        if (!this.enabled || peer.parentElement !== this.peers || Dialog.anyDialogShown()) return;
        // Selecting a marker only moves focus. It must not initiate any transfer.
        this.selectedPeer = peer;
        this.markSection('discovery-peers-heading');
        this.renderPeers();
        peer.setAttribute('tabindex', '-1');
        peer.scrollIntoView({ block: 'center', behavior: 'instant' });
        peer.focus({ preventScroll: true });
    }

    updateLabels() {
        this.toggle.textContent = Localization.getTranslation(this.enabled ? 'discovery.switch-classic' : 'discovery.switch-discovery');
    }

    setEnabled(enabled, persist = true) {
        this.enabled = Boolean(enabled);
        this.workspace.hidden = !this.enabled;
        this.nav.hidden = !this.enabled;
        this.brand.hidden = !this.enabled;
        this.tools.hidden = !this.enabled;
        document.body.classList.toggle('discovery-view', this.enabled);
        if (this.enabled) {
            this.menuControls.append(...this.headerTools);
            for (const button of this.menuControls.querySelectorAll('div.icon-button')) {
                button.setAttribute('role', 'button');
                button.tabIndex = 0;
            }
        } else {
            this.tools.open = false;
            for (const button of this.menuControls.querySelectorAll('div.icon-button')) {
                button.removeAttribute('role');
                button.removeAttribute('tabindex');
            }
            this.expand.before(...this.headerTools);
        }
        this.updateDetails();
        this.radarEffects?.setEnabled(this.enabled);
        if (!this.enabled) {
            document.body.classList.remove('discovery-editing-name');
            this.selectedPeer = null;
            this.renderPeers();
        }
        this.toggle.setAttribute('aria-pressed', String(this.enabled));
        this.updateLabels();
        if (persist) this.writePreference('discovery.view', this.enabled ? 'discovery' : 'classic');
        Events.fire('resize');
        Events.fire('redraw-canvas');
        this.updateRailGeometry();
        Events.fire('discovery-view-changed', this.enabled);
    }

    renderName() {
        this.localName.textContent = this.name.textContent.trim() || this.name.getAttribute('placeholder') || '';
    }

    renderPeers() {
        const peers = Array.from(this.peers.querySelectorAll(':scope > x-peer'));
        const count = peers.length;
        if (this.count.textContent !== String(count)) this.count.textContent = String(count);
        const active = document.activeElement;
        this.pairAction.hidden = count > 0;
        this.shareAction.hidden = !count;
        if (this.enabled && active === this.pairAction && count) this.shareAction.focus({ preventScroll: true });
        if (this.enabled && active === this.shareAction && !count) this.pairAction.focus({ preventScroll: true });
        if (!peers.includes(this.selectedPeer)) this.selectedPeer = null;

        // Six non-overlapping 44px targets at the supported radar sizes.
        // Every connected peer remains available in the original device list.
        const displayed = peers.slice(0, 6);
        this.morePeers.hidden = count <= displayed.length;
        for (const [peer, marker] of this.markerByPeer) {
            if (!displayed.includes(peer)) {
                if (document.activeElement === marker) {
                    document.getElementById('discovery-peers-heading').focus();
                }
                marker.remove();
                this.markerByPeer.delete(peer);
            }
        }

        const fragment = document.createDocumentFragment();
        displayed.forEach((peer, i) => {
            const angle = -Math.PI / 2 + i * Math.PI * 2 / displayed.length;
            const x = 120 + 76 * Math.cos(angle);
            const y = 120 + 76 * Math.sin(angle);
            const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            dot.setAttribute('cx', String(x));
            dot.setAttribute('cy', String(y));
            dot.setAttribute('r', '5');
            dot.setAttribute('class', 'discovery-dot');
            fragment.appendChild(dot);

            let marker = this.markerByPeer.get(peer);
            if (!marker) {
                marker = document.createElement('button');
                marker.type = 'button';
                marker.className = 'discovery-marker';
                const label = document.createElement('span');
                label.className = 'discovery-marker-name';
                label.setAttribute('aria-hidden', 'true');
                marker.append(label);
                marker.addEventListener('click', () => this.selectPeer(peer));
                this.markers.appendChild(marker);
                this.markerByPeer.set(peer, marker);
            }
            const name = peer.querySelector('.name')?.textContent.trim() || Localization.getTranslation('discovery.unnamed-device');
            marker.firstElementChild.textContent = name;
            marker.firstElementChild.hidden = displayed.length > 3;
            marker.style.left = (x / 240 * 100) + '%';
            marker.style.top = (y / 240 * 100) + '%';
            marker.setAttribute('aria-label', Localization.getTranslation('discovery.select-device') + ': ' + name);
            marker.setAttribute('aria-controls', peer.id);
            marker.setAttribute('aria-pressed', String(peer === this.selectedPeer));
            marker.title = name;
        });
        this.dots.replaceChildren(fragment);
        peers.forEach(peer => {
            peer.classList.toggle('discovery-peer-selected', peer === this.selectedPeer);
            if (peer !== this.selectedPeer && peer.getAttribute('tabindex') === '-1') peer.removeAttribute('tabindex');
        });
    }

}
