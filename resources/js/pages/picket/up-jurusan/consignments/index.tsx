import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    Check,
    CircleCheck,
    ImageOff,
    Loader2,
    MousePointerClick,
    Plus,
    ReceiptText,
    RefreshCw,
    Search,
    ShoppingCart,
    Store,
    X,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { AttachBuyerDialog } from '@/components/picket/attach-buyer-dialog';
import type { Buyer } from '@/components/picket/attach-buyer-dialog';
import { EndShiftDialog } from '@/components/picket/end-shift-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead } from '@/components/ui/modal-kit';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { shortOrderCode } from '@/lib/order-code';
import { productImageUrl } from '@/lib/product-image';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';
import { pos as picketPos, reports as picketReports } from '@/routes/picket';
import { store as storeSale } from '@/routes/picket/up-jurusan/sales';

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
    image: string | null;
    category: string | null;
};

type CartItem = PosProduct & { quantity: number };

type CompletedSale = {
    lines: { key: string; name: string; quantity: number; subtotal: number }[];
    total: number;
    received: number;
};

type Props = {
    up_jurusan: { id: number; name: string } | null;
    pos_products: PosProduct[];
    daily_report: {
        date: string;
        status: { code: 'open' | 'submitted'; label: string };
        total_sold: number;
        total_revenue: number;
    };
    order_items: { status: { code: string } }[];
    today_sales: {
        count: number;
        total: number;
        last_code: string | null;
        last_at: string | null;
    };
};

const LOW_STOCK = 3;
const QUICK_CASH = [20_000, 50_000, 100_000];

const rupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

const clock = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
          })
        : '';

const shortK = (value: number) => `${value / 1000}rb`;

