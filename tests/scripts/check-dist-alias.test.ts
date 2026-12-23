import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from '@jest/globals';

const CHECK_SCRIPT_PATH = resolve(
  process.cwd(),
  'scripts/check-dist-alias.mjs',
);

function runCheckDistAlias(cwd: string): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CHECK_SCRIPT_PATH], {
    cwd,
    encoding: 'utf8',
  });
}

describe('check-dist-alias script', () => {
  const tempDirectories: string[] = [];

  function createTempWorkspace(distFiles?: Record<string, string>): string {
    const workspaceDir = mkdtempSync(join(tmpdir(), 'changelog-dist-alias-'));
    tempDirectories.push(workspaceDir);

    if (distFiles) {
      const distDir = join(workspaceDir, 'dist');
      mkdirSync(distDir, { recursive: true });
      for (const [relativePath, content] of Object.entries(distFiles)) {
        const filePath = join(distDir, relativePath);
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, content, 'utf8');
      }
    }

    return workspaceDir;
  }

  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test('passes for an empty dist directory', () => {
    const workspaceDir = createTempWorkspace({});
    const result = runCheckDistAlias(workspaceDir);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
  });

  test('passes for valid relative imports across nested js, mjs, and cjs files', () => {
    const workspaceDir = createTempWorkspace({
      'cli.js': "import { run } from './index.js';\nexport { run };\n",
      'nested/feature/index.mjs':
        "export const load = () => import('../shared/helper.mjs');\n",
      'nested/legacy/wrapper.cjs':
        "const env = require('../shared/env.cjs');\nmodule.exports = env;\n",
    });
    const result = runCheckDistAlias(workspaceDir);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
  });

  test('ignores non-JavaScript files even when they mention path aliases', () => {
    const workspaceDir = createTempWorkspace({
      'index.js': 'export const ok = true;\n',
      'types/index.d.ts': "import type { Config } from '@/types/config';\n",
      'notes.txt': "const sample = require('@/utils/env');\n",
      'nested/index.js.map': '{"sources":["@/index.ts"]}',
      'nested/README.md': "import('@/lib/example')\n",
    });
    const result = runCheckDistAlias(workspaceDir);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
  });

  test.each([
    {
      label: 'static ESM import',
      file: 'cli.js',
      content: "import { readConfig } from '@/lib/config.js';\nreadConfig();\n",
      patternName: 'esm-import',
      expectedSnippet: '@/lib/config.js',
    },
    {
      label: 'ESM re-export in nested directory',
      file: 'nested/deep/index.mjs',
      content: 'export { format } from "@/utils/format.js";\n',
      patternName: 'esm-import',
      expectedSnippet: '@/utils/format.js',
    },
    {
      label: 'dynamic import',
      file: 'nested/loader.js',
      content: "export const open = () => import( '@/providers/openai.js' );\n",
      patternName: 'dynamic-import',
      expectedSnippet: '@/providers/openai.js',
    },
    {
      label: 'CommonJS require',
      file: 'nested/legacy.cjs',
      content:
        "const env = require('@/utils/env.cjs');\nmodule.exports = env;\n",
      patternName: 'cjs-require',
      expectedSnippet: '@/utils/env.cjs',
    },
  ])(
    'fails on unresolved $label',
    ({ file, content, patternName, expectedSnippet }) => {
      const workspaceDir = createTempWorkspace({ [file]: content });
      const result = runCheckDistAlias(workspaceDir);
      const expectedPath = join(workspaceDir, 'dist', file);

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'Unresolved path alias(es) detected in dist/:',
      );
      expect(result.stderr).toContain(`- ${expectedPath} [${patternName}] @`);
      expect(result.stderr).toContain(expectedSnippet);
      expect(result.stderr).toContain('pnpm build');
    },
  );

  test('reports unresolved aliases across multiple nested files together', () => {
    const workspaceDir = createTempWorkspace({
      'esm/entry.js': "import { a } from '@/lib/a.js';\nvoid a;\n",
      'dyn/entry.mjs': "export const load = () => import('@/lib/b.mjs');\n",
      'cjs/entry.cjs': "module.exports = require('@/lib/c.cjs');\n",
      'clean/ok.js': 'export const value = 1;\n',
    });
    const result = runCheckDistAlias(workspaceDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      `- ${join(workspaceDir, 'dist', 'esm/entry.js')} [esm-import] @`,
    );
    expect(result.stderr).toContain(
      `- ${join(workspaceDir, 'dist', 'dyn/entry.mjs')} [dynamic-import] @`,
    );
    expect(result.stderr).toContain(
      `- ${join(workspaceDir, 'dist', 'cjs/entry.cjs')} [cjs-require] @`,
    );
    expect(result.stderr).not.toContain('clean');
  });

  test('fails with a diagnostic when dist directory does not exist', () => {
    const workspaceDir = createTempWorkspace();
    const result = runCheckDistAlias(workspaceDir);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('check-dist-alias: failed to scan dist:');
    expect(result.stderr).toContain(join(workspaceDir, 'dist'));
  });
});
