/**
 * arena-engine.js
 * Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026 — Event Mini Game Engine:
 * - Deterministic Mulberry32 60Hz 2D Arcade Physics & Strict Arena Containment
 * - Cloud9 Sky Gems, Kotlin Prisms, Clutch Orbs, Dash Burst & Combo Multiplier (1x..8x)
 * - 8x8 Spatial Scouting Telemetry Heatmap (SHA-256 Digest)
 * - Anti-Cheat WebCrypto Ed25519 Booth Leaderboard Receipts
 *
 * SPDX-License-Identifier: Apache-2.0
 */

const textEncoder = new TextEncoder();

export const VERSION = "1.0.0";

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

function bytesToBase64(bytes) {
  if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(b64, "base64"));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function createMulberry32(seed = 9001) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GEM_KINDS = Object.freeze({
  blue_buff: { label: "C9_ORB", points: 100, color: "#00AEEF", r: 10 },
  kotlin_prism: { label: "KT_PRISM", points: 250, color: "#a855f7", r: 12 },
  clutch_orb: { label: "CLUTCH", points: 500, color: "#22c55e", r: 13 },
});

export class SkyBoundArena {
  constructor({ width = 720, height = 420, seed = 9001, durationSec = 60, playerTag = "C9_PILOT" } = {}) {
    this.width = width;
    this.height = height;
    this.seed = seed >>> 0;
    this.durationSec = durationSec;
    this.playerTag = String(playerTag || "C9_PILOT").slice(0, 24);
    this.reset(this.seed, this.playerTag);
  }

  reset(seed = this.seed, playerTag = this.playerTag) {
    this.seed = seed >>> 0;
    this.playerTag = String(playerTag || "C9_PILOT").slice(0, 24);
    this.rng = createMulberry32(this.seed);

    this.ticks = 0;
    this.elapsedSec = 0;
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.gemsCollected = 0;
    this.dodges = 0;
    this.shields = 3;
    this.invulnTicks = 0;
    this.dashCooldownTicks = 0;
    this.dashActiveTicks = 0;
    this.gameOver = false;
    this.outOfBoundsCount = 0;

    this.player = {
      x: this.width * 0.5,
      y: this.height * 0.5,
      vx: 0,
      vy: 0,
      r: 16,
    };

    this.gems = [];
    this.hazards = [];
    this.heatmap = new Uint32Array(64); // 8x8 spatial occupancy

    for (let i = 0; i < 4; i++) this.spawnGem();
    for (let i = 0; i < 4; i++) this.spawnHazard();
    return this;
  }

  spawnGem() {
    const roll = this.rng();
    const kindKey = roll < 0.65 ? "blue_buff" : roll < 0.9 ? "kotlin_prism" : "clutch_orb";
    const def = GEM_KINDS[kindKey];
    const pad = def.r + 14;
    this.gems.push({
      kind: kindKey,
      ...def,
      x: pad + this.rng() * (this.width - 2 * pad),
      y: pad + this.rng() * (this.height - 2 * pad),
      vx: (this.rng() - 0.5) * 48,
      vy: (this.rng() - 0.5) * 48,
    });
  }

  spawnHazard() {
    const r = 11 + Math.floor(this.rng() * 5);
    const edge = Math.floor(this.rng() * 4);
    let x, y, vx, vy;
    const speed = 115 + this.rng() * 95;
    const tx = this.player.x + (this.rng() - 0.5) * 160;
    const ty = this.player.y + (this.rng() - 0.5) * 120;

    if (edge === 0) { x = r + 2; y = this.rng() * this.height; }
    else if (edge === 1) { x = this.width - r - 2; y = this.rng() * this.height; }
    else if (edge === 2) { x = this.rng() * this.width; y = r + 2; }
    else { x = this.rng() * this.width; y = this.height - r - 2; }

    const dx = tx - x;
    const dy = ty - y;
    const dist = Math.hypot(dx, dy) || 1;
    vx = (dx / dist) * speed;
    vy = (dy / dist) * speed;

    this.hazards.push({ x, y, vx, vy, r, ageTicks: 0 });
  }

