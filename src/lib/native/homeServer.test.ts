import { describe, expect, it } from 'vitest';
import { DEFAULT_HOME_SERVER, normalizeServerUrl, syncBase } from './homeServer.ts';

describe('home server address', () => {
  it('is prefilled with the Mac', () => { expect(DEFAULT_HOME_SERVER).toBe('https://192.168.0.69:3443'); });
  it('web build stays relative, native uses the home server', () => {
    expect(syncBase(false, DEFAULT_HOME_SERVER)).toBe('/api/sync');
    expect(syncBase(true, 'https://192.168.0.69:3443')).toBe('https://192.168.0.69:3443/api/sync');
  });
  it('cleans typed addresses', () => {
    expect(normalizeServerUrl('192.168.0.69:3443')).toBe('https://192.168.0.69:3443');
    expect(normalizeServerUrl(' https://Mac.local:3443/ ')).toBe('https://mac.local:3443');
    expect(normalizeServerUrl('http://10.0.0.2:3000/x/y')).toBe('http://10.0.0.2:3000');
  });
  it('rejects junk', () => {
    for (const bad of ['', '   ', 'ftp://x.y', 'javascript:alert(1)', 'https://']) expect(normalizeServerUrl(bad)).toBeNull();
  });
});
