import { Form, Head } from '@inertiajs/react';
import { CheckCircle2, PackageCheck, Store, XCircle } from 'lucide-react';
import InputError from '@/components/input-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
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

type PendingProduct = {
    id: number;
    name: string;
    slug: string;
    description: string;
    price: number;
    stock: number;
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
                                <div className="flex flex-col gap-3 border-b border-[#d2d2d7]/60 bg-white p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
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
                                        <h2 className="font-heading text-lg font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                                            {product.name}
                                        </h2>
                                        <p className="text-xs text-[#6e6e73]">
                                            Slug: {product.slug}
                                        </p>
                                    </div>

                                    <div className="shrink-0 sm:text-right">
                                        <p className="font-heading text-lg font-semibold text-[#1d1d1f] tabular-nums">
                                            {formatRupiah(product.price)}
                                        </p>
                                        <p className="text-xs font-medium text-[#6e6e73] tabular-nums">
                                            Stok: {product.stock}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-4 p-4 sm:p-5">
                                    <p className="text-sm leading-6 text-[#1d1d1f]/85">
                                        {product.description}
                                    </p>

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[8px] bg-white px-3.5 py-2.5 text-xs text-[#6e6e73]">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                                            <Store
                                                className="size-4 text-[#0071e3]"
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
                                                    className="w-full rounded-[980px] bg-[#34c759] text-white hover:opacity-88 sm:w-auto"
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

                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="w-full rounded-[980px] border-[#ff3b30]/35 bg-white text-[#c92a22] hover:bg-[#ff3b30]/10 sm:w-auto"
                                                >
                                                    <XCircle
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                    Tolak
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent className="rounded-[12px]">
                                                <Form
                                                    {...rejectProduct.form(
                                                        product.id,
                                                    )}
                                                    disableWhileProcessing
                                                    className="space-y-4"
                                                >
                                                    {({
                                                        processing,
                                                        errors,
                                                    }) => (
                                                        <>
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>
                                                                    Tolak
                                                                    produk?
                                                                </AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    Produk tidak
                                                                    akan tampil
                                                                    di katalog
                                                                    dan penjual
                                                                    akan
                                                                    menerima
                                                                    alasan
                                                                    penolakan.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>

                                                            <div className="space-y-1.5">
                                                                <Label
                                                                    htmlFor={`reject-product-${product.id}`}
                                                                >
                                                                    Alasan
                                                                    penolakan
                                                                </Label>
                                                                <Textarea
                                                                    id={`reject-product-${product.id}`}
                                                                    name="reason"
                                                                    rows={4}
                                                                    required
                                                                    placeholder="Tuliskan alasan agar penjual dapat memperbaiki produk..."
                                                                    aria-invalid={Boolean(
                                                                        errors.reason,
                                                                    )}
                                                                />
                                                                <InputError
                                                                    message={
                                                                        errors.reason
                                                                    }
                                                                />
                                                            </div>

                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                    >
                                                                        Batal
                                                                    </Button>
                                                                </AlertDialogCancel>
                                                                <Button
                                                                    type="submit"
                                                                    variant="destructive"
                                                                    disabled={
                                                                        processing
                                                                    }
                                                                >
                                                                    {processing && (
                                                                        <Spinner />
                                                                    )}
                                                                    Tolak Produk
                                                                </Button>
                                                            </AlertDialogFooter>
                                                        </>
                                                    )}
                                                </Form>
                                            </AlertDialogContent>
                                        </AlertDialog>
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
