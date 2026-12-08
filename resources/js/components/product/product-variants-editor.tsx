import { Plus, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import InputError from '@/components/input-error';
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
    /** Called when the product gains its first variant or loses its last. */
    onEnabledChange: (enabled: boolean) => void;
    initialLabel?: string | null;
    initialVariants?: EditableVariant[];
    stockMode: VariantStockMode;
    errors: Partial<Record<string, string>>;
};

const LABEL_SUGGESTIONS = ['Ukuran', 'Warna', 'Rasa', 'Model'];

/**
 * Quick picks for common option names. Anything else is typed by the
 * seller: option and variant names are free text.
 */
const PRESETS_BY_LABEL: Record<string, string[]> = {
    ukuran: ['S', 'M', 'L', 'XL', 'XXL'],
    warna: ['Hitam', 'Putih', 'Navy', 'Merah', 'Abu-abu'],
    rasa: ['Original', 'Cokelat', 'Keju', 'Pedas'],
};

const chipClass =
    'inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none';

const rowInputClass =
    'h-9 w-full min-w-0 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[13px] font-bold text-ink tabular-nums outline-none placeholder:font-medium placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger read-only:border-transparent read-only:bg-transparent read-only:text-subtle';

const rowGridClass =
    'sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)_8.5rem_6.875rem_2.25rem]';

let rowSeed = 0;

