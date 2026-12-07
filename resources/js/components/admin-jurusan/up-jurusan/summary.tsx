import { ClipboardList } from 'lucide-react';
import { WorkspaceSection } from '@/components/workspace';

type UpJurusanLike = {
    name: string;
    summary: {
        revenue_7_days: number;
        up_product_count: number;
        active_consignment_count: number;
        available_stock: number;
        picket_names: string[];
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatNumber = (value: number) =>
    new Intl.NumberFormat('id-ID').format(value);

export function UpJurusanSummary({ up }: { up: UpJurusanLike }) {
    const summaryItems = [
        {
            label: 'Omzet 7 hari',
            value: formatRupiah(up.summary.revenue_7_days),
            hint: 'Gross + komisi',
        },
        {
            label: 'Produk UP aktif',
            value: `${formatNumber(up.summary.up_product_count)} produk`,
            hint: 'Milik jurusan',
        },
        {
            label: 'Titipan aktif',
            value: `${formatNumber(up.summary.active_consignment_count)} titipan`,
            hint: 'Disetujui / Diterima',
        },
        {
            label: 'Stok tersedia',
            value: `${formatNumber(up.summary.available_stock)} item`,
            hint: 'UP + titipan',
        },
    ];

    return (
        <WorkspaceSection
            title={`Ringkasan ${up.name}`}
            description="Snapshot operasional untuk pemantauan harian."
        >
            <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                    {summaryItems.map((item) => (
                        <div
                            key={item.label}
                            className="rounded-[8px] bg-white p-3"
                        >
                            <p className="text-xs font-medium tracking-wide text-[#6e6e73] uppercase">
                                {item.label}
                            </p>
                            <p className="mt-1 text-base font-semibold text-[#1d1d1f] tabular-nums">
                                {item.value}
                            </p>
                            <p className="text-xs text-[#6e6e73]">
                                {item.hint}
                            </p>
                        </div>
                    ))}
                </div>
                <div className="rounded-[8px] border-l-4 border-l-[#0071e3] bg-white p-3">
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#1d1d1f]">
                        <ClipboardList className="size-4 text-[#0071e3]" />
                        Petugas Piket Bertugas
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-[#6e6e73]">
                        {up.summary.picket_names.length > 0
                            ? up.summary.picket_names.join(', ')
                            : 'Belum ada petugas piket.'}
                    </p>
                </div>
            </div>
        </WorkspaceSection>
    );
}
