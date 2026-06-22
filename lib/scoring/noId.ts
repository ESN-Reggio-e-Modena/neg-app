export function makeNoId(name: string): string {
  const base = name.replace(/\s+\d+$/, '').trim();
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return 'no-' + slug;
}