function newRow(name: string, price = ''): Row {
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
    onEnabledChange,
    initialLabel,
    initialVariants = [],
    stockMode,
    errors,
}: ProductVariantsEditorProps) {
    const fieldId = useId();
    const draftRef = useRef<HTMLInputElement>(null);
    const [label, setLabel] = useState(initialLabel ?? 'Ukuran');
    const [rows, setRows] = useState<Row[]>(() => initialVariants.map(toRow));
    const [drafting, setDrafting] = useState(false);
    const [draftName, setDraftName] = useState('');
    const [draftError, setDraftError] = useState<string>();

    const hasRows = rows.length > 0;
    const names = rows.map((row) => row.name.trim().toLowerCase());
    const presets = PRESETS_BY_LABEL[label.trim().toLowerCase()] ?? [];
    const lastPrice = rows.at(-1)?.price ?? '';
    // For consignment only new variants are requested; existing ones show
    // what is left at the UP and are restocked there.
    const totalStock = rows
        .filter((row) => stockMode !== 'consignment' || row.id === undefined)
        .reduce((sum, row) => sum + (Number.parseInt(row.stock, 10) || 0), 0);

    const commit = (next: Row[]) => {
        if (next.length > 0 !== hasRows) {
            onEnabledChange(next.length > 0);
        }

        setRows(next);
    };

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
            commit([...rows, newRow(preset, lastPrice)]);

            return;
        }

        if (!rows[index].locked) {
            commit(rows.filter((_, i) => i !== index));
        }
    };

    const openDraft = () => {
        setDrafting(true);
        setDraftError(undefined);
        requestAnimationFrame(() => draftRef.current?.focus());
    };

    const closeDraft = () => {
        setDrafting(false);
        setDraftName('');
        setDraftError(undefined);
    };

    const addDraft = () => {
        const name = draftName.trim();

        if (name === '') {
            closeDraft();

            return;
        }

        if (names.includes(name.toLowerCase())) {
            setDraftError(`Varian ${name} sudah ada.`);

            return;
        }

        commit([...rows, newRow(name.slice(0, 60), lastPrice)]);
        setDraftName('');
        setDraftError(undefined);
    };

    const stockHeading =
        stockMode === 'consignment'
            ? 'Jumlah titip'
            : stockMode === 'none'
              ? ''
              : 'Stok';

    return (
        <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
                <label
                    htmlFor={`${fieldId}-label`}
                    className="text-xs font-bold text-ink"
                >
                    Nama opsi
                </label>
                <input
                    id={`${fieldId}-label`}
                    // Only sent once the product has a variant, so an empty
                    // section keeps the product variant-free.
                    name={hasRows ? 'variant_label' : undefined}
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    required={hasRows}
                    maxLength={40}
                    placeholder="Ketik sendiri"
                    aria-invalid={Boolean(errors.variant_label)}
                    className="h-8 w-36 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-bold text-ink outline-none placeholder:font-medium placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger"
                />
                <div
                    role="group"
                    aria-label="Pilihan cepat nama opsi"
                    className="flex flex-wrap gap-1"
                >
                    {LABEL_SUGGESTIONS.map((suggestion) => (
                        <button
                            key={suggestion}
                            type="button"
                            onClick={() => setLabel(suggestion)}
                            aria-pressed={label === suggestion}
                            className={cn(
                                'h-8 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none',
                                label === suggestion
                                    ? 'bg-brand-soft text-brand-strong'
                                    : 'text-subtle hover:text-ink',
                            )}
                        >
                            {suggestion}
                        </button>
                    ))}
                </div>
            </div>
            <InputError message={errors.variant_label} />

            <div
                role="group"
                aria-label={`Pilih ${label.trim().toLowerCase() || 'varian'}`}
                className="flex flex-wrap items-center gap-2"
            >
                {presets.map((preset) => {
                    const active = names.includes(preset.toLowerCase());

                    return (
                        <button
                            key={preset}
                            type="button"
                            onClick={() => togglePreset(preset)}
                            aria-pressed={active}
                            className={cn(
                                chipClass,
                                active
                                    ? 'bg-ink text-white'
                                    : 'bg-canvas text-subtle hover:text-ink',
                            )}
                        >
                            {preset}
                        </button>
                    );
                })}
                {drafting ? (
                    <input
                        ref={draftRef}
                        value={draftName}
                        onChange={(event) => {
                            setDraftName(event.target.value);
                            setDraftError(undefined);
                        }}
                        onKeyDown={(event) => {
                            // Enter adds the variant instead of submitting
                            // the whole product form.
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                addDraft();
                            }

                            if (event.key === 'Escape') {
                                event.preventDefault();
                                closeDraft();
                            }
                        }}
                        onBlur={() => {
                            if (draftName.trim() === '') {
                                closeDraft();
                            }
                        }}
                        maxLength={60}
                        aria-label="Nama varian baru"
                        aria-invalid={Boolean(draftError)}
                        placeholder="Ketik, lalu Enter"
                        className="h-8 w-44 rounded-full border border-brand bg-white px-3.5 text-xs font-bold text-ink ring-3 ring-brand/20 outline-none placeholder:font-medium placeholder:text-subtle"
                    />
                ) : (
                    <button
                        type="button"
                        onClick={openDraft}
                        className={cn(
                            chipClass,
                            'border border-dashed border-[#E2E8F0] px-3.5 font-semibold text-subtle hover:border-brand hover:text-brand',
                        )}
                    >
                        <Plus className="size-3.5" aria-hidden="true" />
                        Tambah opsi
                    </button>
                )}
            </div>
            <InputError message={draftError} />

            {hasRows ? (
                <div className="space-y-2">
                    <div
                        aria-hidden="true"
                        className={cn(
                            'hidden gap-3.5 pr-2 pl-[18px] text-[11px] font-semibold text-subtle sm:grid',
                            rowGridClass,
                        )}
                    >
                        <span>{label.trim() || 'Varian'}</span>
                        <span>SKU (opsional)</span>
                        <span>Harga</span>
                        <span>{stockHeading}</span>
                    </div>
                    {rows.map((row, index) => {
                        const rowError = (field: string) =>
                            errors[`variants.${index}.${field}`];
                        const stockLocked =
                            stockMode === 'consignment' && row.id !== undefined;
                        const rowErrors = (
                            ['id', 'name', 'sku', 'price', 'stock'] as const
                        )
                            .map(rowError)
                            .filter((message): message is string =>
                                Boolean(message),
                            );

                        return (
                            <div key={row.key}>
                                {row.id !== undefined && (
                                    <input
                                        type="hidden"
                                        name={`variants[${index}][id]`}
                                        value={row.id}
                                    />
                                )}
                                <div
                                    className={cn(
                                        'grid grid-cols-2 items-center gap-2.5 rounded-[24px] bg-[#F8FAFC] p-3 sm:gap-3.5 sm:rounded-full sm:py-2 sm:pr-2 sm:pl-[18px]',
                                        rowGridClass,
                                    )}
                                >
                                    <input
                                        name={`variants[${index}][name]`}
                                        value={row.name}
                                        onChange={(event) =>
                                            updateRow(row.key, {
                                                name: event.target.value,
                                            })
                                        }
                                        required
                                        maxLength={60}
                                        aria-label="Nama varian"
                                        aria-invalid={Boolean(rowError('name'))}
                                        className="h-9 min-w-0 rounded-full bg-transparent text-[13px] font-bold text-ink outline-none focus-visible:bg-white focus-visible:px-3 focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:text-danger"
                                    />
                                    <input
                                        name={`variants[${index}][sku]`}
                                        value={row.sku}
                                        onChange={(event) =>
                                            updateRow(row.key, {
                                                sku: event.target.value,
                                            })
                                        }
                                        maxLength={64}
                                        placeholder="Kode barang"
                                        aria-label={`SKU varian ${row.name}`}
                                        aria-invalid={Boolean(rowError('sku'))}
                                        className="h-9 min-w-0 rounded-full bg-transparent text-[13px] font-medium text-subtle outline-none placeholder:text-subtle/60 focus-visible:bg-white focus-visible:px-3 focus-visible:ring-3 focus-visible:ring-brand/20"
                                    />
                                    <div className="relative">
                                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-bold text-subtle">
                                            Rp
                                        </span>
                                        <input
                                            name={`variants[${index}][price]`}
                                            type="number"
                                            value={row.price}
                                            onChange={(event) =>
                                                updateRow(row.key, {
                                                    price: event.target.value,
                                                })
                                            }
                                            required
                                            min={1}
                                            max={100000000}
                                            step={1}
                                            inputMode="numeric"
                                            placeholder="Harga"
                                            aria-label={`Harga varian ${row.name}`}
                                            aria-invalid={Boolean(
                                                rowError('price'),
                                            )}
                                            className={cn(
                                                rowInputClass,
                                                'pl-9',
                                            )}
                                        />
                                    </div>
                                    {stockMode === 'none' ? (
                                        <span className="text-xs font-semibold text-subtle">
                                            Pre-order
                                        </span>
                                    ) : (
                                        <div className="relative">
                                            <input
                                                name={`variants[${index}][stock]`}
                                                type="number"
                                                value={row.stock}
                                                onChange={(event) =>
                                                    updateRow(row.key, {
                                                        stock: event.target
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
                                                placeholder="0"
                                                title={
                                                    stockLocked
                                                        ? 'Stok di UP Jurusan, diisi ulang lewat titip barang'
                                                        : undefined
                                                }
                                                aria-label={
                                                    stockLocked
                                                        ? `Stok di UP varian ${row.name}`
                                                        : `Stok varian ${row.name}`
                                                }
                                                aria-invalid={Boolean(
                                                    rowError('stock'),
                                                )}
                                                className={cn(
                                                    rowInputClass,
                                                    'pr-11',
                                                )}
                                            />
                                            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-subtle">
                                                pcs
                                            </span>
                                        </div>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            commit(
                                                rows.filter(
                                                    (item) =>
                                                        item.key !== row.key,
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
                                        className="inline-flex size-9 items-center justify-center justify-self-end rounded-full text-[#94A3B8] transition-colors hover:bg-white hover:text-danger focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
                                    >
                                        <X
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </div>
                                {rowErrors.map((message) => (
                                    <InputError
                                        key={message}
                                        message={message}
                                        className="mt-1 px-[18px]"
                                    />
                                ))}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p className="rounded-full bg-[#F8FAFC] px-[18px] py-3 text-[13px] font-medium text-subtle">
                    Produk tanpa varian. Pilih{' '}
                    {label.trim().toLowerCase() || 'opsi'} di atas, atau klik
                    Tambah opsi untuk nama sendiri.
                </p>
            )}

            <InputError message={errors.variants} />

            {hasRows && stockMode !== 'none' && (
                <p className="text-xs font-semibold text-[#15803D]">
                    {stockMode === 'consignment'
                        ? `Jumlah titip baru ${totalStock} pcs dari ${rows.length} varian`
                        : `Total ${totalStock} pcs dari ${rows.length} varian`}
                </p>
            )}
        </div>
    );
}
