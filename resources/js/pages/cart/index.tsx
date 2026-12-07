import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Minus,
    Package,
    Plus,
    ShoppingCart,
    Store,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import type { PreOrderStatus } from '@/lib/pre-order';
import { productImageUrl } from '@/lib/product-image';
import { home } from '@/routes';
import { index as cartIndex } from '@/routes/cart';
import {
    destroy as destroyCartItem,
    update as updateCartItem,
} from '@/routes/cart/items';
import { show as catalogShow } from '@/routes/catalog';
import { confirm as checkoutConfirm } from '@/routes/checkout';

type CartItemProduct = {
    id: number;
    name: string;
    slug: string;
    price: number;
    stock: number;
    is_pre_order: boolean;
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_status?: PreOrderStatus | null;
    pre_order_min_quantity: number | null;
    pre_order_note: string | null;
    image: string | null;
    seller: {
        id: number;
        name: string;
    };
    category: {
        id: number;
        name: string;
        slug: string;
    };
};

type CartItem = {
    id: number;
    quantity: number;
    subtotal: number;
    is_valid?: boolean;
    invalid_reasons?: string[];
    product: CartItemProduct;
};

type CartIndexProps = {
    items: CartItem[];
    summary: {
        total_items: number;
        total_price: number;
        has_invalid_items?: boolean;
    };
};

function preOrderIssue(item: CartItem): string | null {
    const { product } = item;

    if (!product.is_pre_order) {
        return null;
    }

    if (product.pre_order_status === 'closed') {
        return 'Batas waktu pre-order produk ini sudah lewat. Hapus item ini untuk lanjut checkout.';
    }

    if (
        product.pre_order_min_quantity !== null &&
        item.quantity < product.pre_order_min_quantity
    ) {
        return `Jumlah pre-order minimal ${product.pre_order_min_quantity} item.`;
    }

    return null;
}

function StockBadge({
    product,
    closed,
}: {
    product: CartItemProduct;
    closed: boolean;
}) {
    if (product.is_pre_order) {
        return closed ? (
            <Badge variant="destructive">Pre-Order ditutup</Badge>
        ) : (
            <Badge variant="warning">
                Pre-Order {product.pre_order_estimate_days} hari
            </Badge>
        );
    }

    return product.stock <= 0 ? (
        <Badge variant="destructive">Stok habis</Badge>
    ) : (
        <Badge variant="success">Stok {product.stock}</Badge>
    );
}

