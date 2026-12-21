import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from '@jest/globals';
import { parseCliArgs } from '@/lib/cli-args.js';
import type { CliOptions } from '@/schema/cli.js';
import {
  PUBLIC_OPTIONS,
  enumCases,
  precedenceCases,
} from '../fixtures/public-contract/contract-data.js';

describe('public contract data', () => {
  test('every row that skips a surface or aliases a flag names its exception', () => {
    const unexplained = PUBLIC_OPTIONS.filter(
      (option) =>
        (!option.cliFlag ||
          !option.actionInput ||
          !option.workflowInput ||
          !option.configKey ||
          option.kind === 'negated-boolean' ||
          option.kind === 'action-only') &&
        !option.exception,
    ).map((option) => option.purpose);

    expect(unexplained).toEqual([]);
  });

  test('CLI defaults match the documented defaults', async () => {
    // Given
    const cwd = mkdtempSync(join(tmpdir(), 'changelog-contract-defaults-'));
    try {
      // When
      const options = await parseCliArgs(['node', 'cli'], { cwd });
      const problems = PUBLIC_OPTIONS.flatMap((option) => {
        if (!option.cliFlag || !option.configKey) return [];
        const actual = options[option.configKey];
        return actual === option.defaultValue
          ? []
          : [
              `CLI: ${option.cliFlag}: default ${JSON.stringify(actual)}, expected ${JSON.stringify(option.defaultValue)}`,
            ];
      });

      // Then
      expect(problems).toEqual([]);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  test('CLI --config loads the named file instead of changelog-bot.config.json', async () => {
    // Given
    const cwd = mkdtempSync(join(tmpdir(), 'changelog-contract-config-'));
    try {
      writeFileSync(
        join(cwd, 'changelog-bot.config.json'),
        JSON.stringify({ language: 'de', whyLabel: 'Default file' }),
      );
      writeFileSync(
        join(cwd, 'named config.json'),
        JSON.stringify({ language: 'nl' }),
      );

      // When
      const options = await parseCliArgs(
        ['node', 'cli', '--config', 'named config.json'],
        { cwd },
      );

      // Then
      expect(options.language).toBe('nl');
      expect(options.whyLabel).toBe('Why');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  test.each(enumCases())(
    'CLI flag and config file accept %s',
    async (_label, configKey, cliFlag, value) => {
      // Given
      const cwd = mkdtempSync(join(tmpdir(), 'changelog-contract-enum-'));
      try {
        // When
        const fromFlag = await parseCliArgs(['node', 'cli', cliFlag, value], {
          cwd,
        });
        writeFileSync(
          join(cwd, 'changelog-bot.config.json'),
          JSON.stringify({ [configKey]: value }),
        );
        const fromConfig = await parseCliArgs(['node', 'cli'], { cwd });

        // Then
        expect(fromFlag[configKey]).toBe(value);
        expect(fromConfig[configKey]).toBe(value);
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
  );

  test.each(
    PUBLIC_OPTIONS.flatMap((option): Array<[string, keyof CliOptions]> =>
      option.kind === 'enum' && option.cliFlag && option.configKey
        ? [[option.cliFlag, option.configKey]]
        : [],
    ),
  )(
    'CLI flag and config file reject a %s value outside the contract',
    async (cliFlag, configKey) => {
      // Given
      const cwd = mkdtempSync(join(tmpdir(), 'changelog-contract-enum-'));
      const outside = 'outside-the-contract';
      try {
        // When
        const fromFlag = parseCliArgs(['node', 'cli', cliFlag, outside], {
          cwd,
        });

        // Then
        await expect(fromFlag).rejects.toThrow(cliFlag.slice('--'.length));

        // When
        writeFileSync(
          join(cwd, 'changelog-bot.config.json'),
          JSON.stringify({ [configKey]: outside }),
        );
        const fromConfig = parseCliArgs(['node', 'cli'], { cwd });

        // Then
        await expect(fromConfig).rejects.toThrow(configKey);
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
  );

  test.each(precedenceCases())(
    'CLI %s',
    async (_label, configKey, configValue, argv, expected) => {
      // Given
      const cwd = mkdtempSync(join(tmpdir(), 'changelog-contract-precedence-'));
      try {
        writeFileSync(
          join(cwd, 'changelog-bot.config.json'),
          JSON.stringify({ [configKey]: configValue }),
        );

        // When
        const options = await parseCliArgs(['node', 'cli', ...argv], { cwd });

        // Then
        expect(options[configKey]).toBe(expected);
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
  );
});
