import type { ReleaseSection } from '@/types/release.js';
import { gitHostsForApiBase } from '@/utils/git-remote.js';
import {
  getReleaseH2Heading,
  markLinesOutsideFencedCode,
} from '@/utils/release-markdown.js';

const COLLAPSE_WHITESPACE_RE = /\s+/g;
// WHY: Match only GitHub's auto-generated acknowledgement bullet shape so
// human-authored contributor prose is never rewritten or deleted.
const NEW_CONTRIBUTOR_LINE_RE =
  /^[-*]\s+@([A-Za-z0-9-]+(?:\[bot\])?)\s+made their first contribution in\s+(?:(https?:\/\/[^\s/]+)\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)|#(\d+))\s*$/i;
const GITHUB_WEB_HOST = 'github.com';
const GITHUB_SSH_HOST = 'ssh.github.com';
const BOT_ACCOUNT_TYPE = 'Bot';

/** Repository identity used to scope New Contributors PR URL checks. */
export type ContributorRepository = {
  /** Repository owner or organization. */
  owner: string;
  /** Repository name. */
  repo: string;
  /** Optional API base URL (used to accept GHES web hosts). */
  apiBase?: string;
};

/** Author account metadata obtained from GitHub pull request responses. */
export type ContributorPrMetadata = {
  /** GitHub login for the pull request author. */
  author?: string;
  /** GitHub account type (e.g. 'Bot', 'User', 'Organization'). */
  authorType?: string;
};

/** Parsed acknowledgement entry from a generated New Contributors section. */
export type ParsedNewContributorEntry = {
  /** GitHub username referenced on the bullet line (without leading '@'). */
  handle: string;
  /** Pull request number linked on the bullet line. */
  prNumber: number;
};

/** Result of filtering bot accounts from parsed release sections. */
export type FilterNewContributorsResult = {
  /** Sections with confirmed bot acknowledgements removed and empty sections dropped. */
  sections: ReleaseSection[] | undefined;
  /** Number of confirmed bot acknowledgement lines removed. */
  excludedCount: number;
  /** Number of candidate lines kept because metadata was unavailable or incomplete. */
  retainedMissingMetadataCount: number;
};

function normalizeSectionHeading(heading: string): string {
  return heading.trim().toLowerCase().replace(COLLAPSE_WHITESPACE_RE, ' ');
}

function getAllowedHosts(apiBase?: string): Set<string> {
  const hosts = new Set<string>([GITHUB_WEB_HOST]);
  if (!apiBase) return hosts;
  // WHY: Reuse gitHostsForApiBase so GHE.com `api.*` endpoints map to their web
  // host (e.g. `api.acme.ghe.com` -> `acme.ghe.com`), while excluding the
  // SSH-only GitHub host that never serves web PR links.
  for (const host of gitHostsForApiBase(apiBase)) {
    if (host !== GITHUB_SSH_HOST) hosts.add(host);
  }
  return hosts;
}

/**
 * Check whether a heading matches GitHub's generated New Contributors section.
 * WHY: Exact normalized match prevents touching human-authored sections such as
 * "Welcome, New Contributors!" or "Thank You, Contributors!".
 * @param heading Raw section heading text.
 * @returns True only for the exact New Contributors heading.
 */
export function isNewContributorsHeading(heading: string): boolean {
  return normalizeSectionHeading(heading) === 'new contributors';
}

/**
 * Parse a single GitHub-generated New Contributors bullet scoped to the current repository.
 * @param line Raw Markdown line from a New Contributors section.
 * @param repository Target repository identity and optional GHES API base.
 * @returns Parsed handle and PR number, or undefined when the line does not match.
 */
export function parseNewContributorLine(
  line: string,
  repository: ContributorRepository,
): ParsedNewContributorEntry | undefined {
  const match = line.trim().match(NEW_CONTRIBUTOR_LINE_RE);
  if (!match) return undefined;

  const handle = match[1];
  const origin = match[2];
  const urlOwner = match[3];
  const urlRepo = match[4];
  const urlPrNumber = match[5];
  const shortPrNumber = match[6];

  if (shortPrNumber) {
    return { handle, prNumber: Number(shortPrNumber) };
  }

  if (!origin || !urlOwner || !urlRepo || !urlPrNumber) return undefined;

  let hostname: string;
  try {
    hostname = new URL(origin).hostname.toLowerCase();
  } catch {
    return undefined;
  }

  const allowedHosts = getAllowedHosts(repository.apiBase);
  if (!allowedHosts.has(hostname)) return undefined;
  if (
    urlOwner.toLowerCase() !== repository.owner.toLowerCase() ||
    urlRepo.toLowerCase() !== repository.repo.toLowerCase()
  ) {
    return undefined;
  }

  return { handle, prNumber: Number(urlPrNumber) };
}

/**
 * Collect unique pull request numbers referenced by exact New Contributors sections.
 * @param sections Parsed additional release sections.
 * @param repository Target repository identity and optional GHES API base.
 * @returns Deduplicated pull request numbers in appearance order.
 */