export default function CartIndex({ items, summary }: CartIndexProps) {
    const { flash } = usePage().props;
    const [selectedIds, setSelectedIds] = useState<number[]>(() =>
        items.map((item) => item.id),
    );
    const [syncedItems, setSyncedItems] = useState(items);

    if (syncedItems !== items) {
        const prevIds = new Set(syncedItems.map((item) => item.id));
        const nextIds = new Set(items.map((item) => item.id));
        const addedIds = items
            .filter((item) => !prevIds.has(item.id))
            .map((item) => item.id);
        setSyncedItems(items);
        setSelectedIds((current) => [
            ...current.filter((id) => nextIds.has(id)),
            ...addedIds.filter((id) => !current.includes(id)),
        ]);
    }

    const selectedItems = items.filter((item) => selectedIds.includes(item.id));
    const selectedSummary = {
        total_items: selectedItems.reduce(
            (total, item) => total + item.quantity,
            0,
        ),
        total_price: selectedItems.reduce(
            (total, item) => total + item.subtotal,
            0,
        ),
    };

    const allSelected = items.length > 0 && selectedIds.length === items.length;
    const hasInvalidStock = selectedItems.some(
        (item) =>
            !item.product.is_pre_order &&
            (item.product.stock <= 0 || item.quantity > item.product.stock),
    );
    const hasInvalidPreOrder = selectedItems.some(
        (item) => preOrderIssue(item) !== null,
    );
    const hasBlockingIssue = hasInvalidStock || hasInvalidPreOrder;
    const canCheckout = selectedIds.length > 0 && !hasBlockingIssue;
    const checkoutHref = checkoutConfirm({ query: { items: selectedIds } });

    const toggleItem = (id: number, checked: boolean) => {
        setSelectedIds((current) =>
            checked
                ? [...current, id]
                : current.filter((itemId) => itemId !== id),
        );
    };

    const toggleAll = (checked: boolean) => {
        setSelectedIds(checked ? items.map((item) => item.id) : []);
    };

    return (
        <>
            <Head title="Keranjang Belanja" />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 pb-32 sm:px-6 lg:px-8 lg:pb-10">
                {/* Editorial Page Header */}
                <header className="flex flex-col justify-between gap-4 border-b border-[#d2d2d7]/60 pb-5 sm:flex-row sm:items-end">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f] sm:text-3xl">
                                Keranjang Belanja
                            </h1>
                            <Badge variant="default">
                                {summary.total_items} item
                            </Badge>
                        </div>
                        <p className="text-sm text-[#6e6e73]">
                            Pilih produk dan sesuaikan jumlah sebelum
                            melanjutkan ke pembayaran.
                        </p>
                    </div>

                    <Button
                        asChild
                        variant="outline"
                        className="w-fit rounded-[980px] border-[#d2d2d7]"
                    >
                        <Link href={home()}>
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            Lanjut Belanja
                        </Link>
                    </Button>
                </header>

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                {items.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={ShoppingCart}
                        title="Keranjangmu masih kosong"
                        description="Temukan perlengkapan sekolah, produk UP jurusan, atau makanan yang kamu suka dan masukkan ke keranjang."
                        action={{
                            label: 'Jelajahi Katalog',
                            href: home(),
                        }}
                    />
                ) : (
                    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
                        {/* Item List */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between rounded-[12px] border-0 bg-[#f5f5f7] px-4 py-3">
                                <label
                                    htmlFor="select-all-cart"
                                    className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-[#1d1d1f]"
                                >
                                    <Checkbox
                                        id="select-all-cart"
                                        checked={allSelected}
                                        onCheckedChange={(checked) =>
                                            toggleAll(checked === true)
                                        }
                                    />
                                    <span>
                                        Pilih Semua ({items.length} produk)
                                    </span>
                                </label>

                                <span className="text-xs font-medium text-[#6e6e73] tabular-nums">
                                    {selectedIds.length} dipilih
                                </span>
                            </div>

                            {items.map((item) => {
                                const src = productImageUrl(item.product.image);
                                const isClosed =
                                    item.product.is_pre_order &&
                                    item.product.pre_order_status === 'closed';
                                const poIssue = preOrderIssue(item);
                                const stockIssue =
                                    !item.product.is_pre_order &&
                                    (item.product.stock <= 0 ||
                                        item.quantity > item.product.stock);
                                const isChecked = selectedIds.includes(item.id);

                                return (
                                    <article
                                        key={item.id}
                                        className="rounded-[12px] border-0 bg-[#f5f5f7] p-4 sm:p-5"
                                    >
                                        <div className="flex items-start gap-3 sm:gap-4">
                                            <label
                                                htmlFor={`cart-item-${item.id}`}
                                                aria-label={`Pilih ${item.product.name}`}
                                                className="-ml-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[8px] hover:bg-white/70"
                                            >
                                                <Checkbox
                                                    id={`cart-item-${item.id}`}
                                                    checked={isChecked}
                                                    onCheckedChange={(
                                                        checked,
                                                    ) =>
                                                        toggleItem(
                                                            item.id,
                                                            checked === true,
                                                        )
                                                    }
                                                />
                                            </label>

                                            <Link
                                                href={catalogShow(
                                                    item.product.slug,
                                                )}
                                                className="size-20 shrink-0 overflow-hidden rounded-[8px] bg-white sm:size-24"
                                            >
                                                {src ? (
                                                    <img
                                                        src={src}
                                                        alt={item.product.name}
                                                        width={96}
                                                        height={96}
                                                        loading="lazy"
                                                        className="size-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex size-full items-center justify-center bg-[#f5f5f7] text-[#6e6e73]">
                                                        <Package
                                                            className="size-6"
                                                            aria-hidden="true"
                                                        />
                                                    </div>
                                                )}
                                            </Link>

                                            <div className="min-w-0 flex-1 space-y-2">
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <div className="min-w-0 flex-1">
                                                        <Link
                                                            href={catalogShow(
                                                                item.product
                                                                    .slug,
                                                            )}
                                                            className="line-clamp-2 font-heading text-base font-semibold tracking-[-0.018em] text-[#1d1d1f] hover:text-[#0071e3]"
                                                        >
                                                            {item.product.name}
                                                        </Link>
                                                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6e6e73]">
                                                            <Store
                                                                className="size-3.5 shrink-0"
                                                                aria-hidden="true"
                                                            />
                                                            <span className="truncate">
                                                                {
                                                                    item.product
                                                                        .seller
                                                                        .name
                                                                }
                                                            </span>
                                                        </p>
                                                    </div>

                                                    <Form
                                                        {...destroyCartItem.form(
                                                            item.id,
                                                        )}
                                                        disableWhileProcessing
                                                    >
                                                        {({ processing }) => (
                                                            <Button
                                                                type="submit"
                                                                variant="ghost"
                                                                size="icon"
                                                                disabled={
                                                                    processing
                                                                }
                                                                aria-label={`Hapus ${item.product.name} dari keranjang`}
                                                                className="text-[#c92a22] hover:bg-[#ff3b30]/10 hover:text-[#c92a22]"
                                                            >
                                                                {processing ? (
                                                                    <Spinner />
                                                                ) : (
                                                                    <Trash2
                                                                        className="size-4"
                                                                        aria-hidden="true"
                                                                    />
                                                                )}
                                                            </Button>
                                                        )}
                                                    </Form>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <StockBadge
                                                        product={item.product}
                                                        closed={isClosed}
                                                    />
                                                    <span className="text-xs font-medium text-[#6e6e73] tabular-nums">
                                                        {formatRupiah(
                                                            item.product.price,
                                                        )}{' '}
                                                        / item
                                                    </span>
                                                </div>

                                                {(stockIssue || poIssue) && (
                                                    <p className="rounded-[8px] border-l-4 border-l-[#ff3b30] bg-white px-3 py-2 text-xs font-medium text-[#c92a22]">
                                                        {poIssue ??
                                                            (item.product
                                                                .stock <= 0
                                                                ? 'Stok produk sedang habis. Hapus item ini untuk lanjut checkout.'
                                                                : `Stok tersisa ${item.product.stock} item. Kurangi jumlah pesanan.`)}
                                                    </p>
                                                )}

                                                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                                    <QuantityStepper
                                                        item={item}
                                                    />
                                                    <div className="text-right">
                                                        <p className="text-xs text-[#6e6e73]">
                                                            Subtotal
                                                        </p>
                                                        <p className="font-heading text-base font-semibold tracking-[-0.021em] text-[#1d1d1f] tabular-nums">
                                                            {formatRupiah(
                                                                item.subtotal,
                                                            )}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>

                        {/* Desktop Sticky Summary */}
                        <aside className="hidden rounded-[12px] border-0 bg-[#f5f5f7] p-5 sm:p-6 lg:sticky lg:top-24 lg:block">
                            <h2 className="font-heading text-[19px] font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                                Ringkasan Belanja
                            </h2>
                            <p className="mt-0.5 text-sm text-[#6e6e73]">
                                Total untuk item yang kamu pilih.
                            </p>

                            <dl className="mt-5 space-y-3 border-t border-[#d2d2d7]/60 pt-4 text-sm">
                                <div className="flex items-center justify-between text-[#6e6e73]">
                                    <dt>Total item dipilih</dt>
                                    <dd className="font-semibold text-[#1d1d1f] tabular-nums">
                                        {selectedSummary.total_items} item
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between border-t border-[#d2d2d7]/60 pt-3">
                                    <dt className="font-semibold text-[#1d1d1f]">
                                        Total harga
                                    </dt>
                                    <dd className="font-heading text-xl font-semibold tracking-[-0.021em] text-[#1d1d1f] tabular-nums">
                                        {formatRupiah(
                                            selectedSummary.total_price,
                                        )}
                                    </dd>
                                </div>
                            </dl>

                            <div className="mt-5 space-y-2.5">
                                {canCheckout ? (
                                    <Button
                                        asChild
                                        className="w-full rounded-[980px]"
                                    >
                                        <Link href={checkoutHref}>
                                            Lanjut Checkout (
                                            {selectedSummary.total_items})
                                        </Link>
                                    </Button>
                                ) : (
                                    <Button
                                        type="button"
                                        disabled
                                        className="w-full rounded-[980px]"
                                    >
                                        Lanjut Checkout
                                    </Button>
                                )}

                                {selectedIds.length === 0 && (
                                    <p className="rounded-[8px] border-l-4 border-l-[#ff9500] bg-white px-3 py-2 text-xs font-medium text-[#9a5500]">
                                        Pilih minimal satu item untuk checkout.
                                    </p>
                                )}
                                {hasInvalidStock && (
                                    <p className="rounded-[8px] border-l-4 border-l-[#ff3b30] bg-white px-3 py-2 text-xs font-medium text-[#c92a22]">
                                        Ada item dengan stok tidak cukup.
                                        Perbarui jumlah atau hapus item
                                        tersebut.
                                    </p>
                                )}
                                {hasInvalidPreOrder && (
                                    <p className="rounded-[8px] border-l-4 border-l-[#ff3b30] bg-white px-3 py-2 text-xs font-medium text-[#c92a22]">
                                        Ada item pre-order yang melewati batas
                                        waktu atau di bawah jumlah minimal.
                                    </p>
                                )}
                            </div>
                        </aside>
                    </section>
                )}
            </div>

            {/* Mobile Sticky Checkout Bar (BottomNav auto-hidden on /cart) */}
            {items.length > 0 && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d2d2d7]/60 bg-white/85 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[20px] lg:hidden">
                    <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-[#6e6e73]">
                                Total ({selectedSummary.total_items} item)
                            </p>
                            <p className="truncate font-heading text-lg font-semibold text-[#1d1d1f] tabular-nums">
                                {formatRupiah(selectedSummary.total_price)}
                            </p>
                        </div>

                        {canCheckout ? (
                            <Button
                                asChild
                                className="shrink-0 rounded-[980px] px-6"
                            >
                                <Link href={checkoutHref}>Checkout</Link>
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                disabled
                                className="shrink-0 rounded-[980px] px-6"
                            >
                                Checkout
                            </Button>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

function QuantityStepper({ item }: { item: CartItem }) {
    return (
        <Form
            {...updateCartItem.form(item.id)}
            disableWhileProcessing
            className="space-y-1.5"
        >
            {({ processing, errors }) => (
                <>
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="submit"
                            name="quantity"
                            value={item.quantity - 1}
                            variant="outline"
                            size="icon"
                            className="border-[#d2d2d7] bg-white"
                            disabled={processing || item.quantity <= 1}
                            aria-label="Kurangi jumlah"
                        >
                            {processing ? (
                                <Spinner />
                            ) : (
                                <Minus className="size-4" aria-hidden="true" />
                            )}
                        </Button>
                        <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1f] tabular-nums">
                            {item.quantity}
                        </span>
                        <Button
                            type="submit"
                            name="quantity"
                            value={item.quantity + 1}
                            variant="outline"
                            size="icon"
                            className="border-[#d2d2d7] bg-white"
                            disabled={
                                processing ||
                                (!item.product.is_pre_order &&
                                    item.quantity >= item.product.stock)
                            }
                            aria-label="Tambah jumlah"
                        >
                            {processing ? (
                                <Spinner />
                            ) : (
                                <Plus className="size-4" aria-hidden="true" />
                            )}
                        </Button>
                    </div>
                    <InputError message={errors.quantity} />
                </>
            )}
        </Form>
    );
}

CartIndex.layout = {
    breadcrumbs: [
        {
            title: 'Keranjang',
            href: cartIndex(),
        },
    ],
    hideBottomNav: true,
};
