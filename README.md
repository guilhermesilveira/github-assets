# github-assets

Small helpers for storing and retrieving assets in GitHub repositories by path.

## Scope

This package is intentionally narrow:

- upload bytes or text to `owner/repo/branch/path`
- fetch bytes or text from `owner/repo/branch/path`
- stat a GitHub-backed asset by path
- normalize asset paths
- gzip text/bytes and compute SHA-256 hashes

It does not know anything about application-specific IDs, databases, or workflow state.

## Development

```bash
npm install
npm run lint
npm run test
npm run build
```