export function collectNewContributorPrNumbers(
  sections: readonly ReleaseSection[] | undefined,
  repository: ContributorRepository,
): number[] {
  if (!sections?.length) return [];
  const prNumbers = new Set<number>();

  for (const section of sections) {
    if (!isNewContributorsHeading(section.heading)) continue;
    const lines = section.body.split(/\r?\n/);
    const outsideFence = markLinesOutsideFencedCode(lines);
    for (let index = 0; index < lines.length; index += 1) {
      if (!outsideFence[index]) continue;
      const entry = parseNewContributorLine(lines[index] ?? '', repository);
      if (entry) prNumbers.add(entry.prNumber);
    }
  }

  return [...prNumbers];
}

function classifyContributorLine(
  line: string,
  repository: ContributorRepository,
  metadataByPr: ReadonlyMap<number, ContributorPrMetadata>,
): 'keep' | 'exclude' | 'missing-metadata' {
  const entry = parseNewContributorLine(line, repository);
  if (!entry) return 'keep';

  const metadata = metadataByPr.get(entry.prNumber);
  if (!metadata?.author || !metadata.authorType) {
    return 'missing-metadata';
  }

  // WHY: Require both matching PR login and GitHub's account type metadata so
  // we never infer bot status from usernames alone.
  if (
    metadata.author.toLowerCase() === entry.handle.toLowerCase() &&
    metadata.authorType === BOT_ACCOUNT_TYPE
  ) {
    return 'exclude';
  }

  return 'keep';
}

/**
 * Filter confirmed GitHub bot acknowledgements from exact New Contributors sections.
 * @param sections Parsed additional release sections.
 * @param repository Target repository identity and optional GHES API base.
 * @param metadataByPr Author login and account type keyed by pull request number.
 * @returns Filtered sections (dropping sections emptied by filtering) and counts.
 */
export function filterNewContributorsSections(
  sections: readonly ReleaseSection[] | undefined,
  repository: ContributorRepository,
  metadataByPr: ReadonlyMap<number, ContributorPrMetadata>,
): FilterNewContributorsResult {
  if (!sections?.length) {
    return {
      sections: undefined,
      excludedCount: 0,
      retainedMissingMetadataCount: 0,
    };
  }

  let excludedCount = 0;
  let retainedMissingMetadataCount = 0;
  const filteredSections: ReleaseSection[] = [];

  for (const section of sections) {
    if (!isNewContributorsHeading(section.heading)) {
      filteredSections.push(section);
      continue;
    }

    const lines = section.body.split(/\r?\n/);
    const outsideFence = markLinesOutsideFencedCode(lines);
    const keptLines: string[] = [];

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? '';
      if (!outsideFence[index]) {
        keptLines.push(line);
        continue;
      }

      const decision = classifyContributorLine(line, repository, metadataByPr);
      if (decision === 'exclude') {
        excludedCount += 1;
        continue;
      }
      if (decision === 'missing-metadata') {
        retainedMissingMetadataCount += 1;
      }
      keptLines.push(line);
    }

    const nextBody = keptLines.join('\n').trim();
    if (!nextBody) continue;
    filteredSections.push({ ...section, body: nextBody });
  }

  return {
    sections: filteredSections.length ? filteredSections : undefined,
    excludedCount,
    retainedMissingMetadataCount,
  };
}

/**
 * Remove confirmed bot acknowledgement lines from raw release notes Markdown.
 * WHY: Keeps the release body supplied to editorial LLM prompts consistent with
 * filtered draft sections while leaving surrounding prose byte-for-byte intact.
 * @param body Original release notes Markdown.
 * @param repository Target repository identity and optional GHES API base.
 * @param metadataByPr Author login and account type keyed by pull request number.
 * @returns Release notes Markdown with confirmed bot acknowledgement lines removed.
 */
export function removeExcludedNewContributorLines(
  body: string,
  repository: ContributorRepository,
  metadataByPr: ReadonlyMap<number, ContributorPrMetadata>,
): string {
  if (!body || metadataByPr.size === 0) return body;

  const chunks = body.split(/(\r\n|\n|\r)/);
  const lines = chunks.filter((_, chunkIndex) => chunkIndex % 2 === 0);
  const outsideFence = markLinesOutsideFencedCode(lines);
  let inNewContributors = false;
  let changed = false;

  const filteredChunks: string[] = [];
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex] ?? '';
    if (outsideFence[lineIndex]) {
      const heading = getReleaseH2Heading(line);
      if (heading) {
        inNewContributors = isNewContributorsHeading(heading);
      } else if (
        inNewContributors &&
        classifyContributorLine(line, repository, metadataByPr) === 'exclude'
      ) {
        changed = true;
        continue;
      }
    }

    filteredChunks.push(chunks[lineIndex * 2] ?? '');
    const lineEnding = chunks[lineIndex * 2 + 1];
    if (lineEnding) filteredChunks.push(lineEnding);
  }

  return changed ? filteredChunks.join('') : body;
}
