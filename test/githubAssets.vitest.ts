import { describe, expect, it, vi } from 'vitest';
import { createGitHubAssetsClient, gzipText, joinAssetPath, normalizeAssetPath, sha256Hex, shouldCompress, textToUtf8Bytes } from '../src/index.js';

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

describe('path helpers', () => {
  it('normalizes and joins asset paths', () => {
    expect(joinAssetPath('/experiment-logs/', '/OBJ-01/', 'exp001/', '/run-1/agent.log.gz/')).toBe('experiment-logs/OBJ-01/exp001/run-1/agent.log.gz');
    expect(normalizeAssetPath('///a//b///c//')).toBe('a/b/c');
  });

  it('rejects empty normalized paths', () => {
    expect(() => normalizeAssetPath('///')).toThrow('Asset path is required');
  });
});

describe('compression helpers', () => {
  it('compresses text and computes sha256', () => {
    const plain = textToUtf8Bytes('hello world');
    const compressed = gzipText('hello world');

    expect(compressed.byteLength).toBeGreaterThan(plain.byteLength);
    expect(sha256Hex(plain)).toMatch(/^[a-f0-9]{64}$/);
    expect(shouldCompress(11, 10)).toBe(true);
    expect(shouldCompress(11, 11)).toBe(false);
  });
});

describe('GitHub assets client', () => {
  it('returns null when stat gets 404', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response(null, { status: 404 })));
    const client = createGitHubAssetsClient({ token: 'token-123', fetchFn });

    await expect(client.stat({ owner: 'alice', repo: 'repo', path: 'logs/run.log.gz' })).resolves.toBeNull();
  });

  it('fetches raw bytes with the GitHub raw accept header', async () => {
    const fetchFn = vi.fn((_url: string, init?: RequestInit) => Promise.resolve((() => {
      expect(init?.headers).toMatchObject({
        Accept: 'application/vnd.github.raw'
      });
      return new Response('payload');
    })()));
    const client = createGitHubAssetsClient({ token: 'token-123', fetchFn });

    const result = await client.getBytes({ owner: 'alice', repo: 'repo', path: 'logs/run.log.gz', branch: 'main' });

    expect(new TextDecoder().decode(result.bytes)).toBe('payload');
  });

  it('uploads base64 content and returns normalized metadata', async () => {
    const fetchFn = vi.fn((_url: string, init?: RequestInit) => Promise.resolve((() => {
      const requestBody = typeof init?.body === 'string' ? init.body : '{}';
      const body = JSON.parse(requestBody) as { content?: string; message?: string; branch?: string };
      expect(body.message).toBe('archive log');
      expect(body.branch).toBe('main');
      expect(Buffer.from(String(body.content), 'base64').toString('utf8')).toBe('hello');
      return createJsonResponse({
        content: { sha: 'blob-sha-1' },
        commit: { sha: 'commit-sha-1' }
      });
    })()));
    const client = createGitHubAssetsClient({ token: 'token-123', fetchFn });

    const result = await client.putText({
      location: { owner: 'alice', repo: 'repo', path: 'experiment-logs/OBJ-01/exp001/run-1/agent.log.gz' },
      text: 'hello',
      message: 'archive log',
      contentEncoding: 'gzip'
    });

    expect(result).toMatchObject({
      owner: 'alice',
      repo: 'repo',
      branch: 'main',
      path: 'experiment-logs/OBJ-01/exp001/run-1/agent.log.gz',
      sha: 'blob-sha-1',
      commitSha: 'commit-sha-1',
      contentBytes: 5,
      contentEncoding: 'gzip'
    });
    expect(result.contentSha256).toBe(sha256Hex(textToUtf8Bytes('hello')));
  });

  it('reads stat metadata for existing assets', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(createJsonResponse({
      type: 'file',
      sha: 'blob-sha-2',
      size: 42,
      html_url: 'https://github.com/alice/repo/blob/main/logs/run.log.gz',
      download_url: 'https://raw.githubusercontent.com/alice/repo/main/logs/run.log.gz'
    })));
    const client = createGitHubAssetsClient({ token: 'token-123', fetchFn });

    await expect(client.stat({ owner: 'alice', repo: 'repo', path: 'logs/run.log.gz' })).resolves.toEqual({
      exists: true,
      owner: 'alice',
      repo: 'repo',
      branch: 'main',
      path: 'logs/run.log.gz',
      sha: 'blob-sha-2',
      sizeBytes: 42,
      htmlUrl: 'https://github.com/alice/repo/blob/main/logs/run.log.gz',
      downloadUrl: 'https://raw.githubusercontent.com/alice/repo/main/logs/run.log.gz'
    });
  });
});
