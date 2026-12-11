import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    Check,
    Eye,
    EyeOff,
    KeyRound,
    Mail,
    ShieldCheck,
    User,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';

const passwordRules = [
    {
        label: 'Minimal 12 karakter',
        test: (value: string) => value.length >= 12,
    },
    {
        label: 'Huruf besar & kecil',
        test: (value: string) => /[a-z]/.test(value) && /[A-Z]/.test(value),
    },
    { label: 'Angka', test: (value: string) => /\d/.test(value) },
    { label: 'Simbol', test: (value: string) => /[^a-zA-Z0-9]/.test(value) },
];

const strengthLevels = [
    { bar: 'bg-line', text: 'text-subtle', label: 'Belum ada' },
    { bar: 'bg-danger', text: 'text-[#B91C1C]', label: 'Lemah' },
    { bar: 'bg-[#D97706]', text: 'text-[#92400E]', label: 'Sedang' },
    { bar: 'bg-brand', text: 'text-brand', label: 'Baik' },
    { bar: 'bg-[#16A34A]', text: 'text-[#15803D]', label: 'Kuat' },
];

const getInitials = (value: string) =>
    value
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() ?? '')
        .join('');

export default function CreateAdminJurusan({
    departments,
}: {
    departments: { id: number; name: string }[];
}) {
    const { flash } = usePage().props;
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);

    const score = passwordRules.filter((rule) => rule.test(password)).length;
    const strength = strengthLevels[score];
    const passwordsMatch =
        passwordConfirmation.length > 0 && password === passwordConfirmation;

    return (
        <>
            <Head title="Buat Admin Jurusan" />
            <WorkspacePage maxWidth="5xl">
                <WorkspaceHeader
                    title="Buat Admin Jurusan"
                    backHref="/admin/users"
                    backLabel="Daftar Pengguna"
                    description="Akun pengelola jurusan bertugas mengelola UP Jurusan serta membuat akun petugas piket untuk jurusannya."
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
                    <WorkspaceSection
                        title="Informasi Akun"
                        description="Lengkapi identitas dan kata sandi akun admin jurusan baru."
                    >
                        <Form
                            action="/admin/users"
                            method="post"
                            className="space-y-6"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <input
                                        type="hidden"
                                        name="role"
                                        value="admin_jurusan"
                                    />

                                    <fieldset className="space-y-4">
                                        <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
                                            <User
                                                className="size-4 text-brand"
                                                aria-hidden="true"
                                            />
                                            Detail Pengguna
                                        </legend>

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="admin-jurusan-name">
                                                    Nama lengkap
                                                </Label>
                                                <Input
                                                    id="admin-jurusan-name"
                                                    name="name"
                                                    value={name}
                                                    onChange={(event) =>
                                                        setName(
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Nama admin jurusan"
                                                    required
                                                    autoComplete="off"
                                                    aria-invalid={Boolean(
                                                        errors.name,
                                                    )}
                                                />
                                                <InputError
                                                    message={errors.name}
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label htmlFor="admin-jurusan-email">
                                                    Email sekolah
                                                </Label>
                                                <Input
                                                    id="admin-jurusan-email"
                                                    name="email"
                                                    type="email"
                                                    value={email}
                                                    onChange={(event) =>
                                                        setEmail(
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="admin-jurusan@sekolah.sch.id"
                                                    required
                                                    autoComplete="off"
                                                    aria-invalid={Boolean(
                                                        errors.email,
                                                    )}
                                                />
                                                <InputError
                                                    message={errors.email}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="admin-jurusan-department">
                                                Jurusan
                                            </Label>
                                            <Select
                                                name="major_group_id"
                                                required
                                            >
                                                <SelectTrigger
                                                    id="admin-jurusan-department"
                                                    className="w-full"
                                                    aria-invalid={Boolean(
                                                        errors.major_group_id,
                                                    )}
                                                >
                                                    <SelectValue placeholder="Pilih jurusan" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {departments.map(
                                                        ({ id, name }) => (
                                                            <SelectItem
                                                                key={id}
                                                                value={String(
                                                                    id,
                                                                )}
                                                            >
                                                                {name}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <p className="text-xs text-subtle">
                                                Admin jurusan hanya melihat
                                                aktivitas siswa jurusan ini.
                                            </p>
                                            <InputError
                                                message={errors.major_group_id}
                                            />
                                        </div>
                                    </fieldset>

                                    <fieldset className="space-y-4 border-t border-line/60 pt-5">
                                        <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
                                            <KeyRound
                                                className="size-4 text-brand"
                                                aria-hidden="true"
                                            />
                                            Keamanan Kata Sandi
                                        </legend>

                                        <div className="space-y-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="admin-jurusan-password">
                                                    Kata sandi
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="admin-jurusan-password"
                                                        name="password"
                                                        type={
                                                            showPassword
                                                                ? 'text'
                                                                : 'password'
                                                        }
                                                        value={password}
                                                        onChange={(event) =>
                                                            setPassword(
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        placeholder="Minimal 12 karakter kuat"
                                                        required
                                                        autoComplete="new-password"
                                                        className="pr-12"
                                                        aria-invalid={Boolean(
                                                            errors.password,
                                                        )}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setShowPassword(
                                                                (v) => !v,
                                                            )
                                                        }
                                                        aria-label={
                                                            showPassword
                                                                ? 'Sembunyikan kata sandi'
                                                                : 'Tampilkan kata sandi'
                                                        }
                                                        className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-[16px] text-subtle hover:bg-white hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                                    >
                                                        {showPassword ? (
                                                            <EyeOff
                                                                className="size-4"
                                                                aria-hidden="true"
                                                            />
                                                        ) : (
                                                            <Eye
                                                                className="size-4"
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                    </button>
                                                </div>
                                                <InputError
                                                    message={errors.password}
                                                />
                                            </div>

                                            <div className="space-y-2 rounded-[16px] bg-canvas p-4">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-medium text-subtle">
                                                        Kekuatan kata sandi
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'font-semibold',
                                                            strength.text,
                                                        )}
                                                    >
                                                        {strength.label}
                                                    </span>
                                                </div>
                                                <div className="flex gap-1.5">
                                                    {[0, 1, 2, 3].map(
                                                        (index) => (
                                                            <span
                                                                key={index}
                                                                className={cn(
                                                                    'h-1.5 flex-1 rounded-full transition-colors',
                                                                    index <
                                                                        score
                                                                        ? strength.bar
                                                                        : 'bg-line',
                                                                )}
                                                            />
                                                        ),
                                                    )}
                                                </div>
                                                <ul className="grid gap-1.5 pt-1 sm:grid-cols-2">
                                                    {passwordRules.map(
                                                        (rule) => {
                                                            const met =
                                                                rule.test(
                                                                    password,
                                                                );

                                                            return (
                                                                <li
                                                                    key={
                                                                        rule.label
                                                                    }
                                                                    className={cn(
                                                                        'flex items-center gap-1.5 text-xs',
                                                                        met
                                                                            ? 'font-medium text-[#15803D]'
                                                                            : 'text-subtle',
                                                                    )}
                                                                >
                                                                    <Check
                                                                        className={cn(
                                                                            'size-3.5',
                                                                            met
                                                                                ? 'text-[#15803D]'
                                                                                : 'text-line',
                                                                        )}
                                                                        aria-hidden="true"
                                                                    />
                                                                    {rule.label}
                                                                </li>
                                                            );
                                                        },
                                                    )}
                                                </ul>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="admin-jurusan-password-confirm">
                                                Konfirmasi kata sandi
                                            </Label>
                                            <div className="relative">
                                                <Input
                                                    id="admin-jurusan-password-confirm"
                                                    name="password_confirmation"
                                                    type={
                                                        showConfirmation
                                                            ? 'text'
                                                            : 'password'
                                                    }
                                                    value={passwordConfirmation}
                                                    onChange={(event) =>
                                                        setPasswordConfirmation(
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Ulangi kata sandi"
                                                    required
                                                    autoComplete="new-password"
                                                    className="pr-12"
                                                    aria-invalid={Boolean(
                                                        errors.password_confirmation,
                                                    )}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setShowConfirmation(
                                                            (v) => !v,
                                                        )
                                                    }
                                                    aria-label={
                                                        showConfirmation
                                                            ? 'Sembunyikan konfirmasi kata sandi'
                                                            : 'Tampilkan konfirmasi kata sandi'
                                                    }
                                                    className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-[16px] text-subtle hover:bg-white hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                                >
                                                    {showConfirmation ? (
                                                        <EyeOff
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <Eye
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </button>
                                            </div>
                                            {passwordConfirmation.length >
                                                0 && (
                                                <p
                                                    className={cn(
                                                        'text-xs font-medium',
                                                        passwordsMatch
                                                            ? 'text-[#15803D]'
                                                            : 'text-[#B91C1C]',
                                                    )}
                                                >
                                                    {passwordsMatch
                                                        ? 'Kata sandi cocok'
                                                        : 'Kata sandi belum cocok'}
                                                </p>
                                            )}
                                            <InputError
                                                message={
                                                    errors.password_confirmation
                                                }
                                            />
                                        </div>
                                    </fieldset>

                                    <div className="flex flex-col-reverse gap-3 border-t border-line/60 pt-5 sm:flex-row sm:justify-end">
                                        <Button asChild variant="outline">
                                            <Link href="/admin/users">
                                                Batal
                                            </Link>
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="rounded-full"
                                        >
                                            {processing && <Spinner />}
                                            {processing
                                                ? 'Membuat...'
                                                : 'Buat Akun'}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    </WorkspaceSection>

                    <div className="space-y-4">
                        <WorkspaceSection
                            title="Pratinjau Akun"
                            description="Ringkasan akun yang akan dibuat."
                        >
                            <div className="flex flex-col items-center gap-3 text-center">
                                <div className="flex size-14 items-center justify-center rounded-full bg-canvas text-brand">
                                    {getInitials(name) ? (
                                        <span className="text-lg font-semibold">
                                            {getInitials(name)}
                                        </span>
                                    ) : (
                                        <User
                                            className="size-6"
                                            aria-hidden="true"
                                        />
                                    )}
                                </div>
                                <div className="space-y-0.5">
                                    <p className="font-semibold text-ink">
                                        {name || 'Nama belum diisi'}
                                    </p>
                                    <p className="truncate text-xs text-subtle">
                                        {email || 'email@sekolah.sch.id'}
                                    </p>
                                </div>
                                <WorkspaceStatusBadge
                                    tone="info"
                                    label="Admin Jurusan"
                                />
                            </div>
                        </WorkspaceSection>

                        <WorkspaceSection title="Panduan Singkat">
                            <ul className="space-y-3 text-xs leading-5 text-ink/85">
                                <li className="flex gap-2.5">
                                    <Mail
                                        className="mt-0.5 size-4 shrink-0 text-brand"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Gunakan alamat email sekolah aktif agar
                                        pemulihan akun lebih mudah.
                                    </span>
                                </li>
                                <li className="flex gap-2.5">
                                    <ShieldCheck
                                        className="mt-0.5 size-4 shrink-0 text-brand"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Setelah akun dibuat, admin jurusan dapat
                                        membuat unit produksi dan petugas piket.
                                    </span>
                                </li>
                            </ul>
                        </WorkspaceSection>
                    </div>
                </div>
            </WorkspacePage>
        </>
    );
}

CreateAdminJurusan.layout = {
    breadcrumbs: [
        { title: 'Pengguna', href: '/admin/users' },
        {
            title: 'Buat Admin Jurusan',
            href: '/admin/users/create-admin-jurusan',
        },
    ],
};
