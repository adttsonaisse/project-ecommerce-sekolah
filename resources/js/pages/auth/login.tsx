import { Form, Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Eye,
    EyeOff,
    IdCard,
    Info,
    Lock,
    Mail,
    Palette,
    Store,
    Utensils,
} from 'lucide-react';
import { useState } from 'react';
import { authErrorClassName } from '@/components/auth-ui';
import InputError from '@/components/input-error';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AuthSplitLayout, {
    authBareInputClassName,
    authPillInputErrorClassName,
    authPillInputWrapperClassName,
    authSplitPrimaryButtonClassName,
} from '@/layouts/auth/auth-split-layout';
import { cn } from '@/lib/utils';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

type LoginMode = 'identity' | 'email';

const outletChips = [
    { label: 'Kantin', icon: Utensils },
    { label: 'Koperasi', icon: Store },
    { label: 'UP Jurusan', icon: Palette },
] as const;

export default function Login({ status, canResetPassword }: Props) {
    const [loginMode, setLoginMode] = useState<LoginMode>('identity');
    const [identifier, setIdentifier] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const isIdentityMode = loginMode === 'identity';

    const switchMode = (nextMode: LoginMode) => {
        if (nextMode === loginMode) {
            return;
        }

        setLoginMode(nextMode);
        setIdentifier('');
    };

    const asideFooter = (
        <div className="flex flex-wrap gap-2 pt-2">
            {outletChips.map(({ label, icon: Icon }) => (
                <span
                    key={label}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1E293B] px-3.5 py-[9px] text-[13px] font-semibold text-[#E2E8F0]"
                >
                    <Icon
                        className="size-3.5 text-[#A5B4FC]"
                        aria-hidden="true"
                    />
                    {label}
                </span>
            ))}
        </div>
    );

    const topBar = (
        <>
            <span className="font-medium text-subtle">Baru di SmeCart?</span>
            <Link
                href={register()}
                className="font-bold text-brand hover:underline hover:underline-offset-4"
            >
                Buat akun
            </Link>
        </>
    );

    return (
        <AuthSplitLayout
            headline="Selamat datang kembali. Outlet sudah buka."
            body="Pesan dari kantin, koperasi, dan UP Jurusan, lalu ambil di konter dan bayar tunai."
            asideFooter={asideFooter}
            topBar={topBar}
        >
            <Head title="Masuk" />

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="flex flex-col gap-2 pb-1">
                            <h1 className="font-heading text-[32px] leading-tight font-extrabold tracking-[-0.025em] text-ink">
                                Masuk
                            </h1>
                            <p className="text-sm leading-[1.55] font-medium text-subtle">
                                Gunakan NIS / NIP sekolah atau email yang
                                terdaftar di profil SmeCart-mu.
                            </p>
                        </div>

                        {status && (
                            <Alert
                                variant="compact"
                                tone="success"
                                role="status"
                            >
                                {status}
                            </Alert>
                        )}

                        <div
                            role="tablist"
                            aria-label="Metode masuk"
                            className="grid grid-cols-2 gap-1 rounded-full bg-white p-[5px]"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={isIdentityMode}
                                onClick={() => switchMode('identity')}
                                className={cn(
                                    'inline-flex items-center justify-center gap-2 rounded-full px-3.5 py-[11px] text-sm font-bold transition-colors',
                                    isIdentityMode
                                        ? 'bg-ink text-white'
                                        : 'text-subtle hover:text-ink',
                                )}
                            >
                                <IdCard className="size-4" aria-hidden="true" />
                                NIS / NIP
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={!isIdentityMode}
                                onClick={() => switchMode('email')}
                                className={cn(
                                    'inline-flex items-center justify-center gap-2 rounded-full px-3.5 py-[11px] text-sm font-bold transition-colors',
                                    !isIdentityMode
                                        ? 'bg-ink text-white'
                                        : 'text-subtle hover:text-ink',
                                )}
                            >
                                <Mail className="size-4" aria-hidden="true" />
                                Email
                            </button>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label
                                htmlFor="email"
                                className="text-[13px] font-bold text-ink"
                            >
                                {isIdentityMode ? 'NIS / NIP' : 'Email'}
                            </Label>
                            <div
                                className={cn(
                                    authPillInputWrapperClassName,
                                    errors.email && authPillInputErrorClassName,
                                )}
                            >
                                {isIdentityMode ? (
                                    <IdCard
                                        className="size-[18px] shrink-0 text-subtle"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Mail
                                        className="size-[18px] shrink-0 text-subtle"
                                        aria-hidden="true"
                                    />
                                )}
                                <input
                                    id="email"
                                    type={isIdentityMode ? 'text' : 'email'}
                                    name="email"
                                    value={identifier}
                                    onChange={(event) =>
                                        setIdentifier(event.target.value)
                                    }
                                    required
                                    autoFocus
                                    inputMode={
                                        isIdentityMode ? 'text' : 'email'
                                    }
                                    autoComplete={
                                        isIdentityMode ? 'username' : 'email'
                                    }
                                    placeholder={
                                        isIdentityMode
                                            ? 'Masukkan NIS siswa atau NIP guru'
                                            : 'nama@email.com'
                                    }
                                    aria-invalid={Boolean(errors.email)}
                                    className={authBareInputClassName}
                                />
                            </div>
                            <InputError
                                message={errors.email}
                                className={authErrorClassName}
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-3">
                                <Label
                                    htmlFor="password"
                                    className="text-[13px] font-bold text-ink"
                                >
                                    Kata sandi
                                </Label>
                                {canResetPassword && (
                                    <Link
                                        href={request()}
                                        className="ml-auto text-[13px] font-bold text-brand hover:underline hover:underline-offset-4"
                                    >
                                        Lupa kata sandi?
                                    </Link>
                                )}
                            </div>
                            <div
                                className={cn(
                                    authPillInputWrapperClassName,
                                    errors.password &&
                                        authPillInputErrorClassName,
                                )}
                            >
                                <Lock
                                    className="size-[18px] shrink-0 text-subtle"
                                    aria-hidden="true"
                                />
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    required
                                    autoComplete="current-password"
                                    placeholder="Masukkan kata sandi"
                                    aria-invalid={Boolean(errors.password)}
                                    className={authBareInputClassName}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword((prev) => !prev)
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
                            <InputError
                                message={errors.password}
                                className={authErrorClassName}
                            />
                        </div>

                        <div className="flex items-center gap-2.5">
                            <Checkbox
                                id="remember"
                                name="remember"
                                className="size-5 rounded-[6px] border-line bg-white data-checked:border-ink data-checked:bg-ink data-checked:text-white"
                            />
                            <Label
                                htmlFor="remember"
                                className="cursor-pointer text-[13px] font-medium text-subtle"
                            >
                                Tetap masuk di perangkat ini
                            </Label>
                        </div>

                        <button
                            type="submit"
                            className={authSplitPrimaryButtonClassName}
                            disabled={processing}
                            data-test="login-button"
                        >
                            {processing && <Spinner />}
                            Masuk
                            <ArrowRight className="size-4" aria-hidden="true" />
                        </button>

                        <div className="flex items-start gap-3 rounded-[20px] bg-white px-4 py-3.5">
                            <Info
                                className="mt-0.5 size-4 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                            <p className="text-xs leading-normal font-medium text-subtle">
                                {isIdentityMode ? (
                                    <>
                                        Siswa masuk dengan NIS, guru dengan NIP.
                                        Belum mendaftar?{' '}
                                        <Link
                                            href={register()}
                                            className="font-bold text-brand hover:underline"
                                        >
                                            Buat akun dulu.
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        Gunakan email yang kamu tambahkan saat
                                        melengkapi profil SmeCart. Lupa email?{' '}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                switchMode('identity')
                                            }
                                            className="font-bold text-brand hover:underline"
                                        >
                                            Beralih ke NIS / NIP.
                                        </button>
                                    </>
                                )}
                            </p>
                        </div>
                    </>
                )}
            </Form>
        </AuthSplitLayout>
    );
}
