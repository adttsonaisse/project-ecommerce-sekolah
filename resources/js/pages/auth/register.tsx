import { Form, Head, Link } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    BriefcaseBusiness,
    Check,
    GraduationCap,
    IdCard,
    KeyRound,
    Lock,
    Mail,
    Phone,
    ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
    authErrorClassName,
    authFieldClassName,
    authGhostButtonClassName,
    authIconClassName,
    authInputClassName,
    authLabelClassName,
    authMutedLinkClassName,
    authPrimaryButtonClassName,
    authSelectTriggerClassName,
} from '@/components/auth-ui';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
import { cn } from '@/lib/utils';
import { login } from '@/routes';
import { store } from '@/routes/register';

type PositionOption = {
    id: number;
    code: string;
    name: string;
};

type VerifiedMember = {
    identity_number: string;
    name: string;
    position: PositionOption;
    school_class: {
        id: number;
        name: string;
        grade_level: number;
        major_code: string;
        major_name: string;
    } | null;
};

type Props = {
    passwordRules: string;
    positions: PositionOption[];
};

type RegisterTheme = CSSProperties & Record<`--${string}`, string>;

const selectPortalTheme: RegisterTheme = {
    '--foreground': '#111827',
    '--popover': '#FFFFFF',
    '--popover-foreground': '#111827',
    '--muted-foreground': '#57534E',
    '--accent': '#EDF4FC',
    '--accent-foreground': '#004999',
    '--border': '#E6E2D8',
};

const steps = [
    { id: 'identitas', label: 'Identitas sekolah', icon: GraduationCap },
    { id: 'akun', label: 'Lengkapi akun', icon: ShieldCheck },
] as const;

