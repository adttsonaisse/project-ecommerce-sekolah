import { router } from '@inertiajs/react';
import { CircleCheck, FileUp, Send, Upload } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { store } from '@/routes/seller-application/documents';

export type DocumentRequest = {
    items: string[];
    message: string | null;
    deadline: string | null;
    asked_at: string;
};

const formatDay = (value: string) =>
    new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
        new Date(`${value}T00:00:00`),
    );

/** The applicant's answer to "Minta dokumen". */
export function RequestedDocuments({
    applicationId,
    request,
}: {
    applicationId: number;
    request: DocumentRequest;
}) {
    const [files, setFiles] = useState<Record<number, File>>({});
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const submit = () =>
        router.post(
            store(applicationId).url,
            { documents: request.items.map((_, index) => files[index]) },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onError: setErrors,
            },
        );

    return (
        <section className="space-y-4 rounded-[24px] bg-white p-5 ring-2 ring-[#FDE68A]">
            <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[16px] bg-[#D97706]/15 text-[#92400E]">
                    <FileUp className="size-4.5" aria-hidden="true" />
                </span>
                <div>
                    <h2 className="font-heading text-base font-extrabold text-ink">
                        Admin minta dokumen
                    </h2>
                    <p className="text-xs leading-5 text-subtle">
                        {request.deadline
                            ? `Unggah paling lambat ${formatDay(request.deadline)}. `
                            : ''}
                        Foto atau PDF, maksimal 5 MB per file.
                    </p>
                </div>
            </div>

            {request.message && (
                <p className="rounded-[16px] bg-canvas p-3.5 text-sm break-words text-ink">
                    “{request.message}”
                </p>
            )}

            <div className="space-y-2.5">
                {request.items.map((item, index) => {
                    const file = files[index];
                    const Icon = file ? CircleCheck : Upload;

                    return (
                        <div key={item} className="space-y-1">
                            <label className="flex cursor-pointer items-center gap-3 rounded-[16px] border border-dashed border-line px-3.5 py-3 transition-colors hover:border-brand has-focus-visible:ring-2 has-focus-visible:ring-brand/35">
                                <Icon
                                    className={cn(
                                        'size-5 shrink-0',
                                        file ? 'text-[#15803D]' : 'text-brand',
                                    )}
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-semibold text-ink">
                                        {item}
                                    </span>
                                    <span className="block truncate text-xs text-subtle">
                                        {file ? file.name : 'Pilih file'}
                                    </span>
                                </span>
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                    className="sr-only"
                                    onChange={(event) => {
                                        const picked = event.target.files?.[0];

                                        if (picked) {
                                            setFiles((current) => ({
                                                ...current,
                                                [index]: picked,
                                            }));
                                        }
                                    }}
                                />
                            </label>
                            <InputError
                                message={errors[`documents.${index}`]}
                            />
                        </div>
                    );
                })}
            </div>

            <InputError message={errors.documents ?? errors.application} />

            <Button
                type="button"
                onClick={submit}
                disabled={
                    saving || request.items.some((_, index) => !files[index])
                }
                className="w-full rounded-full"
            >
                {saving ? (
                    <Spinner className="size-4" />
                ) : (
                    <Send className="size-4" aria-hidden="true" />
                )}
                Kirim dokumen
            </Button>
        </section>
    );
}
