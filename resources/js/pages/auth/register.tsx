import { Form, Head, Link } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    BadgeCheck,
    Briefcase,
    Check,
    ChevronDown,
    ChevronUp,
    CircleCheck,
    Eye,
    EyeOff,
    GraduationCap,
    IdCard,
    Info,
    Lock,
    Mail,
    Smartphone,
    UserCheck,
    UserSearch,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { authErrorClassName } from '@/components/auth-ui';
import InputError from '@/components/input-error';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AuthSplitLayout, {
    authBareInputClassName,
    authPillInputErrorClassName,
    authPillInputWrapperClassName,
    authSplitPrimaryButtonClassName,
} from '@/layouts/auth/auth-split-layout';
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

const asideSteps = [
    {
        title: 'Verifikasi identitas sekolah',
        hint: 'Jabatan dan NIS / NIP',
    },
    {
        title: 'Konfirmasi data dirimu',
        hint: 'Pastikan data sudah benar',
    },
    {
        title: 'Lengkapi profil akun',
        hint: 'WhatsApp, email, dan kata sandi',
    },
] as const;

function getXsrfToken(): string {
    if (typeof document === 'undefined') {
        return '';
    }

    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

function normalizePhoneForSubmit(raw: string): string {
    const digitsOnly = raw.replace(/\D/g, '').replace(/^(?:62|0)+/, '');

    return digitsOnly ? `+62${digitsOnly}` : '';
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return 'SC';
    }

    return parts
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

function getPasswordStrength(value: string): {
    bars: number;
    label: string;
    barClass: string;
    labelClass: string;
} {
    if (value.length < 8) {
        return {
            bars: 1,
            label: 'Lemah',
            barClass: 'bg-danger',
            labelClass: 'text-danger',
        };
    }

    let score = 0;

    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) {
        score += 1;
    }

    if (/[0-9]/.test(value)) {
        score += 1;
    }

    if (/[^A-Za-z0-9]/.test(value)) {
        score += 1;
    }

    if (value.length >= 12) {
        score += 1;
    }

    if (score <= 1) {
        return {
            bars: 2,
            label: 'Cukup',
            barClass: 'bg-[#D97706]',
            labelClass: 'text-[#B45309]',
        };
    }

    if (score === 2) {
        return {
            bars: 3,
            label: 'Kuat',
            barClass: 'bg-[#16A34A]',
            labelClass: 'text-[#15803D]',
        };
    }

    return {
        bars: 4,
        label: 'Sangat kuat',
        barClass: 'bg-[#16A34A]',
        labelClass: 'text-[#15803D]',
    };
}

function sortPositions(positions: PositionOption[]): PositionOption[] {
    const order: Record<string, number> = {
        student: 0,
        teacher: 1,
    };

    return [...positions].sort((a, b) => {
        const rankA = order[a.code] ?? 99;
        const rankB = order[b.code] ?? 99;

        if (rankA !== rankB) {
            return rankA - rankB;
        }

        return a.name.localeCompare(b.name);
    });
}

