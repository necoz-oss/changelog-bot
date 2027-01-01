import { GITHUB_METADATA_CONCURRENCY } from '@/constants/github.js';
import { fetchPRInfo } from '@/lib/github.js';
import type { PullRef } from '@/types/github.js';
import type { ReleaseSection } from '@/types/release.js';
import { mapConcurrent } from '@/utils/concurrency.js';
import {
  collectNewContributorPrNumbers,
  filterNewContributorsSections,
  type ContributorPrMetadata,
  type ContributorRepository,
} from '@/utils/contributor-filter.js';

/** Parameters for resolving bot metadata and filtering New Contributors sections. */
export type ResolveNewContributorsFilterParams = {
  /** Parsed additional release sections. */
  sections: readonly ReleaseSection[] | undefined;
  /** Pull request references already resolved by commit SHA. */
  pullRequestsBySha?: Readonly<Record<string, readonly PullRef[]>>;
  /** Repository owner or organization. */
  owner: string;
  /** Repository name. */
  repo: string;
  /** Optional GitHub authentication token. */
  token?: string;
  /** GitHub or GHES REST API base URL. */
  githubApiBase: string;
  /** Optional override for PR metadata lookup (used in tests). */
  fetchPRInfoFn?: typeof fetchPRInfo;
};

/** Result of resolving account metadata and filtering New Contributors sections. */
export type ResolveNewContributorsFilterResult = {
  /** Filtered sections (with empty New Contributors sections removed). */
  sections: ReleaseSection[] | undefined;
  /** Resolved author login and account type keyed by PR number. */
  metadataByPr: Map<number, ContributorPrMetadata>;
  /** Number of confirmed bot acknowledgement lines removed. */
  excludedCount: number;
  /** Number of candidate lines kept due to missing metadata. */
  retainedMissingMetadataCount: number;
  /** Diagnostic messages suitable for fallbackReasons logging. */
  diagnostics: string[];
};

function seedMetadataFromPullRequests(
  prNumbers: readonly number[],
  pullRequestsBySha: Readonly<Record<string, readonly PullRef[]>> | undefined,
): Map<number, ContributorPrMetadata> {
  const metadataByPr = new Map<number, ContributorPrMetadata>();
  if (!pullRequestsBySha || prNumbers.length === 0) return metadataByPr;

  const targetPrs = new Set(prNumbers);
  for (const pullRequests of Object.values(pullRequestsBySha)) {
    for (const pullRequest of pullRequests) {
      if (!targetPrs.has(pullRequest.number)) continue;
      if (pullRequest.author && pullRequest.authorType) {
        metadataByPr.set(pullRequest.number, {
          author: pullRequest.author,
          authorType: pullRequest.authorType,
        });
      }
    }
  }
  return metadataByPr;
}

/**
 * Resolve GitHub account metadata and exclude confirmed bot accounts from New Contributors.
 * WHY: Reuses already-fetched commit-to-PR metadata before making bounded
 * `fetchPRInfo` requests, and keeps ambiguous lines intact when metadata fails.
 * @param params Sections, cached PR metadata, repository context, and optional fetcher.
 * @returns Filtered sections, metadata map, counts, and diagnostic messages.
 */
export async function resolveNewContributorsFilter(
  params: ResolveNewContributorsFilterParams,
): Promise<ResolveNewContributorsFilterResult> {
  const repository: ContributorRepository = {
    owner: params.owner,
    repo: params.repo,
    apiBase: params.githubApiBase,
  };
  const prNumbers = collectNewContributorPrNumbers(params.sections, repository);
  const metadataByPr = seedMetadataFromPullRequests(
    prNumbers,
    params.pullRequestsBySha,
  );
  const missingPrNumbers = prNumbers.filter(
    (prNumber) => !metadataByPr.has(prNumber),
  );

  if (missingPrNumbers.length > 0) {
    const fetchInfo = params.fetchPRInfoFn ?? fetchPRInfo;
    const lookups = await mapConcurrent(
      missingPrNumbers,
      GITHUB_METADATA_CONCURRENCY,
      async (prNumber) => {
        try {
          const result = await fetchInfo(
            params.owner,
            params.repo,
            prNumber,
            params.token,
            params.githubApiBase,
          );
          return [prNumber, result] as const;
        } catch {
          return [prNumber, undefined] as const;
        }
      },
    );

    for (const [prNumber, result] of lookups) {
      if (
        result?.status === 'success' &&
        result.data.author &&
        result.data.authorType
      ) {
        metadataByPr.set(prNumber, {
          author: result.data.author,
          authorType: result.data.authorType,
        });
      }
    }
  }

  const filtered = filterNewContributorsSections(
    params.sections,
    repository,
    metadataByPr,
  );
  const diagnostics: string[] = [];
  if (filtered.excludedCount > 0) {
    diagnostics.push(
      `Excluded ${filtered.excludedCount} bot ${filtered.excludedCount === 1 ? 'account' : 'accounts'} from New Contributors`,
    );
  }
  if (filtered.retainedMissingMetadataCount > 0) {
    diagnostics.push(
      `Retained ${filtered.retainedMissingMetadataCount} New Contributors ${filtered.retainedMissingMetadataCount === 1 ? 'entry' : 'entries'} due to unavailable account metadata`,
    );
  }

  return {
    sections: filtered.sections,
    metadataByPr,
    excludedCount: filtered.excludedCount,
    retainedMissingMetadataCount: filtered.retainedMissingMetadataCount,
    diagnostics,
  };
}
