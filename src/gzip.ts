import { gzipSync } from 'node:zlib';

export function textToUtf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function gzipBytes(bytes: Uint8Array): Uint8Array {
  return gzipSync(bytes);
}

export function gzipText(text: string): Uint8Array {
  return gzipBytes(textToUtf8Bytes(text));
}

export function shouldCompress(byteLength: number, thresholdBytes: number): boolean {
  return byteLength > thresholdBytes;
}
