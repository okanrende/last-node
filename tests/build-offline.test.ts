import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('production build', () => {
  it('build artifacts exist (created by npm run build)', () => {
    const dist = join(process.cwd(), 'dist');
    expect(existsSync(join(dist, 'index.html'))).toBe(true);
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    expect(html).toContain('Last Node: 32x32');
    expect(html).toContain('./assets/');
    // No external CDN script tags required at runtime
    expect(html).not.toMatch(/https?:\/\/cdn\./);
  });
});
