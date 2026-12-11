import { Form, Head, usePage } from '@inertiajs/react';
import {
    BadgePercent,
    CircleDollarSign,
    Info,
    MoveRight,
    Plus,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DeliveryZonesSection } from '@/components/admin/delivery-zones-section';
import type { DeliveryZone } from '@/components/admin/delivery-zones-section';
import { PublishFeesDialog } from '@/components/admin/publish-fees-dialog';
import InputError from '@/components/input-error';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    edit as deliveryFeeEdit,
    update as deliveryFeeUpdate,
} from '@/routes/admin/settings/delivery-fee';

type DeliveryFeeTier = {
    min_spend: number;
    fee: number;
};

type Props = {
    delivery_fee_tiers: DeliveryFeeTier[];
    delivery_zones: DeliveryZone[];
};

const DEFAULT_SIMULATION_SUBTOTAL = 50000;
const FORM_ID = 'delivery-fee-form';

const feeForm = () =>
    document.getElementById(FORM_ID) as HTMLFormElement | null;

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const parseAmount = (raw: string): number =>
    raw === '' ? Number.NaN : Math.max(0, Math.floor(Number(raw)));

const matchTier = (
    subtotal: number,
    tiers: DeliveryFeeTier[],
): DeliveryFeeTier | null =>
    [...tiers]
        .sort((a, b) => a.min_spend - b.min_spend)
        .filter((tier) => subtotal >= tier.min_spend)
        .at(-1) ?? null;

