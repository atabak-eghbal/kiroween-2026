/** A kit path stays inside `.kiro/`: relative, no empty, `.` or `..` segment, no backslash, no NUL. */
export function isSafeKitPath(path: string): boolean {
  if (!path.startsWith('.kiro/') || path.includes('\\') || path.includes('\0')) return false;
  return path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}
