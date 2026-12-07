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
import InputError from '@/components/input-error';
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
};

const DEFAULT_SIMULATION_SUBTOTAL = 50000;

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
}: Props) {
    const { flash, errors } = usePage().props;
    const updateRoute = deliveryFeeUpdate.form();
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

                <WorkspaceSection
                    title="Aturan Biaya Antar"
                    description="Pembeli dikenakan tarif dari aturan dengan minimal belanja tertinggi yang terpenuhi."
                    headerAction={
                        <CircleDollarSign
                            className="size-5 text-[#0071e3]"
                            aria-hidden="true"
                        />
                    }
                >
                    <Form
                        action={updateRoute.action}
                        method={updateRoute.method}
                        disableWhileProcessing
                        className="space-y-5"
                    >
                        {({ processing, errors: formErrors }) => (
                            <>
                                {(formErrors.tiers ?? errors.tiers) && (
                                    <div
                                        role="alert"
                                        className="rounded-[8px] border-0 border-l-4 border-l-[#ff3b30] bg-white px-3.5 py-2.5 text-sm font-medium text-[#c92a22]"
                                    >
                                        {errors.tiers ?? formErrors.tiers}
                                    </div>
                                )}

                                {duplicateWarning && (
                                    <div
                                        role="alert"
                                        className="rounded-[8px] border-0 border-l-4 border-l-[#ff9500] bg-white px-3.5 py-2.5 text-sm font-medium text-[#9a5500]"
                                    >
                                        Nominal minimal belanja tidak boleh sama
                                        pada dua aturan.
                                    </div>
                                )}

                                <div className="space-y-3">
                                    {tiers.map((tier, index) => (
                                        <div
                                            key={
                                                index === 0
                                                    ? 'base'
                                                    : `tier-${index}`
                                            }
                                            className="grid gap-3 rounded-[8px] bg-white p-3.5 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end"
                                        >
                                            <div className="space-y-1.5">
                                                <Label
                                                    htmlFor={`tier_min_spend_${index}`}
                                                    className="text-xs font-semibold text-[#1d1d1f]"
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
                                                <InputGroup className="bg-white">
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
                                                    className="size-4 text-[#6e6e73]"
                                                    aria-hidden="true"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label
                                                    htmlFor={`tier_fee_${index}`}
                                                    className="text-xs font-semibold text-[#1d1d1f]"
                                                >
                                                    Biaya antar
                                                </Label>
                                                <InputGroup className="bg-white">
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
                                                className="justify-self-end border-[#d2d2d7] text-[#6e6e73] hover:border-[#ff3b30]/40 hover:bg-[#ff3b30]/10 hover:text-[#c92a22]"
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
                                    className="w-full border-dashed border-[#d2d2d7] bg-white"
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Tambah Aturan
                                </Button>

                                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#d2d2d7]/60 pt-5">
                                    <Button
                                        type="submit"
                                        disabled={processing || !canSubmit}
                                        className="rounded-[980px]"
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
                                        className="rounded-[980px] bg-white"
                                    >
                                        <RotateCcw
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        Reset
                                    </Button>
                                    {isDirty && (
                                        <span className="text-xs font-semibold text-[#9a5500]">
                                            Ada perubahan belum disimpan.
                                        </span>
                                    )}
                                </div>

                                <div className="flex items-start gap-2.5 rounded-[8px] border-0 border-l-4 border-l-[#0071e3] bg-white p-3.5">
                                    <Info
                                        className="mt-0.5 size-4 shrink-0 text-[#0071e3]"
                                        aria-hidden="true"
                                    />
                                    <p className="text-xs leading-5 text-[#1d1d1f]">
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

                <WorkspaceSection
                    title="Simulasi Biaya Antar"
                    description="Uji aturan yang aktif berdasarkan contoh subtotal belanja pembeli."
                    headerAction={
                        <BadgePercent
                            className="size-5 text-[#0071e3]"
                            aria-hidden="true"
                        />
                    }
                    contentClassName="space-y-4"
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="simulation_subtotal">
                            Contoh subtotal belanja
                        </Label>
                        <InputGroup className="bg-white">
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
                        className="space-y-2 rounded-[8px] bg-white p-4 text-sm"
                    >
                        <div className="flex items-center justify-between">
                            <dt className="text-[#6e6e73]">
                                Aturan yang berlaku
                            </dt>
                            <dd className="font-semibold text-[#1d1d1f]">
                                {simulation.tier
                                    ? `Belanja ≥ ${formatRupiah(simulation.tier.min_spend)}`
                                    : '-'}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between">
                            <dt className="text-[#6e6e73]">Biaya antar</dt>
                            <dd
                                className={cn(
                                    'font-semibold tabular-nums',
                                    simulation.fee > 0
                                        ? 'text-[#0071e3]'
                                        : 'text-[#1b7432]',
                                )}
                            >
                                {simulation.tier
                                    ? simulation.fee === 0
                                        ? 'Gratis'
                                        : formatRupiah(simulation.fee)
                                    : '-'}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between border-t border-[#d2d2d7]/60 pt-2">
                            <dt className="font-semibold text-[#1d1d1f]">
                                Total bayar pembeli
                            </dt>
                            <dd className="font-heading text-base font-semibold text-[#1d1d1f] tabular-nums">
                                {formatRupiah(simulation.total)}
                            </dd>
                        </div>
                    </dl>
                </WorkspaceSection>

                <WorkspaceSection title="Alur Pencatatan Biaya Antar">
                    <ol className="space-y-3 text-sm leading-6 text-[#1d1d1f]/85">
                        {[
                            'Pembeli memilih metode Diantar saat checkout, lalu sistem menambahkan biaya sesuai aturan minimal belanja tertinggi yang terpenuhi.',
                            'Penjual atau petugas piket mengonfirmasi pembayaran tunai hingga seluruh item berstatus lunas.',
                            'Dana biaya antar tercatat sebagai pendapatan UP Jurusan secara proporsional sesuai UP yang terlibat.',
                        ].map((step, index) => (
                            <li key={step} className="flex items-start gap-3">
                                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-[#0071e3]">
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