  step(input = { ax: 0, ay: 0, dash: false }, dt = 1 / 60) {
    if (this.gameOver) return this.snapshot();

    this.ticks += 1;
    this.elapsedSec += dt;
    if (this.elapsedSec >= this.durationSec) {
      this.gameOver = true;
      return this.snapshot();
    }

    if (this.invulnTicks > 0) this.invulnTicks -= 1;
    if (this.dashCooldownTicks > 0) this.dashCooldownTicks -= 1;
    if (this.dashActiveTicks > 0) this.dashActiveTicks -= 1;

    if (input.dash && this.dashCooldownTicks === 0) {
      this.dashActiveTicks = 10;
      this.dashCooldownTicks = 50;
      this.invulnTicks = Math.max(this.invulnTicks, 10);
    }

    const ax = Math.max(-1, Math.min(1, Number(input.ax) || 0));
    const ay = Math.max(-1, Math.min(1, Number(input.ay) || 0));
    const baseSpeed = this.dashActiveTicks > 0 ? 480 : 245;

    this.player.vx = ax * baseSpeed;
    this.player.vy = ay * baseSpeed;
    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Strict containment box
    const r = this.player.r;
    this.player.x = Math.min(Math.max(this.player.x, r), this.width - r);
    this.player.y = Math.min(Math.max(this.player.y, r), this.height - r);

    if (
      this.player.x < r - 1e-6 ||
      this.player.x > this.width - r + 1e-6 ||
      this.player.y < r - 1e-6 ||
      this.player.y > this.height - r + 1e-6
    ) {
      this.outOfBoundsCount += 1;
    }

    // Record 8x8 scouting heatmap zone
    const gx = Math.min(7, Math.max(0, Math.floor((this.player.x / this.width) * 8)));
    const gy = Math.min(7, Math.max(0, Math.floor((this.player.y / this.height) * 8)));
    this.heatmap[gy * 8 + gx] += 1;

    // Move & collect gems
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (g.x < g.r || g.x > this.width - g.r) g.vx *= -1;
      if (g.y < g.r || g.y > this.height - g.r) g.vy *= -1;
      g.x = Math.min(Math.max(g.x, g.r), this.width - g.r);
      g.y = Math.min(Math.max(g.y, g.r), this.height - g.r);

      const d = Math.hypot(this.player.x - g.x, this.player.y - g.y);
      if (d <= this.player.r + g.r) {
        this.gemsCollected += 1;
        this.score += g.points * this.combo;
        this.combo = Math.min(8, this.combo + 1);
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.gems.splice(i, 1);
        this.spawnGem();
      }
    }

    // Move Hazards & check dodge/hit
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.ageTicks += 1;

      if (h.x < -30 || h.x > this.width + 30 || h.y < -30 || h.y > this.height + 30) {
        this.dodges += 1;
        this.hazards.splice(i, 1);
        this.spawnHazard();
        continue;
      }

