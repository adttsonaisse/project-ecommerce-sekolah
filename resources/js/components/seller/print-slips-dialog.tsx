import { router } from '@inertiajs/react';
import { FileText, Printer, Receipt } from 'lucide-react';
import { useEffect, useState } from 'react';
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
    ModalCheck,
    ModalChoice,
    ModalChoices,
    ModalGroup,
    ModalHead,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';

export type PickupSlip = {
    /** "#AB12" */
    code: string;
    buyer: string;
    /** "Roti bakar ×2" */
    items: string[];
    pickup: string;
    note: string | null;
    total: string;
};

const FIELDS = [
    { key: 'code', label: 'Kode pengambilan (besar)' },
    { key: 'buyer', label: 'Nama & kelas pembeli' },
    { key: 'items', label: 'Barang & catatan' },
    { key: 'total', label: 'Total bayar' },
] as const;

type Field = (typeof FIELDS)[number]['key'];

const escape = (value: string) =>
    value.replace(
        /[&<>"']/g,
        (char) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[char] ?? char,
    );

function printSlips(
    slips: PickupSlip[],
    paper: 'thermal' | 'a4',
    fields: Field[],
) {
    const sheet = window.open('', '_blank', 'width=820,height=900');

    if (!sheet) {
        return;
    }

    const has = (field: Field) => fields.includes(field);
    const body = slips
        .map(
            (slip) =>
                `<article>${[
                    has('code') && `<h1>${escape(slip.code)}</h1>`,
                    has('buyer') && `<h2>${escape(slip.buyer)}</h2>`,
                    `<p>${escape(slip.pickup)}</p>`,
                    has('items') &&
                        `<ul>${slip.items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>${slip.note ? `<p>Catatan: ${escape(slip.note)}</p>` : ''}`,
                    has('total') && `<strong>${escape(slip.total)}</strong>`,
                ]
                    .filter(Boolean)
                    .join('')}</article>`,
        )
        .join('');
    const layout =
        paper === 'thermal'
            ? '@page{size:58mm auto;margin:3mm}article{width:52mm;break-after:page}article:last-child{break-after:auto}'
            : '@page{size:A4;margin:10mm}main{display:grid;grid-template-columns:1fr 1fr;gap:6mm}article{height:62mm;border:1px dashed #94A3B8;border-radius:4mm;padding:5mm;break-inside:avoid}';

    sheet.document
        .write(`<!doctype html><html><head><title>Slip pengambilan</title>
<style>*{box-sizing:border-box}body{font-family:system-ui,sans-serif;color:#0F172A;margin:0}${layout}
article{overflow:hidden}h1{font-size:26px;letter-spacing:1px;margin:0}h2{font-size:14px;margin:4px 0 0}
p{font-size:11px;color:#475569;margin:3px 0}ul{font-size:12px;margin:6px 0;padding-left:16px}strong{font-size:13px}</style></head><body>
<main>${body}</main><script>window.onload=function(){window.print()}</script></body></html>`);
    sheet.document.close();
}

/** SmeCart "Seller Orders · Print Slips". */
export function PrintSlipsDialog({
    open,
    onOpenChange,
    selected,
    pending,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    selected: PickupSlip | null;
    /** Every order not handed over yet; undefined while it loads. */
    pending: PickupSlip[] | undefined;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[560px]">
                <PrintSlipsBody
                    selected={selected}
                    pending={pending}
                    onDone={() => onOpenChange(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function PrintSlipsBody({
    selected,
    pending,
    onDone,
}: {
    selected: PickupSlip | null;
    pending: PickupSlip[] | undefined;
    onDone: () => void;
}) {
    const [scope, setScope] = useState<'pending' | 'selected'>(
        selected ? 'selected' : 'pending',
    );
    const [paper, setPaper] = useState<'thermal' | 'a4'>('thermal');
    const [fields, setFields] = useState<Field[]>(
        FIELDS.map((field) => field.key),
    );

    useEffect(() => {
        router.reload({ only: ['slips'] });
    }, []);

    const loading = scope === 'pending' && pending === undefined;
    const slips =
        scope === 'pending' ? (pending ?? []) : selected ? [selected] : [];

    return (
        <>
            <ModalHead icon={Printer}>
                <DialogTitle>Cetak slip pengambilan</DialogTitle>
                <DialogDescription>
                    Tempel satu di tiap kantong agar tidak tertukar
                </DialogDescription>
            </ModalHead>

            <ModalChoices label="Pesanan yang mana" columns={2}>
                <ModalChoice
                    name="slip-scope"
                    value="pending"
                    checked={scope === 'pending'}
                    onChange={() => setScope('pending')}
                    title="Menunggu & disiapkan"
                    description={
                        pending === undefined
                            ? 'Menghitung…'
                            : `${pending.length} item pesanan`
                    }
                />
                <ModalChoice
                    name="slip-scope"
                    value="selected"
                    checked={scope === 'selected'}
                    onChange={() => setScope('selected')}
                    disabled={!selected}
                    title="Pesanan terpilih saja"
                    description={selected?.code ?? 'Belum ada yang dipilih'}
                />
            </ModalChoices>

            <ModalChoices label="Kertas" columns={2}>
                <ModalChoice
                    name="slip-paper"
                    value="thermal"
                    checked={paper === 'thermal'}
                    onChange={() => setPaper('thermal')}
                    title="Thermal 58 mm"
                    description="Printer struk"
                    icon={Receipt}
                />
                <ModalChoice
                    name="slip-paper"
                    value="a4"
                    checked={paper === 'a4'}
                    onChange={() => setPaper('a4')}
                    title="A4 · 8 per halaman"
                    description="Printer kantor"
                    icon={FileText}
                />
            </ModalChoices>

            <ModalGroup label="Tampilkan di slip">
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                    {FIELDS.map((field) => (
                        <ModalCheck
                            key={field.key}
                            checked={fields.includes(field.key)}
                            onChange={(checked) =>
                                setFields((current) =>
                                    checked
                                        ? [...current, field.key]
                                        : current.filter(
                                              (item) => item !== field.key,
                                          ),
                                )
                            }
                        >
                            {field.label}
                        </ModalCheck>
                    ))}
                </div>
            </ModalGroup>

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    disabled={slips.length === 0 || fields.length === 0}
                    onClick={() => {
                        printSlips(slips, paper, fields);
                        onDone();
                    }}
                >
                    {loading ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Printer className="size-4" aria-hidden="true" />
                    )}
                    Cetak {slips.length} slip
                </Button>
            </DialogFooter>
        </>
    );
}
