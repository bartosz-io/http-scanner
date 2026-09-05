// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ReportActionSection } from './ReportActionSection';

const props = {
  url: 'https://example.com',
  hash: '9249232fefb9a1c0455ba007d7784f6c',
  shareImageUrl: 'https://example.com/share.png',
};

describe('ReportActionSection', () => {
  it.each([
    [0, 'Need help fixing your security headers?'],
    [39.99, 'Need help fixing your security headers?'],
    [40, 'Know the moment your security drops.'],
    [100, 'Know the moment your security drops.'],
  ])('selects the action at score %s', (score, heading) => {
    const html = renderToStaticMarkup(<ReportActionSection {...props} score={score} />);

    expect(html).toContain(heading);
  });

  it('replaces sharing controls with the monitoring request above the score boundary', () => {
    const html = renderToStaticMarkup(<ReportActionSection {...props} score={100} />);

    expect(html).toContain('Security monitoring · Early access');
    expect(html).not.toContain('Share on LinkedIn');
    expect(html).not.toContain('Share on Twitter');
    expect(html).not.toContain(props.shareImageUrl);
  });
});
