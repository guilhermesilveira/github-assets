export interface GitHubAssetLocation {
  owner: string;
  repo: string;
  path: string;
  branch?: string;
}

export interface GitHubAssetStat {
  exists: boolean;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  sha?: string;
  sizeBytes?: number;
  htmlUrl?: string;
  downloadUrl?: string;
}

export interface GitHubAssetFetchResult {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  bytes: Uint8Array;
}

export interface GitHubAssetUploadInput {
  location: GitHubAssetLocation;
  bytes: Uint8Array;
  message: string;
  sha?: string;
  contentEncoding?: 'identity' | 'gzip';
}

export interface GitHubAssetUploadResult {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  sha: string;
  commitSha?: string;
  contentBytes: number;
  contentSha256: string;
  contentEncoding: 'identity' | 'gzip';
  uploadedAt: string;
}

export interface GitHubAssetsClientOptions {
  token: string;
  apiBaseUrl?: string;
  fetchFn?: typeof fetch;
}

export interface GitHubAssetsClient {
  stat(location: GitHubAssetLocation): Promise<GitHubAssetStat | null>;
  getBytes(location: GitHubAssetLocation): Promise<GitHubAssetFetchResult>;
  getText(location: GitHubAssetLocation): Promise<string>;
  putBytes(input: GitHubAssetUploadInput): Promise<GitHubAssetUploadResult>;
  putText(input: Omit<GitHubAssetUploadInput, 'bytes'> & { text: string }): Promise<GitHubAssetUploadResult>;
}
