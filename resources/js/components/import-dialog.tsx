import { router } from '@inertiajs/react';
import {
    Check,
    CircleAlert,
    Download,
    FileSpreadsheet,
    Info,
    Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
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
    ModalGroup,
    ModalHead,
    ModalNotice,
    ModalPill,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { getCsrfHeaders } from '@/lib/csrf';
import { cn } from '@/lib/utils';

type Preview = {
    created: number;
    updated: number;
    errors: { row: number; name: string; message: string }[];
};

type ImportDialogProps = {
    title: string;
    description: string;
    /** Word for what is imported, as in "Import 40 produk". */
    unit: string;
    previewUrl: string;
    submitUrl: string;
    templateUrl: (kind: string) => string;
    columns: (kind: string) => string;
    /** Importing can also update existing rows. */
    updates?: boolean;
    kinds?: { field: string; options: { value: string; label: string }[] };
    initialKind?: string;
    nameLabel: string;
    notice?: ReactNode;
    onImported?: () => void;
};

/** SmeCart "Import CSV" / "Import users": upload, check the rows, import. */
export function ImportDialog({
    open,
    onOpenChange,
    ...props
}: ImportDialogProps & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[760px]">
                <ImportBody {...props} onDone={() => onOpenChange(false)} />
            </DialogContent>
        </Dialog>
    );
}

/** Saves the rows to fix as a CSV file that Excel opens. */
function downloadErrors(rows: Preview['errors'], nameLabel: string) {
    const cell = (value: string | number) => {
        const text = String(value);

        // A leading quote keeps spreadsheets from running the cell as a formula.
        return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
    };
    const lines = [
        ['Baris', nameLabel, 'Masalah'],
        ...rows.map((row) => [row.row, row.name, row.message]),
    ].map((line) => line.map(cell).join(','));
    const url = URL.createObjectURL(
        new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv' }),
    );
    const link = document.createElement('a');

    link.href = url;
    link.download = 'laporan-error-import.csv';
    link.click();
    URL.revokeObjectURL(url);
}

