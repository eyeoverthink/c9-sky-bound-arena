# Cloud9 Sky-Bound Arena (`v1.0.0`)

[![CI](https://github.com/eyeoverthink/c9-sky-bound-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/eyeoverthink/c9-sky-bound-arena/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Interactive **Cloud9 × JetBrains "Sky's The Limit" Hackathon 2026** (*Category 3: Event Mini Game* + *Bonus: Best AI-Powered Workflow Story*) submission: a deterministic **60Hz Event Booth Arcade Arena** featuring live **8×8 Spatial Scouting Heatmaps** and **WebCrypto Ed25519 Signed Booth Leaderboard Receipts** so event booth high scores cannot be forged.

- **Live Playable Booth Arena:** https://eyeoverthink.github.io/c9-sky-bound-arena/
- **JetBrains Workflow Guide:** [docs/JETBRAINS_WORKFLOW.md](docs/JETBRAINS_WORKFLOW.md)
- **Repository:** https://github.com/eyeoverthink/c9-sky-bound-arena (`v1.0.0`, Apache-2.0)

## Open-Source Dependency Disclosure

Architecture and verification primitives reuse open-source designs from EyeOverThink's Apache-2.0 packages:
- [`@eyeoverthink/boundary-box-sdk`](https://github.com/eyeoverthink/boundary-box-sdk) (`v2.0.0`) — strict 2D deterministic containment & Ed25519 seals
- [`@eyeoverthink/sva-gate`](https://www.npmjs.com/package/@eyeoverthink/sva-gate) (`v1.0.0`) — execution-receipt envelope format

## Quick Start

```bash
npm test
```

## License

Apache-2.0 — see [LICENSE](LICENSE).
