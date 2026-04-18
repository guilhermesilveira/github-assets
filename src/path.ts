import type { GitHubAssetLocation } from './types.js';

function trimSegment(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, '');
}

export function normalizeAssetPath(path: string): string {
  const normalized = String(path || '')
    .split('/')
    .map(trimSegment)
    .filter(Boolean)
    .join('/');
  if (!normalized) throw new Error('Asset path is required');
  return normalized;
}

export function joinAssetPath(...segments: string[]): string {
  return normalizeAssetPath(segments.join('/'));
}

export function normalizeAssetLocation(location: GitHubAssetLocation): Required<GitHubAssetLocation> {
  const owner = String(location.owner || '').trim();
  const repo = String(location.repo || '').trim();
  const path = normalizeAssetPath(location.path);
  const branch = String(location.branch || 'main').trim() || 'main';
  if (!owner) throw new Error('GitHub asset owner is required');
  if (!repo) throw new Error('GitHub asset repo is required');
  return { owner, repo, path, branch };
}
