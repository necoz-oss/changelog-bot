import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, test } from '@jest/globals';

// WHY: pnpm aliases `typescript` to the TypeScript 6 compiler API and
// `@typescript/native` to the TypeScript 7 `tsc` binary. ts-jest and
// typescript-eslint still refuse TypeScript 7, so both packages stay.
const require = createRequire(import.meta.url);

type PackageJson = {
  bin?: Record<string, string>;
  version: string;
  peerDependencies?: Record<string, string>;
};

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

describe('TypeScript and test toolchain contract', () => {
  test('keeps TypeScript 7 for tsc and TypeScript 6 for the compiler API', () => {
    const pkg = readJson('package.json');
    const devDependencies = pkg.devDependencies as Record<string, string>;

    expect(devDependencies['@typescript/native']).toMatch(
      /^npm:typescript@\^7/,
    );
    expect(devDependencies.typescript).toMatch(
      /^npm:@typescript\/typescript6@\^6/,
    );
    expect(devDependencies['ts-jest']).toBeDefined();
    expect(devDependencies['ts-node']).toBeDefined();
    expect(devDependencies['tsc-alias']).toBeDefined();
    expect(devDependencies.jest).toBeDefined();

    const typescript6 = require('typescript/package.json') as PackageJson;
    const typescript7 =
      require('@typescript/native/package.json') as PackageJson;
    expect(typescript6.version.startsWith('6.')).toBe(true);
    // The compatibility package ships tsc6 so it does not steal the tsc bin.
    expect(typescript6.bin).toEqual({ tsc6: './bin/tsc6' });
    expect(typescript7.version.startsWith('7.')).toBe(true);
    expect(typescript7.bin?.tsc).toBe('./bin/tsc');

    const tsJest = require('ts-jest/package.json') as PackageJson;
    const typescriptEslint =
      require('typescript-eslint/package.json') as PackageJson;
    expect(tsJest.peerDependencies?.typescript).toMatch(/<7/);
    expect(typescriptEslint.peerDependencies?.typescript).toMatch(/<6\.1/);
  });

  test('keeps Jest ESM, alias rewrite, schema generation, and publish checks', () => {
    const pkg = readJson('package.json');
    const scripts = pkg.scripts as Record<string, string>;

    expect(scripts.build).toBe(
      'tsc -p tsconfig.json && tsc-alias -p tsconfig.json',
    );
    expect(scripts.dev).toBe('ts-node-esm src/cli.ts');
    expect(scripts.test).toContain('jest');
    expect(scripts['test:coverage']).toContain('--coverage');
    expect(scripts['check:dist']).toBe('node scripts/check-dist-alias.mjs');
    expect(scripts['generate:schema']).toBe(
      'pnpm build && node scripts/generate-config-schema.mjs',
    );
    expect(scripts.prepack).toBe('pnpm build');
    expect(scripts.prepublishOnly).toBe('pnpm build && pnpm run check:dist');

    const jestConfig = readFileSync('jest.config.cjs', 'utf8');
    expect(jestConfig).toContain("preset: 'ts-jest/presets/default-esm'");
    expect(jestConfig).toContain('coverageThreshold');
    expect(jestConfig).toContain("'^@/(.*)$'");

    const tsconfig = readJson('tsconfig.json');
    const paths = (
      tsconfig.compilerOptions as { paths: Record<string, string[]> }
    ).paths;
    expect(paths['@/*']).toEqual(['./src/*']);
  });

  test('documents the compatibility blockers in the developer guide', () => {
    const developer = readFileSync('DEVELOPER.md', 'utf8');
    expect(developer).toContain('## TypeScript and test toolchain');
    expect(developer).toContain('ts-jest');
    expect(developer).toContain('typescript-eslint');
    expect(developer).toContain('tsc-alias');
  });

  test('runs lint, build, and dist alias checks on pull requests', () => {
    const workflow = readFileSync('.github/workflows/build.yaml', 'utf8');
    const lint = workflow.indexOf('mise run lint');
    const build = workflow.indexOf('mise run build');
    const checkDist = workflow.indexOf('pnpm run check:dist');

    expect(lint).toBeGreaterThan(-1);
    expect(build).toBeGreaterThan(lint);
    expect(checkDist).toBeGreaterThan(build);
  });
});
