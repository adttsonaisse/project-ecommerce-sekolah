export default function Heading({
    title,
    description,
    variant = 'default',
}: {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
}) {
    return (
        <header className={variant === 'small' ? '' : 'mb-8 space-y-0.5'}>
            <h2
                className={
                    variant === 'small'
                        ? 'mb-0.5 text-base font-medium tracking-[-0.018em] text-ink'
                        : 'text-[22px] font-semibold tracking-[-0.025em] text-ink'
                }
            >
                {title}
            </h2>
            {description && (
                <p className="text-sm text-subtle">{description}</p>
            )}
        </header>
    );
}
