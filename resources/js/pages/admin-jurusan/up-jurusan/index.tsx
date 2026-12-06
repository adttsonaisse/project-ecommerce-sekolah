import { Form, Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Package, Users, Warehouse } from 'lucide-react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type Props = {
    upJurusans: {
        id: number;
        name: string;
        description: string | null;
        picket_officers: {
            id: number;
            name: string;
            email: string;
            up_jurusan_id: number | null;
        }[];
        products: {
            id: number;
            name: string;
            category_name: string;
            price: number;
            stock: number;
            status: { code: string; label: string };
        }[];
        revenue_chart: { day: string; revenue: number }[];
        summary: {
            revenue_7_days: number;
            up_product_count: number;
            active_consignment_count: number;
            available_stock: number;
            picket_names: string[];
        };
    }[];
    picketOptions: {
        id: number;
        name: string;
        email: string;
        up_jurusan_id: number | null;
    }[];
    categories: { id: number; name: string }[];
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

export default function AdminJurusanUpJurusan({ upJurusans }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const hasUpJurusan = upJurusans.length > 0;

    return (
        <WorkspacePage>
            <Head title="UP Jurusan" />

            <WorkspaceHeader
                title="UP Jurusan"
                description="Kelola unit produksi jurusan. Klik unit untuk melihat detail omzet, petugas piket, dan produk."
                badge={
                    hasUpJurusan ? (
                        <WorkspaceStatusBadge
                            tone="success"
                            label={`${upJurusans.length} UP Aktif`}
                        />
                    ) : undefined
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error}
            />

            {!hasUpJurusan && (
                <WorkspaceSection
                    title="Buat UP Jurusan Pertama"
                    description="Nama UP akan menjadi brand di katalog dan POS. Contoh: UP RPL, UP TKJ, atau Kantin Jurusan."
                >
                    <Form
                        action="/admin-jurusan/up-jurusan"
                        method="post"
                        disableWhileProcessing
                        className="grid gap-4 md:grid-cols-[1fr_1.5fr_auto]"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="up_name"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nama UP *
                                    </Label>
                                    <Input
                                        id="up_name"
                                        name="name"
                                        placeholder="Contoh: UP RPL"
                                        required
                                        aria-invalid={Boolean(errors.name)}
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="up_description"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Deskripsi singkat
                                    </Label>
                                    <Input
                                        id="up_description"
                                        name="description"
                                        placeholder="Contoh: Unit produksi jurusan Rekayasa Perangkat Lunak"
                                        aria-invalid={Boolean(
                                            errors.description,
                                        )}
                                    />
                                    <InputError message={errors.description} />
                                </div>
                                <div className="flex items-end">
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="w-full md:w-auto"
                                    >
                                        {processing
                                            ? 'Membuat...'
                                            : 'Buat UP'}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </WorkspaceSection>
            )}

            <WorkspaceSection
                title="Daftar Unit Produksi"
                description="Klik unit di bawah untuk mengelola produk UP dan petugas piket."
                noPadding
            >
                {upJurusans.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Warehouse className="size-5" />}
                        title="Belum ada UP Jurusan"
                        description="Buat UP pertama di formulir atas untuk mulai mengelola produk dan petugas piket."
                    />
                ) : (
                    <div className="divide-y divide-slate-200">
                        {upJurusans.map((up) => {
                            const hasPicket = up.picket_officers.length > 0;

                            return (
                                <Link
                                    key={up.id}
                                    href={`/admin-jurusan/up-jurusan/${up.id}`}
                                    className="group block p-4 transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none sm:p-5"
                                >
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="truncate text-base font-semibold text-slate-900 group-hover:text-[#004999]">
                                                    {up.name}
                                                </h3>
                                                <WorkspaceStatusBadge
                                                    tone="success"
                                                    label="Aktif"
                                                />
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1 text-slate-700"
                                                >
                                                    <Package className="size-3.5" />
                                                    {up.products.length} produk
                                                </Badge>
                                                <WorkspaceStatusBadge
                                                    tone={
                                                        hasPicket
                                                            ? 'success'
                                                            : 'warning'
                                                    }
                                                    label={
                                                        hasPicket
                                                            ? up
                                                                  .picket_officers[0]
                                                                  .name
                                                            : 'Belum ada piket'
                                                    }
                                                />
                                            </div>
                                            <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                                                {up.description ||
                                                    'Tidak ada deskripsi'}
                                            </p>
                                            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-700">
                                                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium">
                                                    Omzet 7h:{' '}
                                                    {formatRupiah(
                                                        up.summary
                                                            .revenue_7_days,
                                                    )}
                                                </span>
                                                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium">
                                                    Stok:{' '}
                                                    {up.summary.available_stock}
                                                </span>
                                                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium">
                                                    Titipan:{' '}
                                                    {
                                                        up.summary
                                                            .active_consignment_count
                                                    }
                                                </span>
                                                {hasPicket && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium">
                                                        <Users className="size-3.5" />
                                                        {
                                                            up.picket_officers
                                                                .length
                                                        }{' '}
                                                        petugas
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#0059B8] group-hover:gap-1.5">
                                            Kelola UP
                                            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                                        </span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

AdminJurusanUpJurusan.layout = {
    breadcrumbs: [{ title: 'UP Jurusan', href: '/admin-jurusan/up-jurusan' }],
};
