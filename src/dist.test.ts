/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(packageRoot, 'dist');

function collectJsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(full));
    } else if (entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

describe('built dist bundle verification', () => {
  it('emits index, react, and tanstack-start entry points with zero static hls.js import', () => {
    const entries = ['index.js', 'index.d.ts', 'react.js', 'react.d.ts', 'tanstack-start.js', 'tanstack-start.d.ts'];
    for (const file of entries) {
      expect(existsSync(resolve(distDir, file))).toBe(true);
    }

    for (const jsFile of ['index.js', 'react.js', 'tanstack-start.js']) {
      const code = readFileSync(resolve(distDir, jsFile), 'utf8');
      expect(code).not.toMatch(/from\s*["']hls\.js["']/u);
      expect(code).not.toMatch(/require\(["']hls\.js["']\)/u);
    }

    const allJs = collectJsFiles(distDir)
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    expect(allJs).toContain('import("hls.js")');
  });
});
