# JetBrains Tools & AI Workflow Guide (Bonus Story — Cloud9 x JetBrains 2026)

1. Open `c9-sky-bound-arena` in **JetBrains WebStorm** or **JetBrains Rider** (`>= 2026.x`).
2. Run the built-in Node `--test` configuration (`test/arena.test.js`) with coverage tracking over `src/arena-engine.js`.
3. Use **JetBrains Junie** to iterate on custom booth difficulty profiles (`spawnIntervalTicks`, `hazardSpeed`, `dashBurstSpeed`) and run live HTTP/Pages checks against `docs/index.html`.
4. All runtime dependencies are zero-external ES modules with WebCrypto **Ed25519** signing and an `8x8` scouting heatmap telemetry export ready for live Cloud9 booth leaderboards.