export default function PicketPos({
    up_jurusan,
    pos_products,
    daily_report,
    today_sales,
    order_items,
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string; receipt_url?: string };
    };
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('all');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [cash, setCash] = useState('');
    const [buyer, setBuyer] = useState<Buyer | null>(null);
    const [ticketOpen, setTicketOpen] = useState(false);
    const [completed, setCompleted] = useState<CompletedSale | null>(null);

    const categories = useMemo(
        () =>
            [...new Set(pos_products.map((p) => p.category).filter(Boolean))]
                .map(String)
                .sort((a, b) => a.localeCompare(b, 'id')),
        [pos_products],
    );

    const products = useMemo(() => {
        const keyword = query.trim().toLowerCase();

        return pos_products.filter(
            (product) =>
                (category === 'all' || product.category === category) &&
                (!keyword ||
                    `${product.product_name} ${product.seller_name}`
                        .toLowerCase()
                        .includes(keyword)),
        );
    }, [pos_products, query, category]);

    const quantityOf = (key: string) =>
        cart.find((item) => item.key === key)?.quantity ?? 0;

    const setQuantity = (product: PosProduct, quantity: number) => {
        const next = Math.max(
            0,
            Math.min(quantity, product.available_quantity),
        );

        setCart((items) => {
            if (next === 0) {
                return items.filter((item) => item.key !== product.key);
            }

            return items.some((item) => item.key === product.key)
                ? items.map((item) =>
                      item.key === product.key
                          ? { ...item, quantity: next }
                          : item,
                  )
                : [...items, { ...product, quantity: next }];
        });
    };

    const clear = () => {
        setCart([]);
        setCash('');
        setBuyer(null);
    };

    const complete = (sale: CompletedSale) => {
        setCompleted(sale);
        setTicketOpen(false);
        clear();
    };

    const ticket = (
        <SaleTicket
            cart={cart}
            cash={cash}
            setCash={setCash}
            buyer={buyer}
            setBuyer={setBuyer}
            saleNumber={today_sales.count + 1}
            setQuantity={setQuantity}
            onClear={clear}
            onComplete={complete}
        />
    );
    const cartQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
    const cartTotal = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
    );
    const reportOpen = daily_report.status.code === 'open';

    return (
        <WorkspacePage className="pb-28 md:space-y-[18px] xl:pb-5">
            <Head title="Kasir POS" />

            <WorkspaceHeader
                title="Kasir POS"
                description="Catat pembelian langsung · stok dan laporan harian ikut terbarui otomatis"
                actions={
                    <>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink">
                            <Store className="size-4" aria-hidden />
                            {up_jurusan?.name ?? 'UP Jurusan'}
                        </span>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-semibold text-ink">
                            <span
                                className={cn(
                                    'size-2 rounded-full',
                                    reportOpen
                                        ? 'bg-[#16A34A]'
                                        : 'bg-[#94A3B8]',
                                )}
                                aria-hidden
                            />
                            {reportOpen
                                ? 'Laporan hari ini terbuka'
                                : 'Laporan hari ini terkirim'}
                        </span>
                        <EndShiftDialog
                            orders={order_items}
                            reportOpen={reportOpen}
                        />
                    </>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {flash.success && flash.receipt_url && (
                <div className="flex flex-wrap items-center gap-3 rounded-[24px] bg-[#DCFCE7] py-2.5 pr-2.5 pl-5 text-sm font-semibold text-[#15803D]">
                    <ReceiptText className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">
                        Penjualan tercatat · nota siap disimpan sebagai bukti.
                    </span>
                    <Link
                        href={safeInternalHref(
                            flash.receipt_url,
                            picketPos().url,
                        )}
                        className="inline-flex h-9 items-center rounded-full bg-[#15803D] px-4 text-xs font-bold text-white"
                    >
                        Lihat nota
                    </Link>
                </div>
            )}

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <div className="min-w-0 space-y-3.5">
                    <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3 rounded-[28px] bg-ink py-3 pr-3 pl-[22px]">
                        <Stat
                            value={String(today_sales.count)}
                            label="Penjualan langsung hari ini"
                        />
                        <Stat
                            value={rupiah(today_sales.total)}
                            label="Uang tunai terkumpul"
                        />
                        <span className="hidden flex-1 sm:block" />
                        {today_sales.last_code && (
                            <span className="inline-flex items-center gap-2 rounded-full bg-[#1E293B] px-3.5 py-[9px] text-xs font-semibold text-[#E2E8F0]">
                                <CircleCheck
                                    className="size-3.5 text-[#4ADE80]"
                                    aria-hidden
                                />
                                #{today_sales.last_code.split('-').pop()}{' '}
                                dicatat {clock(today_sales.last_at)}
                            </span>
                        )}
                        <Link
                            href={picketReports()}
                            className="inline-flex items-center rounded-full bg-white px-3.5 py-[9px] text-xs font-bold text-ink transition-colors hover:bg-white/90"
                        >
                            Laporan harian
                        </Link>
                    </div>

                    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                        <div
                            className="-mx-1 flex flex-1 [scrollbar-width:none] gap-2 overflow-x-auto px-1"
                            role="tablist"
                            aria-label="Kategori produk"
                        >
                            {['all', ...categories].map((key) => {
                                const active = category === key;

                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setCategory(key)}
                                        className={cn(
                                            'shrink-0 rounded-full px-4 py-[9px] text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                            active
                                                ? 'bg-ink text-white'
                                                : 'bg-white text-ink hover:bg-white/70',
                                        )}
                                    >
                                        {key === 'all' ? 'Semua' : key}
                                    </button>
                                );
                            })}
                        </div>
                        <label className="flex h-10 w-full shrink-0 items-center gap-2 rounded-full bg-white py-[9px] pr-2.5 pl-4 focus-within:ring-2 focus-within:ring-brand lg:w-60">
                            <Search
                                className="size-[15px] shrink-0 text-subtle"
                                aria-hidden
                            />
                            <input
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Cari produk atau seller"
                                aria-label="Cari produk POS"
                                className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-[#94A3B8]"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    className="grid size-6 place-items-center rounded-full bg-canvas text-subtle"
                                    aria-label="Hapus pencarian"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}
                        </label>
                    </div>

                    {products.length === 0 ? (
                        <div className="rounded-[28px] bg-white px-6 py-14 text-center">
                            <p className="text-sm font-bold text-ink">
                                {query || category !== 'all'
                                    ? 'Tidak ada produk yang cocok'
                                    : 'Belum ada stok untuk dijual'}
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                {query || category !== 'all'
                                    ? 'Coba kata kunci atau kategori lain.'
                                    : 'Terima barang titipan dulu di halaman Terima Barang.'}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                            {products.map((product) => (
                                <ProductTile
                                    key={product.key}
                                    product={product}
                                    quantity={quantityOf(product.key)}
                                    onAdd={() =>
                                        setQuantity(
                                            product,
                                            quantityOf(product.key) + 1,
                                        )
                                    }
                                />
                            ))}
                        </div>
                    )}
                </div>

                <aside className="hidden xl:sticky xl:top-5 xl:block xl:h-[calc(100dvh-7.5rem)]">
                    {ticket}
                </aside>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-40 p-3 xl:hidden">
                <button
                    type="button"
                    onClick={() => setTicketOpen(true)}
                    className="flex w-full items-center gap-3 rounded-full bg-ink py-3 pr-3 pl-5 text-left text-white shadow-[0_18px_48px_rgba(15,23,42,0.28)]"
                >
                    <ShoppingCart className="size-5 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 text-sm font-bold">
                        {cartQuantity === 0
                            ? 'Belum ada barang'
                            : `${cartQuantity} barang · ${rupiah(cartTotal)}`}
                    </span>
                    <span className="rounded-full bg-white px-4 py-2 text-xs font-bold text-ink">
                        Lihat tiket
                    </span>
                </button>
            </div>

            <Sheet open={ticketOpen} onOpenChange={setTicketOpen}>
                <SheetContent
                    side="bottom"
                    className="h-[88vh] rounded-t-[32px] border-0 bg-canvas px-3 pt-14 pb-3 xl:hidden"
                >
                    <SheetTitle className="sr-only">Tiket penjualan</SheetTitle>
                    <SheetDescription className="sr-only">
                        Barang yang akan dicatat di kasir POS
                    </SheetDescription>
                    {ticket}
                </SheetContent>
            </Sheet>
            <SaleCompleteDialog
                sale={completed}
                code={today_sales.last_code}
                at={today_sales.last_at}
                receiptUrl={
                    flash.receipt_url
                        ? safeInternalHref(flash.receipt_url)
                        : undefined
                }
                onClose={() => setCompleted(null)}
            />
        </WorkspacePage>
    );
}

