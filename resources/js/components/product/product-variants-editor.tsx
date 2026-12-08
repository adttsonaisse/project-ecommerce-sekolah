import { Plus, X } from 'lucide-react';
import { useId, useState } from 'react';
import InputError from '@/components/input-error';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type EditableVariant = {
    id?: number;
    name: string;
    sku: string | null;
    price: number | string;
    stock: number | string;
    has_consignment?: boolean;
};

type Row = {
    key: string;
    id?: number;
    name: string;
    sku: string;
    price: string;
    stock: string;
    locked: boolean;
};

/**
 * - `stock`: the seller holds the stock, each variant gets a stock count.
 * - `consignment`: stock lives at the UP Jurusan; a new variant's count is
 *   its requested quantity, existing variants are restocked through the UP.
 * - `none`: pre-order, no stock is tracked.
 */
export type VariantStockMode = 'stock' | 'consignment' | 'none';

type ProductVariantsEditorProps = {
    enabled: boolean;
    onEnabledChange: (enabled: boolean) => void;
    initialLabel?: string | null;
    initialVariants?: EditableVariant[];
    stockMode: VariantStockMode;
    errors: Partial<Record<string, string>>;
};

const LABEL_SUGGESTIONS = ['Ukuran', 'Warna', 'Rasa', 'Model'];

/**
 * Quick picks for common option names. Anything else is typed by the
 * seller: variant names are free text.
 */
const PRESETS_BY_LABEL: Record<string, string[]> = {
    ukuran: ['S', 'M', 'L', 'XL', 'XXL'],
    warna: ['Hitam', 'Putih', 'Navy', 'Merah', 'Abu-abu'],
    rasa: ['Original', 'Cokelat', 'Keju', 'Pedas'],
};

let rowSeed = 0;

function newRow(name = '', price = ''): Row {
    rowSeed += 1;

    return {
        key: `new-${rowSeed}`,
        name,
        sku: '',
        price,
        stock: '',
        locked: false,
    };
}

function toRow(variant: EditableVariant): Row {
    return {
        key: `variant-${variant.id ?? variant.name}`,
        id: variant.id,
        name: variant.name,
        sku: variant.sku ?? '',
        price: String(variant.price),
        stock: String(variant.stock),
        locked: Boolean(variant.has_consignment),
    };
}