function getXsrfToken(): string {
    if (typeof document === 'undefined') {
        return '';
    }

    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

export default function Register({ passwordRules, positions }: Props) {
    const [step, setStep] = useState(0);
    const [direction, setDirection] = useState(1);

    const [positionId, setPositionId] = useState('');
    const [identityNumber, setIdentityNumber] = useState('');

    const [lookupLoading, setLookupLoading] = useState(false);
    const [lookupError, setLookupError] = useState('');
    const [alreadyRegisteredMessage, setAlreadyRegisteredMessage] =
        useState('');

    const [pendingMember, setPendingMember] = useState<VerifiedMember | null>(
        null,
    );
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [verifiedMember, setVerifiedMember] = useState<VerifiedMember | null>(
        null,
    );

    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
    const focusRafRef = useRef<number>(0);

    useEffect(() => {
        return () => cancelAnimationFrame(focusRafRef.current);
    }, []);

    const selectedPosition = positions.find(
        (position) => String(position.id) === positionId,
    );
    const isTeacher = selectedPosition?.code === 'teacher';
    const identityLabel = isTeacher ? 'NIP' : 'NIS';

    const goTo = (nextStep: number) => {
        setDirection(nextStep > step ? 1 : -1);
        setStep(nextStep);
        cancelAnimationFrame(focusRafRef.current);
        focusRafRef.current = requestAnimationFrame(() => {
            const firstField = document.querySelector<HTMLElement>(
                `[data-step-panel="${nextStep}"] input:not([type="hidden"]), [data-step-panel="${nextStep}"] button[role="combobox"]`,
            );
            firstField?.focus({ preventScroll: true });
        });
    };

    const handlePositionChange = (value: string) => {
        setPositionId(value);
        setLocalErrors((prev) => ({ ...prev, position_id: '' }));
        setLookupError('');
        setAlreadyRegisteredMessage('');
    };

    const handleLookup = async () => {
        const found: Record<string, string> = {};

        if (!positionId) {
            found.position_id = 'Pilih jabatan kamu di sekolah.';
        }

        if (!identityNumber.trim()) {
            found.identity_number = `Masukkan ${identityLabel} kamu terlebih dahulu.`;
        }

        setLocalErrors(found);
        setLookupError('');
        setAlreadyRegisteredMessage('');

        if (Object.values(found).some(Boolean)) {
            return;
        }

        setLookupLoading(true);

        try {
            const response = await fetch('/register/lookup', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                body: JSON.stringify({
                    position_id: Number(positionId),
                    identity_number: identityNumber.trim(),
                }),
            });

            const payload = (await response.json().catch(() => null)) as {
                status?: string;
                message?: string;
                member?: VerifiedMember;
            } | null;

            if (
                response.ok &&
                payload?.status === 'available' &&
                payload.member
            ) {
                setPendingMember(payload.member);
                setConfirmOpen(true);

                return;
            }

            if (response.status === 409) {
                setAlreadyRegisteredMessage(
                    payload?.message ??
                        `${identityLabel} ini sudah terdaftar. Silakan masuk menggunakan akun Anda.`,
                );

                return;
            }

            if (response.status === 429) {
                setLookupError(
                    'Terlalu banyak percobaan pencarian. Tunggu sebentar lalu coba lagi.',
                );

                return;
            }

            setLookupError(
                payload?.message ??
                    `${identityLabel} tidak ditemukan. Silakan periksa kembali atau hubungi admin.`,
            );
        } catch {
            setLookupError(
                'Gagal memeriksa data sekolah. Periksa koneksi lalu coba lagi.',
            );
        } finally {
            setLookupLoading(false);
        }
    };

    const handleConfirmProceed = () => {
        if (!pendingMember) {
            return;
        }

        setVerifiedMember(pendingMember);
        setConfirmOpen(false);
        setLocalErrors({});
        goTo(1);
    };

    const handleResetIdentity = () => {
        setVerifiedMember(null);
        setPendingMember(null);
        setLocalErrors({});
        goTo(0);
    };

    const validateAccountStep = () => {
        const found: Record<string, string> = {};

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            found.email = 'Isi email yang valid, contoh nama@email.com.';
        }

        if (!/^(\+?62|0)[0-9]{8,14}$/.test(phone.trim())) {
            found.phone = 'Isi nomor WhatsApp yang valid, contoh 081234567890.';
        }

        if (password.length < 8) {
            found.password = 'Kata sandi minimal 8 karakter.';
        }

        if (passwordConfirmation !== password || !passwordConfirmation) {
            found.password_confirmation =
                'Konfirmasi belum sama dengan kata sandi.';
        }

        return found;
    };

    return (
        <>
            <Head title="Daftar Sekarang" />
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                onBefore={() => {
                    if (!verifiedMember) {
                        goTo(0);

                        return false;
                    }

                    const found = validateAccountStep();
                    setLocalErrors(found);

                    return !Object.values(found).some(Boolean);
                }}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => {
                    const mergedErrors: Record<string, string | undefined> = {
                        position_id:
                            localErrors.position_id || errors.position_id,
                        identity_number:
                            localErrors.identity_number ||
                            lookupError ||
                            errors.identity_number,
                        email: localErrors.email || errors.email,
                        phone: localErrors.phone || errors.phone,
                        password: localErrors.password || errors.password,
                        password_confirmation:
                            localErrors.password_confirmation ||
                            errors.password_confirmation,
                    };

                    return (
                        <>
                            <StepJumpOnIdentityError
                                errors={errors}
                                onJump={goTo}
                            />

                            {/* Penunjuk langkah */}
                            <div>
                                <p className="sr-only" aria-live="polite">
                                    Langkah {step + 1} dari {steps.length}:{' '}
                                    {steps[step].label}
                                </p>
                                <ol
                                    className="mx-auto flex max-w-xs items-start"
                                    aria-label="Langkah pendaftaran"
                                >
                                    {steps.map((item, index) => {
                                        const done = index < step;
                                        const active = index === step;
                                        const Icon = item.icon;
                                        const isFirst = index === 0;
                                        const isLast =
                                            index === steps.length - 1;

                                        return (
                                            <li
                                                key={item.id}
                                                className="flex flex-1 flex-col items-center gap-1.5 text-center"
                                            >
                                                <div className="flex w-full items-center">
                                                    <span
                                                        aria-hidden
                                                        className={cn(
                                                            'mx-1 h-0.5 flex-1 rounded-full',
                                                            isFirst
                                                                ? 'bg-transparent'
                                                                : index <= step
                                                                  ? 'bg-[#0059B8]'
                                                                  : 'bg-[#E6E2D8]',
                                                        )}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (index < step) {
                                                                handleResetIdentity();
                                                            }
                                                        }}
                                                        disabled={
                                                            index >= step ||
                                                            processing
                                                        }
                                                        aria-current={
                                                            active
                                                                ? 'step'
                                                                : undefined
                                                        }
                                                        aria-label={`${item.label}${
                                                            done
                                                                ? ', selesai, klik untuk kembali'
                                                                : active
                                                                  ? ', langkah saat ini'
                                                                  : ''
                                                        }`}
                                                        className={cn(
                                                            'flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors',
                                                            done &&
                                                                'border-[#0059B8] bg-[#0059B8] text-white',
                                                            active &&
                                                                'border-[#0059B8] bg-[#EDF4FC] text-[#004999] ring-2 ring-[#0059B8]/20',
                                                            !done &&
                                                                !active &&
                                                                'border-[#E6E2D8] bg-white text-[#57534E]',
                                                            done &&
                                                                'cursor-pointer hover:bg-[#004999]',
                                                            index >= step &&
                                                                'cursor-default',
                                                        )}
                                                    >
                                                        {done ? (
                                                            <Check className="size-4" />
                                                        ) : (
                                                            <Icon className="size-4" />
                                                        )}
                                                    </button>
                                                    <span
                                                        aria-hidden
                                                        className={cn(
                                                            'mx-1 h-0.5 flex-1 rounded-full',
                                                            isLast
                                                                ? 'bg-transparent'
                                                                : index < step
                                                                  ? 'bg-[#0059B8]'
                                                                  : 'bg-[#E6E2D8]',
                                                        )}
                                                    />
                                                </div>
                                                <span
                                                    className={cn(
                                                        'text-[11px] leading-tight',
                                                        active
                                                            ? 'font-semibold text-[#111827]'
                                                            : done
                                                              ? 'font-medium text-[#004999]'
                                                              : 'text-[#57534E]',
                                                    )}
                                                >
                                                    {item.label}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ol>
                            </div>

                            <div
                                key={`${step}-${direction}`}
                                data-step-panel={step}
                                style={
                                    {
                                        '--register-step-offset':
                                            direction >= 0 ? '12px' : '-12px',
                                    } as CSSProperties
                                }
                                className="flex flex-col gap-4 motion-safe:animate-[register-step-in_240ms_ease-out]"
                            >
                                {/* Langkah 1: Verifikasi NIS / NIP */}
                                <div
                                    className={cn(
                                        'flex-col gap-4',
                                        step === 0 ? 'flex' : 'hidden',
                                    )}
                                    aria-hidden={step !== 0}
                                >
                                    <div className={authFieldClassName}>
                                        <Label
                                            htmlFor="position_select"
                                            className={authLabelClassName}
                                        >
                                            Jabatan
                                        </Label>
                                        <div className="relative">
                                            <BriefcaseBusiness
                                                className={authIconClassName}
                                            />
                                            <Select
                                                value={positionId}
                                                onValueChange={
                                                    handlePositionChange
                                                }
                                            >
                                                <SelectTrigger
                                                    id="position_select"
                                                    className={
                                                        authSelectTriggerClassName
                                                    }
                                                    aria-invalid={Boolean(
                                                        mergedErrors.position_id,
                                                    )}
                                                >
                                                    <SelectValue placeholder="Pilih jabatan (Siswa / Guru)" />
                                                </SelectTrigger>
                                                <SelectContent
                                                    style={selectPortalTheme}
                                                    position="popper"
                                                    sideOffset={4}
                                                    align="start"
                                                >
                                                    <SelectGroup>
                                                        <SelectLabel>
                                                            Jabatan
                                                        </SelectLabel>
                                                        {positions.length ===
                                                            0 && (
                                                            <SelectItem
                                                                value="__empty"
                                                                disabled
                                                            >
                                                                Data jabatan
                                                                tidak tersedia
                                                            </SelectItem>
                                                        )}
                                                        {positions.map(
                                                            (position) => (
                                                                <SelectItem
                                                                    key={
                                                                        position.id
                                                                    }
                                                                    value={String(
                                                                        position.id,
                                                                    )}
                                                                >
                                                                    {
                                                                        position.name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <InputError
                                            message={mergedErrors.position_id}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    <div className={authFieldClassName}>
                                        <Label
                                            htmlFor="identity_number_input"
                                            className={authLabelClassName}
                                        >
                                            {positionId
                                                ? identityLabel
                                                : 'NIS / NIP'}
                                        </Label>
                                        <div className="relative">
                                            <IdCard
                                                className={authIconClassName}
                                            />
                                            <Input
                                                id="identity_number_input"
                                                type="text"
                                                autoFocus
                                                value={identityNumber}
                                                onChange={(event) => {
                                                    setIdentityNumber(
                                                        event.target.value,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        identity_number: '',
                                                    }));
                                                    setLookupError('');
                                                    setAlreadyRegisteredMessage(
                                                        '',
                                                    );
                                                }}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter') {
                                                        event.preventDefault();
                                                        void handleLookup();
                                                    }
                                                }}
                                                placeholder={
                                                    isTeacher
                                                        ? 'Masukkan NIP kamu'
                                                        : 'Masukkan NIS kamu'
                                                }
                                                className={authInputClassName}
                                                aria-invalid={Boolean(
                                                    mergedErrors.identity_number,
                                                )}
                                            />
                                        </div>
                                        <InputError
                                            message={
                                                mergedErrors.identity_number
                                            }
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {alreadyRegisteredMessage && (
                                        <div
                                            role="alert"
                                            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
                                        >
                                            <AlertCircle
                                                className="mt-0.5 size-4 shrink-0"
                                                aria-hidden="true"
                                            />
                                            <div className="space-y-1">
                                                <p>
                                                    {alreadyRegisteredMessage}
                                                </p>
                                                <Link
                                                    href={login()}
                                                    className={
                                                        authMutedLinkClassName
                                                    }
                                                >
                                                    Masuk ke akun sekarang →
                                                </Link>
                                            </div>
                                        </div>
                                    )}

                                    <p className="rounded-[8px] border border-[#E6E2D8] bg-[#FAF9F6] px-3 py-2.5 text-xs leading-5 text-[#57534E]">
                                        Pastikan {identityLabel} kamu sudah
                                        didaftarkan oleh admin sekolah. Jika
                                        belum terdaftar, hubungi pihak admin.
                                    </p>
                                </div>

                                {/* Langkah 2: Lengkapi Akun EduCart */}
                                <div
                                    className={cn(
                                        'flex-col gap-4',
                                        step === 1 ? 'flex' : 'hidden',
                                    )}
                                    aria-hidden={step !== 1}
                                >
                                    {verifiedMember && (
                                        <>
                                            <input
                                                type="hidden"
                                                name="position_id"
                                                value={String(
                                                    verifiedMember.position.id,
                                                )}
                                            />
                                            <input
                                                type="hidden"
                                                name="identity_number"
                                                value={
                                                    verifiedMember.identity_number
                                                }
                                            />

                                            <div className="rounded-xl border border-[#BCE0FF] bg-[#EDF4FC] p-3.5 text-sm text-[#111827]">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="space-y-0.5">
                                                        <p className="text-xs font-semibold text-[#004999]">
                                                            Biodata
                                                            Terverifikasi
                                                            (Terkunci)
                                                        </p>
                                                        <p className="font-semibold text-slate-950">
                                                            {
                                                                verifiedMember.name
                                                            }
                                                        </p>
                                                        <p className="text-xs text-[#57534E]">
                                                            {
                                                                verifiedMember
                                                                    .position
                                                                    .name
                                                            }{' '}
                                                            ·{' '}
                                                            {verifiedMember
                                                                .position
                                                                .code ===
                                                            'teacher'
                                                                ? 'NIP'
                                                                : 'NIS'}{' '}
                                                            {
                                                                verifiedMember.identity_number
                                                            }
                                                            {verifiedMember.school_class &&
                                                                ` · ${verifiedMember.school_class.name}`}
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={
                                                            handleResetIdentity
                                                        }
                                                        className="shrink-0 text-xs font-semibold text-[#0059B8] hover:underline"
                                                    >
                                                        Ganti
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    )}

                                    <div className={authFieldClassName}>
                                        <Label
                                            htmlFor="email"
                                            className={authLabelClassName}
                                        >
                                            Email
                                        </Label>
                                        <div className="relative">
                                            <Mail
                                                className={authIconClassName}
                                            />
                                            <Input
                                                id="email"
                                                type="email"
                                                required
                                                autoComplete="email"
                                                name="email"
                                                value={email}
                                                onChange={(event) => {
                                                    setEmail(
                                                        event.target.value,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        email: '',
                                                    }));
                                                }}
                                                placeholder="contoh@email.com"
                                                className={authInputClassName}
                                                aria-invalid={Boolean(
                                                    mergedErrors.email,
                                                )}
                                            />
                                        </div>
                                        <InputError
                                            message={mergedErrors.email}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    <div className={authFieldClassName}>
                                        <Label
                                            htmlFor="phone"
                                            className={authLabelClassName}
                                        >
                                            Nomor WhatsApp
                                        </Label>
                                        <div className="relative">
                                            <Phone
                                                className={authIconClassName}
                                            />
                                            <Input
                                                id="phone"
                                                type="tel"
                                                required
                                                autoComplete="tel"
                                                inputMode="tel"
                                                name="phone"
                                                value={phone}
                                                onChange={(event) => {
                                                    setPhone(
                                                        event.target.value,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        phone: '',
                                                    }));
                                                }}
                                                placeholder="08xxxxxxxxxx"
                                                className={authInputClassName}
                                                aria-invalid={Boolean(
                                                    mergedErrors.phone,
                                                )}
                                            />
                                        </div>
                                        <InputError
                                            message={mergedErrors.phone}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    <div className={authFieldClassName}>
                                        <Label
                                            htmlFor="password"
                                            className={authLabelClassName}
                                        >
                                            Kata Sandi
                                        </Label>
                                        <div className="relative">
                                            <Lock
                                                className={authIconClassName}
                                            />
                                            <PasswordInput
                                                id="password"
                                                required
                                                autoComplete="new-password"
                                                name="password"
                                                value={password}
                                                onChange={(event) => {
                                                    setPassword(
                                                        event.target.value,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        password: '',
                                                        password_confirmation:
                                                            '',
                                                    }));
                                                }}
                                                placeholder="Minimal 8 karakter"
                                                passwordrules={passwordRules}
                                                className={authInputClassName}
                                                aria-invalid={Boolean(
                                                    mergedErrors.password,
                                                )}
                                            />
                                        </div>
                                        <InputError
                                            message={mergedErrors.password}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    <div className={authFieldClassName}>
                                        <Label
                                            htmlFor="password_confirmation"
                                            className={authLabelClassName}
                                        >
                                            Konfirmasi Kata Sandi
                                        </Label>
                                        <div className="relative">
                                            <KeyRound
                                                className={authIconClassName}
                                            />
                                            <PasswordInput
                                                id="password_confirmation"
                                                required
                                                autoComplete="new-password"
                                                name="password_confirmation"
                                                value={passwordConfirmation}
                                                onChange={(event) => {
                                                    setPasswordConfirmation(
                                                        event.target.value,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        password_confirmation:
                                                            '',
                                                    }));
                                                }}
                                                placeholder="Ulangi kata sandi"
                                                passwordrules={passwordRules}
                                                className={authInputClassName}
                                                aria-invalid={Boolean(
                                                    mergedErrors.password_confirmation,
                                                )}
                                            />
                                        </div>
                                        <InputError
                                            message={
                                                mergedErrors.password_confirmation
                                            }
                                            className={authErrorClassName}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Navigasi langkah */}
                            <div className="flex flex-col gap-3">
                                <div className="flex items-center gap-2">
                                    {step > 0 && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleResetIdentity}
                                            disabled={processing}
                                            className={authGhostButtonClassName}
                                        >
                                            <ArrowLeft className="size-4" />
                                            Kembali
                                        </Button>
                                    )}
                                    {step === 0 ? (
                                        <Button
                                            type="button"
                                            onClick={() => void handleLookup()}
                                            disabled={lookupLoading}
                                            className={`${authPrimaryButtonClassName} flex-1`}
                                            data-test="lookup-identity-button"
                                        >
                                            {lookupLoading && <Spinner />}
                                            Cek Data
                                            <ArrowRight className="size-4" />
                                        </Button>
                                    ) : (
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className={`${authPrimaryButtonClassName} flex-1`}
                                            data-test="register-user-button"
                                        >
                                            {processing && <Spinner />}
                                            Buat akun
                                            <ArrowRight className="size-4" />
                                        </Button>
                                    )}
                                </div>
                                <p className="text-center text-xs font-medium text-[#57534E]">
                                    Langkah {step + 1} dari {steps.length}
                                </p>
                            </div>

                            <div className="border-t border-[#E6E2D8] pt-4 text-center text-sm leading-6 text-[#57534E]">
                                Sudah punya akun?{' '}
                                <Link
                                    href={login()}
                                    className={authMutedLinkClassName}
                                >
                                    Masuk di sini
                                </Link>
                            </div>
                        </>
                    );
                }}
            </Form>

            {/* Popup Konfirmasi Biodata */}
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Biodata Sekolah</DialogTitle>
                        <DialogDescription>
                            Pastikan biodata di bawah ini adalah data kamu
                            sebelum melanjutkan ke pengisian akun EduCart.
                        </DialogDescription>
                    </DialogHeader>

                    {pendingMember && (
                        <dl className="divide-y divide-[#E6E2D8] rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] text-sm">
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-[#57534E]">Jabatan</dt>
                                <dd className="font-semibold text-[#111827]">
                                    {pendingMember.position.name}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-[#57534E]">
                                    {pendingMember.position.code === 'teacher'
                                        ? 'NIP'
                                        : 'NIS'}
                                </dt>
                                <dd className="font-mono font-semibold text-[#111827]">
                                    {pendingMember.identity_number}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                <dt className="text-[#57534E]">Nama Lengkap</dt>
                                <dd className="text-right font-semibold text-[#111827]">
                                    {pendingMember.name}
                                </dd>
                            </div>
                            {pendingMember.school_class && (
                                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                                    <dt className="text-[#57534E]">
                                        Kelas / Jurusan
                                    </dt>
                                    <dd className="text-right font-semibold text-[#111827]">
                                        {pendingMember.school_class.name} —{' '}
                                        {pendingMember.school_class.major_name}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmOpen(false)}
                        >
                            Batal
                        </Button>
                        <Button type="button" onClick={handleConfirmProceed}>
                            Lanjut
                            <ArrowRight className="size-4" />
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function StepJumpOnIdentityError({
    errors,
    onJump,
}: {
    errors: Record<string, string | undefined>;
    onJump: (step: number) => void;
}) {
    const hasIdentityError = Boolean(
        errors.identity_number || errors.position_id,
    );
    const signature = `${errors.identity_number ?? ''}|${errors.position_id ?? ''}`;

    useEffect(() => {
        if (hasIdentityError) {
            onJump(0);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [signature]);

    return null;
}

Register.layout = {
    title: 'Daftar ke EduCart',
    description: 'Aktivasi akun EduCart menggunakan NIS atau NIP sekolah.',
};
