import { Buffer } from 'node:buffer';
import { sha256Hex } from './hash.js';
import { normalizeAssetLocation } from './path.js';
import { textToUtf8Bytes } from './gzip.js';
import type { GitHubAssetFetchResult, GitHubAssetLocation, GitHubAssetStat, GitHubAssetsClient, GitHubAssetsClientOptions, GitHubAssetUploadInput, GitHubAssetUploadResult } from './types.js';

interface GitHubContentsStatResponse {
  type?: string;
  sha?: string;
  size?: number;
  html_url?: string;
  download_url?: string;
}

interface GitHubPutResponse {
  content?: {
    sha?: string;
  };
  commit?: {
    sha?: string;
  };
}

function buildContentsUrl(apiBaseUrl: string, location: Required<GitHubAssetLocation>): string {
  const url = new URL(`${apiBaseUrl.replace(/\/$/, '')}/repos/${encodeURIComponent(location.owner)}/${encodeURIComponent(location.repo)}/contents/${location.path}`);
  url.searchParams.set('ref', location.branch);
  return url.toString();
}

function assertResponseOk(response: Response, action: string): void {
  if (response.ok) return;
  throw new Error(`${action} failed: ${response.status} ${response.statusText}`);
}

export function createGitHubAssetsClient(options: GitHubAssetsClientOptions): GitHubAssetsClient {
  const token = String(options.token || '').trim();
  if (!token) throw new Error('GitHub token is required');
  const apiBaseUrl = String(options.apiBaseUrl || 'https://api.github.com').trim() || 'https://api.github.com';
  const fetchFn = options.fetchFn ?? fetch;

  async function stat(location: GitHubAssetLocation): Promise<GitHubAssetStat | null> {
    const normalized = normalizeAssetLocation(location);
    const response = await fetchFn(buildContentsUrl(apiBaseUrl, normalized), {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28'
      }
    });
    if (response.status === 404) return null;
    assertResponseOk(response, 'GitHub asset stat');
    const body = await response.json() as GitHubContentsStatResponse;
    return {
      exists: body.type === 'file',
      owner: normalized.owner,
      repo: normalized.repo,
      branch: normalized.branch,
      path: normalized.path,
      sha: body.sha,
      sizeBytes: body.size,
      htmlUrl: body.html_url,
      downloadUrl: body.download_url
    };
  }

  async function getBytes(location: GitHubAssetLocation): Promise<GitHubAssetFetchResult> {
    const normalized = normalizeAssetLocation(location);
    const response = await fetchFn(buildContentsUrl(apiBaseUrl, normalized), {
      headers: {
        Accept: 'application/vnd.github.raw',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28'
      }
    });
    assertResponseOk(response, 'GitHub asset fetch');
    const bytes = new Uint8Array(await response.arrayBuffer());
    return {
      owner: normalized.owner,
      repo: normalized.repo,
      branch: normalized.branch,
      path: normalized.path,
      bytes
    };
  }

  async function getText(location: GitHubAssetLocation): Promise<string> {
    const result = await getBytes(location);
    return new TextDecoder().decode(result.bytes);
  }

  async function putBytes(input: GitHubAssetUploadInput): Promise<GitHubAssetUploadResult> {
    const normalized = normalizeAssetLocation(input.location);
    const bytes = input.bytes;
    const message = String(input.message || '').trim();
    if (!message) throw new Error('Commit message is required');

    const response = await fetchFn(buildContentsUrl(apiBaseUrl, normalized), {
      method: 'PUT',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      body: JSON.stringify({
        message,
        content: Buffer.from(bytes).toString('base64'),
        branch: normalized.branch,
        ...(input.sha ? { sha: String(input.sha).trim() } : {})
      })
    });
    assertResponseOk(response, 'GitHub asset upload');
    const body = await response.json() as GitHubPutResponse;
    const sha = String(body.content?.sha || '').trim();
    if (!sha) throw new Error('GitHub asset upload response did not include a file sha');

    return {
      owner: normalized.owner,
      repo: normalized.repo,
      branch: normalized.branch,
      path: normalized.path,
      sha,
      commitSha: String(body.commit?.sha || '').trim() || undefined,
      contentBytes: bytes.byteLength,
      contentSha256: sha256Hex(bytes),
      contentEncoding: input.contentEncoding || 'identity',
      uploadedAt: new Date().toISOString()
    };
  }

  async function putText(input: Omit<GitHubAssetUploadInput, 'bytes'> & { text: string }): Promise<GitHubAssetUploadResult> {
    return putBytes({
      ...input,
      bytes: textToUtf8Bytes(input.text)
    });
  }

  return {
    stat,
    getBytes,
    getText,
    putBytes,
    putText
  };
}
