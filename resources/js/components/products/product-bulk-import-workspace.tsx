import { router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Check,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    ImagePlus,
    Package,
    Send,
    Sparkles,
    Trash2,
    Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { VariantStockChips } from '@/components/product/variant-stock-chips';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';

export type ImportBatchProduct = {
    id: number;
    name: string;
    slug: string;
    category_name: string;
    price: number;
    original_price: number | null;
    stock: number;
    variant_label: string | null;
    variants: { id: number; name: string; price: number; stock: number }[];
    is_pre_order: boolean;
    pre_order_estimate_days: number | null;
    status: { code: string; label: string };
    image: string | null;
    image_hint: string | null;
};

export type ImportBatchSummary = {
    created: number;
    skipped: number;
    errors: Array<{ row: number; message: string }>;
};

type StagedPhoto = {
    file: File;
    previewUrl: string;
    source: 'auto' | 'manual';
};

type UnmatchedPhoto = {
    id: string;
    file: File;
    previewUrl: string;
};

type Props = {
    mode: 'seller' | 'up_jurusan';
    title: string;
    description: string;
    backHref: string;
    backLabel: string;
    templateUrl: string;
    importActionUrl: string;
    photosActionUrl: string;
    batchProducts: ImportBatchProduct[];
    importSummary: ImportBatchSummary | null;
    hasActiveBatch: boolean;
};

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
]);

