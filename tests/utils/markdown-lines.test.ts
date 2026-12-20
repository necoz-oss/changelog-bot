import { describe, expect, test } from '@jest/globals';
import {
  splitTrailingReferences,
  trimBlankEdges,
} from '@/utils/markdown-lines.js';

describe('trimBlankEdges', () => {
  test('returns an empty array for empty input', () => {
    expect(trimBlankEdges([])).toEqual([]);
  });

  test('removes whitespace-only input', () => {
    expect(trimBlankEdges(['', '   ', '\t'])).toEqual([]);
  });

  test('removes leading and trailing blanks while keeping internal blanks', () => {
    const lines = ['', '  ', '- First item', '', '- Second item', '   '];

    expect(trimBlankEdges(lines)).toEqual([
      '- First item',
      '',
      '- Second item',
    ]);
  });
});

describe('splitTrailingReferences', () => {
  test('returns empty arrays for empty input', () => {
    expect(splitTrailingReferences([])).toEqual({
      body: [],
      references: [],
    });
  });

  test('treats whitespace-only input as trailing references', () => {
    expect(splitTrailingReferences(['', '  ', '\t'])).toEqual({
      body: [],
      references: ['', '  ', '\t'],
    });
  });

  test('splits trailing reference definitions and surrounding blank lines', () => {
    const lines = [
      '- Added feature',
      '',
      '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
      '[v0.9.0]: https://example.com/releases/tag/v0.9.0',
      '',
    ];

    expect(splitTrailingReferences(lines)).toEqual({
      body: ['- Added feature'],
      references: [
        '',
        '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
        '[v0.9.0]: https://example.com/releases/tag/v0.9.0',
        '',
      ],
    });
  });

  test('splits trailing Full Changelog lines', () => {
    const lines = [
      '- Fixed bug',
      '',
      '**Full Changelog**: https://example.com/compare/v1.0.0...v1.1.0',
    ];

    expect(splitTrailingReferences(lines)).toEqual({
      body: ['- Fixed bug'],
      references: [
        '',
        '**Full Changelog**: https://example.com/compare/v1.0.0...v1.1.0',
      ],
    });
  });

  test('keeps reference-like lines inside a fence in the body', () => {
    const lines = [
      '- Added feature',
      '```md',
      '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
      '**Full Changelog**: https://example.com/compare/v0.9.0...v1.0.0',
      '```',
      '',
      '[v1.1.0]: https://example.com/compare/v1.0.0...v1.1.0',
    ];

    expect(splitTrailingReferences(lines)).toEqual({
      body: [
        '- Added feature',
        '```md',
        '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
        '**Full Changelog**: https://example.com/compare/v0.9.0...v1.0.0',
        '```',
      ],
      references: ['', '[v1.1.0]: https://example.com/compare/v1.0.0...v1.1.0'],
    });
  });

  test('keeps non-trailing reference-like lines in the body', () => {
    const lines = [
      '- Added feature',
      '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
      '**Full Changelog**: https://example.com/compare/v0.9.0...v1.0.0',
      '- Fixed bug',
    ];

    expect(splitTrailingReferences(lines)).toEqual({
      body: lines,
      references: [],
    });
  });

  test('keeps a section ending in a closed fence entirely in the body', () => {
    const lines = [
      '- Added feature',
      '```md',
      '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
      '```',
    ];

    expect(splitTrailingReferences(lines)).toEqual({
      body: lines,
      references: [],
    });
  });

  test('keeps a reference-like line inside an unterminated fence in the body', () => {
    const lines = [
      '- Added feature',
      '```md',
      '[v1.0.0]: https://example.com/compare/v0.9.0...v1.0.0',
    ];

    expect(splitTrailingReferences(lines)).toEqual({
      body: lines,
      references: [],
    });
  });
});
