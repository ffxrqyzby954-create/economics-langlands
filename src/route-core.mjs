// Hash routes keep GitHub Pages links shareable without server rewrites.
export function parseWorkspaceHash(hash = '') {
  const value = String(hash).replace(/^#/, '');
  const split = value.indexOf('?');
  const candidate = split < 0 ? value : value.slice(0, split);
  const route = /^[a-z][a-z-]{0,40}$/.test(candidate) ? candidate : 'discover';
  const search = new URLSearchParams(split < 0 ? '' : value.slice(split + 1));
  const params = Object.create(null);
  for (const [key, val] of [...search.entries()].slice(0, 20)) {
    if (/^[a-zA-Z][a-zA-Z0-9_-]{0,40}$/.test(key) && !['__proto__', 'prototype', 'constructor'].includes(key)) {
      params[key] = val.slice(0, 1000);
    }
  }
  return {route, params};
}

export function workspaceHref(route, params = {}) {
  if (!/^[a-z][a-z-]{0,40}$/.test(String(route))) throw new Error('Invalid workspace route');
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params).slice(0, 20)) {
    if (/^[a-zA-Z][a-zA-Z0-9_-]{0,40}$/.test(key) && !['__proto__', 'prototype', 'constructor'].includes(key) &&
        (typeof value === 'string' || typeof value === 'number') && String(value).length) {
      search.set(key, String(value).slice(0, 1000));
    }
  }
  return `#${route}${search.size ? '?' + search.toString() : ''}`;
}
