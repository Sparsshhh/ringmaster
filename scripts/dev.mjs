#!/usr/bin/env node
// Development: compiles the main process, starts Vite (hot reload for the UI)
// and launches Electron pointed at the dev server.
import { spawn, execSync } from 'node:child_process';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execSync('npx tsc -p tsconfig.main.json', { cwd: root, stdio: 'inherit' });
const tscWatch = spawn('npx', ['tsc', '-p', 'tsconfig.main.json', '--watch', '--preserveWatchOutput'], { cwd: root, stdio: 'ignore' });
const server = await createServer({ configFile: path.join(root, 'vite.config.mts') });
await server.listen();
const url = `http://localhost:${server.config.server.port}`;
console.log(`UI dev server: ${url}`);
const electronBin = (await import('electron')).default;
const app = spawn(electronBin, ['.'], { cwd: root, stdio: 'inherit', env: { ...process.env, DON_DEV_URL: url } });
const stop = () => { tscWatch.kill(); server.close(); app.kill(); process.exit(0); };
app.on('exit', stop);
process.on('SIGINT', stop);
