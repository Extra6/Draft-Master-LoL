/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Primitivas criptográficas para autenticación y OAuth:
 *  - Argon2id en TypeScript puro (@noble/hashes/argon2) sin binarios nativos C++.
 *  - Tokens opacos de 256 bits + digest SHA-256 almacenado en BD.
 *  - PKCE S256 para Google OIDC y Riot Sign On (RSO).
 */

import crypto from 'node:crypto';
import { argon2id } from '@noble/hashes/argon2.js';

// OWASP Argon2id standard baseline (m=19456 KiB / 19 MiB, t=2, p=1) — seguro y ágil en JS puro/serverless
const ARGON_MEMORY_KIB = 19456;
const ARGON_ITERATIONS = 2;
const ARGON_PARALLELISM = 1;
const ARGON_DK_LEN = 32;

// Hash dummy precalculado para mitigación de timing attacks en login con usuario inexistente
let cachedDummyHash: string | null = null;

export function createEntityId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function sha256Base64Url(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('base64url');
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = generateOpaqueToken(48);
  const codeChallenge = sha256Base64Url(codeVerifier);
  return { codeVerifier, codeChallenge };
}

export function hashClientIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || 'draftmaster-ip-telemetry-v1';
  return sha256Hex(`${salt}:${ip}`).slice(0, 32);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = argon2id(Buffer.from(password, 'utf8'), salt, {
    m: ARGON_MEMORY_KIB,
    t: ARGON_ITERATIONS,
    p: ARGON_PARALLELISM,
    dkLen: ARGON_DK_LEN,
  });
  const saltB64 = Buffer.from(salt).toString('base64').replace(/=+$/, '');
  const hashB64 = Buffer.from(hash).toString('base64').replace(/=+$/, '');
  return `$argon2id$v=19$m=${ARGON_MEMORY_KIB},t=${ARGON_ITERATIONS},p=${ARGON_PARALLELISM}$${saltB64}$${hashB64}`;
}

function decodeBase64Flexible(raw: string): Buffer {
  const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export function verifyPassword(password: string, encodedHash: string): boolean {
  try {
    const parts = encodedHash.split('$');
    // Formato PHC: ["", "argon2id", "v=19", "m=65536,t=2,p=1", "<salt>", "<hash>"]
    if (parts.length !== 6 || parts[1] !== 'argon2id') return false;
    const paramPairs = Object.fromEntries(
      parts[3].split(',').map((kv) => {
        const [k, v] = kv.split('=');
        return [k, Number(v)];
      })
    );
    const m = paramPairs.m;
    const t = paramPairs.t;
    const p = paramPairs.p;
    if (!Number.isInteger(m) || !Number.isInteger(t) || !Number.isInteger(p)) return false;

    const salt = decodeBase64Flexible(parts[4]);
    const expected = decodeBase64Flexible(parts[5]);
    if (salt.length < 8 || expected.length < 16) return false;

    const derived = argon2id(Buffer.from(password, 'utf8'), salt, {
      m,
      t,
      p,
      dkLen: expected.length,
    });

    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(derived), expected);
  } catch {
    return false;
  }
}

export function runDummyPasswordCheck(candidatePassword: string): void {
  if (!cachedDummyHash) {
    cachedDummyHash = hashPassword('draftmaster-dummy-constant-time-barrier');
  }
  verifyPassword(candidatePassword, cachedDummyHash);
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
