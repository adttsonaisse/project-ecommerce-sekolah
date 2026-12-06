import { Form, Head, useForm, usePage } from '@inertiajs/react';
import {
    Banknote,
    Check,
    Clock,
    Info,
    Loader2,
    ShoppingBag,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';

type Props = {
    consignment: {
        id: number;
        seller: { id: number; name: string; email: string };
        product: {
            id: number;
            name: string;
            description: string;
            price: number;
            stock: number;
        };
        up_jurusan: { id: number; name: string };
        requested_quantity: number;
        received_quantity: number;
        sold_quantity: number;
        commission_rate: number | null;
        seller_earnings: number;
        paid_amount: number;
        unpaid_amount: number;
        status: { code: string; label: string };
        created_at: string | null;
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const steps = [
    { code: 'pending_approval', label: 'Menunggu' },
    { code: 'approved', label: 'Disetujui' },
    { code: 'received', label: 'Diterima' },
    { code: 'completed', label: 'Selesai' },
] as const;

function stepperIndex(code: string) {
    const idx = steps.findIndex((s) => s.code === code);

    if (idx !== -1) {
        return idx;
    }

    return 0;
}

export default function AdminJurusanConsignmentShow({ consignment }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const payoutForm = useForm({ amount: '', note: '' });
    const [commission, setCommission] = useState<number>(
        consignment.commission_rate ?? 10,
    );

    const submitPayout = (e: FormEvent) => {
        e.preventDefault();
        payoutForm.post(`/admin-jurusan/consignments/${consignment.id}/payout`);
    };

    const estimatedSellerPerItem = useMemo(() => {
        if (commission === null) {
            return consignment.product.price;
        }

        return Math.round(consignment.product.price * (1 - commission / 100));
    }, [commission, consignment.product.price]);

    const unpaidPercent = consignment.seller_earnings
        ? Math.round(
              (consignment.unpaid_amount / consignment.seller_earnings) * 100,
          )
        : 0;

    const availableStock = Math.max(
        0,
        consignment.received_quantity - consignment.sold_quantity,
    );

    const currentStepIdx = stepperIndex(consignment.status.code);

    return (
        <WorkspacePage>
            <Head title={`Request ${consignment.product.name}`} />

            <WorkspaceHeader
                backHref="/admin-jurusan/consignments"
                backLabel="Daftar Titipan"
                title={consignment.product.name}
                description={`Request #${consignment.id} - ${consignment.seller.name} - ${consignment.up_jurusan.name}`}
                badge={
                    <WorkspaceStatusBadge
                        status={consignment.status.code}
                        label={consignment.status.label}
                    />
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error}
            />

            <WorkspaceSection>
                <div className="flex items-center gap-2 text-sm">
                    {steps.map((s, i) => {
                        const active = currentStepIdx >= i;
                        const isCurrent = currentStepIdx === i;

                        return (
                            <div
                                key={s.code}
                                className="flex flex-1 items-center gap-2"
                            >
                                <div className="flex flex-col items-center gap-1">
                                    <span
                                        className={cn(
                                            'grid size-8 place-items-center rounded-full border text-xs font-semibold transition-colors',
                                            active
                                                ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                                : 'border-slate-200 bg-slate-50 text-slate-600',
                                            isCurrent && 'ring-2 ring-[#BCE0FF]',
                                        )}
                                    >
                                        {active ? (
                                            <Check className="size-4" />
                                        ) : (
                                            i + 1
                                        )}
                                    </span>
                                    <span
                                        className={cn(
                                            'text-xs font-medium',
                                            active
                                                ? 'text-[#004999]'
                                                : 'text-slate-600',
                                        )}
                                    >
                                        {s.label}
                                    </span>
                                </div>
                                {i < steps.length - 1 && (
                                    <div
                                        className={cn(
                                            'h-0.5 flex-1 rounded-full',
                                            active
                                                ? 'bg-[#0059B8]'
                                                : 'bg-slate-200',
                                        )}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
                {(consignment.status.code === 'rejected' ||
                    consignment.status.code === 'cancelled') && (
                    <Alert
                        variant="destructive"
                        className="mt-4 border-rose-200 bg-rose-50 text-rose-800"
                    >
                        <AlertTitle>
                            Status: {consignment.status.label}
                        </AlertTitle>
                        <AlertDescription>
                            Permintaan dihentikan dan tidak akan masuk ke stok
                            UP.
                        </AlertDescription>
                    </Alert>
                )}
            </WorkspaceSection>

            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <WorkspaceSection
                    title="Produk Seller"
                    description="Detail produk yang diajukan untuk dititipkan ke UP Jurusan."
                >
                    <div className="space-y-5">
                        <div className="flex gap-4">
                            <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                                <ShoppingBag className="size-7" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold text-slate-900">
                                    {consignment.product.name}
                                </p>
                                <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">
                                    {consignment.product.description ||
                                        'Tidak ada deskripsi'}
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <p className="text-xs font-medium text-slate-600">
                                    Harga Jual
                                </p>
                                <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                                    {formatRupiah(consignment.product.price)}
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <p className="text-xs font-medium text-slate-600">
                                    Stok Produk
                                </p>
                                <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                                    {consignment.product.stock} item
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <p className="text-xs font-medium text-slate-600">
                                    Qty Request
                                </p>
                                <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                                    {consignment.requested_quantity} item
                                </p>
                                <p className="text-xs text-slate-600">
                                    Diterima {consignment.received_quantity},
                                    sisa {availableStock}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-lg border border-[#BCE0FF] bg-[#EDF4FC] p-3.5 text-sm leading-6 text-[#004999]">
                            <p className="flex items-center gap-2 font-semibold">
                                <Info className="size-4" />
                                Catatan Operasional
                            </p>
                            <p className="mt-1">
                                Setelah disetujui, petugas piket menerima barang
                                fisik melalui halaman Receiving. Komisi berlaku
                                untuk semua penjualan titipan ini.
                            </p>
                        </div>
                    </div>
                </WorkspaceSection>

                <div className="space-y-6">
                    <WorkspaceSection title="Ringkasan Permintaan">
                        <div className="space-y-4 text-sm">
                            <Field
                                label="Seller"
                                value={`${consignment.seller.name} (${consignment.seller.email})`}
                            />
                            <Field
                                label="UP Tujuan"
                                value={consignment.up_jurusan.name}
                            />
                            <div className="grid grid-cols-3 gap-3">
                                <Mini
                                    label="Diminta"
                                    value={`${consignment.requested_quantity}`}
                                />
                                <Mini
                                    label="Diterima"
                                    value={`${consignment.received_quantity}`}
                                    tone={
                                        consignment.received_quantity > 0
                                            ? 'emerald'
                                            : 'slate'
                                    }
                                />
                                <Mini
                                    label="Terjual"
                                    value={`${consignment.sold_quantity}`}
                                />
                            </div>
                            <Field
                                label="Komisi UP"
                                value={
                                    consignment.commission_rate === null
                                        ? 'Belum ditetapkan'
                                        : `${consignment.commission_rate}% (Seller terima ${formatRupiah(estimatedSellerPerItem)}/item)`
                                }
                            />
                            <div className="space-y-2">
                                <Field
                                    label="Hak Seller (Estimasi)"
                                    value={formatRupiah(
                                        consignment.seller_earnings,
                                    )}
                                />
                                <div className="flex flex-wrap gap-2 text-xs">
                                    <WorkspaceStatusBadge
                                        tone="success"
                                        label={`Sudah cair ${formatRupiah(consignment.paid_amount)}`}
                                    />
                                    <WorkspaceStatusBadge
                                        tone="warning"
                                        label={`Sisa ${formatRupiah(consignment.unpaid_amount)} (${unpaidPercent}%)`}
                                    />
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                        className="h-full rounded-full bg-emerald-600 transition-all"
                                        style={{
                                            width: `${Math.min(100, Math.round((consignment.paid_amount / Math.max(1, consignment.seller_earnings)) * 100))}%`,
                                        }}
                                    />
                                </div>
                            </div>
                            <Field
                                label="Tanggal Request"
                                value={
                                    consignment.created_at
                                        ? new Date(
                                              consignment.created_at,
                                          ).toLocaleString('id-ID', {
                                              dateStyle: 'medium',
                                              timeStyle: 'short',
                                          })
                                        : '-'
                                }
                            />

                            {consignment.status.code === 'pending_approval' && (
                                <div className="space-y-4 border-t border-slate-200 pt-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">
                                            Putuskan Permintaan
                                        </p>
                                        <p className="mt-1 text-xs leading-5 text-slate-600">
                                            Tentukan komisi sebelum menyetujui.
                                            Standar komisi adalah 10%.
                                        </p>
                                    </div>
                                    <Form
                                        action={`/admin-jurusan/consignments/${consignment.id}/approve`}
                                        method="post"
                                        disableWhileProcessing
                                        className="space-y-3"
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <div className="space-y-2">
                                                    <Label
                                                        htmlFor="commission_rate"
                                                        className="text-xs font-medium text-slate-700"
                                                    >
                                                        Komisi UP (%)
                                                    </Label>
                                                    <div className="flex flex-wrap gap-2">
                                                        {[0, 5, 10, 15, 20].map(
                                                            (v) => (
                                                                <button
                                                                    key={v}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setCommission(
                                                                            v,
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        'min-h-11 rounded-full border px-3.5 text-xs font-semibold transition-colors sm:min-h-9',
                                                                        commission ===
                                                                            v
                                                                            ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                                                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                                                                    )}
                                                                >
                                                                    {v}%
                                                                </button>
                                                            ),
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <Input
                                                            id="commission_rate"
                                                            name="commission_rate"
                                                            type="number"
                                                            min={0}
                                                            max={100}
                                                            value={commission}
                                                            onChange={(e) =>
                                                                setCommission(
                                                                    Number(
                                                                        e.target
                                                                            .value,
                                                                    ),
                                                                )
                                                            }
                                                            required
                                                            className="w-28"
                                                            aria-invalid={Boolean(
                                                                errors.commission_rate,
                                                            )}
                                                        />
                                                        <span className="text-xs text-slate-600">
                                                            Seller terima{' '}
                                                            {formatRupiah(
                                                                estimatedSellerPerItem,
                                                            )}
                                                            /item
                                                        </span>
                                                    </div>
                                                    {errors.commission_rate && (
                                                        <p className="text-xs text-rose-700">
                                                            {
                                                                errors.commission_rate
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                                <Button
                                                    type="submit"
                                                    disabled={processing}
                                                    className="w-full"
                                                >
                                                    {processing ? (
                                                        <Loader2 className="size-4 animate-spin" />
                                                    ) : (
                                                        <Check className="size-4" />
                                                    )}
                                                    {processing
                                                        ? 'Memproses...'
                                                        : `Setujui dengan Komisi ${commission}%`}
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                    <RejectConsignmentDialog
                                        consignment={consignment}
                                    />
                                </div>
                            )}

                            {(consignment.status.code === 'approved' ||
                                consignment.status.code === 'received') && (
                                <Alert className="border-[#BCE0FF] bg-[#EDF4FC] text-[#004999]">
                                    <Clock className="size-4" />
                                    <AlertTitle>
                                        Menunggu Penerimaan Piket
                                    </AlertTitle>
                                    <AlertDescription className="text-[#004999]">
                                        Barang fisik diterima oleh petugas piket
                                        lewat halaman Receiving.
                                    </AlertDescription>
                                </Alert>
                            )}
                        </div>
                    </WorkspaceSection>

                    <WorkspaceSection
                        title="Pencairan Seller"
                        description={`Sisa saldo yang dapat dicairkan: ${formatRupiah(consignment.unpaid_amount)}`}
                    >
                        {consignment.unpaid_amount <= 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center">
                                <div className="mx-auto grid size-10 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                                    <Banknote className="size-5" />
                                </div>
                                <p className="mt-3 text-sm font-medium text-slate-900">
                                    Tidak ada saldo untuk dicairkan
                                </p>
                                <p className="mt-1 text-xs leading-5 text-slate-600">
                                    Penjualan belum menghasilkan hak seller atau
                                    sudah lunas dibayar.
                                </p>
                            </div>
                        ) : (
                            <form onSubmit={submitPayout} className="space-y-3">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="payout_amount"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nominal Pencairan
                                    </Label>
                                    <div className="relative">
                                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-600">
                                            Rp
                                        </span>
                                        <Input
                                            id="payout_amount"
                                            name="amount"
                                            type="number"
                                            min="1"
                                            max={consignment.unpaid_amount}
                                            placeholder="0"
                                            required
                                            value={payoutForm.data.amount}
                                            onChange={(e) =>
                                                payoutForm.setData(
                                                    'amount',
                                                    e.target.value,
                                                )
                                            }
                                            disabled={payoutForm.processing}
                                            className="pl-9 tabular-nums"
                                            aria-invalid={Boolean(
                                                payoutForm.errors.amount,
                                            )}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs text-rose-700">
                                            {payoutForm.errors.amount}
                                        </p>
                                        <span className="text-xs text-slate-600">
                                            Maks{' '}
                                            {formatRupiah(
                                                consignment.unpaid_amount,
                                            )}
                                        </span>
                                    </div>
                                    {payoutForm.data.amount &&
                                        Number(payoutForm.data.amount) > 0 && (
                                            <p className="text-xs text-slate-700">
                                                Preview:{' '}
                                                {formatRupiah(
                                                    Number(
                                                        payoutForm.data.amount,
                                                    ),
                                                )}{' '}
                                                akan dicatat. Sisa{' '}
                                                <span className="font-semibold">
                                                    {formatRupiah(
                                                        Math.max(
                                                            0,
                                                            consignment.unpaid_amount -
                                                                Number(
                                                                    payoutForm
                                                                        .data
                                                                        .amount,
                                                                ),
                                                        ),
                                                    )}
                                                </span>
                                            </p>
                                        )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="payout_note"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Catatan (opsional)
                                    </Label>
                                    <Input
                                        id="payout_note"
                                        name="note"
                                        placeholder="Contoh: Transfer BCA 14 Nov, tunai di UP"
                                        value={payoutForm.data.note}
                                        onChange={(e) =>
                                            payoutForm.setData(
                                                'note',
                                                e.target.value,
                                            )
                                        }
                                        disabled={payoutForm.processing}
                                    />
                                    {payoutForm.errors.note && (
                                        <p className="text-xs text-rose-700">
                                            {payoutForm.errors.note}
                                        </p>
                                    )}
                                </div>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={payoutForm.processing}
                                    className="w-full"
                                >
                                    {payoutForm.processing && (
                                        <Loader2 className="size-4 animate-spin" />
                                    )}
                                    {payoutForm.processing
                                        ? 'Memproses...'
                                        : 'Catat Pencairan'}
                                </Button>
                            </form>
                        )}
                        <div className="mt-4 flex flex-wrap gap-2 text-xs">
                            <Badge variant="outline">
                                Total hak{' '}
                                {formatRupiah(consignment.seller_earnings)}
                            </Badge>
                            <Badge variant="outline">
                                Terbayar {formatRupiah(consignment.paid_amount)}
                            </Badge>
                        </div>
                    </WorkspaceSection>
                </div>
            </div>
        </WorkspacePage>
    );
}

function RejectConsignmentDialog({
    consignment,
}: {
    consignment: Props['consignment'];
}) {
    const [reason, setReason] = useState('');

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button type="button" variant="outline" className="w-full">
                    Tolak Permintaan
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-white">
                <AlertDialogHeader>
                    <AlertDialogTitle>Tolak permintaan titip?</AlertDialogTitle>
                    <AlertDialogDescription>
                        <span className="font-medium text-slate-900">
                            {consignment.product.name}
                        </span>{' '}
                        dari {consignment.seller.name} akan ditolak. Alasan akan
                        terlihat oleh seller.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <Form
                    action={`/admin-jurusan/consignments/${consignment.id}/reject`}
                    method="post"
                    disableWhileProcessing
                    className="space-y-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="space-y-2">
                                <Textarea
                                    name="rejection_reason"
                                    required
                                    maxLength={1000}
                                    placeholder="Tulis alasan penolakan yang jelas agar seller bisa memperbaiki..."
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    aria-invalid={Boolean(
                                        errors.rejection_reason,
                                    )}
                                    className="min-h-28"
                                />
                                <div className="flex items-center justify-between">
                                    <p className="text-xs text-rose-700">
                                        {errors.rejection_reason}
                                    </p>
                                    <span
                                        className={cn(
                                            'text-xs tabular-nums',
                                            reason.length > 900
                                                ? 'text-amber-700'
                                                : 'text-slate-600',
                                        )}
                                    >
                                        {reason.length}/1000
                                    </span>
                                </div>
                            </div>
                            <AlertDialogFooter>
                                <AlertDialogCancel asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        Batal
                                    </Button>
                                </AlertDialogCancel>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={processing || !reason.trim()}
                                >
                                    {processing
                                        ? 'Memproses...'
                                        : 'Tolak Permintaan'}
                                </Button>
                            </AlertDialogFooter>
                        </>
                    )}
                </Form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

AdminJurusanConsignmentShow.layout = {
    breadcrumbs: [
        { title: 'Titipan', href: '/admin-jurusan/consignments' },
        { title: 'Detail', href: '#' },
    ],
};

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div className="space-y-0.5">
            <p className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                {label}
            </p>
            <p className="text-sm leading-6 text-slate-900">{value}</p>
        </div>
    );
}

function Mini({
    label,
    value,
    tone = 'slate',
}: {
    label: string;
    value: string;
    tone?: 'slate' | 'emerald' | 'amber';
}) {
    return (
        <div
            className={cn(
                'rounded-lg border p-3 text-center',
                tone === 'emerald'
                    ? 'border-emerald-200 bg-emerald-50'
                    : tone === 'amber'
                      ? 'border-amber-200 bg-amber-50'
                      : 'border-slate-200 bg-slate-50',
            )}
        >
            <p className="text-xs font-medium text-slate-600">{label}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {value}
            </p>
        </div>
    );
}
