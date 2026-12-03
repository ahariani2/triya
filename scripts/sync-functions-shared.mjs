import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const sourceDir = path.join(rootDir, 'shared');
const targetDir = path.join(rootDir, 'functions', 'shared');

rmSync(targetDir, { recursive: true, force: true });
mkdirSync(targetDir, { recursive: true });
cpSync(sourceDir, targetDir, { recursive: true });

// Ensure Node 20 treats functions/shared/*.js as ESM while functions/index.js stays CJS
writeFileSync(
  path.join(targetDir, 'package.json'),
  `${JSON.stringify({ private: true, type: 'module' }, null, 2)}\n`,
  'utf8'
);

console.log(`Synced ${sourceDir} -> ${targetDir}`);
