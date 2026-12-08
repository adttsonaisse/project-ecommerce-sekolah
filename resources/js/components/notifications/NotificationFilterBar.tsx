import { cn } from '@/lib/utils';

export function NotificationFilterBar({
    currentFilter,
    onFilterChange,
}: {
    currentFilter: string;
    onFilterChange: (filter: string) => void;
}) {
    const filters = [
        { value: 'all', label: 'Semua' },
        { value: 'unread', label: 'Belum Dibaca' },
        { value: 'order', label: 'Pesanan' },
        { value: 'stock', label: 'Stok' },
        { value: 'product', label: 'Produk' },
        { value: 'review', label: 'Ulasan' },
    ];

    return (
        <div
            role="tablist"
            aria-label="Filter notifikasi"
            className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
        >
            {filters.map((filter) => {
                const active = currentFilter === filter.value;

                return (
                    <button
                        key={filter.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onFilterChange(filter.value)}
                        className={cn(
                            'inline-flex min-h-11 shrink-0 items-center rounded-[980px] px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:min-h-9',
                            active
                                ? 'bg-brand text-white'
                                : 'bg-canvas text-ink hover:bg-line',
                        )}
                    >
                        {filter.label}
                    </button>
                );
            })}
        </div>
    );
}
