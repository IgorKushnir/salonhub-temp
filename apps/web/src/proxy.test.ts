// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import proxy from './proxy';

const target = (headers: Record<string, string> = {}) =>
  proxy(new NextRequest('http://localhost:3000/', { headers })).headers.get('location');

describe('language of an address without one', () => {
  it('is Ukrainian when the browser names no language we have', () => {
    expect(target()).toBe('http://localhost:3000/ua');
    expect(target({ 'accept-language': 'de-DE,de;q=0.9' })).toBe('http://localhost:3000/ua');
  });

  it('is the language of the browser when we have it', () => {
    expect(target({ 'accept-language': 'uk-UA,uk;q=0.9,en;q=0.8' })).toBe(
      'http://localhost:3000/ua',
    );
    expect(target({ 'accept-language': 'en-US,en;q=0.9' })).toBe('http://localhost:3000/en');
  });
});
