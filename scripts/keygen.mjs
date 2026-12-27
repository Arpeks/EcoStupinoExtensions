#!/usr/bin/env node
// Генерация ключа подписи CRX для расширения «ЭкоСтупино — Новости».
// Ключ хранится ВНЕ репозитория. Если ключ уже есть — ничего не перегенерировать.
// Публичный ключ (key.base64.txt) использует scripts/build.mjs для поля "key" манифеста.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const KEY_DIR = process.env.CRX_KEY_DIR ||
  path.join(os.homedir(), 'Keys', 'ecostupino-news-extension');
const PRIVATE_PEM = path.join(KEY_DIR, 'private.pem');
const PUBLIC_PEM = path.join(KEY_DIR, 'public.pem');
const KEY_BASE64 = path.join(KEY_DIR, 'key.base64.txt');

// ID расширения: первые 16 байт SHA-256 от DER публичного ключа (SPKI),
// hex-цифры 0-f заменяются на a-p.
function extensionId(b64) {
  const der = Buffer.from(b64, 'base64');
  const hash = crypto.createHash('sha256').update(der).digest().subarray(0, 16);
  let id = '';
  for (const byte of hash) {
    const hex = byte.toString(16).padStart(2, '0');
    for (const c of hex) {
      id += c >= 'a' ? String.fromCharCode(97 + (c.charCodeAt(0) - 87)) : c;
    }
  }
  return id;
}

function ensureKey() {
  if (fs.existsSync(PRIVATE_PEM)) {
    console.log('Ключ уже существует, используем его:', PRIVATE_PEM);
  } else {
    fs.mkdirSync(KEY_DIR, { recursive: true });
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });
    fs.writeFileSync(PRIVATE_PEM, privateKey, { mode: 0o600 });
    fs.writeFileSync(PUBLIC_PEM, publicKey);
    const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
    fs.writeFileSync(KEY_BASE64, spkiDer.toString('base64'));
    console.log('Сгенерирован новый ключ RSA-2048 в', KEY_DIR);
  }

  if (!fs.existsSync(KEY_BASE64)) {
    const publicKey = fs.readFileSync(PUBLIC_PEM);
    const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
    fs.writeFileSync(KEY_BASE64, spkiDer.toString('base64'));
  }
}

ensureKey();
const b64 = fs.readFileSync(KEY_BASE64, 'utf8').trim();
console.log('ID расширения:', extensionId(b64));
console.log('Публичный ключ (base64) в', KEY_BASE64, '— его можно прописать в манифест.');