export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Mirrors the backend password rule so users get instant feedback. Returns an error message or null. */
export function passwordProblem(v: string): string | null {
  if (v.length < 8) return 'Use at least 8 characters.';
  if (v.length > 64) return 'Use at most 64 characters.';
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Include at least one letter and one number.';
  return null;
}
