import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    CreditCard,
    Loader2,
    Minus,
    Package,
    Plus,
    ReceiptText,
    Search,
    ShoppingCart,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    WorkspaceEmptyState,
    WorkspaceFilterBar,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';

type PosProduct = {
    /** Unique per POS line: a UP product with variants has one line per variant. */
    key: string;
    id: number;
    variant_id: number | null;
    source: 'consignment' | 'product';
    seller_name: string;
    product_name: string;
    price: number;
    available_quantity: number;
};

type DailyReportItem = {
    product_name: string;
    quantity: number;
    subtotal: number;
};

type CartItem = PosProduct & {
    quantity: number;
};

type Props = {
    up_jurusan: { id: number; name: string } | null;
    pos_products: PosProduct[];
    daily_report: {
        date: string;
        total_sold: number;
        total_revenue: number;
        items: DailyReportItem[];
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

export default function PicketUpJurusanConsignments({
    up_jurusan,
    pos_products,
    daily_report,
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string; receipt_url?: string };
    };
    const [query, setQuery] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [filter, setFilter] = useState<'all' | 'low' | 'cart'>('all');
    const [mobileCartOpen, setMobileCartOpen] = useState(false);

    const lowStockCount = pos_products.filter(
        (p) => p.available_quantity <= 3,
    ).length;

    const filteredProducts = useMemo(() => {
        let base = pos_products;

        if (filter === 'low') {
            base = base.filter((p) => p.available_quantity <= 3);
        }

        if (filter === 'cart') {
            base = base.filter((p) => cart.some((c) => c.key === p.key));
        }

        const keyword = query.trim().toLowerCase();

        if (!keyword) {
            return base;
        }

        return base.filter((product) =>
            `${product.product_name} ${product.seller_name}`
                .toLowerCase()
                .includes(keyword),
        );
    }, [pos_products, query, filter, cart]);

    const cartSubtotal = cart.reduce(
        (total, item) => total + item.price * item.quantity,
        0,
    );
    const cartQuantity = cart.reduce((total, item) => total + item.quantity, 0);

    const setQuantity = (product: PosProduct, quantity: number) => {
        const nextQuantity = Math.max(
            0,
            Math.min(quantity, product.available_quantity),
        );
        setCart((items) => {
            const exists = items.some((item) => item.key === product.key);

            if (nextQuantity === 0) {
                return items.filter((item) => item.key !== product.key);
            }

            if (exists) {
                return items.map((item) =>
                    item.key === product.key
                        ? { ...item, quantity: nextQuantity }
                        : item,
                );
            }

            return [...items, { ...product, quantity: nextQuantity }];
        });
    };

    const quantityFor = (product: PosProduct) =>
        cart.find((item) => item.key === product.key)?.quantity ?? 0;

    return (
        <WorkspacePage className="pb-28 xl:pb-6">
            <Head title="POS UP Jurusan" />

            <WorkspaceHeader
                title="POS Petugas Piket"
                description="Pilih produk yang keluar lalu catat penjualan tunai. Stok otomatis berkurang dan masuk ke laporan harian."
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={up_jurusan?.name ?? 'UP Jurusan'}
                    />
                }
            />

            <WorkspaceStatGrid columns={3}>
                <WorkspaceStatCard
                    label="Produk Aktif"
                    value={pos_products.length}
                    hint="Siap dijual di kasir POS"
                    icon={<Package className="size-4" />}
                    tone="primary"
                />
                <WorkspaceStatCard
                    label="Terjual Hari Ini"
                    value={daily_report.total_sold}
                    hint={`Tanggal ${daily_report.date}`}
                    icon={<ShoppingCart className="size-4" />}
                    tone="default"
                />
                <WorkspaceStatCard
                    label="Omzet Hari Ini"
                    value={formatRupiah(daily_report.total_revenue)}
                    hint="Total penjualan tunai"
                    icon={<Wallet className="size-4" />}
                    tone="success"
                />
            </WorkspaceStatGrid>

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {flash.success && flash.receipt_url && (
                <Alert className="border-l-[#16A34A] bg-[#16A34A]/10 text-[#15803D] *:data-[slot=alert-description]:text-[#15803D] *:[svg]:text-[#15803D]">
                    <ReceiptText className="size-4" />
                    <AlertTitle>Penjualan Tercatat</AlertTitle>
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                        <span>
                            Nota berhasil dibuat. Simpan sebagai bukti
                            transaksi.
                        </span>
                        <Button
                            asChild
                            size="sm"
                            className="min-h-11 bg-[#15803D] text-white hover:bg-[#15803D]/90 sm:min-h-9"
                        >
                            <Link
                                href={safeInternalHref(
                                    flash.receipt_url,
                                    '/picket/pos',
                                )}
                            >
                                <ReceiptText className="size-4" />
                                Lihat Nota
                            </Link>
                        </Button>
                    </AlertDescription>
                </Alert>
            )}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="space-y-6">
                    <WorkspaceFilterBar>
                        <div className="flex w-full flex-col gap-3">
                            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                <div className="flex gap-2 overflow-x-auto pb-1">
                                    {(
                                        [
                                            {
                                                key: 'all',
                                                label: `Semua (${pos_products.length})`,
                                            },
                                            {
                                                key: 'low',
                                                label: `Stok rendah (${lowStockCount})`,
                                            },
                                            {
                                                key: 'cart',
                                                label: `Di keranjang (${cart.length})`,
                                            },
                                        ] as const
                                    ).map((pill) => {
                                        const active = filter === pill.key;

                                        return (
                                            <button
                                                key={pill.key}
                                                type="button"
                                                onClick={() =>
                                                    setFilter(
                                                        pill.key as typeof filter,
                                                    )
                                                }
                                                className={cn(
                                                    'min-h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors sm:min-h-9',
                                                    active
                                                        ? 'bg-brand text-white'
                                                        : 'bg-canvas text-ink hover:bg-line',
                                                )}
                                                aria-pressed={active}
                                            >
                                                {pill.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="relative w-full lg:w-72">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
                                    <Input
                                        value={query}
                                        onChange={(event) =>
                                            setQuery(event.target.value)
                                        }
                                        placeholder="Cari produk atau seller..."
                                        className="pr-10 pl-9"
                                        aria-label="Cari produk POS"
                                    />
                                    {query && (
                                        <button
                                            type="button"
                                            onClick={() => setQuery('')}
                                            className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[12px] text-subtle hover:bg-white hover:text-ink"
                                            aria-label="Hapus pencarian"
                                        >
                                            <X className="size-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </WorkspaceFilterBar>

                    {filteredProducts.length === 0 ? (
                        <WorkspaceSection noPadding>
                            <WorkspaceEmptyState
                                icon={<Package className="size-5" />}
                                title={
                                    query || filter !== 'all'
                                        ? 'Tidak ada produk ditemukan'
                                        : 'Belum ada stok aktif'
                                }
                                description={
                                    query || filter !== 'all'
                                        ? 'Coba kata kunci lain atau ubah filter yang aktif.'
                                        : 'Terima barang titipan terlebih dahulu di halaman Penerimaan.'
                                }
                                action={
                                    query || filter !== 'all'
                                        ? {
                                              label: 'Reset Filter',
                                              onClick: () => {
                                                  setQuery('');
                                                  setFilter('all');
                                              },
                                          }
                                        : undefined
                                }
                            />
                        </WorkspaceSection>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                            {filteredProducts.map((product) => {
                                const quantity = quantityFor(product);
                                const isLow = product.available_quantity <= 3;
                                const isInCart = quantity > 0;

                                return (
                                    <article
                                        key={product.key}
                                        className={cn(
                                            'flex flex-col overflow-hidden rounded-[24px] bg-white transition-all duration-200',
                                            isInCart
                                                ? 'ring-2 ring-brand'
                                                : 'hover:bg-white/70',
                                        )}
                                    >
                                        <div className="flex flex-1 flex-col gap-3 p-4">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <p className="line-clamp-2 text-sm leading-5 font-semibold text-ink">
                                                        {product.product_name}
                                                    </p>
                                                    <p className="mt-1 truncate text-xs text-subtle">
                                                        {product.seller_name}
                                                    </p>
                                                    <div className="mt-2">
                                                        <WorkspaceStatusBadge
                                                            tone={
                                                                product.source ===
                                                                'product'
                                                                    ? 'info'
                                                                    : 'success'
                                                            }
                                                            label={
                                                                product.source ===
                                                                'product'
                                                                    ? 'Produk UP'
                                                                    : 'Titipan Seller'
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                                <WorkspaceStatusBadge
                                                    tone={
                                                        isLow
                                                            ? 'warning'
                                                            : 'success'
                                                    }
                                                    label={`Stok ${product.available_quantity}`}
                                                    className="shrink-0"
                                                />
                                            </div>

                                            <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                                                <p className="text-sm font-semibold text-ink tabular-nums">
                                                    {formatRupiah(
                                                        product.price,
                                                    )}
                                                </p>
                                                <Stepper
                                                    value={quantity}
                                                    onMinus={() =>
                                                        setQuantity(
                                                            product,
                                                            quantity - 1,
                                                        )
                                                    }
                                                    onPlus={() =>
                                                        setQuantity(
                                                            product,
                                                            quantity + 1,
                                                        )
                                                    }
                                                />
                                            </div>
                                        </div>
                                        <Button
                                            type="button"
                                            onClick={() =>
                                                setQuantity(
                                                    product,
                                                    quantity || 1,
                                                )
                                            }
                                            variant={
                                                isInCart
                                                    ? 'secondary'
                                                    : 'default'
                                            }
                                            className="min-h-11 w-full rounded-none border-t border-line/60 font-semibold"
                                        >
                                            <ShoppingCart className="size-4" />
                                            {isInCart
                                                ? 'Perbarui Jumlah'
                                                : 'Tambah ke Keranjang'}
                                        </Button>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </div>

                <aside className="hidden xl:sticky xl:top-6 xl:block xl:h-fit">
                    <CartPanel
                        cart={cart}
                        cartQuantity={cartQuantity}
                        cartSubtotal={cartSubtotal}
                        setQuantity={setQuantity}
                        setCart={setCart}
                    />
                </aside>
            </div>

            <div className="xl:hidden">
                <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line/60 bg-white/85 backdrop-blur-[20px]">
                    <div className="mx-auto max-w-7xl px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-white">
                                        <ShoppingCart className="size-4" />
                                    </span>
                                    {cart.length === 0
                                        ? 'Keranjang kosong'
                                        : `${cartQuantity} item (${formatRupiah(cartSubtotal)})`}
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                                {cart.length > 0 && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setCart([])}
                                        className="hidden min-h-11 text-[#B91C1C] hover:bg-danger/10 sm:inline-flex"
                                    >
                                        Kosongkan
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant={
                                        cart.length > 0 ? 'default' : 'outline'
                                    }
                                    onClick={() => setMobileCartOpen((o) => !o)}
                                    className="min-h-11"
                                    aria-expanded={mobileCartOpen}
                                    aria-controls="mobile-cart-sheet"
                                >
                                    {mobileCartOpen
                                        ? 'Tutup'
                                        : `Keranjang (${cart.length})`}
                                </Button>
                            </div>
                        </div>

                        {mobileCartOpen && (
                            <div
                                id="mobile-cart-sheet"
                                className="mt-3 max-h-[60vh] overflow-auto rounded-[24px] border border-line/60 bg-canvas"
                            >
                                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line/60 bg-canvas px-4 py-3">
                                    <h2 className="font-semibold text-ink">
                                        Detail Keranjang POS
                                    </h2>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => setMobileCartOpen(false)}
                                        aria-label="Tutup keranjang"
                                        className="size-10"
                                    >
                                        <X className="size-4" />
                                    </Button>
                                </div>
                                <div className="p-4">
                                    <CartPanel
                                        cart={cart}
                                        cartQuantity={cartQuantity}
                                        cartSubtotal={cartSubtotal}
                                        setQuantity={setQuantity}
                                        setCart={setCart}
                                        compact
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </WorkspacePage>
    );
}

function CartPanel({
    cart,
    cartQuantity,
    cartSubtotal,
    setQuantity,
    setCart,
    compact = false,
}: {
    cart: CartItem[];
    cartQuantity: number;
    cartSubtotal: number;
    setQuantity: (p: PosProduct, q: number) => void;
    setCart: (v: CartItem[]) => void;
    compact?: boolean;
}) {
    const inner = (
        <>
            {!compact && (
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <h2 className="text-base font-semibold tracking-tight text-ink">
                            Detail Keranjang POS
                        </h2>
                        <p className="text-xs text-subtle">
                            {cartQuantity} item dipilih
                        </p>
                    </div>
                    {cart.length > 0 && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setCart([])}
                            className="text-[#B91C1C] hover:bg-danger/10"
                        >
                            <Trash2 className="size-4" />
                            Kosongkan
                        </Button>
                    )}
                </div>
            )}

            <div className="space-y-2.5">
                {cart.length === 0 ? (
                    <div className="rounded-[16px] border border-dashed border-line bg-canvas p-6 text-center">
                        <div className="mx-auto grid size-10 place-items-center rounded-[16px] bg-white text-subtle">
                            <ShoppingCart className="size-5" />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-ink">
                            Keranjang masih kosong
                        </p>
                        <p className="mt-1 text-xs leading-5 text-subtle">
                            Pilih produk dari daftar di sebelah kiri.
                        </p>
                    </div>
                ) : (
                    cart.map((item) => (
                        <div
                            key={item.key}
                            className="rounded-[16px] bg-canvas p-3"
                        >
                            <div className="flex justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="line-clamp-2 text-sm leading-5 font-semibold text-ink">
                                        {item.product_name}
                                    </p>
                                    <p className="mt-0.5 truncate text-xs text-subtle">
                                        {item.seller_name}
                                    </p>
                                    <div className="mt-1.5">
                                        <WorkspaceStatusBadge
                                            tone={
                                                item.source === 'product'
                                                    ? 'info'
                                                    : 'success'
                                            }
                                            label={
                                                item.source === 'product'
                                                    ? 'Produk UP'
                                                    : 'Titipan'
                                            }
                                        />
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setQuantity(item, 0)}
                                    className="size-10 shrink-0 text-subtle hover:bg-danger/10 hover:text-[#B91C1C]"
                                    aria-label={`Hapus ${item.product_name} dari keranjang`}
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-3">
                                <p className="text-sm font-semibold text-ink tabular-nums">
                                    {formatRupiah(item.price * item.quantity)}
                                </p>
                                <Stepper
                                    value={item.quantity}
                                    onMinus={() =>
                                        setQuantity(item, item.quantity - 1)
                                    }
                                    onPlus={() =>
                                        setQuantity(item, item.quantity + 1)
                                    }
                                />
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="mt-4 rounded-[16px] bg-canvas p-4">
                <div className="flex justify-between text-sm">
                    <span className="text-subtle">Subtotal</span>
                    <span className="font-semibold text-ink tabular-nums">
                        {formatRupiah(cartSubtotal)}
                    </span>
                </div>
                <div className="mt-2 flex justify-between border-t border-line/60 pt-2.5 text-base">
                    <span className="font-semibold text-ink">Total</span>
                    <span className="text-lg font-semibold text-ink tabular-nums">
                        {formatRupiah(cartSubtotal)}
                    </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-subtle">
                    Tunai. Stok otomatis tercatat ke laporan harian.
                </p>
            </div>

            <Form
                action="/picket/up-jurusan/sales"
                method="post"
                className="mt-4"
                onSuccess={() => setCart([])}
            >
                {({ processing, errors }) => (
                    <>
                        {cart.map((item, index) => (
                            <div key={item.key}>
                                <input
                                    type="hidden"
                                    name={`items[${index}][id]`}
                                    value={item.id}
                                />
                                <input
                                    type="hidden"
                                    name={`items[${index}][source]`}
                                    value={item.source}
                                />
                                {item.variant_id !== null && (
                                    <input
                                        type="hidden"
                                        name={`items[${index}][variant_id]`}
                                        value={item.variant_id}
                                    />
                                )}
                                <input
                                    type="hidden"
                                    name={`items[${index}][quantity]`}
                                    value={item.quantity}
                                />
                            </div>
                        ))}
                        <Button
                            type="submit"
                            disabled={processing || cart.length === 0}
                            className="min-h-11 w-full bg-[#16A34A] font-semibold text-white hover:opacity-90 disabled:opacity-60"
                        >
                            {processing ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <CreditCard className="size-4" />
                            )}
                            {processing ? 'Memproses...' : 'Catat Penjualan'}
                        </Button>
                        <InputError
                            message={
                                errors.report ??
                                errors.items ??
                                errors.quantity ??
                                errors['items.0.quantity']
                            }
                        />
                        {cart.length === 0 && (
                            <p className="mt-2 text-center text-xs text-subtle">
                                Tambah minimal 1 produk untuk melanjutkan.
                            </p>
                        )}
                    </>
                )}
            </Form>
        </>
    );

    if (compact) {
        return inner;
    }

    return <WorkspaceSection>{inner}</WorkspaceSection>;
}

function Stepper({
    value,
    onMinus,
    onPlus,
}: {
    value: number;
    onMinus: () => void;
    onPlus: () => void;
}) {
    return (
        <div className="flex items-center rounded-[16px] border border-line/60 bg-canvas p-0.5">
            <Button
                type="button"
                variant="ghost"
                onClick={onMinus}
                disabled={value === 0}
                className="size-10 rounded-[12px] text-ink hover:bg-white disabled:opacity-40 sm:size-8"
                aria-label="Kurangi jumlah"
            >
                <Minus className="size-4" />
            </Button>
            <span className="w-8 text-center text-sm font-semibold text-ink tabular-nums">
                {value}
            </span>
            <Button
                type="button"
                variant="default"
                onClick={onPlus}
                className="size-10 rounded-[12px] sm:size-8"
                aria-label="Tambah jumlah"
            >
                <Plus className="size-4" />
            </Button>
        </div>
    );
}

PicketUpJurusanConsignments.layout = {
    breadcrumbs: [
        { title: 'Terima Barang', href: '/picket/receiving' },
        { title: 'POS Terminal', href: '/picket/pos' },
    ],
};
