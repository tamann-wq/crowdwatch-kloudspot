/** "Dr. Jane Q. Doe" → "JQ" (honorifics skipped). Used for decorative avatars. */
export const initialsOf = (name = '') =>
  name
    .replace(/^(dr|mr|mrs|ms|miss)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';
