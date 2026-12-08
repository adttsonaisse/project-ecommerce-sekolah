const AVATAR_TONES = [
    { background: '#FDE68A', color: '#92400E' },
    { background: '#FBCFE8', color: '#9D174D' },
    { background: '#E0E7FF', color: '#4338CA' },
    { background: '#BBF7D0', color: '#166534' },
    { background: '#BAE6FD', color: '#075985' },
] as const;

/** Stable pastel avatar colours per person, as in the SmeCart chat frames. */
export function avatarTone(id: number) {
    return AVATAR_TONES[Math.abs(id) % AVATAR_TONES.length];
}

export function initialsOf(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}
