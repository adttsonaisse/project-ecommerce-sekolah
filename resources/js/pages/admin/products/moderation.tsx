import { Form, Head } from '@inertiajs/react';
import { CheckCircle2, PackageCheck, Store, XCircle } from 'lucide-react';
import { RulesDrawer } from '@/components/admin/rules-drawer';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import {
    approve as approveProduct,
    index as moderationIndex,
    reject as rejectProduct,
} from '@/routes/admin/products/moderation';

type ModerationVariant = {
    id: number;
    name: string;
    sku: string | null;
    price: number;
    stock: number;
};

type PendingProduct = {
    id: number;
    name: string;
    slug: string;
    description: string;
    price: number;
    stock: number;
    variant_label: string | null;
    variants: ModerationVariant[];
    submitted_at: string;
    seller: {
        id: number;
        name: string;
        email: string;
    };
    category: {
        id: number;
        name: string;
        slug: string;
    };
};

type AdminProductModerationProps = {
    products: {
        data: PendingProduct[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from?: number | null;
        to?: number | null;
        total: number;
    };
};

export default function AdminProductModeration({
    products,
}: AdminProductModerationProps) {
    return (
        <>
            <Head title="Moderasi Produk" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Moderasi Produk"
                    badge={
                        <WorkspaceStatusBadge
                            tone={products.total > 0 ? 'warning' : 'success'}
                            label={`${products.total} menunggu`}
                        />
                    }
                    description="Tinjau kelengkapan dan kelayakan produk penjual sebelum tampil di katalog pembeli."
                    actions={
                        <RulesDrawer
                            label="Aturan"
                            title="Aturan moderasi"
                            description="Syarat produk sebelum bisa tayang"
                            sections={[
                                {
                                    title: 'Wajib ada',
                                    rules: [
                                        'Foto asli produk yang dijual',
                                        'Nama, deskripsi, harga, dan stok terisi benar',
                                        'Makanan: nomor PIRT atau label halal terlihat',
                                    ],
                                },
                                {
                                    title: 'Tidak boleh',
                                    tone: 'blocked',
                                    rules: [
                                        'Rokok, vape, alkohol, atau senjata',
                                        'Barang palsu atau tiruan merek (KW)',
                                        'Nomor HP atau tautan ke toko luar',
                                    ],
                                },
                                {
                                    title: 'Ditinjau ulang',
                                    rules: [
                                        'Setiap perubahan pada produk yang sudah tayang masuk antrian lagi',
                                    ],
                                },
                            ]}
                        />
                    }
                />

                {products.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={PackageCheck}
                        title="Tidak ada produk menunggu moderasi"
                        description="Seluruh pengajuan produk dari penjual sudah ditinjau."
                    />
                ) : (
                    <div className="grid grid-cols-1 gap-4">
                        {products.data.map((product) => (
                            <WorkspaceSection key={product.id} noPadding>
                                <div className="flex flex-col gap-3 border-b border-line/60 bg-canvas p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                                    <div className="min-w-0 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <WorkspaceStatusBadge
                                                status="pending"
                                                label="Menunggu Review"
                                            />
                                            <WorkspaceStatusBadge
                                                tone="neutral"
                                                label={product.category.name}
                                            />
                                        </div>
                                        <h2 className="font-heading text-lg font-extrabold text-ink">
                                            {product.name}
                                        </h2>
                                        <p className="text-xs text-subtle">
                                            Slug: {product.slug}
                                        </p>
                                    </div>

                                    <div className="shrink-0 sm:text-right">
                                        <p className="font-heading text-lg font-extrabold text-ink tabular-nums">
                                            {product.variants.length > 0 && (
                                                <span className="mr-1 text-xs font-semibold text-subtle">
                                                    mulai
                                                </span>
                                            )}
                                            {formatRupiah(product.price)}
                                        </p>
                                        <p className="text-xs font-medium text-subtle tabular-nums">
                                            Stok: {product.stock}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-4 p-4 sm:p-5">
                                    <p className="text-sm leading-6 text-ink/85">
                                        {product.description}
                                    </p>

                                    {product.variants.length > 0 && (
                                        <ModerationVariantTable
                                            label={product.variant_label}
                                            variants={product.variants}
                                        />
                                    )}

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[16px] bg-canvas px-3.5 py-2.5 text-xs text-subtle">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                                            <Store
                                                className="size-4 text-brand"
                                                aria-hidden="true"
                                            />
                                            {product.seller.name}
                                        </span>
                                        <span>{product.seller.email}</span>
                                        <span>
                                            Diajukan: {product.submitted_at}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
                                        <Form
                                            {...approveProduct.form(product.id)}
                                            disableWhileProcessing
                                            className="w-full sm:w-auto"
                                        >
                                            {({ processing }) => (
                                                <Button
                                                    type="submit"
                                                    className="w-full rounded-full bg-[#16A34A] text-white hover:opacity-88 sm:w-auto"
                                                    disabled={processing}
                                                >
                                                    {processing ? (
                                                        <Spinner />
                                                    ) : (
                                                        <CheckCircle2
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    Setujui
                                                </Button>
                                            )}
                                        </Form>

                                        <ReasonFormDialog
                                            trigger={
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="w-full rounded-full border-danger/35 bg-canvas text-[#B91C1C] hover:bg-danger/10 sm:w-auto"
                                                >
                                                    <XCircle
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                    Tolak
                                                </Button>
                                            }
                                            form={rejectProduct.form(
                                                product.id,
                                            )}
                                            field="reason"
                                            title="Tolak produk ini?"
                                            description={`${product.name} · ${product.seller.name}`}
                                            reasonLabel="Alasan (ditampilkan ke penjual)"
                                            reasons={[
                                                'Foto produk kurang jelas',
                                                'Deskripsi atau harga tidak lengkap',
                                                'Produk tidak boleh dijual di sekolah',
                                            ]}
                                            messageLabel="Pesan untuk penjual"
                                            messagePlaceholder="Jelaskan apa yang perlu diperbaiki sebelum diajukan lagi"
                                            notice="Produk tidak tampil di katalog. Penjual bisa memperbaikinya lalu mengajukan ulang."
                                            submitLabel="Tolak produk"
                                        />
                                    </div>
                                </div>
                            </WorkspaceSection>
                        ))}
                    </div>
                )}

                <WorkspacePagination
                    links={products.links}
                    prevUrl={products.prev_page_url}
                    nextUrl={products.next_page_url}
                    currentPage={products.current_page}
                    lastPage={products.last_page}
                    from={products.from}
                    to={products.to}
                    total={products.total}
                    itemLabel="produk"
                />
            </WorkspacePage>
        </>
    );
}

AdminProductModeration.layout = {
    breadcrumbs: [
        {
            title: 'Moderasi Produk',
            href: moderationIndex(),
        },
    ],
};

function ModerationVariantTable({
    label,
    variants,
}: {
    label: string | null;
    variants: ModerationVariant[];
}) {
    return (
        <div className="overflow-hidden rounded-[16px] border border-line/70">
            <p className="bg-canvas px-3.5 py-2 text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                {label ?? 'Varian'} · {variants.length} varian
            </p>
            <table className="w-full text-left text-sm">
                <thead className="text-xs text-subtle">
                    <tr className="border-t border-line/60">
                        <th scope="col" className="px-3.5 py-2 font-semibold">
                            Nama
                        </th>
                        <th scope="col" className="px-3.5 py-2 font-semibold">
                            SKU
                        </th>
                        <th
                            scope="col"
                            className="px-3.5 py-2 text-right font-semibold"
                        >
                            Harga
                        </th>
                        <th
                            scope="col"
                            className="px-3.5 py-2 text-right font-semibold"
                        >
                            Stok
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {variants.map((variant) => (
                        <tr
                            key={variant.id}
                            className="border-t border-line/60 text-ink"
                        >
                            <td className="px-3.5 py-2 font-semibold">
                                {variant.name}
                            </td>
                            <td className="px-3.5 py-2 text-subtle">
                                {variant.sku ?? '-'}
                            </td>
                            <td className="px-3.5 py-2 text-right tabular-nums">
                                {formatRupiah(variant.price)}
                            </td>
                            <td className="px-3.5 py-2 text-right tabular-nums">
                                {variant.stock}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
