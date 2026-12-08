// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReportActionSection } from './ReportActionSection';

const emptyGroups = { detected: [], missing: [], leaking: [] };

it('replaces both report forms with the course offer when there is no matched finding', () => {
  const html = renderToStaticMarkup(<ReportActionSection headers={emptyGroups} />);

  expect(html).toContain('Build practical browser security skills');
  expect(html).toContain('Explore Security Starter Kit');
  expect(html).not.toContain('Security monitoring');
  expect(html).not.toContain('Request help');
  expect(html).not.toContain('<form');
});

it.each([
  [{ name: 'content-security-policy', present: false }, 'csp'],
  [{ name: 'content-security-policy', present: true, value: "default-src 'self'" }, 'reporting'],
  [{ name: 'access-control-allow-origin', present: true, value: '*' }, 'cors'],
])('matches the course link to the observed header %j', (header, angle) => {
  const group = header.present ? 'detected' : 'missing';
  const headers = { ...emptyGroups, [group]: [{ ...header, weight: 0, leaking: false }] };
  const html = renderToStaticMarkup(<ReportActionSection headers={headers} />);

  expect(html).toContain('https://dev-academy.com/security-starter-kit?');
  expect(html).toContain(`utm_content=${angle}`);
});
