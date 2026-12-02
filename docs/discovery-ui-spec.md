# Responsive interface specification — pre-alpha design targets

Common blue/violet glass-inspired design language, higher-contrast dark theme, radar visualization, playful animal avatars and privacy-first controls. The original PairDrop classic transfer flow must remain available. These are engineering targets, not tested application screenshots.

| Available width (CSS px) | Layout |
| --- | --- |
| 320–599 | Single-column phone layout; compact identity card; bottom navigation; additional modes in one overflow/sheet; scrollable main content |
| 600–899 | Tablet portrait or wide phone: compact rail when space permits, two-column cards, adaptable radar |
| 900–1199 | Tablet landscape / small desktop: rail plus content and contextual panel when space allows |
| 1200+ | Full desktop sidebar, central workspace and contextual details |

Use available width rather than device brand. Orientation must preserve current mode, drafts and active transfers. Test landscape phones separately: short height must not hide critical controls.

## Acceptance targets

- Respect OS/browser safe areas using dynamic insets; title bar and bottom navigation must never cover system indicators or content.
- No horizontal scrolling at 320 CSS pixels for ordinary controls; filenames and pseudonyms wrap or truncate with an accessible full label.
- Minimum 44 CSS px targets; keyboard navigation, visible focus, meaningful labels, text contrast at least 4.5:1 for normal text.
- Light/dark/system appearance with shared semantic color tokens; never communicate availability solely by color.
- Radar must offer an accessible list alternative; respect reduced motion. Do not imply precise distance or an available Bluetooth connection when unsupported.
- Discovery, social, public broadcast and optional metadata remain off by default. Explicit transfer consent. No auto-receive or autoplay by default.
- All capabilities remain gated by the roadmap. Mockup labels (example users, device states, speeds, listeners, calls) are illustrative rather than promises.

Classic discovery and transfer are the first flow. Later chat, rooms, history and stations use a consistent bottom bar on mobile and the sidebar/rail at larger widths. Additional stations are reached through a mode selector.

Desktop editable SVG concepts are in [the gallery](concepts/README.md). Phone portrait, tablet portrait/landscape and dark-mode image concepts have been approved in the project conversation; the raster files are not yet in the repository. The design is not itself a working UI.

## 0.2 experimental implementation

The development branch adds an opt-in visual layer around the existing connected peer list. It includes a schematic radar with a live count (maximum 24 decorative markers, not signal strength or distance), local display name, six bundled selectable SVG avatars and responsive cards. The first visit stays in Classic; the explicit view preference persists locally. The avatar is not transmitted. The original transfer controls, pairing and network remain unchanged by the view. Full sidebar/bottom navigation, social adapters, Ghost controls and native discovery remain later work. Browser and physical-device validation are pending.

### Navigation and avatar catalog

The next preview adds a four-button navigation rail at 900 CSS pixels and above, and a bottom navigation bar at smaller widths. Discovery, Devices and Profile scroll to real workspace sections and focus the destination heading; Rooms opens the inherited PairDrop room dialog. The rail reserves workspace width; mobile navigation remains in the normal layout flow with safe-area padding. The catalog now contains twelve local illustrations, with a visual selection gallery and native select synchronized. The original connected peer list is retained, and a browser test checks radar addition/removal with real peers and sending text from Discovery. No new social module has been enabled. New results pending.

### Interactive radar and local display preferences

Run [46807131809](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46807131809) verified all six Chromium and Firefox scenarios, including responsive navigation, local avatar selection and real connected-peer radar updates. The two WebKit environments passed the UI-only tests but not the independent WebRTC probe or connected-peer tests. The next revision adds keyboard/touch radar markers linked to the original peer cards. Up to six markers are interactive, with 44 CSS px targets; the full device list remains available. Positions are schematic and do not represent physical distance, connection method or signal strength. Selecting a marker focuses/highlights a card without sending a message or file. Device details are hidden by default in Discovery only, with an explicit local preference to show them. This is purely a presentation control and does not change peer advertising, the wire protocol, or Ghost visibility. Accessibility translation attributes are corrected for English and French. New tests are pending.

### Radar particles and animation lifecycle

The preview contains 28 decorative particles in two counter-rotating rings, a slow sweep and two expanding waves, implemented with bounded SVG elements and CSS animations rather than a JavaScript frame loop. The standalone effects controller enables animations only while Discovery is enabled, the document is visible, the radar intersects its scroll container, the local motion switch is on, and reduced motion is not requested. Motion is never used for device count, connection state, proximity or scanning. Actual interactive markers remain stationary. The animation assets are included in the PWA precache. Browser tests cover the preference, reduced motion, off-screen stopping and Classic mode; results pending.