export default function Register({ passwordRules, positions }: Props) {
    const sortedPositions = useMemo(
        () => sortPositions(positions),
        [positions],
    );

    const defaultPositionId = useMemo(() => {
        const student = sortedPositions.find(
            (position) => position.code === 'student',
        );

        if (student) {
            return String(student.id);
        }

        return sortedPositions[0] ? String(sortedPositions[0].id) : '';
    }, [sortedPositions]);

    const [step, setStep] = useState(0);
    const [direction, setDirection] = useState(1);

    const [positionId, setPositionId] = useState(defaultPositionId);
    const [identityNumber, setIdentityNumber] = useState('');
    const [roleMenuOpen, setRoleMenuOpen] = useState(false);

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

    const [phoneLocal, setPhoneLocal] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirmation, setShowPasswordConfirmation] =
        useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

    const focusRafRef = useRef<number>(0);
    const roleMenuRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        return () => cancelAnimationFrame(focusRafRef.current);
    }, []);

    useEffect(() => {
        if (!roleMenuOpen) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (
                roleMenuRef.current &&
                !roleMenuRef.current.contains(event.target as Node)
            ) {
                setRoleMenuOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setRoleMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [roleMenuOpen]);

    const selectedPosition = sortedPositions.find(
        (position) => String(position.id) === positionId,
    );
    const isTeacher = selectedPosition?.code === 'teacher';
    const identityLabel = isTeacher ? 'NIP' : 'NIS';
    const normalizedPhone = normalizePhoneForSubmit(phoneLocal);
    const activeVisualStep = step === 1 ? 2 : confirmOpen ? 1 : 0;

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
        setRoleMenuOpen(false);
        setLocalErrors((prev) => ({ ...prev, position_id: '' }));
        setLookupError('');
        setAlreadyRegisteredMessage('');
    };

    const handleLookup = async () => {
        setRoleMenuOpen(false);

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

        if (!/^(\+?62|0)[0-9]{8,14}$/.test(normalizedPhone)) {
            found.phone =
                'Isi nomor WhatsApp yang valid, contoh 812 3456 7890.';
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            found.email = 'Isi email yang valid, contoh nama@email.com.';
        }

        if (password.length < 8) {
            found.password = 'Kata sandi minimal 8 karakter.';
        }

        if (passwordConfirmation !== password || !passwordConfirmation) {
            found.password_confirmation =
                'Konfirmasi belum sama dengan kata sandi.';
        }

        if (!acceptedTerms) {
            found.terms = 'Setujui ketentuan SmeCart untuk melanjutkan.';
        }

        return found;
    };

    const passwordStrength = getPasswordStrength(password);
    const passwordsMatch =
        passwordConfirmation.length > 0 &&
        password.length > 0 &&
        passwordConfirmation === password;

    const topBar = (
        <>
            <span className="font-medium text-subtle">Sudah punya akun?</span>
            <Link
                href={login()}
                className="font-bold text-brand hover:underline hover:underline-offset-4"
            >
                Masuk
            </Link>
        </>
    );

    const asideFooter = (
        <ol
            aria-label="Langkah pendaftaran"
            className="flex flex-col gap-2.5 pt-3"
        >
            {asideSteps.map((item, index) => {
                const isDone = index < activeVisualStep;
                const isActive = index === activeVisualStep;
                const canClickBack = index === 0 && step === 1;

                return (
                    <li key={item.title}>
                        <button
                            type="button"
                            disabled={!canClickBack}
                            onClick={() => {
                                if (canClickBack) {
                                    handleResetIdentity();
                                }
                            }}
                            className={cn(
                                'flex w-full items-center gap-3.5 rounded-[24px] px-4 py-3 text-left transition-colors',
                                isActive ? 'bg-[#1E293B]' : 'bg-transparent',
                                canClickBack
                                    ? 'cursor-pointer hover:bg-[#1E293B]/60'
                                    : 'cursor-default',
                            )}
                        >
                            <span
                                className={cn(
                                    'flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold',
                                    isDone && 'bg-[#334155] text-[#4ADE80]',
                                    isActive && 'bg-brand text-white',
                                    !isDone &&
                                        !isActive &&
                                        'border-[1.5px] border-[#334155] text-[#94A3B8]',
                                )}
                            >
                                {isDone ? (
                                    <Check
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    index + 1
                                )}
                            </span>
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <span
                                    className={cn(
                                        'text-sm font-bold',
                                        isActive && 'text-white',
                                        isDone && 'text-[#94A3B8]',
                                        !isDone &&
                                            !isActive &&
                                            'text-[#CBD5E1]',
                                    )}
                                >
                                    {item.title}
                                </span>
                                <span className="text-xs font-medium text-[#64748B]">
                                    {item.hint}
                                </span>
                            </span>
                        </button>
                    </li>
                );
            })}
        </ol>
    );

    return (
        <AuthSplitLayout
            headline="Kantin, koperasi, dan UP Jurusan — cukup satu akun."
            body="Daftar dengan identitas sekolahmu. Kami mencocokkannya dengan data SMK agar hanya siswa dan guru yang bisa bergabung."
            asideFooter={asideFooter}
            topBar={topBar}
        >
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
                        terms: localErrors.terms,
                    };

                    const isVerifiedTeacher =
                        verifiedMember?.position.code === 'teacher';

                    return (
                        <>
                            <StepJumpOnIdentityError
                                errors={errors}
                                onJump={goTo}
                            />

                            <p className="sr-only" aria-live="polite">
                                Langkah {activeVisualStep + 1} dari 3:{' '}
                                {asideSteps[activeVisualStep].title}
                            </p>

                            <div
                                key={`${step}-${direction}`}
                                data-step-panel={step}
                                style={
                                    {
                                        '--register-step-offset':
                                            direction >= 0 ? '12px' : '-12px',
                                    } as CSSProperties
                                }
                                className="flex flex-col gap-5 motion-safe:animate-[register-step-in_240ms_ease-out]"
                            >
                                {/* Langkah 1: Verifikasi NIS / NIP */}
                                <div
                                    className={cn(
                                        'flex-col gap-5',
                                        step === 0 ? 'flex' : 'hidden',
                                    )}
                                    aria-hidden={step !== 0}
                                >
                                    <div className="flex flex-col gap-2 pb-1">
                                        <p className="text-[11px] font-bold tracking-[1.2px] text-brand uppercase">
                                            LANGKAH 1 DARI 3
                                        </p>
                                        <h1 className="font-heading text-[32px] leading-tight font-extrabold tracking-[-0.025em] text-ink">
                                            Buat akunmu
                                        </h1>
                                        <p className="text-sm leading-[1.55] font-medium text-subtle">
                                            Pilih jabatan dan masukkan identitas
                                            sekolahmu. Kami akan mencarinya di
                                            data sekolah.
                                        </p>
                                    </div>

                                    {/* Dropdown jabatan custom */}
                                    <div
                                        ref={roleMenuRef}
                                        className="relative flex flex-col gap-2"
                                    >
                                        <Label
                                            htmlFor="position_select"
                                            className="text-[13px] font-bold text-ink"
                                        >
                                            Saya adalah
                                        </Label>
                                        <button
                                            id="position_select"
                                            type="button"
                                            role="combobox"
                                            aria-expanded={roleMenuOpen}
                                            aria-haspopup="listbox"
                                            aria-controls="position_listbox"
                                            aria-invalid={Boolean(
                                                mergedErrors.position_id,
                                            )}
                                            onClick={() =>
                                                setRoleMenuOpen((prev) => !prev)
                                            }
                                            className={cn(
                                                'flex h-[52px] w-full items-center gap-3 rounded-full bg-white px-5 text-left transition',
                                                roleMenuOpen
                                                    ? 'ring-2 ring-brand'
                                                    : 'ring-1 ring-line ring-inset hover:ring-subtle/50 focus-visible:ring-2 focus-visible:ring-brand',
                                                mergedErrors.position_id &&
                                                    authPillInputErrorClassName,
                                            )}
                                        >
                                            {isTeacher ? (
                                                <Briefcase
                                                    className="size-[18px] shrink-0 text-subtle"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <GraduationCap
                                                    className="size-[18px] shrink-0 text-subtle"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <span
                                                className={cn(
                                                    'min-w-0 flex-1 truncate text-[15px] font-semibold',
                                                    selectedPosition
                                                        ? 'text-ink'
                                                        : 'font-medium text-[#94A3B8]',
                                                )}
                                            >
                                                {selectedPosition?.name ??
                                                    'Pilih jabatan'}
                                            </span>
                                            {roleMenuOpen ? (
                                                <ChevronUp
                                                    className="size-[18px] shrink-0 text-ink"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <ChevronDown
                                                    className="size-[18px] shrink-0 text-subtle"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </button>

                                        {roleMenuOpen && (
                                            <div
                                                id="position_listbox"
                                                role="listbox"
                                                aria-label="Pilih jabatan"
                                                className="absolute inset-x-0 top-full z-30 mt-2 flex flex-col gap-0.5 rounded-[24px] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)] ring-1 ring-line/60"
                                            >
                                                {sortedPositions.length ===
                                                0 ? (
                                                    <div className="px-4 py-3 text-sm font-medium text-subtle">
                                                        Data jabatan tidak
                                                        tersedia
                                                    </div>
                                                ) : (
                                                    sortedPositions.map(
                                                        (position) => {
                                                            const isOptionSelected =
                                                                String(
                                                                    position.id,
                                                                ) ===
                                                                positionId;
                                                            const isOptionTeacher =
                                                                position.code ===
                                                                'teacher';

                                                            return (
                                                                <button
                                                                    key={
                                                                        position.id
                                                                    }
                                                                    type="button"
                                                                    role="option"
                                                                    aria-selected={
                                                                        isOptionSelected
                                                                    }
                                                                    onClick={() =>
                                                                        handlePositionChange(
                                                                            String(
                                                                                position.id,
                                                                            ),
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        'flex w-full items-center gap-3 rounded-[18px] px-3.5 py-3 text-left transition-colors',
                                                                        isOptionSelected
                                                                            ? 'bg-[#F5F7FF]'
                                                                            : 'hover:bg-canvas/70',
                                                                    )}
                                                                >
                                                                    <span
                                                                        className={cn(
                                                                            'flex size-[34px] shrink-0 items-center justify-center rounded-full',
                                                                            isOptionSelected
                                                                                ? 'bg-brand-soft text-brand'
                                                                                : 'bg-canvas text-subtle',
                                                                        )}
                                                                    >
                                                                        {isOptionTeacher ? (
                                                                            <Briefcase
                                                                                className="size-4"
                                                                                aria-hidden="true"
                                                                            />
                                                                        ) : (
                                                                            <GraduationCap
                                                                                className="size-4"
                                                                                aria-hidden="true"
                                                                            />
                                                                        )}
                                                                    </span>
                                                                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                                                        <span className="text-sm font-bold text-ink">
                                                                            {
                                                                                position.name
                                                                            }
                                                                        </span>
                                                                        <span className="text-xs font-medium text-subtle">
                                                                            {isOptionTeacher
                                                                                ? 'Daftar menggunakan NIP'
                                                                                : 'Daftar menggunakan NIS'}
                                                                        </span>
                                                                    </span>
                                                                    {isOptionSelected && (
                                                                        <Check
                                                                            className="size-4 shrink-0 text-brand"
                                                                            aria-hidden="true"
                                                                        />
                                                                    )}
                                                                </button>
                                                            );
                                                        },
                                                    )
                                                )}
                                            </div>
                                        )}

                                        <InputError
                                            message={mergedErrors.position_id}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {/* Input NIS / NIP */}
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="identity_number_input"
                                            className="text-[13px] font-bold text-ink"
                                        >
                                            {isTeacher
                                                ? 'NIP (Nomor Induk Pegawai)'
                                                : 'NIS (Nomor Induk Siswa)'}
                                        </Label>
                                        <div
                                            className={cn(
                                                authPillInputWrapperClassName,
                                                mergedErrors.identity_number &&
                                                    authPillInputErrorClassName,
                                            )}
                                        >
                                            <IdCard
                                                className="size-[18px] shrink-0 text-subtle"
                                                aria-hidden="true"
                                            />
                                            <input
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
                                                aria-invalid={Boolean(
                                                    mergedErrors.identity_number,
                                                )}
                                                className={
                                                    authBareInputClassName
                                                }
                                            />
                                        </div>
                                        <p className="text-xs font-medium text-subtle">
                                            {isTeacher
                                                ? 'Siswa menggunakan NIS untuk mendaftar.'
                                                : 'Guru menggunakan NIP 18 digit untuk mendaftar.'}
                                        </p>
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
                                            className="flex items-start gap-2.5 rounded-[20px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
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
                                                    className="inline-block font-bold text-brand hover:underline"
                                                >
                                                    Masuk ke akun sekarang →
                                                </Link>
                                            </div>
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => void handleLookup()}
                                        disabled={lookupLoading}
                                        className={cn(
                                            authSplitPrimaryButtonClassName,
                                            'gap-2.5',
                                        )}
                                        data-test="lookup-identity-button"
                                    >
                                        {lookupLoading ? (
                                            <Spinner />
                                        ) : (
                                            <UserSearch
                                                className="size-[18px]"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {confirmOpen
                                            ? 'Data ditemukan'
                                            : 'Cek data'}
                                    </button>

                                    <div className="flex items-start gap-3 rounded-[20px] bg-white px-4 py-3.5">
                                        <Info
                                            className="mt-0.5 size-4 shrink-0 text-brand"
                                            aria-hidden="true"
                                        />
                                        <p className="text-xs leading-normal font-medium text-subtle">
                                            Data tidak ditemukan? Minta admin
                                            sekolah (TU) untuk memperbarui
                                            datamu, lalu coba lagi.
                                        </p>
                                    </div>
                                </div>

                                {/* Langkah 3: Lengkapi Profil Akun */}
                                <div
                                    className={cn(
                                        'flex-col gap-[18px]',
                                        step === 1 ? 'flex' : 'hidden',
                                    )}
                                    aria-hidden={step !== 1}
                                >
                                    <div className="flex flex-col gap-2">
                                        <p className="text-[11px] font-bold tracking-[1.2px] text-brand uppercase">
                                            LANGKAH 3 DARI 3
                                        </p>
                                        <h1 className="font-heading text-[32px] leading-tight font-extrabold tracking-[-0.025em] text-ink">
                                            Lengkapi profilmu
                                        </h1>
                                    </div>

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
                                            <input
                                                type="hidden"
                                                name="phone"
                                                value={normalizedPhone}
                                            />

                                            <div className="flex items-center gap-3 rounded-full bg-white py-2.5 pr-4 pl-2.5">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-extrabold text-brand">
                                                    {getInitials(
                                                        verifiedMember.name,
                                                    )}
                                                </span>
                                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                                    <span className="truncate text-sm font-bold text-ink">
                                                        {verifiedMember.name}
                                                    </span>
                                                    <span className="truncate text-xs font-medium text-subtle">
                                                        {
                                                            verifiedMember
                                                                .position.name
                                                        }{' '}
                                                        ·{' '}
                                                        {verifiedMember.school_class
                                                            ? `${verifiedMember.school_class.name} · `
                                                            : ''}
                                                        {isVerifiedTeacher
                                                            ? 'NIP'
                                                            : 'NIS'}{' '}
                                                        {
                                                            verifiedMember.identity_number
                                                        }
                                                    </span>
                                                </div>
                                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-[5px] text-[11px] font-bold text-[#15803D]">
                                                    <BadgeCheck
                                                        className="size-[13px]"
                                                        aria-hidden="true"
                                                    />
                                                    Terverifikasi
                                                </span>
                                            </div>
                                        </>
                                    )}

                                    {/* Nomor WhatsApp (+62 prefix pill) */}
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="phone"
                                            className="text-[13px] font-bold text-ink"
                                        >
                                            Nomor WhatsApp
                                        </Label>
                                        <div
                                            className={cn(
                                                authPillInputWrapperClassName,
                                                mergedErrors.phone &&
                                                    authPillInputErrorClassName,
                                            )}
                                        >
                                            <Smartphone
                                                className="size-[18px] shrink-0 text-subtle"
                                                aria-hidden="true"
                                            />
                                            <span className="shrink-0 text-[15px] font-bold text-ink">
                                                +62
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className="h-[18px] w-px shrink-0 bg-line"
                                            />
                                            <input
                                                id="phone"
                                                type="tel"
                                                autoComplete="tel-national"
                                                inputMode="tel"
                                                value={phoneLocal}
                                                onChange={(event) => {
                                                    setPhoneLocal(
                                                        event.target.value,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        phone: '',
                                                    }));
                                                }}
                                                placeholder="812 3456 7890"
                                                aria-invalid={Boolean(
                                                    mergedErrors.phone,
                                                )}
                                                className={
                                                    authBareInputClassName
                                                }
                                            />
                                        </div>
                                        <InputError
                                            message={mergedErrors.phone}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {/* Email */}
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="email"
                                            className="text-[13px] font-bold text-ink"
                                        >
                                            Email
                                        </Label>
                                        <div
                                            className={cn(
                                                authPillInputWrapperClassName,
                                                mergedErrors.email &&
                                                    authPillInputErrorClassName,
                                            )}
                                        >
                                            <Mail
                                                className="size-[18px] shrink-0 text-subtle"
                                                aria-hidden="true"
                                            />
                                            <input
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
                                                placeholder="nama@email.com"
                                                aria-invalid={Boolean(
                                                    mergedErrors.email,
                                                )}
                                                className={
                                                    authBareInputClassName
                                                }
                                            />
                                        </div>
                                        <InputError
                                            message={mergedErrors.email}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {/* Kata Sandi + 4-bar strength */}
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="password"
                                            className="text-[13px] font-bold text-ink"
                                        >
                                            Kata sandi
                                        </Label>
                                        <div
                                            className={cn(
                                                authPillInputWrapperClassName,
                                                mergedErrors.password &&
                                                    authPillInputErrorClassName,
                                            )}
                                        >
                                            <Lock
                                                className="size-[18px] shrink-0 text-subtle"
                                                aria-hidden="true"
                                            />
                                            <input
                                                id="password"
                                                type={
                                                    showPassword
                                                        ? 'text'
                                                        : 'password'
                                                }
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
                                                {...({
                                                    passwordrules:
                                                        passwordRules,
                                                } as Record<string, string>)}
                                                aria-invalid={Boolean(
                                                    mergedErrors.password,
                                                )}
                                                className={
                                                    authBareInputClassName
                                                }
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowPassword(
                                                        (prev) => !prev,
                                                    )
                                                }
                                                aria-label={
                                                    showPassword
                                                        ? 'Sembunyikan kata sandi'
                                                        : 'Tampilkan kata sandi'
                                                }
                                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
                                            >
                                                {showPassword ? (
                                                    <EyeOff className="size-[18px]" />
                                                ) : (
                                                    <Eye className="size-[18px]" />
                                                )}
                                            </button>
                                        </div>

                                        {password.length > 0 && (
                                            <div className="flex items-center gap-2.5">
                                                <div className="grid flex-1 grid-cols-4 gap-1">
                                                    {[1, 2, 3, 4].map((bar) => (
                                                        <span
                                                            key={bar}
                                                            className={cn(
                                                                'h-1 rounded-[2px] transition-colors',
                                                                bar <=
                                                                    passwordStrength.bars
                                                                    ? passwordStrength.barClass
                                                                    : 'bg-line',
                                                            )}
                                                        />
                                                    ))}
                                                </div>
                                                <span
                                                    className={cn(
                                                        'text-xs font-bold',
                                                        passwordStrength.labelClass,
                                                    )}
                                                >
                                                    {passwordStrength.label}
                                                </span>
                                            </div>
                                        )}

                                        <InputError
                                            message={mergedErrors.password}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {/* Konfirmasi Kata Sandi */}
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="password_confirmation"
                                            className="text-[13px] font-bold text-ink"
                                        >
                                            Konfirmasi kata sandi
                                        </Label>
                                        <div
                                            className={cn(
                                                authPillInputWrapperClassName,
                                                mergedErrors.password_confirmation &&
                                                    authPillInputErrorClassName,
                                            )}
                                        >
                                            <Lock
                                                className="size-[18px] shrink-0 text-subtle"
                                                aria-hidden="true"
                                            />
                                            <input
                                                id="password_confirmation"
                                                type={
                                                    showPasswordConfirmation
                                                        ? 'text'
                                                        : 'password'
                                                }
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
                                                {...({
                                                    passwordrules:
                                                        passwordRules,
                                                } as Record<string, string>)}
                                                aria-invalid={Boolean(
                                                    mergedErrors.password_confirmation,
                                                )}
                                                className={
                                                    authBareInputClassName
                                                }
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowPasswordConfirmation(
                                                        (prev) => !prev,
                                                    )
                                                }
                                                aria-label={
                                                    showPasswordConfirmation
                                                        ? 'Sembunyikan konfirmasi kata sandi'
                                                        : 'Tampilkan konfirmasi kata sandi'
                                                }
                                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
                                            >
                                                {showPasswordConfirmation ? (
                                                    <EyeOff className="size-[18px]" />
                                                ) : (
                                                    <Eye className="size-[18px]" />
                                                )}
                                            </button>
                                        </div>

                                        {passwordConfirmation.length > 0 &&
                                            !mergedErrors.password_confirmation && (
                                                <div
                                                    className={cn(
                                                        'flex items-center gap-1.5 text-xs font-semibold',
                                                        passwordsMatch
                                                            ? 'text-[#15803D]'
                                                            : 'text-danger',
                                                    )}
                                                >
                                                    {passwordsMatch ? (
                                                        <>
                                                            <CircleCheck
                                                                className="size-[13px] shrink-0"
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                Kata sandi cocok
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <AlertCircle
                                                                className="size-[13px] shrink-0"
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                Kata sandi belum
                                                                sama
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            )}

                                        <InputError
                                            message={
                                                mergedErrors.password_confirmation
                                            }
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {/* Persetujuan Ketentuan */}
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-2.5">
                                            <Checkbox
                                                id="accept_terms"
                                                checked={acceptedTerms}
                                                onCheckedChange={(checked) => {
                                                    setAcceptedTerms(
                                                        checked === true,
                                                    );
                                                    setLocalErrors((prev) => ({
                                                        ...prev,
                                                        terms: '',
                                                    }));
                                                }}
                                                className="size-5 rounded-[6px] border-line bg-white data-checked:border-ink data-checked:bg-ink data-checked:text-white"
                                            />
                                            <Label
                                                htmlFor="accept_terms"
                                                className="cursor-pointer text-[13px] leading-snug font-medium text-subtle"
                                            >
                                                Saya menyetujui ketentuan
                                                SmeCart dan aturan marketplace
                                                sekolah
                                            </Label>
                                        </div>
                                        <InputError
                                            message={mergedErrors.terms}
                                            className={authErrorClassName}
                                        />
                                    </div>

                                    {/* Tombol Aksi */}
                                    <div className="flex items-center gap-2.5">
                                        <button
                                            type="button"
                                            onClick={handleResetIdentity}
                                            disabled={processing}
                                            className="inline-flex h-[54px] shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold text-ink ring-1 ring-line transition ring-inset hover:bg-white/80 disabled:pointer-events-none disabled:opacity-50"
                                        >
                                            <ArrowLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            Kembali
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className={cn(
                                                authSplitPrimaryButtonClassName,
                                                'w-auto flex-1',
                                            )}
                                            data-test="register-user-button"
                                        >
                                            {processing && <Spinner />}
                                            Buat akun
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </>
                    );
                }}
            </Form>

            {/* Langkah 2: Modal Konfirmasi Data */}
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent
                    showCloseButton={false}
                    className="max-w-[480px] gap-[22px] rounded-[32px] bg-white p-6 shadow-[0_24px_64px_rgba(15,23,42,0.25)] sm:max-w-[480px] sm:p-8"
                >
                    <div className="flex size-14 items-center justify-center rounded-full bg-[#DCFCE7]">
                        <UserCheck
                            className="size-[26px] text-[#15803D]"
                            aria-hidden="true"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <DialogTitle className="font-heading text-2xl leading-tight font-extrabold tracking-[-0.5px] text-ink">
                            Apakah ini kamu?
                        </DialogTitle>
                        <DialogDescription className="text-sm leading-[1.55] font-medium text-subtle">
                            Kami menemukan data ini di daftar sekolah. Pastikan
                            semua detail sudah benar sebelum melanjutkan.
                        </DialogDescription>
                    </div>

                    {pendingMember && (
                        <>
                            <dl className="divide-y divide-line rounded-[24px] bg-[#F8FAFC] px-5 py-1.5">
                                <div className="flex items-center justify-between gap-4 py-[13px]">
                                    <dt className="text-[13px] font-medium text-subtle">
                                        Nama lengkap
                                    </dt>
                                    <dd className="text-right text-sm font-bold text-ink">
                                        {pendingMember.name}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 py-[13px]">
                                    <dt className="text-[13px] font-medium text-subtle">
                                        {pendingMember.position.code ===
                                        'teacher'
                                            ? 'NIP'
                                            : 'NIS'}
                                    </dt>
                                    <dd className="text-right text-sm font-bold text-ink">
                                        {pendingMember.identity_number}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 py-[13px]">
                                    <dt className="text-[13px] font-medium text-subtle">
                                        Jabatan
                                    </dt>
                                    <dd className="text-right text-sm font-bold text-ink">
                                        {pendingMember.position.name}
                                    </dd>
                                </div>
                                {pendingMember.school_class && (
                                    <>
                                        <div className="flex items-center justify-between gap-4 py-[13px]">
                                            <dt className="text-[13px] font-medium text-subtle">
                                                Kelas
                                            </dt>
                                            <dd className="text-right text-sm font-bold text-ink">
                                                {
                                                    pendingMember.school_class
                                                        .name
                                                }
                                            </dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-4 py-[13px]">
                                            <dt className="text-[13px] font-medium text-subtle">
                                                Jurusan
                                            </dt>
                                            <dd className="text-right text-sm font-bold text-ink">
                                                {
                                                    pendingMember.school_class
                                                        .major_name
                                                }
                                            </dd>
                                        </div>
                                    </>
                                )}
                            </dl>

                            <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309]">
                                <AlertCircle
                                    className="size-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>
                                    Bukan kamu? Batalkan dan periksa kembali{' '}
                                    {pendingMember.position.code === 'teacher'
                                        ? 'NIP'
                                        : 'NIS'}
                                    -mu.
                                </span>
                            </div>
                        </>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={() => setConfirmOpen(false)}
                            className="inline-flex h-[52px] items-center justify-center rounded-full bg-canvas px-5 text-[15px] font-bold text-ink transition hover:bg-line/80"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirmProceed}
                            className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-bold text-white transition hover:bg-ink/90"
                        >
                            Lanjutkan
                            <ArrowRight className="size-4" aria-hidden="true" />
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </AuthSplitLayout>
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
