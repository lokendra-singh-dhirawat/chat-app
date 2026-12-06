/**
 * Strips ASCII control characters (except newline and tab where allowed) and trims whitespace.
 */
export function sanitizeText(input: string, allowNewlines = false): string {
  const pattern = allowNewlines
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
    : /[\u0000-\u001F\u007F]/g;
  return input.replace(pattern, '').trim();
}

export function sanitizeUsername(input: string): string {
  return sanitizeText(input, false).replace(/\s+/g, ' ');
}