function Stat({ value, label }: { value: string; label: string }) {
    return (
        <div className="space-y-0.5">
            <p className="text-base font-extrabold text-white tabular-nums">
                {value}
            </p>
            <p className="text-[11px] font-medium text-[#94A3B8]">{label}</p>
        </div>
    );
}

function ProductTile({
    product,
    quantity,
    onAdd,
}: {
    product: PosProduct;
    quantity: number;
    onAdd: () => void;
}) {
    const image = productImageUrl(product.image);
    const left = product.available_quantity - quantity;
    const low = product.available_quantity <= LOW_STOCK;

    return (
        <button
            type="button"
            onClick={onAdd}
            disabled={left <= 0}
            title={`${product.product_name} · ${product.seller_name}`}
            aria-label={`Tambah ${product.product_name}, ${product.price.toLocaleString('id-ID')} rupiah${quantity > 0 ? `, ${quantity} di tiket` : ''}`}
            className={cn(
                'group flex flex-col gap-2.5 rounded-[28px] bg-white p-2 text-left transition focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                quantity > 0
                    ? 'ring-2 ring-brand'
                    : 'ring-1 ring-transparent hover:ring-line',
                left <= 0 && 'cursor-not-allowed',
            )}
        >
            <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-[22px] bg-canvas">
                {image ? (
                    <img
                        src={image}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                ) : (
                    <span className="grid size-full place-items-center text-[#94A3B8]">
                        <ImageOff className="size-6" aria-hidden />
                    </span>
                )}
                {quantity > 0 && (
                    <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-brand text-[11px] font-extrabold text-white">
                        ×{quantity}
                    </span>
                )}
                {left <= 0 && (
                    <span className="absolute top-2 left-2 rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-white">
                        Stok habis
                    </span>
                )}
            </span>
            <span className="block space-y-1 px-2 pb-1.5">
                <span className="block truncate text-sm font-bold text-ink">
                    {product.product_name}
                </span>
                <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink tabular-nums">
                        {rupiah(product.price)}
                    </span>
                    <span
                        className={cn(
                            'shrink-0 text-[11px] font-semibold',
                            low ? 'text-[#B45309]' : 'text-subtle',
                        )}
                    >
                        {low
                            ? `sisa ${product.available_quantity}`
                            : `${product.available_quantity} stok`}
                    </span>
                </span>
            </span>
        </button>
    );
}

