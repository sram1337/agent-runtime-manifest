#!/usr/bin/env node
// Local, read-only CLI for two explicit paths.
import { open } from 'node:fs/promises';
import { checkRuntime } from './check-runtime.mjs';
import { parseManifest, MAX_MANIFEST_BYTES } from './parse-manifest.mjs';

async function read(path) {
  let file;
  try {
    file = await open(path, 'r');
    const info = await file.stat();
    if (!info.isFile() || info.size > MAX_MANIFEST_BYTES) return null;
    const bytes = Buffer.alloc(MAX_MANIFEST_BYTES + 1);
    let size = 0;
    while (size < bytes.length) {
      const { bytesRead } = await file.read(bytes, size, bytes.length - size, size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    return parseManifest(bytes.subarray(0, size));
  } catch (error) {
    return error.code === 'ENOENT' ? undefined : null;
  } finally {
    if (file) await file.close();
  }
}

const args = process.argv.slice(2);
if (args.length !== 2) {
  console.error('Usage: node cli.mjs <runtime.yaml> <capabilities.yaml>');
  process.exitCode = 2;
} else {
  const agent = await read(args[0]);
  const host = agent === undefined ? undefined : await read(args[1]);
  console.log(JSON.stringify(checkRuntime(agent, host), null, 2));
}
