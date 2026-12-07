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
                        ? 'mb-0.5 text-base font-medium tracking-[-0.018em] text-[#1d1d1f]'
                        : 'text-[22px] font-semibold tracking-[-0.025em] text-[#1d1d1f]'
                }
            >
                {title}
            </h2>
            {description && (
                <p className="text-sm text-[#6e6e73]">{description}</p>
            )}
        </header>
    );
}
