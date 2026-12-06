import { Form, Head, usePage } from '@inertiajs/react';
import { ArrowLeft, Inbox, Loader2, PackageCheck, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type Consignment = {
    id: number;
    seller_name: string;
    product_name: string;
    requested_quantity: number;
    received_quantity: number;
    status: { code: string; label: string };
};

type Props = {
    up_jurusan: { id: number; name: string } | null;
    consignments: Consignment[];
};

export default function PicketReceiving({ up_jurusan, consignments }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const awaitingReceive = consignments.filter(
        (consignment) =>
            consignment.status.code === 'approved' &&
            consignment.received_quantity < consignment.requested_quantity,
    );
    const history = consignments
        .filter((c) => c.received_quantity > 0 || c.status.code !== 'approved')
        .slice(0, 6);

    return (
        <WorkspacePage>
            <Head title="Terima Barang Titipan" />

            <WorkspaceHeader
                title="Terima Barang Titipan"
                description="Catat barang fisik yang datang setelah request disetujui admin jurusan agar stok otomatis masuk ke POS."
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={up_jurusan?.name ?? 'UP Jurusan'}
                    />
                }
                actions={
                    <>
                        <WorkspaceHeaderLinkButton
                            href="/picket/dashboard"
                            variant="outline"
                        >
                            <ArrowLeft className="size-4" />
                            Dashboard
                        </WorkspaceHeaderLinkButton>
                        <WorkspaceHeaderLinkButton href="/picket/pos">
                            <ShoppingCart className="size-4" />
                            Buka POS
                        </WorkspaceHeaderLinkButton>
                    </>
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error}
            />

            <WorkspaceSection
                title="Barang Menunggu Diterima"
                description={`${awaitingReceive.length} permintaan siap dicatat. Hanya permintaan yang disetujui dan belum penuh yang ditampilkan.`}
                headerAction={
                    <WorkspaceStatusBadge
                        tone={awaitingReceive.length > 0 ? 'info' : 'neutral'}
                        label={`${awaitingReceive.length} antrian`}
                    />
                }
            >
                {awaitingReceive.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Inbox className="size-5" />}
                        title="Tidak ada barang yang menunggu"
                        description="Semua barang yang disetujui sudah diterima penuh."
                        action={{ label: 'Buka POS', href: '/picket/pos' }}
                    />
                ) : (
                    <div className="grid gap-4">
                        {awaitingReceive.map((consignment) => {
                            const remaining =
                                consignment.requested_quantity -
                                consignment.received_quantity;
                            const progressPct = Math.round(
                                (consignment.received_quantity /
                                    consignment.requested_quantity) *
                                    100,
                            );

                            return (
                                <Form
                                    key={consignment.id}
                                    action={`/picket/up-jurusan/consignments/${consignment.id}/receive`}
                                    method="post"
                                    disableWhileProcessing
                                    className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold text-slate-900">
                                                        {
                                                            consignment.product_name
                                                        }
                                                    </p>
                                                    <p className="mt-1 truncate text-sm text-slate-600">
                                                        {
                                                            consignment.seller_name
                                                        }{' '}
                                                        - diterima{' '}
                                                        <span className="font-semibold text-slate-900 tabular-nums">
                                                            {
                                                                consignment.received_quantity
                                                            }
                                                        </span>
                                                        /
                                                        {
                                                            consignment.requested_quantity
                                                        }{' '}
                                                        item
                                                    </p>
                                                    <div className="mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                                                        <div
                                                            className="h-full rounded-full bg-[#0059B8] transition-all duration-300"
                                                            style={{
                                                                width: `${progressPct}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <p className="mt-1 text-xs text-slate-600">
                                                        {progressPct}% diterima
                                                        - Sisa {remaining} item
                                                    </p>
                                                </div>

                                                <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end lg:w-auto">
                                                    <div className="flex-1 space-y-1.5 lg:w-44">
                                                        <Label
                                                            htmlFor={`qty-${consignment.id}`}
                                                            className="text-xs font-medium text-slate-700"
                                                        >
                                                            Jumlah diterima
                                                        </Label>
                                                        <Input
                                                            id={`qty-${consignment.id}`}
                                                            name="quantity"
                                                            type="number"
                                                            inputMode="numeric"
                                                            min={1}
                                                            max={remaining}
                                                            defaultValue={
                                                                remaining
                                                            }
                                                            required
                                                            aria-label={`Jumlah terima ${consignment.product_name}`}
                                                            aria-invalid={Boolean(
                                                                errors.quantity,
                                                            )}
                                                        />
                                                        {errors.quantity && (
                                                            <p className="text-xs text-rose-700">
                                                                {
                                                                    errors.quantity
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <Button
                                                        type="submit"
                                                        disabled={processing}
                                                        className="min-h-11 shrink-0 font-semibold sm:min-h-9"
                                                    >
                                                        {processing ? (
                                                            <Loader2 className="size-4 animate-spin" />
                                                        ) : (
                                                            <PackageCheck className="size-4" />
                                                        )}
                                                        {processing
                                                            ? 'Menyimpan...'
                                                            : 'Terima Barang'}
                                                    </Button>
                                                </div>
                                            </div>
                                            <p className="mt-3 text-xs leading-5 text-slate-600">
                                                Pastikan jumlah fisik sesuai
                                                sebelum simpan. Setelah
                                                diterima, stok otomatis tersedia
                                                di POS.
                                            </p>
                                        </>
                                    )}
                                </Form>
                            );
                        })}
                    </div>
                )}
            </WorkspaceSection>

            {history.length > 0 && (
                <WorkspaceSection
                    title="Riwayat Penerimaan Terbaru"
                    description="Menampilkan 6 data penerimaan terakhir sebagai konteks cepat."
                >
                    <div className="grid gap-3 sm:grid-cols-2">
                        {history.map((item) => (
                            <div
                                key={`h-${item.id}`}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                            >
                                <p className="truncate text-sm font-semibold text-slate-900">
                                    {item.product_name}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-slate-600">
                                    {item.seller_name}
                                </p>
                                <div className="mt-2 flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-slate-700 tabular-nums">
                                        {item.received_quantity}/
                                        {item.requested_quantity} item
                                    </span>
                                    <WorkspaceStatusBadge
                                        status={item.status.code}
                                        label={item.status.label}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </WorkspaceSection>
            )}
        </WorkspacePage>
    );
}

PicketReceiving.layout = {
    breadcrumbs: [{ title: 'Terima Barang', href: '/picket/receiving' }],
};