function ImportBody({
    title,
    description,
    unit,
    previewUrl,
    submitUrl,
    templateUrl,
    columns,
    updates = false,
    kinds,
    initialKind,
    nameLabel,
    notice,
    onImported,
    onDone,
}: ImportDialogProps & { onDone: () => void }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [kind, setKind] = useState(
        initialKind ?? kinds?.options[0]?.value ?? '',
    );
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<Preview | null>(null);
    const [busy, setBusy] = useState<'check' | 'import' | null>(null);
    const [error, setError] = useState<string | null>(null);

    const extra = kinds ? { [kinds.field]: kind } : {};
    const ready = preview ? preview.created + preview.updated : 0;
    const step = busy === 'import' ? 3 : preview ? 2 : 1;

    const check = async (picked: File, pickedKind = kind) => {
        setFile(picked);
        setPreview(null);
        setError(null);
        setBusy('check');

        const form = new FormData();

        form.append('file', picked);

        if (kinds) {
            form.append(kinds.field, pickedKind);
        }

        try {
            const response = await fetch(previewUrl, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { Accept: 'application/json', ...getCsrfHeaders() },
                body: form,
            });
            const data = (await response.json()) as Preview & {
                message?: string;
                errors?: unknown;
            };

            if (response.ok) {
                setPreview(data);
            } else {
                setError(data.message ?? 'File tidak bisa diperiksa.');
            }
        } catch {
            setError('Koneksi terganggu. Coba unggah lagi.');
        } finally {
            setBusy(null);
        }
    };

    const submit = () => {
        if (!file) {
            return;
        }

        router.post(
            submitUrl,
            { file, ...extra },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setBusy('import'),
                onFinish: () => setBusy(null),
                onSuccess: () => {
                    onDone();
                    onImported?.();
                },
                onError: (errors) =>
                    setError(
                        Object.values(errors)[0] ?? 'Import gagal. Coba lagi.',
                    ),
            },
        );
    };

    const onDrop = (event: DragEvent) => {
        event.preventDefault();

        const dropped = event.dataTransfer.files[0];

        if (dropped) {
            void check(dropped);
        }
    };

    return (
        <>
            <ModalHead icon={FileSpreadsheet}>
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
            </ModalHead>

            <Steps current={step} />

            {kinds && (
                <ModalGroup label="Import sebagai">
                    <div className="flex flex-wrap gap-2">
                        {kinds.options.map((option) => (
                            <ModalPill
                                key={option.value}
                                tone="ink"
                                selected={kind === option.value}
                                disabled={busy !== null}
                                onClick={() => {
                                    setKind(option.value);

                                    if (file) {
                                        void check(file, option.value);
                                    }
                                }}
                            >
                                {option.label}
                            </ModalPill>
                        ))}
                    </div>
                </ModalGroup>
            )}

            <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                    const picked = event.target.files?.[0];

                    event.target.value = '';

                    if (picked) {
                        void check(picked);
                    }
                }}
            />

            {file ? (
                <div className="flex items-center gap-3 rounded-[20px] border border-line px-4 py-3">
                    <FileSpreadsheet
                        className="size-[22px] shrink-0 text-[#166534]"
                        aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-ink">
                            {file.name}
                        </p>
                        <p className="text-xs font-medium text-subtle">
                            {formatSize(file.size)}
                            {preview &&
                                ` · ${ready + preview.errors.length} baris`}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={busy !== null}
                        className="shrink-0 rounded-full text-[13px] font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35"
                    >
                        Ganti file
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={onDrop}
                    className="flex flex-col items-center gap-2 rounded-[24px] border-2 border-dashed border-line px-5 py-9 text-center transition-colors outline-none hover:border-brand hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-brand/35"
                >
                    <Upload className="size-6 text-brand" aria-hidden="true" />
                    <span className="text-[13px] font-bold text-ink">
                        Pilih atau seret file ke sini
                    </span>
                    <span className="text-xs font-medium text-subtle">
                        Excel atau CSV, maksimal 5 MB
                    </span>
                    <span className="text-[11px] font-medium text-subtle">
                        Kolom: {columns(kind)}
                    </span>
                </button>
            )}

            {busy === 'check' && (
                <p
                    role="status"
                    className="flex items-center gap-2 text-xs font-semibold text-subtle"
                >
                    <Spinner className="size-4" />
                    Memeriksa isi file…
                </p>
            )}
            {error && (
                <ModalNotice icon={CircleAlert} tone="danger">
                    {error}
                </ModalNotice>
            )}

            {preview && (
                <>
                    <div
                        className={cn(
                            'grid gap-2.5',
                            updates ? 'grid-cols-3' : 'grid-cols-2',
                        )}
                    >
                        <Count
                            value={preview.created}
                            label={`${unit} baru`}
                            className="bg-[#DCFCE7] text-[#166534]"
                        />
                        {updates && (
                            <Count
                                value={preview.updated}
                                label="Akan diperbarui"
                                className="bg-brand-soft text-brand"
                            />
                        )}
                        <Count
                            value={preview.errors.length}
                            label="Salah · dilewati"
                            className="bg-[#FEE2E2] text-[#991B1B]"
                        />
                    </div>

                    {preview.errors.length > 0 && (
                        <ModalGroup label="Baris yang perlu diperbaiki">
                            <div className="max-h-60 overflow-y-auto">
                                <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1.2fr)] gap-3 rounded-full bg-canvas px-3.5 py-2.5 text-[11px] font-bold tracking-wide text-subtle uppercase">
                                    <span>Baris</span>
                                    <span>{nameLabel}</span>
                                    <span>Masalah</span>
                                </div>
                                {preview.errors.map((row, index) => (
                                    <div
                                        key={`${row.row}-${index}`}
                                        className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1.2fr)] gap-3 border-b border-line px-3.5 py-3 text-xs last:border-b-0"
                                    >
                                        <span className="font-semibold text-subtle tabular-nums">
                                            {row.row}
                                        </span>
                                        <span className="min-w-0 font-semibold break-words text-ink">
                                            {row.name || '—'}
                                        </span>
                                        <span className="flex min-w-0 items-start gap-1.5 font-semibold text-danger">
                                            <CircleAlert
                                                className="mt-px size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="min-w-0">
                                                {row.message}
                                            </span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    downloadErrors(preview.errors, nameLabel)
                                }
                                className="inline-flex items-center gap-1.5 self-start rounded-full text-[13px] font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35"
                            >
                                <Download
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Unduh laporan error
                            </button>
                        </ModalGroup>
                    )}
                </>
            )}

            {notice && (
                <ModalNotice icon={Info} tone="info">
                    {notice}
                </ModalNotice>
            )}

            <DialogFooter>
                <a
                    href={templateUrl(kind)}
                    download
                    className="mr-auto inline-flex items-center gap-1.5 !px-0 !text-[13px] font-bold text-brand hover:underline max-sm:w-full max-sm:!flex-none"
                >
                    <Download className="size-3.5" aria-hidden="true" />
                    Unduh template
                </a>
                {preview ? (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={busy !== null}
                        onClick={() => {
                            setFile(null);
                            setPreview(null);
                            setError(null);
                        }}
                    >
                        Kembali
                    </Button>
                ) : (
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                )}
                <Button
                    type="button"
                    onClick={submit}
                    disabled={busy !== null || ready === 0}
                >
                    {busy === 'import' ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Upload className="size-4" aria-hidden="true" />
                    )}
                    {ready > 0
                        ? `Import ${ready} ${unit.toLowerCase()}`
                        : 'Import'}
                </Button>
            </DialogFooter>
        </>
    );
}

function Steps({ current }: { current: number }) {
    const steps = ['Unggah file', 'Cek data', 'Import'];

    return (
        <ol className="flex items-center gap-2 sm:gap-3">
            {steps.map((label, index) => {
                const number = index + 1;
                const done = number < current;
                const active = number === current;

                return (
                    <li
                        key={label}
                        aria-current={active ? 'step' : undefined}
                        className={cn(
                            'flex items-center gap-2',
                            index > 0 &&
                                'flex-1 before:h-0.5 before:min-w-3 before:flex-1 before:bg-line',
                        )}
                    >
                        <span
                            className={cn(
                                'flex size-[26px] shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                done && 'bg-[#DCFCE7] text-[#166534]',
                                active && 'bg-brand text-white',
                                !done && !active && 'bg-canvas text-subtle',
                            )}
                        >
                            {done ? (
                                <Check
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            ) : (
                                number
                            )}
                        </span>
                        <span
                            className={cn(
                                'text-[13px] font-bold max-sm:text-[11px]',
                                done || active ? 'text-ink' : 'text-subtle',
                            )}
                        >
                            {label}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

function Count({
    value,
    label,
    className,
}: {
    value: number;
    label: string;
    className: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-col gap-0.5 rounded-[20px] px-4 py-3',
                className,
            )}
        >
            <span className="font-heading text-[22px] leading-7 font-extrabold tabular-nums">
                {value.toLocaleString('id-ID')}
            </span>
            <span className="text-xs font-semibold first-letter:uppercase">
                {label}
            </span>
        </div>
    );
}

function formatSize(bytes: number): string {
    return bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