function normalizeFilenameStem(filename: string): string {
    const withoutExt = filename.replace(/\.[^.]+$/, '');

    return withoutExt
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function isAllowedImageFile(file: File): boolean {
    if (ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
        return true;
    }

    return /\.(jpe?g|png|webp)$/i.test(file.name);
}

export function ProductBulkImportWorkspace({
    mode,
    title,
    description,
    backHref,
    backLabel,
    templateUrl,
    importActionUrl,
    photosActionUrl,
    batchProducts,
    importSummary,
    hasActiveBatch,
}: Props) {
    const { flash, errors: pageErrors } = usePage().props as {
        flash: { success?: string; error?: string };
        errors: Record<string, string | undefined>;
    };

    const [activeStage, setActiveStage] = useState<'excel' | 'photos'>(() =>
        batchProducts.length > 0 ? 'photos' : 'excel',
    );
    const [syncedBatchKey, setSyncedBatchKey] = useState(() =>
        batchProducts.map((p) => p.id).join(','),
    );
    const [stagedPhotos, setStagedPhotos] = useState<
        Record<number, StagedPhoto>
    >({});
    const [unmatchedPhotos, setUnmatchedPhotos] = useState<UnmatchedPhoto[]>(
        [],
    );
    const [fileAlerts, setFileAlerts] = useState<string[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [submittingAction, setSubmittingAction] = useState<
        'draft' | 'publish' | null
    >(null);

    const stagedRef = useRef<Record<number, StagedPhoto>>({});
    const unmatchedRef = useRef<UnmatchedPhoto[]>([]);
    const bulkInputRef = useRef<HTMLInputElement>(null);

    const nextBatchKey = batchProducts.map((p) => p.id).join(',');

    if (nextBatchKey !== syncedBatchKey) {
        setSyncedBatchKey(nextBatchKey);

        if (batchProducts.length > 0) {
            setActiveStage('photos');
        }
    }

    useEffect(() => {
        stagedRef.current = stagedPhotos;
    }, [stagedPhotos]);

    useEffect(() => {
        unmatchedRef.current = unmatchedPhotos;
    }, [unmatchedPhotos]);

    useEffect(() => {
        return () => {
            Object.values(stagedRef.current).forEach((item) =>
                URL.revokeObjectURL(item.previewUrl),
            );
            unmatchedRef.current.forEach((item) =>
                URL.revokeObjectURL(item.previewUrl),
            );
        };
    }, []);

    const excelForm = useForm<{ file: File | null }>({
        file: null,
    });

    const handleExcelSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        excelForm.post(importActionUrl, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                excelForm.reset();
                setActiveStage('photos');
            },
        });
    };

    const assignBulkFiles = (files: FileList | File[]) => {
        const list = Array.from(files);

        if (list.length === 0) {
            return;
        }

        const nextAlerts: string[] = [];
        const nextStaged = { ...stagedPhotos };
        const nextUnmatched = [...unmatchedPhotos];
        const claimedIds = new Set<number>(
            Object.keys(nextStaged).map((id) => Number(id)),
        );

        for (const file of list) {
            if (!isAllowedImageFile(file)) {
                nextAlerts.push(
                    `${file.name}: format tidak didukung (gunakan JPG, PNG, atau WEBP).`,
                );

                continue;
            }

            if (file.size > MAX_IMAGE_BYTES) {
                nextAlerts.push(`${file.name}: ukuran melebihi batas 2 MB.`);

                continue;
            }

            const lowerName = file.name.toLowerCase().trim();
            const fileStem = normalizeFilenameStem(file.name);

            // 1. Match exact or stem against Excel nama_file_foto hint
            let matchedProduct = batchProducts.find((product) => {
                if (claimedIds.has(product.id) || !product.image_hint) {
                    return false;
                }

                const hintLower = product.image_hint.toLowerCase().trim();
                const hintStem = normalizeFilenameStem(product.image_hint);

                return (
                    hintLower === lowerName ||
                    (hintStem !== '' && hintStem === fileStem)
                );
            });

            // 2. Fallback: match stem against product slug or normalized product name
            if (!matchedProduct && fileStem !== '') {
                matchedProduct = batchProducts.find((product) => {
                    if (claimedIds.has(product.id)) {
                        return false;
                    }

                    const nameStem = normalizeFilenameStem(product.name);

                    return (
                        product.slug.toLowerCase() === fileStem ||
                        nameStem === fileStem
                    );
                });
            }

            const previewUrl = URL.createObjectURL(file);

            if (matchedProduct) {
                const previous = nextStaged[matchedProduct.id];

                if (previous) {
                    URL.revokeObjectURL(previous.previewUrl);
                }

                nextStaged[matchedProduct.id] = {
                    file,
                    previewUrl,
                    source: 'auto',
                };
                claimedIds.add(matchedProduct.id);
            } else {
                nextUnmatched.push({
                    id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
                    file,
                    previewUrl,
                });
            }
        }

        setFileAlerts(nextAlerts);
        setStagedPhotos(nextStaged);
        setUnmatchedPhotos(nextUnmatched);
    };

    const setManualRowPhoto = (productId: number, file: File | null) => {
        if (!file) {
            return;
        }

        if (!isAllowedImageFile(file)) {
            setFileAlerts([
                `${file.name}: format harus JPG, JPEG, PNG, atau WEBP.`,
            ]);

            return;
        }

        if (file.size > MAX_IMAGE_BYTES) {
            setFileAlerts([`${file.name}: ukuran foto maksimal 2 MB.`]);

            return;
        }

        setFileAlerts([]);
        setStagedPhotos((prev) => {
            const existing = prev[productId];

            if (existing) {
                URL.revokeObjectURL(existing.previewUrl);
            }

            return {
                ...prev,
                [productId]: {
                    file,
                    previewUrl: URL.createObjectURL(file),
                    source: 'manual',
                },
            };
        });
    };

    const clearRowPhoto = (productId: number) => {
        setStagedPhotos((prev) => {
            const existing = prev[productId];

            if (!existing) {
                return prev;
            }

            URL.revokeObjectURL(existing.previewUrl);
            const copy = { ...prev };
            delete copy[productId];

            return copy;
        });
    };

    const assignUnmatchedToProduct = (
        unmatchedId: string,
        productIdValue: string,
    ) => {
        const productId = Number(productIdValue);
        const target = unmatchedPhotos.find((item) => item.id === unmatchedId);

        if (!target || !productId) {
            return;
        }

        setStagedPhotos((prev) => {
            const existing = prev[productId];

            if (existing) {
                URL.revokeObjectURL(existing.previewUrl);
            }

            return {
                ...prev,
                [productId]: {
                    file: target.file,
                    previewUrl: target.previewUrl,
                    source: 'manual',
                },
            };
        });

        setUnmatchedPhotos((prev) =>
            prev.filter((item) => item.id !== unmatchedId),
        );
    };

    const removeUnmatched = (unmatchedId: string) => {
        setUnmatchedPhotos((prev) => {
            const found = prev.find((item) => item.id === unmatchedId);

            if (found) {
                URL.revokeObjectURL(found.previewUrl);
            }

            return prev.filter((item) => item.id !== unmatchedId);
        });
    };

    const photoStats = useMemo(() => {
        let ready = 0;

        for (const product of batchProducts) {
            if (stagedPhotos[product.id] || product.image) {
                ready += 1;
            }
        }

        return {
            ready,
            total: batchProducts.length,
            missing: batchProducts.length - ready,
        };
    }, [batchProducts, stagedPhotos]);

    const submitBulkPhotos = (action: 'draft' | 'publish') => {
        if (batchProducts.length === 0) {
            return;
        }

        const formData = new FormData();
        formData.append('action', action);

        for (const product of batchProducts) {
            formData.append('product_ids[]', String(product.id));
            const staged = stagedPhotos[product.id];

            if (staged) {
                formData.append(`photos[${product.id}]`, staged.file);
            }
        }

        setSubmittingAction(action);
        router.post(photosActionUrl, formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                Object.values(stagedPhotos).forEach((item) =>
                    URL.revokeObjectURL(item.previewUrl),
                );
                setStagedPhotos({});
            },
            onFinish: () => setSubmittingAction(null),
        });
    };

    const photoError = useMemo(() => {
        const entry = Object.entries(pageErrors).find(
            ([key, val]) =>
                (key === 'photos' || key.startsWith('photos.')) && Boolean(val),
        );

        return entry?.[1];
    }, [pageErrors]);

    const publishLabel =
        mode === 'up_jurusan'
            ? 'Simpan & Publikasikan'
            : 'Simpan & Ajukan Moderasi';

    return (
        <WorkspacePage>
            <WorkspaceHeader
                title={title}
                description={description}
                actions={
                    <WorkspaceHeaderLinkButton
                        href={backHref}
                        variant="outline"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        {backLabel}
                    </WorkspaceHeaderLinkButton>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {/* 2-Step Progress Switcher */}
            <div className="grid grid-cols-2 gap-2 rounded-[24px] bg-white p-1.5">
                <button
                    type="button"
                    onClick={() => setActiveStage('excel')}
                    className={cn(
                        'flex items-center gap-3 rounded-[16px] px-4 py-3 text-left transition-colors',
                        activeStage === 'excel'
                            ? 'bg-canvas text-ink shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                            : 'text-subtle hover:text-ink',
                    )}
                >
                    <span
                        className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                            activeStage === 'excel'
                                ? 'bg-brand text-white'
                                : hasActiveBatch
                                  ? 'bg-[#16A34A] text-white'
                                  : 'bg-line text-subtle',
                        )}
                    >
                        {hasActiveBatch && activeStage !== 'excel' ? (
                            <Check className="size-4" />
                        ) : (
                            '1'
                        )}
                    </span>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold">Import Excel</p>
                        <p className="truncate text-xs text-subtle">
                            Data produk masuk sebagai Draft
                        </p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveStage('photos')}
                    className={cn(
                        'flex items-center gap-3 rounded-[16px] px-4 py-3 text-left transition-colors',
                        activeStage === 'photos'
                            ? 'bg-canvas text-ink shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                            : 'text-subtle hover:text-ink',
                    )}
                >
                    <span
                        className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                            activeStage === 'photos'
                                ? 'bg-brand text-white'
                                : 'bg-line text-subtle',
                        )}
                    >
                        2
                    </span>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold">
                            Upload Massal Foto ({photoStats.ready}/
                            {photoStats.total})
                        </p>
                        <p className="truncate text-xs text-subtle">
                            Pasang otomatis & ajukan tayang
                        </p>
                    </div>
                </button>
            </div>

            {importSummary && (
                <div
                    role="status"
                    className="rounded-[16px] bg-brand-soft p-4 text-sm text-ink"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <FileSpreadsheet
                            className="size-4 text-brand"
                            aria-hidden="true"
                        />
                        <span className="font-heading font-extrabold text-ink">
                            Ringkasan Import Excel
                        </span>
                        <WorkspaceStatusBadge
                            tone="success"
                            label={`${importSummary.created} berhasil`}
                        />
                        {importSummary.skipped > 0 && (
                            <WorkspaceStatusBadge
                                tone="warning"
                                label={`${importSummary.skipped} dilewati`}
                            />
                        )}
                    </div>
                    {importSummary.errors.length > 0 && (
                        <ul className="mt-2.5 max-h-40 space-y-1 overflow-y-auto rounded-[16px] bg-canvas p-3 text-xs text-subtle">
                            {importSummary.errors.map((err, idx) => (
                                <li key={`${err.row}-${idx}`}>
                                    <span className="font-semibold text-ink">
                                        Baris {err.row}:
                                    </span>{' '}
                                    {err.message}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {/* Stage 1: Import Excel */}
            {activeStage === 'excel' && (
                <WorkspaceSection
                    title="Tahap 1 — Unggah File Excel Produk"
                    description="Semua produk hasil import akan tersimpan sebagai Draft dulu agar tidak tampil tanpa foto di katalog."
                >
                    <div className="space-y-5">
                        <div className="flex flex-col gap-3 rounded-[16px] bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1 text-xs text-subtle">
                                <p className="font-semibold text-ink">
                                    Format Kolom Template (Sheet Pertama):
                                </p>
                                <p className="font-mono text-[11px] text-ink">
                                    {mode === 'up_jurusan'
                                        ? 'nama_produk, kategori, harga, harga_coret, stok, deskripsi, nama_file_foto, opsi_varian, varian'
                                        : 'nama_produk, kategori, harga, harga_coret, stok, deskripsi, tipe, estimasi_po_hari, nama_file_foto, opsi_varian, varian'}
                                </p>
                                <p className="text-subtle">
                                    Produk bervarian: isi satu baris per varian
                                    dengan{' '}
                                    <span className="font-mono font-semibold text-ink">
                                        nama_produk
                                    </span>{' '}
                                    yang sama, lalu isi{' '}
                                    <span className="font-mono font-semibold text-ink">
                                        varian
                                    </span>{' '}
                                    (mis. S, M, L) beserta harga dan stoknya.
                                    Kolom{' '}
                                    <span className="font-mono font-semibold text-ink">
                                        opsi_varian
                                    </span>{' '}
                                    (mis. Ukuran) cukup diisi di baris pertama.
                                </p>
                                <p className="text-subtle">
                                    Isi kolom{' '}
                                    <span className="font-mono font-semibold text-ink">
                                        nama_file_foto
                                    </span>{' '}
                                    (opsional) agar foto otomatis terpasang di
                                    Tahap 2.
                                </p>
                            </div>
                            <a
                                href={templateUrl}
                                download
                                className={cn(
                                    buttonVariants({
                                        variant: 'outline',
                                        size: 'sm',
                                    }),
                                    'shrink-0 bg-canvas',
                                )}
                            >
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Download Template (.xlsx)
                            </a>
                        </div>

                        <form
                            onSubmit={handleExcelSubmit}
                            className="space-y-4"
                        >
                            <div className="space-y-1.5">
                                <Label htmlFor="product-excel-file">
                                    Pilih File Excel (.xlsx / .xls, maks 5 MB)
                                </Label>
                                <Input
                                    id="product-excel-file"
                                    type="file"
                                    accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                                    onChange={(event) => {
                                        const picked =
                                            event.target.files?.[0] ?? null;
                                        excelForm.setData('file', picked);
                                    }}
                                    required
                                />
                                <InputError message={excelForm.errors.file} />
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    type="submit"
                                    disabled={
                                        excelForm.processing ||
                                        !excelForm.data.file
                                    }
                                >
                                    {excelForm.processing && <Spinner />}
                                    <Upload
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Import Excel & Lanjut ke Foto
                                </Button>

                                {batchProducts.length > 0 && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setActiveStage('photos')}
                                    >
                                        Lihat Produk Draft (
                                        {batchProducts.length})
                                    </Button>
                                )}
                            </div>
                        </form>
                    </div>
                </WorkspaceSection>
            )}

            {/* Stage 2: Mass Photo Upload */}
            {activeStage === 'photos' && (
                <div className="space-y-5">
                    {batchProducts.length === 0 ? (
                        <WorkspaceSection
                            title="Tahap 2 — Upload Massal Foto Produk"
                            description="Belum ada produk Draft tanpa foto atau hasil import aktif."
                        >
                            <WorkspaceEmptyState
                                icon={Package}
                                title="Belum ada produk untuk dilengkapi fotonya"
                                description="Mulai dengan meng-import file Excel di Tahap 1 untuk menambahkan banyak produk sekaligus."
                                action={{
                                    label: 'Import File Excel',
                                    onClick: () => setActiveStage('excel'),
                                }}
                            />
                        </WorkspaceSection>
                    ) : (
                        <>
                            {/* Multi-file Drop Zone */}
                            <WorkspaceSection
                                title="Upload Massal & Pencocokan Otomatis"
                                description="Pilih banyak foto sekaligus (JPG, PNG, WEBP, maks 2 MB/foto). Sistem mencocokkan nama file dengan kolom nama_file_foto atau nama produk."
                            >
                                <div
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragging(true);
                                    }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setIsDragging(false);
                                        assignBulkFiles(e.dataTransfer.files);
                                    }}
                                    className={cn(
                                        'flex flex-col items-center justify-center gap-3 rounded-[24px] border border-dashed p-6 text-center transition-colors',
                                        isDragging
                                            ? 'border-brand bg-brand/5'
                                            : 'border-line bg-canvas hover:border-brand/60',
                                    )}
                                >
                                    <div className="flex size-12 items-center justify-center rounded-[24px] bg-brand/10 text-brand">
                                        <ImagePlus
                                            className="size-6"
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="font-heading text-sm font-extrabold text-ink">
                                            Tarik & lepas banyak foto ke sini
                                        </p>
                                        <p className="text-xs text-subtle">
                                            Contoh: foto{' '}
                                            <span className="font-mono font-semibold text-ink">
                                                pulpen-gel.jpg
                                            </span>{' '}
                                            otomatis dipasangkan ke baris yang
                                            cocok.
                                        </p>
                                    </div>
                                    <input
                                        ref={bulkInputRef}
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,image/webp"
                                        className="sr-only"
                                        onChange={(e) => {
                                            if (e.target.files) {
                                                assignBulkFiles(e.target.files);
                                            }

                                            e.target.value = '';
                                        }}
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            bulkInputRef.current?.click()
                                        }
                                    >
                                        <Sparkles
                                            className="size-4 text-brand"
                                            aria-hidden="true"
                                        />
                                        Pilih Banyak Foto Sekaligus
                                    </Button>
                                </div>

                                {(fileAlerts.length > 0 || photoError) && (
                                    <div
                                        role="alert"
                                        className="mt-4 rounded-[16px] bg-[#FEE2E2] p-3.5 text-xs text-[#B91C1C]"
                                    >
                                        <div className="flex items-start gap-2">
                                            <AlertCircle
                                                className="mt-0.5 size-4 shrink-0"
                                                aria-hidden="true"
                                            />
                                            <ul className="space-y-1">
                                                {photoError && (
                                                    <li>{photoError}</li>
                                                )}
                                                {fileAlerts.map((msg, i) => (
                                                    <li key={i}>{msg}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                )}

                                {/* Unmatched Photos Tray */}
                                {unmatchedPhotos.length > 0 && (
                                    <div className="mt-4 space-y-2.5 rounded-[24px] bg-[#FEF3C7] p-4">
                                        <p className="text-xs font-semibold text-[#92400E]">
                                            {unmatchedPhotos.length} foto belum
                                            cocok otomatis — pasangkan ke produk
                                            di bawah:
                                        </p>
                                        <div className="grid gap-2.5 sm:grid-cols-2">
                                            {unmatchedPhotos.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="flex items-center gap-2.5 rounded-[16px] bg-white p-2.5"
                                                >
                                                    <img
                                                        src={item.previewUrl}
                                                        alt={item.file.name}
                                                        className="aspect-[3/4] w-9 shrink-0 rounded-[10px] object-cover"
                                                    />
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <p className="truncate text-xs font-semibold text-ink">
                                                            {item.file.name}
                                                        </p>
                                                        <Select
                                                            value=""
                                                            onValueChange={(
                                                                val,
                                                            ) =>
                                                                assignUnmatchedToProduct(
                                                                    item.id,
                                                                    val,
                                                                )
                                                            }
                                                        >
                                                            <SelectTrigger className="h-8 text-xs">
                                                                <SelectValue placeholder="Pasangkan ke produk..." />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectGroup>
                                                                    <SelectLabel>
                                                                        Pilih
                                                                        Produk
                                                                    </SelectLabel>
                                                                    {batchProducts.map(
                                                                        (p) => (
                                                                            <SelectItem
                                                                                key={
                                                                                    p.id
                                                                                }
                                                                                value={String(
                                                                                    p.id,
                                                                                )}
                                                                            >
                                                                                {
                                                                                    p.name
                                                                                }
                                                                            </SelectItem>
                                                                        ),
                                                                    )}
                                                                </SelectGroup>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            removeUnmatched(
                                                                item.id,
                                                            )
                                                        }
                                                        aria-label={`Hapus ${item.file.name}`}
                                                        className="flex size-8 shrink-0 items-center justify-center rounded-[16px] text-subtle hover:bg-danger/10 hover:text-[#B91C1C]"
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </WorkspaceSection>

                            {/* Batch Product List */}
                            <WorkspaceSection
                                title="Daftar Produk Draft"
                                description={`${photoStats.ready} dari ${photoStats.total} produk siap dengan foto.${photoStats.missing > 0 ? ` ${photoStats.missing} produk belum memiliki foto.` : ''}`}
                                noPadding
                            >
                                {/* Mobile Cards */}
                                <div className="divide-y divide-line/60 bg-canvas md:hidden">
                                    {batchProducts.map((product) => {
                                        const staged = stagedPhotos[product.id];
                                        const previewSrc =
                                            staged?.previewUrl ??
                                            productImageUrl(product.image);

                                        return (
                                            <div
                                                key={product.id}
                                                className="space-y-3 p-4"
                                            >
                                                <div className="flex items-start gap-3">
                                                    <ProductThumb
                                                        src={previewSrc}
                                                        name={product.name}
                                                    />
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <p className="font-heading font-extrabold text-ink">
                                                            {product.name}
                                                        </p>
                                                        <p className="text-xs text-subtle">
                                                            {
                                                                product.category_name
                                                            }{' '}
                                                            ·{' '}
                                                            {product.variants
                                                                .length > 0 &&
                                                                'mulai '}
                                                            {formatRupiah(
                                                                product.price,
                                                            )}
                                                        </p>
                                                        <VariantStockChips
                                                            label={
                                                                product.variant_label
                                                            }
                                                            variants={
                                                                product.variants
                                                            }
                                                            showStock={
                                                                !product.is_pre_order
                                                            }
                                                        />
                                                        {product.image_hint && (
                                                            <p className="font-mono text-[11px] text-subtle">
                                                                Hint:{' '}
                                                                {
                                                                    product.image_hint
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between gap-2">
                                                    <PhotoStatusBadge
                                                        staged={staged}
                                                        hasExisting={Boolean(
                                                            product.image,
                                                        )}
                                                    />
                                                    <RowPhotoActions
                                                        productId={product.id}
                                                        hasStaged={Boolean(
                                                            staged,
                                                        )}
                                                        hasExisting={Boolean(
                                                            product.image,
                                                        )}
                                                        onPick={(file) =>
                                                            setManualRowPhoto(
                                                                product.id,
                                                                file,
                                                            )
                                                        }
                                                        onClear={() =>
                                                            clearRowPhoto(
                                                                product.id,
                                                            )
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Desktop Table */}
                                <div className="hidden bg-canvas md:block">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Foto</TableHead>
                                                <TableHead>Produk</TableHead>
                                                <TableHead>
                                                    Harga & Stok
                                                </TableHead>
                                                <TableHead>
                                                    Status Foto
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Aksi
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {batchProducts.map((product) => {
                                                const staged =
                                                    stagedPhotos[product.id];
                                                const previewSrc =
                                                    staged?.previewUrl ??
                                                    productImageUrl(
                                                        product.image,
                                                    );

                                                return (
                                                    <TableRow key={product.id}>
                                                        <TableCell>
                                                            <ProductThumb
                                                                src={previewSrc}
                                                                name={
                                                                    product.name
                                                                }
                                                            />
                                                        </TableCell>
                                                        <TableCell>
                                                            <p className="font-semibold text-ink">
                                                                {product.name}
                                                            </p>
                                                            <p className="text-xs text-subtle">
                                                                {
                                                                    product.category_name
                                                                }
                                                            </p>
                                                            {product.image_hint && (
                                                                <p className="mt-0.5 font-mono text-[11px] text-subtle">
                                                                    Hint Excel:{' '}
                                                                    {
                                                                        product.image_hint
                                                                    }
                                                                </p>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-xs">
                                                            <p className="font-semibold text-ink tabular-nums">
                                                                {product
                                                                    .variants
                                                                    .length >
                                                                    0 &&
                                                                    'mulai '}
                                                                {formatRupiah(
                                                                    product.price,
                                                                )}
                                                            </p>
                                                            <p className="text-subtle">
                                                                {product.is_pre_order
                                                                    ? `Pre-Order (${product.pre_order_estimate_days ?? '-'} hr)`
                                                                    : `Stok: ${product.stock}`}
                                                            </p>
                                                            <VariantStockChips
                                                                label={
                                                                    product.variant_label
                                                                }
                                                                variants={
                                                                    product.variants
                                                                }
                                                                showStock={
                                                                    !product.is_pre_order
                                                                }
                                                                className="mt-1"
                                                            />
                                                        </TableCell>
                                                        <TableCell>
                                                            <PhotoStatusBadge
                                                                staged={staged}
                                                                hasExisting={Boolean(
                                                                    product.image,
                                                                )}
                                                            />
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <RowPhotoActions
                                                                productId={
                                                                    product.id
                                                                }
                                                                hasStaged={Boolean(
                                                                    staged,
                                                                )}
                                                                hasExisting={Boolean(
                                                                    product.image,
                                                                )}
                                                                onPick={(
                                                                    file,
                                                                ) =>
                                                                    setManualRowPhoto(
                                                                        product.id,
                                                                        file,
                                                                    )
                                                                }
                                                                onClear={() =>
                                                                    clearRowPhoto(
                                                                        product.id,
                                                                    )
                                                                }
                                                            />
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>

                                {/* Sticky Footer Action Bar */}
                                <div className="flex flex-col gap-3 border-t border-line/60 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-xs text-subtle">
                                        Produk yang belum memiliki foto akan
                                        tetap disimpan sebagai{' '}
                                        <span className="font-semibold text-ink">
                                            Draft
                                        </span>{' '}
                                        sampai fotonya dilengkapi.
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            disabled={submittingAction !== null}
                                            onClick={() =>
                                                submitBulkPhotos('draft')
                                            }
                                        >
                                            {submittingAction === 'draft' && (
                                                <Spinner />
                                            )}
                                            Simpan sebagai Draft
                                        </Button>
                                        <Button
                                            type="button"
                                            disabled={
                                                submittingAction !== null ||
                                                photoStats.ready === 0
                                            }
                                            onClick={() =>
                                                submitBulkPhotos('publish')
                                            }
                                        >
                                            {submittingAction === 'publish' ? (
                                                <Spinner />
                                            ) : (
                                                <Send
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            {publishLabel} ({photoStats.ready})
                                        </Button>
                                    </div>
                                </div>
                            </WorkspaceSection>
                        </>
                    )}
                </div>
            )}
        </WorkspacePage>
    );
}

function ProductThumb({ src, name }: { src: string | null; name: string }) {
    return (
        <div className="flex aspect-[3/4] w-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-white">
            {src ? (
                <img src={src} alt={name} className="size-full object-cover" />
            ) : (
                <ImagePlus className="size-5 text-subtle" aria-hidden="true" />
            )}
        </div>
    );
}

function PhotoStatusBadge({
    staged,
    hasExisting,
}: {
    staged?: StagedPhoto;
    hasExisting: boolean;
}) {
    if (staged?.source === 'auto') {
        return <WorkspaceStatusBadge tone="success" label="Cocok Otomatis" />;
    }

    if (staged?.source === 'manual') {
        return <WorkspaceStatusBadge tone="info" label="Dipilih Manual" />;
    }

    if (hasExisting) {
        return <WorkspaceStatusBadge tone="success" label="Foto Tersimpan" />;
    }

    return <WorkspaceStatusBadge tone="warning" label="Belum Ada Foto" />;
}

function RowPhotoActions({
    productId,
    hasStaged,
    hasExisting,
    onPick,
    onClear,
}: {
    productId: number;
    hasStaged: boolean;
    hasExisting: boolean;
    onPick: (file: File | null) => void;
    onClear: () => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <div className="inline-flex items-center gap-1.5">
            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={`Pilih foto untuk produk ${productId}`}
                onChange={(e) => {
                    onPick(e.target.files?.[0] ?? null);
                    e.target.value = '';
                }}
            />
            <Button
                type="button"
                size="xs"
                variant={hasStaged || hasExisting ? 'outline' : 'default'}
                onClick={() => inputRef.current?.click()}
            >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {hasStaged || hasExisting ? 'Ganti' : 'Pilih Foto'}
            </Button>
            {hasStaged && (
                <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={onClear}
                    className="text-[#B91C1C] hover:bg-danger/10 hover:text-[#B91C1C]"
                    aria-label="Hapus foto pilihan"
                >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
            )}
        </div>
    );
}
