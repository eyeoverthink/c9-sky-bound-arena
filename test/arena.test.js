import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  VERSION,
  SkyBoundArena,
  sealBoothRunReceipt,
  verifyBoothRunReceipt,
} from "../src/arena-engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("Package parity: src/arena-engine.js and docs/arena-engine.js are byte-identical", () => {
  assert.equal(VERSION, "1.0.0");
  const a = fs.readFileSync(path.join(__dirname, "../src/arena-engine.js"), "utf8");
  const b = fs.readFileSync(path.join(__dirname, "../docs/arena-engine.js"), "utf8");
  assert.equal(a, b);
});

test("Deterministic 600-tick autopilot run is reproducible, strictly contained, and collects Cloud9 Sky Gems", async () => {
  const a1 = new SkyBoundArena({ seed: 9001, playerTag: "C9_TEST" });
  const a2 = new SkyBoundArena({ seed: 9001, playerTag: "C9_TEST" });

  const s1 = a1.simulateAutopilotRun(600, 9001);
  const s2 = a2.simulateAutopilotRun(600, 9001);

  assert.deepEqual(s1, s2);
  assert.equal(s1.outOfBoundsCount, 0);
  assert.ok(s1.score > 0);
  assert.ok(s1.gemsCollected > 0);
  assert.equal(await a1.heatmapSha256Hex(), await a2.heatmapSha256Hex());
});

test("Extreme input stays strictly clamped inside arena walls (outOfBoundsCount === 0)", () => {
  const arena = new SkyBoundArena({ width: 720, height: 420, seed: 42 });
  for (let i = 0; i < 120; i++) {
    arena.step({ ax: 1, ay: -1, dash: i % 50 === 0 }, 1 / 60);
  }
  assert.equal(arena.outOfBoundsCount, 0);
  assert.ok(arena.player.x <= 720 - arena.player.r + 1e-6);
  assert.ok(arena.player.y >= arena.player.r - 1e-6);
});

test("WebCrypto Ed25519 Booth Receipt seals heatmap + score and rejects forged leaderboard claims", async () => {
  const arena = new SkyBoundArena({ seed: 2026, playerTag: "BOOTH_VIP" });
  arena.simulateAutopilotRun(300, 2026);
  const receipt = await sealBoothRunReceipt(arena);
  const valid = await verifyBoothRunReceipt(receipt);
  assert.equal(valid.ok, true);
  assert.equal(valid.signatureValid, true);
  assert.equal(valid.saneBounds, true);

  const forged = structuredClone(receipt);
  forged.payload.score += 99999;
  const rejected = await verifyBoothRunReceipt(forged);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.signatureValid, false);
});