export default function AdminDeliveryFeeSettings({
    delivery_fee_tiers,
    delivery_zones,
}: Props) {
    const { flash, errors } = usePage().props;
    const updateRoute = deliveryFeeUpdate.form();
    const [publishOpen, setPublishOpen] = useState(false);
    const [tiers, setTiers] = useState<DeliveryFeeTier[]>(delivery_fee_tiers);
    const [simulationSubtotal, setSimulationSubtotal] = useState(
        DEFAULT_SIMULATION_SUBTOTAL,
    );

    const savedKey = JSON.stringify(
        delivery_fee_tiers.map((t) => [t.min_spend, t.fee]),
    );
    const currentKey = JSON.stringify(
        tiers.map((t) => [
            Number.isNaN(t.min_spend) ? null : t.min_spend,
            Number.isNaN(t.fee) ? null : t.fee,
        ]),
    );
    const isDirty = currentKey !== savedKey;
    const canSubmit =
        isDirty &&
        tiers.every(
            (tier) => !Number.isNaN(tier.min_spend) && !Number.isNaN(tier.fee),
        );

    const duplicateWarning = useMemo(() => {
        const minimums = tiers
            .filter((tier) => !Number.isNaN(tier.min_spend))
            .map((tier) => tier.min_spend);

        return new Set(minimums).size !== minimums.length;
    }, [tiers]);

    const simulation = useMemo(() => {
        const safeSubtotal = Math.max(0, simulationSubtotal || 0);
        const tier = matchTier(safeSubtotal, tiers);

        return {
            tier,
            fee: tier?.fee ?? 0,
            total: safeSubtotal + (tier?.fee ?? 0),
        };
    }, [simulationSubtotal, tiers]);

    const updateTier = (index: number, patch: Partial<DeliveryFeeTier>) => {
        setTiers((current) =>
            current.map((tier, i) =>
                i === index ? { ...tier, ...patch } : tier,
            ),
        );
    };

    const addTier = () => {
        const highestMinimum = Math.max(
            0,
            ...tiers
                .filter((tier) => !Number.isNaN(tier.min_spend))
                .map((tier) => tier.min_spend),
        );

        setTiers((current) => [
            ...current,
            { min_spend: highestMinimum + 10000, fee: 0 },
        ]);
    };

    const removeTier = (index: number) => {
        setTiers((current) => current.filter((_, i) => i !== index));
    };

    const isAlwaysFree =
        delivery_fee_tiers.length === 1 && delivery_fee_tiers[0]?.fee === 0;

    return (
        <>
            <Head title="Pengaturan Biaya Antar" />
            <WorkspacePage maxWidth="3xl">
                <WorkspaceHeader
                    title="Biaya Antar"
                    description="Atur biaya layanan antar dalam rupiah berdasarkan nominal minimal belanja pembeli."
                    badge={
                        <WorkspaceStatusBadge
                            tone={isAlwaysFree ? 'success' : 'info'}
                            label={
                                isAlwaysFree
                                    ? 'Gratis'
                                    : `${delivery_fee_tiers.length} aturan`
                            }
                        />
                    }
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <DeliveryZonesSection zones={delivery_zones} />

                <WorkspaceSection
                    title="Aturan Biaya Antar"
                    description="Pembeli dikenakan tarif dari aturan dengan minimal belanja tertinggi yang terpenuhi."
                    headerAction={
                        <CircleDollarSign
                            className="size-5 text-brand"
                            aria-hidden="true"
                        />
                    }
                >
                    <Form
                        id={FORM_ID}
                        action={updateRoute.action}
                        method={updateRoute.method}
                        disableWhileProcessing
                        className="space-y-5"
                    >
                        {({ processing, errors: formErrors }) => (
                            <>
                                {(formErrors.tiers ?? errors.tiers) && (
                                    <Alert
                                        variant="compact"
                                        tone="danger"
                                        role="alert"
                                    >
                                        {errors.tiers ?? formErrors.tiers}
                                    </Alert>
                                )}

                                {duplicateWarning && (
                                    <Alert
                                        variant="compact"
                                        tone="warning"
                                        role="alert"
                                    >
                                        Nominal minimal belanja tidak boleh sama
                                        pada dua aturan.
                                    </Alert>
                                )}

                                <div className="space-y-3">
                                    {tiers.map((tier, index) => (
                                        <div
                                            key={
                                                index === 0
                                                    ? 'base'
                                                    : `tier-${index}`
                                            }
                                            className="grid gap-3 rounded-[16px] bg-canvas p-3.5 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end"
                                        >
                                            <div className="space-y-1.5">
                                                <Label
                                                    htmlFor={`tier_min_spend_${index}`}
                                                    className="text-xs font-semibold text-ink"
                                                >
                                                    Minimal belanja
                                                </Label>
                                                {index === 0 && (
                                                    <input
                                                        type="hidden"
                                                        name="tiers[0][min_spend]"
                                                        value="0"
                                                    />
                                                )}
                                                <InputGroup className="bg-canvas">
                                                    <InputGroupAddon align="inline-start">
                                                        <InputGroupText>
                                                            Rp
                                                        </InputGroupText>
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        id={`tier_min_spend_${index}`}
                                                        name={
                                                            index === 0
                                                                ? undefined
                                                                : `tiers[${index}][min_spend]`
                                                        }
                                                        type="number"
                                                        min={
                                                            index === 0 ? 0 : 1
                                                        }
                                                        step={1000}
                                                        value={
                                                            Number.isNaN(
                                                                tier.min_spend,
                                                            )
                                                                ? ''
                                                                : tier.min_spend
                                                        }
                                                        onChange={(event) =>
                                                            updateTier(index, {
                                                                min_spend:
                                                                    parseAmount(
                                                                        event
                                                                            .target
                                                                            .value,
                                                                    ),
                                                            })
                                                        }
                                                        disabled={index === 0}
                                                        required
                                                    />
                                                </InputGroup>
                                                <InputError
                                                    message={
                                                        formErrors[
                                                            `tiers.${index}.min_spend`
                                                        ] ??
                                                        errors[
                                                            `tiers.${index}.min_spend`
                                                        ]
                                                    }
                                                />
                                            </div>

                                            <div className="hidden h-11 items-center sm:flex">
                                                <MoveRight
                                                    className="size-4 text-subtle"
                                                    aria-hidden="true"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label
                                                    htmlFor={`tier_fee_${index}`}
                                                    className="text-xs font-semibold text-ink"
                                                >
                                                    Biaya antar
                                                </Label>
                                                <InputGroup className="bg-canvas">
                                                    <InputGroupAddon align="inline-start">
                                                        <InputGroupText>
                                                            Rp
                                                        </InputGroupText>
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        id={`tier_fee_${index}`}
                                                        name={`tiers[${index}][fee]`}
                                                        type="number"
                                                        min={0}
                                                        step={500}
                                                        value={
                                                            Number.isNaN(
                                                                tier.fee,
                                                            )
                                                                ? ''
                                                                : tier.fee
                                                        }
                                                        onChange={(event) =>
                                                            updateTier(index, {
                                                                fee: parseAmount(
                                                                    event.target
                                                                        .value,
                                                                ),
                                                            })
                                                        }
                                                        placeholder="0 = gratis"
                                                        required
                                                    />
                                                </InputGroup>
                                                <InputError
                                                    message={
                                                        formErrors[
                                                            `tiers.${index}.fee`
                                                        ] ??
                                                        errors[
                                                            `tiers.${index}.fee`
                                                        ]
                                                    }
                                                />
                                            </div>

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                disabled={
                                                    index === 0 ||
                                                    tiers.length === 1
                                                }
                                                onClick={() =>
                                                    removeTier(index)
                                                }
                                                aria-label={`Hapus aturan ${index + 1}`}
                                                className="justify-self-end border-line text-subtle hover:border-danger/40 hover:bg-danger/10 hover:text-[#B91C1C]"
                                            >
                                                <Trash2
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </div>
                                    ))}
                                </div>

                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={addTier}
                                    disabled={tiers.length >= 20}
                                    className="w-full border-dashed border-line bg-canvas"
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Tambah Aturan
                                </Button>

                                <div className="flex flex-wrap items-center gap-2.5 border-t border-line/60 pt-5">
                                    <Button
                                        type="button"
                                        disabled={processing || !canSubmit}
                                        onClick={() => {
                                            if (feeForm()?.reportValidity()) {
                                                setPublishOpen(true);
                                            }
                                        }}
                                        className="rounded-full"
                                    >
                                        {processing && <Spinner />}
                                        Simpan Perubahan
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={!isDirty || processing}
                                        onClick={() =>
                                            setTiers(delivery_fee_tiers)
                                        }
                                        className="rounded-full bg-canvas"
                                    >
                                        <RotateCcw
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        Reset
                                    </Button>
                                    {isDirty && (
                                        <span className="text-xs font-semibold text-[#92400E]">
                                            Ada perubahan belum disimpan.
                                        </span>
                                    )}
                                </div>

                                <div className="flex items-start gap-2.5 rounded-[16px] bg-brand-soft p-3.5">
                                    <Info
                                        className="mt-0.5 size-4 shrink-0 text-brand"
                                        aria-hidden="true"
                                    />
                                    <p className="text-xs leading-5 text-ink">
                                        Baris pertama (minimal Rp 0) wajib ada
                                        sebagai tarif dasar dan tidak bisa
                                        dihapus. Isi 0 pada biaya antar untuk
                                        gratis. Perubahan hanya berlaku bagi
                                        pesanan baru.
                                    </p>
                                </div>
                            </>
                        )}
                    </Form>
                </WorkspaceSection>

                <PublishFeesDialog
                    open={publishOpen}
                    onOpenChange={setPublishOpen}
                    saved={delivery_fee_tiers}
                    next={tiers}
                    onConfirm={() => {
                        setPublishOpen(false);
                        feeForm()?.requestSubmit();
                    }}
                />

                <WorkspaceSection
                    title="Simulasi Biaya Antar"
                    description={`Uji aturan yang aktif berdasarkan contoh subtotal belanja pembeli.${delivery_zones.some((zone) => zone.active) ? ' Biaya zona tidak ikut dihitung.' : ''}`}
                    headerAction={
                        <BadgePercent
                            className="size-5 text-brand"
                            aria-hidden="true"
                        />
                    }
                    contentClassName="space-y-4"
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="simulation_subtotal">
                            Contoh subtotal belanja
                        </Label>
                        <InputGroup className="bg-canvas">
                            <InputGroupAddon align="inline-start">
                                <InputGroupText>Rp</InputGroupText>
                            </InputGroupAddon>
                            <InputGroupInput
                                id="simulation_subtotal"
                                type="number"
                                min={0}
                                step={1000}
                                value={
                                    Number.isNaN(simulationSubtotal)
                                        ? ''
                                        : simulationSubtotal
                                }
                                onChange={(event) =>
                                    setSimulationSubtotal(
                                        event.target.value === ''
                                            ? Number.NaN
                                            : Number(event.target.value),
                                    )
                                }
                                onBlur={() =>
                                    setSimulationSubtotal((current) =>
                                        Number.isNaN(current)
                                            ? DEFAULT_SIMULATION_SUBTOTAL
                                            : current,
                                    )
                                }
                            />
                        </InputGroup>
                    </div>

                    <dl
                        aria-live="polite"
                        className="space-y-2 rounded-[16px] bg-canvas p-4 text-sm"
                    >
                        <div className="flex items-center justify-between">
                            <dt className="text-subtle">Aturan yang berlaku</dt>
                            <dd className="font-semibold text-ink">
                                {simulation.tier
                                    ? `Belanja ≥ ${formatRupiah(simulation.tier.min_spend)}`
                                    : '-'}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between">
                            <dt className="text-subtle">Biaya antar</dt>
                            <dd
                                className={cn(
                                    'font-semibold tabular-nums',
                                    simulation.fee > 0
                                        ? 'text-brand'
                                        : 'text-[#15803D]',
                                )}
                            >
                                {simulation.tier
                                    ? simulation.fee === 0
                                        ? 'Gratis'
                                        : formatRupiah(simulation.fee)
                                    : '-'}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between border-t border-line/60 pt-2">
                            <dt className="font-semibold text-ink">
                                Total bayar pembeli
                            </dt>
                            <dd className="font-heading text-base font-extrabold text-ink tabular-nums">
                                {formatRupiah(simulation.total)}
                            </dd>
                        </div>
                    </dl>
                </WorkspaceSection>

                <WorkspaceSection title="Alur Pencatatan Biaya Antar">
                    <ol className="space-y-3 text-sm leading-6 text-ink/85">
                        {[
                            'Pembeli memilih metode Diantar saat checkout, lalu sistem menambahkan biaya sesuai aturan minimal belanja tertinggi yang terpenuhi.',
                            'Penjual atau petugas piket mengonfirmasi pembayaran tunai hingga seluruh item berstatus lunas.',
                            'Dana biaya antar tercatat sebagai pendapatan UP Jurusan secara proporsional sesuai UP yang terlibat.',
                        ].map((step, index) => (
                            <li key={step} className="flex items-start gap-3">
                                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold text-brand">
                                    {index + 1}
                                </span>
                                <p>{step}</p>
                            </li>
                        ))}
                    </ol>
                </WorkspaceSection>
            </WorkspacePage>
        </>
    );
}

AdminDeliveryFeeSettings.layout = {
    breadcrumbs: [
        {
            title: 'Biaya Antar',
            href: deliveryFeeEdit(),
        },
    ],
};
