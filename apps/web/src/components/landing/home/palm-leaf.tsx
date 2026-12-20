/** A dried palm-leaf (olai) manuscript: long leaf, etched lines and the binding hole for the string. */
export function PalmLeaf({ className, lines = 4, tone = 'warm' }: { className?: string; lines?: number; tone?: 'warm' | 'pale' }) {
  const fill = tone === 'warm' ? '#ecd59f' : '#f6ead0';
  const edge = tone === 'warm' ? '#c9a45a' : '#dfc690';
  const ink = tone === 'warm' ? '#8a6420' : '#a8843f';
  const rows = Array.from({ length: lines }, (_, i) => 13 + (i * 26) / Math.max(lines - 1, 1));
  return (
    <svg viewBox="0 0 400 52" className={className} aria-hidden="true" focusable="false">
      <path d="M6 26 C 6 12, 30 8, 70 8 L 330 8 C 370 8, 394 12, 394 26 C 394 40, 370 44, 330 44 L 70 44 C 30 44, 6 40, 6 26 Z" fill={fill} stroke={edge} strokeWidth="1.5" />
      <path d="M34 11 L 34 41 M366 11 L 366 41" stroke={edge} strokeWidth="1" opacity="0.6" />
      {rows.map((y, i) => (
        <path
          key={y}
          d={`M44 ${y + 2} Q 120 ${y - 1}, 200 ${y + 2} T 356 ${y + 1}`}
          stroke={ink}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray={i % 2 ? '18 6 30 5 12 6' : '26 5 14 6 22 4'}
          fill="none"
          opacity="0.55"
        />
      ))}
      <circle cx="120" cy="26" r="4" fill="#fff" stroke={edge} strokeWidth="1.5" />
      <path d="M120 30 C 116 40, 106 46, 94 50" stroke="#b5452f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
