import { router } from '@inertiajs/react';
import {
    BookUser,
    Check,
    GraduationCap,
    House,
    Search,
    Send,
    UserPlus,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { rupiah } from '@/components/seller/consignment-parts';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    ModalChoice,
    ModalChoices,
    ModalField,
    ModalHead,
    modalInputClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { cutOf, UNSOLD_LABEL } from '@/lib/store-consignment';
import type { StoreConsignment } from '@/lib/store-consignment';
import { cn } from '@/lib/utils';
import { accounts, offer, store } from '@/routes/seller/consignors';

type Account = { id: number; name: string; detail: string | null };
type Who = StoreConsignment['consignor']['type'];

const WHO = [
    { value: 'student', title: 'Siswa', icon: GraduationCap },
    { value: 'staff', title: 'Guru / staf', icon: BookUser },
    { value: 'outside', title: 'Wali murid / alumni', icon: House },
] as const;

const RATES = [0, 5, 10, 15, 20, 25, 30];

/**
 * SmeCart "Seller Consignment · Add Consigner". With an application, the
 * same form answers it with the store's terms.
 */
export function ConsignorDrawer({
    application,
    children,
}: {
    application?: StoreConsignment;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent variant="drawer">
                <ConsignorForm
                    application={application}
                    onDone={() => setOpen(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function ConsignorForm({
    application,
    onDone,
}: {
    application?: StoreConsignment;
    onDone: () => void;
}) {
    const [who, setWho] = useState<Who>(
        application?.consignor.type ?? 'student',
    );
    const [account, setAccount] = useState<Account | null>(null);
    const [name, setName] = useState('');
    const [product, setProduct] = useState(application?.product_name ?? '');
    const [quantity, setQuantity] = useState(
        application ? String(application.daily_quantity) : '',
    );
    const [price, setPrice] = useState(
        application ? String(application.price) : '',
    );
    const [rate, setRate] = useState(10);
    const [unsold, setUnsold] = useState<'return' | 'discount'>('return');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const amount = Number(price) || 0;
    const cut = cutOf(amount, rate);
    const outside = who === 'outside';
    const ready =
        product.trim() !== '' &&
        Number(quantity) > 0 &&
        amount > 0 &&
        (application || (outside ? name.trim() !== '' : account !== null));

    const submit = () =>
        router.post(
            application ? offer(application.id).url : store().url,
            {
                ...(application
                    ? {}
                    : {
                          type: who,
                          account_id: outside ? null : account?.id,
                          name: outside ? name.trim() : null,
                      }),
                product_name: product.trim(),
                price: amount,
                daily_quantity: Number(quantity),
                commission_rate: rate,
                unsold,
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onDone,
                onError: setErrors,
            },
        );

    return (
        <form
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();

                if (ready && !saving) {
                    submit();
                }
            }}
        >
            <ModalHead icon={UserPlus}>
                <DialogTitle>
                    {application ? 'Terima pengajuan' : 'Tambah penitip'}
                </DialogTitle>
                <DialogDescription>
                    {application
                        ? `${application.consignor.name} · ${application.consignor.detail}`
                        : 'Orang yang menitip barang di tokomu'}
                </DialogDescription>
            </ModalHead>

            {!application && (
                <>
                    <ModalChoices label="Siapa" columns={3}>
                        {WHO.map((option) => (
                            <ModalChoice
                                key={option.value}
                                name="consignor-type"
                                value={option.value}
                                checked={who === option.value}
                                onChange={() => {
                                    setWho(option.value);
                                    setAccount(null);
                                    setErrors({});
                                }}
                                title={option.title}
                                icon={option.icon}
                            />
                        ))}
                    </ModalChoices>

                    {outside ? (
                        <ModalField
                            label="Nama penitip"
                            htmlFor="consignor-name"
                        >
                            <input
                                id="consignor-name"
                                value={name}
                                maxLength={80}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                placeholder="Ibu Siti"
                                className={modalInputClass}
                            />
                            <p className="text-[11px] font-medium text-subtle">
                                Tidak perlu akun, jadi titipannya langsung
                                aktif.
                            </p>
                            <InputError message={errors.name} />
                        </ModalField>
                    ) : (
                        <AccountPicker
                            key={who}
                            type={who}
                            account={account}
                            onPick={setAccount}
                            error={errors.account_id}
                        />
                    )}
                </>
            )}

            {application?.note && (
                <p className="rounded-[20px] bg-canvas px-4 py-3 text-xs leading-5 font-medium break-words text-ink">
                    “{application.note}”
                </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
                <ModalField label="Produk" htmlFor="consignor-product">
                    <input
                        id="consignor-product"
                        value={product}
                        maxLength={100}
                        onChange={(event) => setProduct(event.target.value)}
                        placeholder="Brownies kukus"
                        className={modalInputClass}
                    />
                    <InputError message={errors.product_name} />
                </ModalField>
                <ModalField
                    label="Jumlah per hari (pcs)"
                    htmlFor="consignor-quantity"
                >
                    <input
                        id="consignor-quantity"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={1000}
                        value={quantity}
                        onChange={(event) => setQuantity(event.target.value)}
                        placeholder="20"
                        className={modalInputClass}
                    />
                    <InputError message={errors.daily_quantity} />
                </ModalField>
                <ModalField label="Harga jual (Rp)" htmlFor="consignor-price">
                    <input
                        id="consignor-price"
                        type="number"
                        inputMode="numeric"
                        min={100}
                        value={price}
                        onChange={(event) => setPrice(event.target.value)}
                        placeholder="5000"
                        className={modalInputClass}
                    />
                    <InputError message={errors.price} />
                </ModalField>
                <ModalField label="Komisi toko" htmlFor="consignor-rate">
                    <select
                        id="consignor-rate"
                        value={rate}
                        onChange={(event) =>
                            setRate(Number(event.target.value))
                        }
                        className={modalInputClass}
                    >
                        {RATES.map((value) => (
                            <option key={value} value={value}>
                                {value}%
                            </option>
                        ))}
                    </select>
                    <InputError message={errors.commission_rate} />
                </ModalField>
            </div>

            <dl className="flex flex-col gap-2 rounded-[20px] bg-canvas px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                    <dt className="text-[13px] font-bold text-ink">
                        Penitip dapat per barang
                    </dt>
                    <dd className="text-[15px] font-extrabold text-ink tabular-nums">
                        {rupiah(amount - cut)}
                    </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                    <dt className="text-xs font-medium text-subtle">
                        Bagian tokomu
                    </dt>
                    <dd className="text-xs font-bold text-ink tabular-nums">
                        {rupiah(cut)}
                    </dd>
                </div>
            </dl>

            <ModalChoices label="Barang yang tidak laku" columns={2}>
                {(['return', 'discount'] as const).map((value) => (
                    <ModalChoice
                        key={value}
                        name="consignor-unsold"
                        value={value}
                        checked={unsold === value}
                        onChange={() => setUnsold(value)}
                        title={UNSOLD_LABEL[value]}
                    />
                ))}
            </ModalChoices>

            <InputError message={errors.consignment} />

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button type="submit" disabled={saving || !ready}>
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : outside && !application ? (
                        <Check className="size-4" aria-hidden="true" />
                    ) : (
                        <Send className="size-4" aria-hidden="true" />
                    )}
                    {outside && !application
                        ? 'Simpan perjanjian'
                        : 'Kirim perjanjian'}
                </Button>
            </DialogFooter>
        </form>
    );
}

function AccountPicker({
    type,
    account,
    onPick,
    error,
}: {
    type: 'student' | 'staff';
    account: Account | null;
    onPick: (account: Account | null) => void;
    error?: string;
}) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Account[] | null>(null);
    const [failed, setFailed] = useState(false);
    const timer = useRef<number>(undefined);
    const latest = useRef('');

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const search = (value: string) => {
        const text = value.trim();

        setQuery(value);
        onPick(null);
        setFailed(false);
        latest.current = text;
        window.clearTimeout(timer.current);

        if (text.length < 2) {
            setResults(null);

            return;
        }

        timer.current = window.setTimeout(async () => {
            try {
                const response = await fetch(
                    accounts({ query: { q: text, type } }).url,
                    {
                        headers: { Accept: 'application/json' },
                        credentials: 'same-origin',
                    },
                );

                if (!response.ok) {
                    throw new Error();
                }

                const found = (await response.json()) as Account[];

                if (latest.current === text) {
                    setResults(found);
                }
            } catch {
                if (latest.current === text) {
                    setFailed(true);
                }
            }
        }, 300);
    };

    const label = (person: Account) =>
        [person.name, person.detail].filter(Boolean).join(' · ');

    return (
        <ModalField label="Cari akun" htmlFor="consignor-account">
            <div className="relative">
                <Search
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                    aria-hidden="true"
                />
                <input
                    id="consignor-account"
                    value={query}
                    autoComplete="off"
                    onChange={(event) => search(event.target.value)}
                    placeholder={
                        type === 'student'
                            ? 'Nama siswa'
                            : 'Nama guru atau staf'
                    }
                    className={cn(modalInputClass, 'pl-10')}
                />
            </div>
            {!account && results !== null && (
                <ul className="flex flex-col gap-1 rounded-[20px] border border-line p-1.5">
                    {results.map((person) => (
                        <li key={person.id}>
                            <button
                                type="button"
                                onClick={() => {
                                    onPick(person);
                                    setQuery(label(person));
                                }}
                                className="w-full rounded-full px-3 py-2 text-left text-[13px] font-semibold text-ink outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand/35"
                            >
                                {label(person)}
                            </button>
                        </li>
                    ))}
                    {results.length === 0 && (
                        <li className="px-3 py-2 text-xs font-medium text-subtle">
                            Tidak ada akun dengan nama itu.
                        </li>
                    )}
                </ul>
            )}
            <InputError
                message={failed ? 'Pencarian gagal. Coba ketik lagi.' : error}
            />
        </ModalField>
    );
}
