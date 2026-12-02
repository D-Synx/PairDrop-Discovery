// Decorative radar animation, isolated from transport and peer identity.
// No animation frame loop, network access, or location/signal data.
class DiscoveryRadarEffects {
    constructor() {
        this.radar = document.querySelector('.discovery-radar');
        this.layer = document.getElementById('discovery-radar-effects');
        this.toggle = document.getElementById('discovery-radar-motion');
        this.enabled = false;
        this.inView = !('IntersectionObserver' in window);
        this.pageActive = true;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.populate('discovery-particles-outer', 18, 87, 11);
        this.populate('discovery-particles-inner', 10, 52, 7);
        try {
            this.toggle.checked = localStorage.getItem('discovery.radar-motion') !== 'false';
        } catch { this.toggle.checked = true; }
        this.toggle.addEventListener('change', () => {
            try { localStorage.setItem('discovery.radar-motion', String(this.toggle.checked)); } catch {}
            this.sync();
        });
        document.addEventListener('visibilitychange', () => this.sync());
        window.addEventListener('pagehide', () => { this.pageActive = false; this.sync(); });
        window.addEventListener('pageshow', () => { this.pageActive = true; this.sync(); });
        if (typeof this.reducedMotion.addEventListener === 'function') {
            this.reducedMotion.addEventListener('change', () => this.sync());
        } else {
            this.reducedMotion.addListener(() => this.sync());
        }
        if ('IntersectionObserver' in window) {
            this.observer = new IntersectionObserver(entries => {
                const entry = entries[entries.length - 1];
                this.inView = entry.isIntersecting && entry.intersectionRatio >= 0.1;
                this.sync();
            }, { root: document.getElementById('center'), threshold: [0, 0.1] });
            this.observer.observe(this.radar);
        }
        this.sync();
    }

    populate(id, count, radius, variance) {
        const group = document.getElementById(id);
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < count; i++) {
            const angle = 2 * Math.PI * i / count;
            const distance = radius + Math.sin(i * 2.4) * variance;
            const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            dot.setAttribute('class', 'discovery-particle');
            dot.setAttribute('cx', (120 + distance * Math.cos(angle)).toFixed(2));
            dot.setAttribute('cy', (120 + distance * Math.sin(angle)).toFixed(2));
            dot.setAttribute('r', i % 4 === 0 ? '1.8' : '1.1');
            fragment.appendChild(dot);
        }
        group.replaceChildren(fragment);
    }

    setEnabled(enabled) {
        this.enabled = Boolean(enabled);
        this.sync();
    }

    sync() {
        const running = this.enabled && this.toggle.checked && this.inView &&
            this.pageActive && document.visibilityState === 'visible' && !this.reducedMotion.matches;
        this.layer.dataset.animated = String(running);
    }
}
