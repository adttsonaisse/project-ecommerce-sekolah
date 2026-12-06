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
                            'inline-flex min-h-11 shrink-0 items-center rounded-[10px] border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none sm:min-h-9',
                            active
                                ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                        )}
                    >
                        {filter.label}
                    </button>
                );
            })}
        </div>
    );
}
