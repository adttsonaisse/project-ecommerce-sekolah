import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    MapPin,
    Minus,
    Package,
    Plus,
    ShoppingCart,
    Split,
    Store,
    Trash2,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { BuyerPage, BuyerPageTitle } from '@/components/buyer/buyer-page';
import InputError from '@/components/input-error';
import { BuyerNote } from '@/components/product/buyer-note';
import { VariantTag } from '@/components/product/variant-tag';
import { Alert } from '@/components/ui/alert';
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
import { cn } from '@/lib/utils';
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
    variant: { id: number; name: string; label: string | null } | null;
    needs_variant: boolean;
    note?: string | null;
    closed_reason?: string | null;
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
            <Badge variant="destructive">Pre-order ditutup</Badge>
        ) : (
            <Badge>Pre-order {product.pre_order_estimate_days} hari</Badge>
        );
    }

    return product.stock <= 0 ? (
        <Badge variant="destructive">Stok habis</Badge>
    ) : null;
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
    const hasMissingVariant = selectedItems.some((item) => item.needs_variant);
    const hasBlockingIssue =
        hasInvalidStock ||
        hasInvalidPreOrder ||
        hasMissingVariant ||
        selectedItems.some((item) => item.closed_reason);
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

    const groups = Object.values(
        items.reduce<Record<number, { outlet: string; items: CartItem[] }>>(
            (acc, item) => {
                const key = item.product.seller.id;
                acc[key] ??= { outlet: item.product.seller.name, items: [] };
                acc[key].items.push(item);

                return acc;
            },
            {},
        ),
    );
    const selectedOutlets = new Set(
        selectedItems.map((item) => item.product.seller.id),
    ).size;

    const checkoutButton = (className?: string) =>
        canCheckout ? (
            <Button asChild className={cn('h-[50px]', className)}>
                <Link href={checkoutHref}>
                    Lanjut checkout ({selectedSummary.total_items})
                </Link>
            </Button>
        ) : (
            <Button
                type="button"
                disabled
                className={cn('h-[50px]', className)}
            >
                Lanjut checkout
            </Button>
        );

    return (
        <>
            <Head title="Keranjang" />

            <BuyerPage className="pb-40 lg:pb-10">
                <BuyerPageTitle
                    title="Keranjang"
                    subtitle={`${summary.total_items} item dari ${groups.length} outlet · diambil di counter masing-masing outlet`}
                    actions={
                        <Button asChild variant="outline" className="bg-white">
                            <Link href={home()}>
                                <ArrowLeft
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                <span className="max-sm:hidden">
                                    Lanjut belanja
                                </span>
                            </Link>
                        </Button>
                    }
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                {items.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={ShoppingCart}
                        title="Keranjangmu masih kosong"
                        description="Temukan jajanan, perlengkapan sekolah, atau produk UP jurusan lalu masukkan ke keranjang."
                        action={{ label: 'Jelajahi katalog', href: home() }}
                    />
                ) : (
                    <section className="flex flex-col gap-[18px] lg:flex-row lg:items-start">
                        <div className="flex min-w-0 flex-1 flex-col gap-[18px]">
                            <label
                                htmlFor="select-all-cart"
                                className="flex cursor-pointer items-center gap-3 rounded-full bg-white px-5 py-3 text-[13px] font-bold text-ink"
                            >
                                <Checkbox
                                    id="select-all-cart"
                                    checked={allSelected}
                                    onCheckedChange={(checked) =>
                                        toggleAll(checked === true)
                                    }
                                />
                                <span className="flex-1">
                                    Pilih semua ({items.length} produk)
                                </span>
                                <span className="text-xs font-semibold text-subtle tabular-nums">
                                    {selectedIds.length} dipilih
                                </span>
                            </label>

                            {groups.map((group) => (
                                <article
                                    key={group.outlet}
                                    className="flex flex-col gap-4 rounded-[28px] bg-white p-4 sm:rounded-[32px] sm:p-6"
                                >
                                    <header className="flex items-center gap-3">
                                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft">
                                            <Store
                                                className="size-[18px] text-ink"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <h2 className="truncate text-[15px] font-extrabold text-ink">
                                                {group.outlet}
                                            </h2>
                                            <p className="truncate text-xs font-medium text-subtle">
                                                Disiapkan petugas piket · ambil
                                                di counter {group.outlet}
                                            </p>
                                        </div>
                                    </header>

                                    {group.items.map((item) => {
                                        const src = productImageUrl(
                                            item.product.image,
                                        );
                                        const isClosed =
                                            item.product.is_pre_order &&
                                            item.product.pre_order_status ===
                                                'closed';
                                        const poIssue = preOrderIssue(item);
                                        const stockIssue =
                                            !item.product.is_pre_order &&
                                            (item.product.stock <= 0 ||
                                                item.quantity >
                                                    item.product.stock);
                                        const isChecked = selectedIds.includes(
                                            item.id,
                                        );

                                        return (
                                            <div
                                                key={item.id}
                                                className="flex flex-col gap-2 border-t border-line pt-4"
                                            >
                                                <div className="flex items-center gap-3 sm:gap-4">
                                                    <Checkbox
                                                        id={`cart-item-${item.id}`}
                                                        aria-label={`Pilih ${item.product.name}`}
                                                        checked={isChecked}
                                                        onCheckedChange={(
                                                            checked,
                                                        ) =>
                                                            toggleItem(
                                                                item.id,
                                                                checked ===
                                                                    true,
                                                            )
                                                        }
                                                    />
                                                    <Link
                                                        href={catalogShow(
                                                            item.product.slug,
                                                        )}
                                                        className="aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-[14px] bg-canvas sm:w-14 sm:rounded-[16px]"
                                                    >
                                                        {src ? (
                                                            <img
                                                                src={src}
                                                                alt={
                                                                    item.product
                                                                        .name
                                                                }
                                                                width={56}
                                                                height={75}
                                                                loading="lazy"
                                                                className="size-full object-cover"
                                                            />
                                                        ) : (
                                                            <span className="flex size-full items-center justify-center text-subtle">
                                                                <Package
                                                                    className="size-5"
                                                                    aria-hidden="true"
                                                                />
                                                            </span>
                                                        )}
                                                    </Link>
                                                    <div className="min-w-0 flex-1">
                                                        <Link
                                                            href={catalogShow(
                                                                item.product
                                                                    .slug,
                                                            )}
                                                            className="line-clamp-2 text-sm font-bold text-ink hover:text-brand"
                                                        >
                                                            {item.product.name}
                                                        </Link>
                                                        <BuyerNote
                                                            note={item.note}
                                                        />
                                                        <div className="mt-1 flex flex-wrap items-center gap-2">
                                                            {item.variant && (
                                                                <VariantTag
                                                                    name={
                                                                        item
                                                                            .variant
                                                                            .name
                                                                    }
                                                                    label={
                                                                        item
                                                                            .variant
                                                                            .label
                                                                    }
                                                                />
                                                            )}
                                                            <span className="text-xs font-medium text-subtle tabular-nums">
                                                                {formatRupiah(
                                                                    item.product
                                                                        .price,
                                                                )}{' '}
                                                                / item
                                                            </span>
                                                            <StockBadge
                                                                product={
                                                                    item.product
                                                                }
                                                                closed={
                                                                    isClosed
                                                                }
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="hidden sm:block">
                                                        <QuantityStepper
                                                            item={item}
                                                        />
                                                    </div>
                                                    <p className="hidden w-24 text-right text-sm font-extrabold text-ink tabular-nums sm:block">
                                                        {formatRupiah(
                                                            item.subtotal,
                                                        )}
                                                    </p>
                                                    <Form
                                                        {...destroyCartItem.form(
                                                            item.id,
                                                        )}
                                                        disableWhileProcessing
                                                    >
                                                        {({ processing }) => (
                                                            <button
                                                                type="submit"
                                                                disabled={
                                                                    processing
                                                                }
                                                                aria-label={`Hapus ${item.product.name} dari keranjang`}
                                                                className="flex size-9 items-center justify-center rounded-full text-subtle transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] disabled:opacity-50"
                                                            >
                                                                {processing ? (
                                                                    <Spinner />
                                                                ) : (
                                                                    <Trash2
                                                                        className="size-4"
                                                                        aria-hidden="true"
                                                                    />
                                                                )}
                                                            </button>
                                                        )}
                                                    </Form>
                                                </div>

                                                <div className="flex items-center justify-between gap-3 pl-8 sm:hidden">
                                                    <QuantityStepper
                                                        item={item}
                                                    />
                                                    <p className="text-sm font-extrabold text-ink tabular-nums">
                                                        {formatRupiah(
                                                            item.subtotal,
                                                        )}
                                                    </p>
                                                </div>

                                                {(item.closed_reason ||
                                                    stockIssue ||
                                                    poIssue ||
                                                    item.needs_variant) && (
                                                    <Alert
                                                        variant="compact"
                                                        tone="danger"
                                                    >
                                                        {item.needs_variant
                                                            ? (item
                                                                  .invalid_reasons?.[0] ??
                                                              'Pilih varian produk ini lagi dari halaman produk.')
                                                            : (item.closed_reason ??
                                                              poIssue ??
                                                              (item.product
                                                                  .stock <= 0
                                                                  ? 'Stok produk sedang habis. Hapus item ini untuk lanjut checkout.'
                                                                  : `Stok tersisa ${item.product.stock} item. Kurangi jumlah pesanan.`))}
                                                    </Alert>
                                                )}
                                            </div>
                                        );
                                    })}
                                </article>
                            ))}
                        </div>

                        <aside className="flex flex-col gap-[18px] rounded-[28px] bg-white p-5 sm:rounded-[32px] sm:p-6 lg:sticky lg:top-28 lg:w-[380px] lg:shrink-0">
                            <h2 className="text-lg font-extrabold text-ink">
                                Ringkasan
                            </h2>

                            <InfoTile
                                icon={MapPin}
                                title="Ambil di setiap outlet"
                                description="Petugas piket di tiap outlet menyiapkan pesanan dan menyerahkannya di counter."
                            />
                            <InfoTile
                                icon={Wallet}
                                title="Pilih pembayaran di langkah berikutnya"
                                description="Metode pembayaran dan cara pengambilan diatur saat konfirmasi."
                            />

                            {groups.length > 0 && (
                                <div className="flex flex-col gap-2.5">
                                    <p className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                        Titik pengambilan
                                    </p>
                                    {groups.map((group) => (
                                        <div
                                            key={group.outlet}
                                            className="flex items-center gap-3"
                                        >
                                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft">
                                                <Store
                                                    className="size-3.5 text-ink"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-[13px] font-bold text-ink">
                                                    {group.outlet}
                                                </p>
                                                <p className="text-[11px] font-medium text-subtle">
                                                    {group.items.length} produk
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <dl className="flex flex-col gap-2 border-t border-line pt-4 text-[13px]">
                                <div className="flex items-center justify-between">
                                    <dt className="font-medium text-subtle">
                                        Subtotal ({selectedSummary.total_items}{' '}
                                        item)
                                    </dt>
                                    <dd className="font-bold text-ink tabular-nums">
                                        {formatRupiah(
                                            selectedSummary.total_price,
                                        )}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between border-t border-line pt-3">
                                    <dt className="text-sm font-extrabold text-ink">
                                        Total
                                    </dt>
                                    <dd className="text-2xl font-extrabold text-ink tabular-nums">
                                        {formatRupiah(
                                            selectedSummary.total_price,
                                        )}
                                    </dd>
                                </div>
                            </dl>

                            {selectedOutlets > 1 && (
                                <p className="flex items-center gap-2.5 rounded-[18px] bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink">
                                    <Split
                                        className="size-4 shrink-0 text-brand"
                                        aria-hidden="true"
                                    />
                                    Item dari {selectedOutlets} outlet disiapkan
                                    dan diambil di outlet masing-masing.
                                </p>
                            )}
                            {selectedIds.length === 0 && (
                                <Alert variant="compact" tone="warning">
                                    Pilih minimal satu item untuk checkout.
                                </Alert>
                            )}
                            {hasInvalidStock && (
                                <Alert variant="compact" tone="danger">
                                    Ada item dengan stok tidak cukup. Perbarui
                                    jumlah atau hapus item tersebut.
                                </Alert>
                            )}
                            {hasInvalidPreOrder && (
                                <Alert variant="compact" tone="danger">
                                    Ada item pre-order yang melewati batas waktu
                                    atau di bawah jumlah minimal.
                                </Alert>
                            )}

                            {checkoutButton('hidden w-full lg:inline-flex')}
                        </aside>
                    </section>
                )}
            </BuyerPage>

            {items.length > 0 && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] lg:hidden">
                    <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-subtle">
                                Total ({selectedSummary.total_items} item)
                            </p>
                            <p className="truncate text-lg font-extrabold text-ink tabular-nums">
                                {formatRupiah(selectedSummary.total_price)}
                            </p>
                        </div>
                        {checkoutButton('shrink-0 px-6')}
                    </div>
                </div>
            )}
        </>
    );
}

function InfoTile({
    icon: Icon,
    title,
    description,
}: {
    icon: typeof MapPin;
    title: string;
    description: string;
}) {
    return (
        <div className="flex gap-3.5 rounded-[22px] bg-canvas p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white">
                <Icon className="size-[18px] text-brand" aria-hidden="true" />
            </span>
            <div className="flex min-w-0 flex-col gap-[3px]">
                <p className="text-[13px] font-bold text-ink">{title}</p>
                <p className="text-xs leading-snug font-medium text-subtle">
                    {description}
                </p>
            </div>
        </div>
    );
}

function QuantityStepper({ item }: { item: CartItem }) {
    return (
        <Form
            {...updateCartItem.form(item.id)}
            disableWhileProcessing
            className="flex flex-col gap-1"
        >
            {({ processing, errors }) => (
                <>
                    <div className="flex items-center gap-1 rounded-full bg-canvas p-1">
                        <button
                            type="submit"
                            name="quantity"
                            value={item.quantity - 1}
                            className="flex size-8 items-center justify-center rounded-full bg-white text-ink disabled:opacity-40"
                            disabled={processing || item.quantity <= 1}
                            aria-label="Kurangi jumlah"
                        >
                            <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-7 text-center text-sm font-extrabold text-ink tabular-nums">
                            {processing ? (
                                <Spinner className="mx-auto size-3.5" />
                            ) : (
                                item.quantity
                            )}
                        </span>
                        <button
                            type="submit"
                            name="quantity"
                            value={item.quantity + 1}
                            className="flex size-8 items-center justify-center rounded-full bg-white text-ink disabled:opacity-40"
                            disabled={
                                processing ||
                                (!item.product.is_pre_order &&
                                    item.quantity >= item.product.stock)
                            }
                            aria-label="Tambah jumlah"
                        >
                            <Plus className="size-3.5" aria-hidden="true" />
                        </button>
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
