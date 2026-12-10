import { router } from '@inertiajs/react';
import { Check, PackagePlus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { PhotoPicker } from '@/components/photo-picker';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    ModalField,
    ModalGroup,
    ModalHead,
    ModalStepper,
} from '@/components/ui/modal-kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { formatRupiah } from '@/lib/format';
import { store } from '@/routes/seller/inventory/receipts';

export type Receivable = {
    key: string;
    product_id: number;
    variant_id: number | null;
    name: string;
    stock: number;
    unit_cost: number;
};

type Line = { product: Receivable; quantity: number; cost: number };

const inputClass =
    'h-11 w-full rounded-full border border-line bg-white px-4 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20';

/** SmeCart "Seller Inventory · Receive Stock". */
export function ReceiveStockDrawer({
    open,
    onOpenChange,
    data,
    preselect = [],
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: { products: Receivable[]; suppliers: string[] } | undefined;
    /** Product ids to start with. */
    preselect?: { id: number; quantity: number }[];
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent variant="drawer">
                <ModalHead icon={PackagePlus}>
                    <DialogTitle>Terima stok</DialogTitle>
                    <DialogDescription>
                        Catat barang yang datang dari pemasok
                    </DialogDescription>
                </ModalHead>
                {data ? (
                    <ReceiveBody
                        products={data.products}
                        suppliers={data.suppliers}
                        preselect={preselect}
                        onDone={() => onOpenChange(false)}
                    />
                ) : (
                    <div className="flex flex-col gap-3">
                        <Skeleton className="h-11 rounded-full" />
                        <Skeleton className="h-16 rounded-[16px]" />
                        <Skeleton className="h-16 rounded-[16px]" />
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

function ReceiveBody({
    products,
    suppliers,
    preselect,
    onDone,
}: {
    products: Receivable[];
    suppliers: string[];
    preselect: { id: number; quantity: number }[];
    onDone: () => void;
}) {
    const [supplier, setSupplier] = useState('');
    const [date, setDate] = useState(() =>
        new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }),
    );
    const [lines, setLines] = useState<Line[]>(() =>
        preselect.flatMap(({ id, quantity }) => {
            const product = products.find((item) => item.product_id === id);

            return product
                ? [{ product, quantity, cost: product.unit_cost }]
                : [];
        }),
    );
    const [query, setQuery] = useState('');
    const [photos, setPhotos] = useState<File[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    const matches = useMemo(() => {
        const text = query.trim().toLowerCase();
        const taken = new Set(lines.map((line) => line.product.key));

        return products
            .filter(
                (product) =>
                    !taken.has(product.key) &&
                    product.name.toLowerCase().includes(text),
            )
            .slice(0, 6);
    }, [lines, products, query]);

    const change = (key: string, patch: Partial<Line>) =>
        setLines((list) =>
            list.map((line) =>
                line.product.key === key ? { ...line, ...patch } : line,
            ),
        );

    const items = lines.reduce((sum, line) => sum + line.quantity, 0);
    const total = lines.reduce(
        (sum, line) => sum + line.quantity * line.cost,
        0,
    );

    const save = () =>
        router.post(
            store().url,
            {
                supplier: supplier.trim() || null,
                received_on: date,
                items: lines.map((line) => ({
                    product_id: line.product.product_id,
                    variant_id: line.product.variant_id,
                    quantity: line.quantity,
                    unit_cost: line.cost,
                })),
                ...(photos[0] ? { photo: photos[0] } : {}),
            },
            {
                preserveScroll: true,
                forceFormData: photos.length > 0,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onDone,
                onError: (errors) =>
                    setError(
                        Object.values(errors)[0] ?? 'Stok gagal disimpan.',
                    ),
            },
        );

    return (
        <>
            <div className="grid gap-3 sm:grid-cols-2">
                <ModalField label="Pemasok" htmlFor="receive-supplier">
                    <input
                        id="receive-supplier"
                        list="receive-suppliers"
                        value={supplier}
                        maxLength={255}
                        onChange={(event) => setSupplier(event.target.value)}
                        placeholder="Nama toko (opsional)"
                        className={inputClass}
                    />
                    <datalist id="receive-suppliers">
                        {suppliers.map((name) => (
                            <option key={name} value={name} />
                        ))}
                    </datalist>
                </ModalField>
                <ModalField label="Tanggal" htmlFor="receive-date">
                    <input
                        id="receive-date"
                        type="date"
                        value={date}
                        onChange={(event) => setDate(event.target.value)}
                        className={inputClass}
                    />
                </ModalField>
            </div>

            <ModalGroup label="Barang diterima">
                <div className="flex flex-col gap-2">
                    {lines.map(({ product, quantity, cost }) => (
                        <div
                            key={product.key}
                            className="flex flex-wrap items-center gap-2.5 rounded-[16px] bg-canvas px-3 py-2.5"
                        >
                            <div className="min-w-0 flex-1 basis-40">
                                <p className="truncate text-[13px] font-bold text-ink">
                                    {product.name}
                                </p>
                                <p className="flex items-center gap-1 text-[11px] font-medium text-subtle">
                                    Sisa {product.stock} · modal Rp
                                    <input
                                        inputMode="numeric"
                                        aria-label={`Harga modal ${product.name}`}
                                        value={
                                            cost === 0
                                                ? ''
                                                : cost.toLocaleString('id-ID')
                                        }
                                        placeholder="0"
                                        onChange={(event) =>
                                            change(product.key, {
                                                cost: Math.min(
                                                    100_000_000,
                                                    Number(
                                                        event.target.value.replace(
                                                            /\D/g,
                                                            '',
                                                        ),
                                                    ),
                                                ),
                                            })
                                        }
                                        className="w-20 border-b border-dashed border-subtle/50 bg-transparent font-bold text-ink outline-none focus-visible:border-brand"
                                    />
                                </p>
                            </div>
                            <ModalStepper
                                label={`Jumlah ${product.name}`}
                                value={quantity}
                                min={1}
                                max={10000}
                                onChange={(next) =>
                                    change(product.key, { quantity: next })
                                }
                                editable
                            />
                            <button
                                type="button"
                                aria-label={`Hapus ${product.name}`}
                                onClick={() =>
                                    setLines((list) =>
                                        list.filter(
                                            (line) =>
                                                line.product.key !==
                                                product.key,
                                        ),
                                    )
                                }
                                className="flex size-7 shrink-0 items-center justify-center rounded-full text-subtle outline-none hover:bg-line hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/35"
                            >
                                <X className="size-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    ))}

                    <div className="overflow-hidden rounded-[16px] border border-line">
                        <label className="flex items-center gap-2 px-3 py-2.5">
                            <Search
                                className="size-4 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                            <input
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Cari produk untuk ditambah"
                                aria-label="Cari produk"
                                className="min-w-0 flex-1 bg-transparent text-[13px] font-bold text-ink outline-none placeholder:text-brand"
                            />
                        </label>
                        {(query.trim() !== '' || lines.length === 0) && (
                            <ul className="border-t border-line">
                                {matches.map((product) => (
                                    <li key={product.key}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setLines((list) => [
                                                    ...list,
                                                    {
                                                        product,
                                                        quantity: 1,
                                                        cost: product.unit_cost,
                                                    },
                                                ]);
                                                setQuery('');
                                            }}
                                            className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-xs outline-none hover:bg-canvas focus-visible:bg-canvas"
                                        >
                                            <span className="min-w-0 truncate font-semibold text-ink">
                                                {product.name}
                                            </span>
                                            <span className="shrink-0 font-medium text-subtle">
                                                sisa {product.stock}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                                {matches.length === 0 && (
                                    <li className="px-3 py-2.5 text-xs font-medium text-subtle">
                                        Tidak ada produk yang cocok.
                                    </li>
                                )}
                            </ul>
                        )}
                    </div>
                </div>
            </ModalGroup>

            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-line px-[18px] py-3.5">
                <span className="text-[13px] font-bold text-ink">
                    Total modal · {items} item
                </span>
                <span className="font-heading text-lg font-extrabold text-ink tabular-nums">
                    {formatRupiah(total)}
                </span>
            </div>

            <ModalGroup label="Foto nota pemasok (opsional)">
                <PhotoPicker files={photos} onFiles={setPhotos} />
            </ModalGroup>
            <InputError message={error} />

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    onClick={save}
                    disabled={saving || lines.length === 0 || !date}
                >
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Check className="size-4" aria-hidden="true" />
                    )}
                    Simpan ke stok
                </Button>
            </DialogFooter>
        </>
    );
}
