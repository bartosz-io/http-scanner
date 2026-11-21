// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ReportBreadcrumbs } from './ReportBreadcrumbs';
afterEach(cleanup);
it('links the registrable project and separate hostname with URL as current page', () => {
  render(<ReportBreadcrumbs url="https://app.example.co.uk/login" />);
  expect(screen.getByRole('link', { name: 'example.co.uk' }).getAttribute('href')).toBe('/reports?project=example.co.uk');
  expect(screen.getByRole('link', { name: 'app.example.co.uk' }).getAttribute('href')).toBe('/reports?project=example.co.uk&hostname=app.example.co.uk');
  expect(screen.getByText('/login').getAttribute('aria-current')).toBe('page');
});
