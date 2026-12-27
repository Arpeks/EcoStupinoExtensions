#!/usr/bin/env node
// Сборка расширения для Chrome и Firefox:
//   dist/chrome/, dist/firefox/ и артефакты в dist/:
//   ecostupino-news-chrome-vX.Y.Z.zip, .crx (если есть ключ),
//   ecostupino-news-firefox-vX.Y.Z.xpi
// Версия берётся из package.json (единый источник).

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crx3 from 'crx3';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.version;

const GECKO_ID = 'ecostupino-news@arpeks.su';
const KEY_PATH = process.env.CRX_KEY_PATH ||
  path.join(os.homedir(), 'Keys', 'ecostupino-news-extension', 'private.pem');
const KEY_BASE64_FILE = path.join(path.dirname(KEY_PATH), 'key.base64.txt');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const destPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function readPublicKey() {
  if (fs.existsSync(KEY_BASE64_FILE)) {
    return fs.readFileSync(KEY_BASE64_FILE, 'utf8').trim();
  }
  return null;
}

function buildManifest(browser) {
  const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.base.json'), 'utf8'));
  manifest.version = version;

  const publicKey = readPublicKey();
  if (publicKey) {
    manifest.key = publicKey;
  }

  if (browser === 'chrome') {
    // Chrome MV3不认识 background.scripts (это MV2-ключ, Chrome ругается),
    // поэтому только service_worker. browser_specific_settings Chrome игнорирует —
    // он нужен лишь чтобы Firefox-линтер не требовал add-on ID.
    manifest.background = { service_worker: 'background.js' };
    manifest.browser_specific_settings = {
      gecko: {
        id: GECKO_ID,
        data_collection_permissions: { required: ['none'] }
      }
    };
  } else {
    // Классические скрипты грузятся по порядку в одном контексте (Firefox).
    manifest.background = {
      scripts: ['lib/browser-polyfill.min.js', 'background.js']
    };
    manifest.browser_specific_settings = {
      gecko: {
        id: GECKO_ID,
        strict_min_version: '115.0',
        data_collection_permissions: { required: ['none'] }
      }
    };
  }
  return manifest;
}

function assemble(browser) {
  const outDir = path.join(DIST, browser);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(buildManifest(browser), null, 2) + '\n'
  );
  fs.copyFileSync(path.join(SRC, 'background.js'), path.join(outDir, 'background.js'));
  copyDir(path.join(SRC, 'lib'), path.join(outDir, 'lib'));
  copyDir(path.join(SRC, 'popup'), path.join(outDir, 'popup'));
  copyDir(path.join(SRC, 'icons'), path.join(outDir, 'icons'));
  return outDir;
}

function zipDirectory(dir, zipPath) {
  execSync(`cd "${dir}" && zip -r -X "${zipPath}" .`, { stdio: 'inherit' });
}

async function signCrx(chromeDir, crxPath) {
  if (!fs.existsSync(KEY_PATH)) {
    console.warn(`ВНИМАНИЕ: ключ ${KEY_PATH} не найден — CRX не подписан, только zip.`);
    return false;
  }
  await crx3([chromeDir], { keyPath: KEY_PATH, crxPath });
  return true;
}

fs.mkdirSync(DIST, { recursive: true });

const chromeDir = assemble('chrome');
const firefoxDir = assemble('firefox');
console.log('Собрано: dist/chrome, dist/firefox');

const chromeZip = path.join(DIST, `ecostupino-news-chrome-v${version}.zip`);
zipDirectory(chromeDir, chromeZip);
console.log('Артефакт:', path.basename(chromeZip));

const firefoxxpi = path.join(DIST, `ecostupino-news-firefox-v${version}.xpi`);
zipDirectory(firefoxDir, firefoxxpi);
console.log('Артефакт:', path.basename(firefoxxpi));

const crxPath = path.join(DIST, `ecostupino-news-chrome-v${version}.crx`);
const signed = await signCrx(chromeDir, crxPath);
if (signed) console.log('Артефакт:', path.basename(crxPath));

console.log('Готово. Версия:', version);