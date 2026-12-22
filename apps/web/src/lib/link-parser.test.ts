import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractSupportedLink } from './link-parser.ts';

describe('extractSupportedLink', () => {
  it('extracts TikTok short link from surrounding Indonesian text', () => {
    const result = extractSupportedLink(
      'Cek tempat ini! https://vt.tiktok.com/ZSxxxx/ keren banget.'
    );
    assert.deepEqual(result, {
      url: 'https://vt.tiktok.com/ZSxxxx/',
      platform: 'tiktok',
    });
  });

  it('extracts vm.tiktok.com and strips trailing punctuation', () => {
    const result = extractSupportedLink(
      'Wajib coba bakmi ini: https://vm.tiktok.com/ZM123abc/!'
    );
    assert.deepEqual(result, {
      url: 'https://vm.tiktok.com/ZM123abc/',
      platform: 'tiktok',
    });
  });

  it('extracts full TikTok video URL', () => {
    const result = extractSupportedLink(
      'https://www.tiktok.com/@foodie/video/740000111222?is_from_webapp=1'
    );
    assert.deepEqual(result, {
      url: 'https://www.tiktok.com/@foodie/video/740000111222?is_from_webapp=1',
      platform: 'tiktok',
    });
  });

  it('extracts Instagram reel, post, share, and instagr.am links', () => {
    for (const url of [
      'https://www.instagram.com/reel/Cxyz123/?igsh=abc',
      'https://www.instagram.com/reels/Cxyz123/',
      'https://www.instagram.com/p/Cpost987/',
      'https://www.instagram.com/share/reel/abc123/',
      'https://instagr.am/p/Cshort1/',
    ]) {
      const result = extractSupportedLink(`Nanti ke sini yuk ${url}`);
      assert.deepEqual(result, { url, platform: 'instagram' });
    }
  });

  it('returns null for unsupported domains or non-HTTPS links', () => {
    assert.equal(extractSupportedLink(''), null);
    assert.equal(extractSupportedLink('Cek https://example.com/place'), null);
    assert.equal(extractSupportedLink('http://www.tiktok.com/@a/video/1'), null);
    assert.equal(
      extractSupportedLink('https://notinstagram.com/reel/fake'),
      null
    );
  });

  it('skips non-supported URL and picks the first valid TikTok/IG link', () => {
    const result = extractSupportedLink(
      'Baca https://example.com lalu tonton https://www.instagram.com/reel/Cgood1/ ya'
    );
    assert.deepEqual(result, {
      url: 'https://www.instagram.com/reel/Cgood1/',
      platform: 'instagram',
    });
  });
});