export function ProductVariantsEditor({
    enabled,
    onEnabledChange,
    initialLabel,
    initialVariants = [],
    stockMode,
    errors,
}: ProductVariantsEditorProps) {
    const fieldId = useId();
    const [label, setLabel] = useState(initialLabel ?? '');
    const [rows, setRows] = useState<Row[]>(() =>
        initialVariants.length > 0 ? initialVariants.map(toRow) : [],
    );
    const [draftName, setDraftName] = useState('');
    const [draftError, setDraftError] = useState<string>();

    const names = rows.map((row) => row.name.trim().toLowerCase());
    const presets = PRESETS_BY_LABEL[label.trim().toLowerCase()] ?? [];
    // For consignment only new variants are requested; existing ones show
    // what is left at the UP and are restocked there.
    const totalStock = rows
        .filter((row) => stockMode !== 'consignment' || row.id === undefined)
        .reduce((sum, row) => sum + (Number.parseInt(row.stock, 10) || 0), 0);
    const stockLabel =
        stockMode === 'consignment' ? 'Jumlah titip' : 'Stok varian';

    const updateRow = (key: string, patch: Partial<Row>) => {
        setRows((current) =>
            current.map((row) =>
                row.key === key ? { ...row, ...patch } : row,
            ),
        );
    };

    const togglePreset = (preset: string) => {
        const index = names.indexOf(preset.toLowerCase());

        if (index === -1) {
            setRows((current) => [
                ...current,
                newRow(preset, current.at(-1)?.price ?? ''),
            ]);

            return;
        }

        if (!rows[index].locked) {
            setRows((current) => current.filter((_, i) => i !== index));
        }
    };

    const addDraft = () => {
        const name = draftName.trim();

        if (name === '') {
            setDraftError('Ketik nama varian dulu, misalnya Cokelat atau 42.');

            return;
        }

        if (names.includes(name.toLowerCase())) {
            setDraftError(`Varian ${name} sudah ada.`);

            return;
        }

        setRows((current) => [
            ...current,
            newRow(name.slice(0, 60), current.at(-1)?.price ?? ''),
        ]);
        setDraftName('');
        setDraftError(undefined);
    };

    const isExistingConsignment = (row: Row) =>
        stockMode === 'consignment' && row.id !== undefined;

    return (
        <div className="space-y-5">
            <label
                htmlFor={`${fieldId}-enabled`}
                className="flex cursor-pointer items-start gap-3 rounded-[20px] bg-canvas px-4 py-3"
            >
                <Checkbox
                    id={`${fieldId}-enabled`}
                    checked={enabled}
                    onCheckedChange={(checked) =>
                        onEnabledChange(checked === true)
                    }
                    className="mt-0.5"
                />
                <span className="space-y-0.5">
                    <span className="block text-sm font-bold text-ink">
                        Produk ini punya varian
                    </span>
                    <span className="block text-[13px] font-medium text-subtle">
                        Misalnya ukuran S/M/L, rasa, atau warna. Setiap varian
                        punya harga dan stok sendiri.
                    </span>
                </span>
            </label>

            {enabled && (
                <>
                    <div className="grid gap-1.5">
                        <Label
                            htmlFor={`${fieldId}-label`}
                            className="text-sm font-medium text-ink"
                        >
                            Nama Opsi
                        </Label>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <Input
                                id={`${fieldId}-label`}
                                name="variant_label"
                                value={label}
                                onChange={(event) =>
                                    setLabel(event.target.value)
                                }
                                required
                                maxLength={40}
                                placeholder="Ketik sendiri, mis. Ukuran Sepatu"
                                aria-invalid={Boolean(errors.variant_label)}
                                className="sm:max-w-xs"
                            />
                            <div
                                role="group"
                                aria-label="Pilihan cepat nama opsi"
                                className="flex flex-wrap gap-1.5"
                            >
                                {LABEL_SUGGESTIONS.map((suggestion) => (
                                    <button
                                        key={suggestion}
                                        type="button"
                                        onClick={() => setLabel(suggestion)}
                                        aria-pressed={label === suggestion}
                                        className={cn(
                                            'inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none',
                                            label === suggestion
                                                ? 'bg-ink text-white'
                                                : 'bg-canvas text-subtle hover:text-ink',
                                        )}
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <InputError message={errors.variant_label} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label
                            htmlFor={`${fieldId}-draft`}
                            className="text-sm font-medium text-ink"
                        >
                            Tambah Varian
                        </Label>
                        <div className="flex gap-2 sm:max-w-md">
                            <Input
                                id={`${fieldId}-draft`}
                                value={draftName}
                                onChange={(event) => {
                                    setDraftName(event.target.value);
                                    setDraftError(undefined);
                                }}
                                onKeyDown={(event) => {
                                    // Enter adds the variant instead of
                                    // submitting the whole product form.
                                    if (event.key === 'Enter') {
                                        event.preventDefault();
                                        addDraft();
                                    }
                                }}
                                maxLength={60}
                                placeholder="Ketik nama varian, lalu Enter"
                                aria-invalid={Boolean(draftError)}
                                aria-describedby={`${fieldId}-draft-hint`}
                            />
                            <button
                                type="button"
                                onClick={addDraft}
                                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none"
                            >
                                <Plus className="size-3.5" aria-hidden="true" />
                                Tambah
                            </button>
                        </div>
                        <p
                            id={`${fieldId}-draft-hint`}
                            className="text-xs text-subtle"
                        >
                            Bebas diisi apa saja, misalnya 38, Cokelat, atau
                            Paket Hemat.
                        </p>
                        <InputError message={draftError} />
                    </div>

                    {presets.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-subtle">
                                Saran {label.trim().toLowerCase()}:
                            </span>
                            {presets.map((preset) => {
                                const active = names.includes(
                                    preset.toLowerCase(),
                                );

                                return (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => togglePreset(preset)}
                                        aria-pressed={active}
                                        className={cn(
                                            'inline-flex h-8 min-w-8 items-center justify-center rounded-full px-3 text-xs font-bold transition-colors focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none',
                                            active
                                                ? 'bg-ink text-white'
                                                : 'bg-canvas text-subtle hover:text-ink',
                                        )}
                                    >
                                        {preset}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <div className="space-y-2.5">
                        {rows.length === 0 && (
                            <p className="rounded-[20px] bg-canvas px-4 py-3 text-[13px] font-medium text-subtle">
                                Belum ada varian. Ketik nama varian di atas,
                                lalu atur harga dan stoknya di sini.
                            </p>
                        )}

                        {rows.map((row, index) => {
                            const rowError = (field: string) =>
                                errors[`variants.${index}.${field}`];
                            const stockLocked = isExistingConsignment(row);

                            return (
                                <div
                                    key={row.key}
                                    className="rounded-[20px] bg-canvas p-3"
                                >
                                    {row.id !== undefined && (
                                        <input
                                            type="hidden"
                                            name={`variants[${index}][id]`}
                                            value={row.id}
                                        />
                                    )}
                                    <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] sm:items-start">
                                        <div className="grid gap-1">
                                            <Label
                                                htmlFor={`${fieldId}-name-${index}`}
                                                className="text-xs font-semibold text-subtle"
                                            >
                                                Nama varian
                                            </Label>
                                            <Input
                                                id={`${fieldId}-name-${index}`}
                                                name={`variants[${index}][name]`}
                                                value={row.name}
                                                onChange={(event) =>
                                                    updateRow(row.key, {
                                                        name: event.target
                                                            .value,
                                                    })
                                                }
                                                required
                                                maxLength={60}
                                                placeholder="Nama varian"
                                                className="bg-white font-bold"
                                                aria-invalid={Boolean(
                                                    rowError('name'),
                                                )}
                                            />
                                        </div>
                                        <div className="grid gap-1">
                                            <Label
                                                htmlFor={`${fieldId}-sku-${index}`}
                                                className="text-xs font-semibold text-subtle"
                                            >
                                                SKU (opsional)
                                            </Label>
                                            <Input
                                                id={`${fieldId}-sku-${index}`}
                                                name={`variants[${index}][sku]`}
                                                value={row.sku}
                                                onChange={(event) =>
                                                    updateRow(row.key, {
                                                        sku: event.target.value,
                                                    })
                                                }
                                                maxLength={64}
                                                placeholder="Kode barang"
                                                className="bg-white"
                                                aria-invalid={Boolean(
                                                    rowError('sku'),
                                                )}
                                            />
                                        </div>
                                        <div className="grid gap-1">
                                            <Label
                                                htmlFor={`${fieldId}-price-${index}`}
                                                className="text-xs font-semibold text-subtle"
                                            >
                                                Harga (Rp)
                                            </Label>
                                            <Input
                                                id={`${fieldId}-price-${index}`}
                                                name={`variants[${index}][price]`}
                                                type="number"
                                                value={row.price}
                                                onChange={(event) =>
                                                    updateRow(row.key, {
                                                        price: event.target
                                                            .value,
                                                    })
                                                }
                                                required
                                                min={1}
                                                max={100000000}
                                                step={1}
                                                inputMode="numeric"
                                                placeholder="145000"
                                                className="bg-white tabular-nums"
                                                aria-invalid={Boolean(
                                                    rowError('price'),
                                                )}
                                            />
                                        </div>
                                        <div className="grid gap-1">
                                            <Label
                                                htmlFor={`${fieldId}-stock-${index}`}
                                                className="text-xs font-semibold text-subtle"
                                            >
                                                {stockLocked
                                                    ? 'Stok di UP'
                                                    : stockLabel}
                                            </Label>
                                            {stockMode === 'none' ? (
                                                <p className="flex h-9 items-center text-[13px] font-medium text-subtle">
                                                    Pre-order
                                                </p>
                                            ) : (
                                                <div className="relative">
                                                    <Input
                                                        id={`${fieldId}-stock-${index}`}
                                                        name={`variants[${index}][stock]`}
                                                        type="number"
                                                        value={row.stock}
                                                        onChange={(event) =>
                                                            updateRow(row.key, {
                                                                stock: event
                                                                    .target
                                                                    .value,
                                                            })
                                                        }
                                                        readOnly={stockLocked}
                                                        required
                                                        min={
                                                            stockMode ===
                                                                'consignment' &&
                                                            !stockLocked
                                                                ? 1
                                                                : 0
                                                        }
                                                        max={100000}
                                                        step={1}
                                                        inputMode="numeric"
                                                        placeholder="10"
                                                        className="bg-white pr-11 tabular-nums read-only:bg-transparent read-only:text-subtle"
                                                        aria-invalid={Boolean(
                                                            rowError('stock'),
                                                        )}
                                                    />
                                                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-subtle">
                                                        pcs
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setRows((current) =>
                                                    current.filter(
                                                        (item) =>
                                                            item.key !==
                                                            row.key,
                                                    ),
                                                )
                                            }
                                            disabled={row.locked}
                                            title={
                                                row.locked
                                                    ? 'Varian yang sudah dititipkan tidak bisa dihapus'
                                                    : 'Hapus varian'
                                            }
                                            aria-label={`Hapus varian ${row.name || index + 1}`}
                                            className="inline-flex size-9 items-center justify-center self-end rounded-full text-subtle transition-colors hover:bg-white hover:text-danger focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
                                        >
                                            <X
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                    {(
                                        [
                                            'id',
                                            'name',
                                            'sku',
                                            'price',
                                            'stock',
                                        ] as const
                                    )
                                        .map(rowError)
                                        .filter(Boolean)
                                        .map((message) => (
                                            <InputError
                                                key={message}
                                                message={message}
                                                className="mt-1.5"
                                            />
                                        ))}
                                </div>
                            );
                        })}
                    </div>

                    <InputError message={errors.variants} />

                    {stockMode !== 'none' && rows.length > 0 && (
                        <p className="text-xs font-semibold text-[#15803D]">
                            {stockMode === 'consignment'
                                ? `Jumlah titip baru: ${totalStock} pcs.`
                                : `Total stok ${totalStock} pcs dari ${rows.length} varian.`}
                        </p>
                    )}
                </>
            )}
        </div>
    );
}
