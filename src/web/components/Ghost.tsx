/** The spirit guide. Decorative: it never carries information the text next to it does not, and it floats beside data, never over it. */
export function Ghost({ className = '' }: { className?: string }) {
  return (
    <svg className={`ghost shrink-0 ${className}`} viewBox="0 0 64 72" width="44" height="50" aria-hidden="true" focusable="false">
      <path d="M32 4C17 4 8 15 8 30v34l8-6 8 6 8-6 8 6 8-6 8 6V30C56 15 47 4 32 4Z" fill="#e9e4da" />
      <circle cx="24" cy="30" r="4" fill="#0d0b12" />
      <circle cx="40" cy="30" r="4" fill="#0d0b12" />
      <ellipse cx="32" cy="43" rx="4" ry="5" fill="#0d0b12" />
    </svg>
  );
}