function SaleTicket({
    cart,
    cash,
    setCash,
    buyer,
    setBuyer,
    saleNumber,
    setQuantity,
    onClear,
    onComplete,
}: {
    cart: CartItem[];
    cash: string;
    setCash: (value: string) => void;
    buyer: Buyer | null;
    setBuyer: (buyer: Buyer | null) => void;
    saleNumber: number;
    setQuantity: (product: PosProduct, quantity: number) => void;
    onClear: () => void;
    onComplete: (sale: CompletedSale) => void;
}) {
    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
    );
    const items = cart.reduce((sum, item) => sum + item.quantity, 0);
    const cashId = useId();
    const received = Number(cash.replace(/\D/g, '')) || 0;
    const short = received > 0 && received < total;
    const change = received - total;
    const now = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return (
        <section
            aria-label="Tiket penjualan"
            className="flex h-full flex-col gap-3.5 rounded-[32px] bg-white p-6"
        >
            <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1 space-y-[3px]">
                    <h2 className="text-2xl font-extrabold text-ink">
                        Penjualan baru
                    </h2>
                    <p className="text-xs font-medium text-subtle">
                        Nota ke-{saleNumber} hari ini · pembeli langsung · {now}
                    </p>
                </div>
                {cart.length > 0 && (
                    <button
                        type="button"
                        onClick={onClear}
                        className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-[7px] text-xs font-bold text-ink hover:bg-line/70"
                    >
                        Kosongkan
                        <X className="size-3" aria-hidden />
                    </button>
                )}
            </div>

            <AttachBuyerDialog buyer={buyer} onBuyer={setBuyer} />

            <div className="h-px bg-line" />

            <div className="-mr-2 flex min-h-[120px] flex-1 flex-col gap-3.5 overflow-y-auto pr-2">
                {cart.map((item) => (
                    <div key={item.key} className="flex items-center gap-3">
                        <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="truncate text-sm font-bold text-ink">
                                {item.product_name}
                            </p>
                            <p className="truncate text-xs font-medium text-subtle">
                                {rupiah(item.price)} / pcs ·{' '}
                                {item.source === 'product'
                                    ? 'Produk UP'
                                    : item.seller_name}
                            </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 rounded-full bg-canvas p-1">
                            <StepButton
                                label={`Kurangi ${item.product_name}`}
                                onClick={() =>
                                    setQuantity(item, item.quantity - 1)
                                }
                            >
                                −
                            </StepButton>
                            <span className="w-6 text-center text-[13px] font-extrabold text-ink tabular-nums">
                                {item.quantity}
                            </span>
                            <StepButton
                                label={`Tambah ${item.product_name}`}
                                disabled={
                                    item.quantity >= item.available_quantity
                                }
                                onClick={() =>
                                    setQuantity(item, item.quantity + 1)
                                }
                            >
                                +
                            </StepButton>
                        </div>
                        <span className="w-[78px] shrink-0 text-right text-[13px] font-extrabold text-ink tabular-nums">
                            {rupiah(item.price * item.quantity)}
                        </span>
                    </div>
                ))}
                <span className="flex-1" />
                <p className="flex items-center justify-center gap-2 text-xs font-medium text-[#94A3B8]">
                    <MousePointerClick className="size-3.5" aria-hidden />
                    {cart.length === 0
                        ? 'Ketuk produk untuk mulai mencatat'
                        : 'Ketuk produk lain untuk menambah'}
                </p>
            </div>

            <div className="space-y-3 border-t border-line pt-4">
                <div className="flex items-center text-[13px]">
                    <span className="flex-1 font-medium text-subtle">
                        Barang
                    </span>
                    <span className="font-extrabold text-ink">{items}</span>
                </div>
                <div className="flex items-center">
                    <span className="flex-1 text-sm font-bold text-ink">
                        Total bayar
                    </span>
                    <span className="text-2xl font-extrabold text-ink tabular-nums">
                        {rupiah(total)}
                    </span>
                </div>
            </div>

            <div className="space-y-2.5">
                <label
                    htmlFor={cashId}
                    className="block text-xs font-bold text-ink"
                >
                    Uang diterima
                </label>
                <div className="flex items-center gap-2 rounded-full border border-line bg-[#F8FAFC] px-[18px] py-2.5 focus-within:ring-2 focus-within:ring-brand">
                    <span className="text-[15px] font-bold text-subtle">
                        Rp
                    </span>
                    <input
                        id={cashId}
                        inputMode="numeric"
                        value={received ? received.toLocaleString('id-ID') : ''}
                        onChange={(event) => setCash(event.target.value)}
                        placeholder="0"
                        className="min-w-0 flex-1 bg-transparent text-lg font-extrabold text-ink outline-none placeholder:text-[#CBD5E1]"
                    />
                </div>
                <div className="grid grid-cols-4 gap-2">
                    {[total, ...QUICK_CASH].map((amount, index) => {
                        const active = received > 0 && received === amount;

                        return (
                            <button
                                key={index}
                                type="button"
                                disabled={amount === 0}
                                onClick={() => setCash(String(amount))}
                                className={cn(
                                    'rounded-full py-2 text-xs font-bold transition-colors disabled:opacity-50',
                                    active
                                        ? 'bg-ink text-white'
                                        : 'bg-canvas text-ink hover:bg-line/70',
                                )}
                            >
                                {index === 0 ? 'Uang pas' : shortK(amount)}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div
                className={cn(
                    'flex items-center rounded-[20px] px-[18px] py-3.5',
                    short
                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                        : 'bg-brand-soft text-[#4338CA]',
                )}
                aria-live="polite"
            >
                <span className="flex-1 text-[13px] font-bold">
                    {short ? 'Uang kurang' : 'Kembalian'}
                </span>
                <span className="text-[22px] font-extrabold tabular-nums">
                    {rupiah(received > 0 ? Math.abs(change) : 0)}
                </span>
            </div>

            <Form
                {...storeSale.form()}
                onSuccess={() =>
                    onComplete({
                        lines: cart.map((item) => ({
                            key: item.key,
                            name: item.product_name,
                            quantity: item.quantity,
                            subtotal: item.price * item.quantity,
                        })),
                        total,
                        received,
                    })
                }
                className="space-y-2"
            >
                {({ processing, errors }) => (
                    <>
                        {cart.map((item, index) => (
                            <div key={item.key} hidden>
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
                        {buyer && (
                            <input
                                type="hidden"
                                name="buyer_id"
                                value={buyer.id}
                            />
                        )}
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={onClear}
                                disabled={cart.length === 0}
                                className="grid shrink-0 place-items-center rounded-full bg-canvas px-[18px] py-3.5 text-ink transition-colors hover:bg-line/70 disabled:opacity-50"
                                aria-label="Batalkan penjualan"
                            >
                                <X className="size-4" aria-hidden />
                            </button>
                            <button
                                type="submit"
                                disabled={
                                    processing || cart.length === 0 || short
                                }
                                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-[18px] py-3.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                            >
                                {processing ? (
                                    <Loader2
                                        className="size-4 animate-spin"
                                        aria-hidden
                                    />
                                ) : (
                                    <Check className="size-4" aria-hidden />
                                )}
                                {processing
                                    ? 'Mencatat...'
                                    : `Catat penjualan · ${rupiah(total)}`}
                            </button>
                        </div>
                        <InputError
                            message={
                                errors.report ??
                                errors.buyer_id ??
                                errors.items ??
                                errors.quantity ??
                                errors['items.0.quantity']
                            }
                        />
                    </>
                )}
            </Form>

            <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-subtle">
                <RefreshCw className="size-3" aria-hidden />
                Stok & laporan hari ini terbarui otomatis
            </p>
        </section>
    );
}

function StepButton({
    label,
    disabled,
    onClick,
    children,
}: {
    label: string;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            className="grid size-[26px] place-items-center rounded-full bg-white text-sm leading-none font-bold text-ink transition-colors hover:bg-brand-soft disabled:opacity-40"
        >
            {children}
        </button>
    );
}

PicketPos.layout = {
    breadcrumbs: [
        { title: 'Terima Barang', href: '/picket/receiving' },
        { title: 'Kasir POS', href: '/picket/pos' },
    ],
};

function SaleCompleteDialog({
    sale,
    code,
    at,
    receiptUrl,
    onClose,
}: {
    sale: CompletedSale | null;
    code: string | null;
    at: string | null;
    receiptUrl?: string;
    onClose: () => void;
}) {
    const change = sale ? sale.received - sale.total : 0;

    return (
        <Dialog
            open={sale !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="sm:max-w-[440px]">
                {sale && (
                    <>
                        <ModalHead icon={CircleCheck} tone="success">
                            <DialogTitle>Penjualan selesai</DialogTitle>
                            <DialogDescription>
                                {[
                                    code ? shortOrderCode(code) : null,
                                    at ? clock(at) : null,
                                    'tunai',
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </DialogDescription>
                        </ModalHead>
                        <div className="flex flex-col gap-1 rounded-[24px] bg-ink p-5">
                            <span className="text-xs font-medium text-[#CBD5E1]">
                                {sale.received > 0
                                    ? 'Kembalian'
                                    : 'Total dibayar'}
                            </span>
                            <span className="text-[36px] leading-tight font-extrabold text-white tabular-nums">
                                {rupiah(
                                    sale.received > 0 ? change : sale.total,
                                )}
                            </span>
                            <span className="text-xs font-medium text-[#94A3B8]">
                                {sale.received > 0
                                    ? `Diterima ${rupiah(sale.received)} · total ${rupiah(sale.total)}`
                                    : 'Uang diterima tidak diisi'}
                            </span>
                        </div>
                        <ul className="flex flex-col gap-2">
                            {sale.lines.map((line) => (
                                <li
                                    key={line.key}
                                    className="flex items-center gap-2 text-xs"
                                >
                                    <span className="font-medium text-subtle tabular-nums">
                                        {line.quantity} ×
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-semibold text-ink">
                                        {line.name}
                                    </span>
                                    <span className="font-bold text-ink tabular-nums">
                                        {rupiah(line.subtotal)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <DialogFooter>
                            {receiptUrl && (
                                <Button asChild variant="outline">
                                    <a
                                        href={receiptUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Cetak nota
                                    </a>
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={onClose}
                            >
                                <Plus className="size-4" aria-hidden />
                                Penjualan baru
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
