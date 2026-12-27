import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = dirname(fileURLToPath(import.meta.url));
const shared = resolve(desktop, 'shared');
const root = resolve(desktop, '../..');
await rm(shared, { recursive: true, force: true });
await mkdir(shared, { recursive: true });
await cp(resolve(root, 'packages/core'), resolve(shared, 'core'), { recursive: true });
await cp(resolve(root, 'apps/web'), resolve(shared, 'web'), {
  recursive: true,
  filter: source => !/(?:^|[\\/])(?:node_modules|dist|\.cache)(?:[\\/]|$)/.test(source)
});
await cp(resolve(root, 'LICENSE'), resolve(shared, 'LICENSE'));
console.log('Staged local core, web puppy assets and license.');