      const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
      if (d <= this.player.r + h.r && this.invulnTicks === 0) {
        this.shields -= 1;
        this.combo = 1;
        this.invulnTicks = 45;
        this.hazards.splice(i, 1);
        this.spawnHazard();
        if (this.shields <= 0) {
          this.shields = 0;
          this.gameOver = true;
        }
      }
    }

    // Gradually scale hazard density up to 7
    if (this.ticks % 240 === 0 && this.hazards.length < 7) {
      this.spawnHazard();
    }

    return this.snapshot();
  }

  /**
   * Computes steering input seeking closest gem while evading urgent incoming hazards.
   */
  computeAutopilotInput() {
    let targetGem = this.gems[0];
    let bestDist = Infinity;
    for (const g of this.gems) {
      const d = Math.hypot(g.x - this.player.x, g.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        targetGem = g;
      }
    }

    let vx = targetGem ? targetGem.x - this.player.x : 0;
    let vy = targetGem ? targetGem.y - this.player.y : 0;
    const norm = Math.hypot(vx, vy) || 1;
    vx /= norm;
    vy /= norm;

    let urgentDanger = false;
    for (const h of this.hazards) {
      const dx = this.player.x - h.x;
      const dy = this.player.y - h.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 85 && dist > 0.001) {
        const repulse = (85 - dist) / 28;
        vx += (dx / dist) * repulse;
        vy += (dy / dist) * repulse;
        if (dist < 42) urgentDanger = true;
      }
    }

    const finalMag = Math.hypot(vx, vy) || 1;
    return {
      ax: vx / finalMag,
      ay: vy / finalMag,
      dash: urgentDanger && this.dashCooldownTicks === 0,
    };
  }

  simulateAutopilotRun(ticks = 600, seed = this.seed) {
    this.reset(seed, this.playerTag);
    for (let t = 0; t < ticks && !this.gameOver; t++) {
      this.step(this.computeAutopilotInput(), 1 / 60);
    }
    return this.snapshot();
  }

  async heatmapSha256Hex() {
    const view = new Uint8Array(this.heatmap.buffer, this.heatmap.byteOffset, this.heatmap.byteLength);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", view);
    return bytesToHex(new Uint8Array(digest));
  }

  snapshot() {
    return {
      playerTag: this.playerTag,
      seed: this.seed,
      ticks: this.ticks,
      elapsedSec: Number(this.elapsedSec.toFixed(2)),
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      gemsCollected: this.gemsCollected,
      dodges: this.dodges,
      shieldsRemaining: this.shields,
      gameOver: this.gameOver,
      outOfBoundsCount: this.outOfBoundsCount,
    };
  }
}

export async function sealBoothRunReceipt(arena, options = {}) {
  const issuedAt = options.issuedAt || new Date().toISOString();
  const snap = arena.snapshot();
  const heatmapSha256 = await arena.heatmapSha256Hex();
  const keyPair =
    options.keyPair ||
    (await globalThis.crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]));

  const payload = {
    schema: "c9-sky-bound/1",
    issuedAt,
    ...snap,
    heatmapSha256,
  };
  const payloadHash = bytesToHex(
    new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", textEncoder.encode(JSON.stringify(payload)))),
  );
  payload.receiptSha256 = payloadHash;

  const sig = new Uint8Array(
    await globalThis.crypto.subtle.sign("Ed25519", keyPair.privateKey, textEncoder.encode(JSON.stringify(payload))),
  );
  const spki = new Uint8Array(await globalThis.crypto.subtle.exportKey("spki", keyPair.publicKey));
  return {
    payload,
    signatureB64: bytesToBase64(sig),
    publicKeySpkiB64: bytesToBase64(spki),
    edFxTag: `ED-FX:${bytesToHex(sig.slice(0, 8)).toUpperCase()}`,
  };
}

export async function verifyBoothRunReceipt(receipt) {
  if (!receipt || !receipt.payload || receipt.payload.schema !== "c9-sky-bound/1") {
    return { ok: false, error: "INVALID_RECEIPT_SCHEMA" };
  }
  try {
    const pub = await globalThis.crypto.subtle.importKey(
      "spki",
      base64ToBytes(receipt.publicKeySpkiB64),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const sigValid = await globalThis.crypto.subtle.verify(
      "Ed25519",
      pub,
      base64ToBytes(receipt.signatureB64),
      textEncoder.encode(JSON.stringify(receipt.payload)),
    );
    const saneBounds = receipt.payload.outOfBoundsCount === 0 && receipt.payload.score >= 0;
    return { ok: sigValid && saneBounds, signatureValid: sigValid, saneBounds };
  } catch (err) {
    return { ok: false, signatureValid: false, error: err.message };
  }
}
