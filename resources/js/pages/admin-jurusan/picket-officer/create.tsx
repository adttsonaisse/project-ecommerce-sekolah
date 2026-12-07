import { Form, Head, Link, usePage } from '@inertiajs/react';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type UpJurusan = {
    id: number;
    name: string;
    description: string | null;
    picket_officers: { id: number; name: string; email: string }[];
};

type Props = { upJurusan: UpJurusan | null };

export default function CreatePicketOfficer({ upJurusan }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const hasPicket = Boolean(upJurusan?.picket_officers.length);
    const [showPw, setShowPw] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    return (
        <WorkspacePage maxWidth="3xl">
            <Head title="Buat Picket Officer" />

            <WorkspaceHeader
                backHref="/admin-jurusan/up-jurusan"
                backLabel="UP Jurusan"
                title="Buat Akun Petugas Piket"
                description="Akun piket yang dibuat di sini otomatis terhubung ke UP Jurusan Anda."
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            <WorkspaceSection
                title="UP Tujuan"
                description="Satu petugas piket hanya mengelola satu UP Jurusan."
            >
                {upJurusan ? (
                    <div className="rounded-[8px] bg-white p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                                <p className="font-semibold text-[#1d1d1f]">
                                    {upJurusan.name}
                                </p>
                                <p className="mt-1 line-clamp-2 text-sm leading-6 text-[#6e6e73]">
                                    {upJurusan.description ||
                                        'Tidak ada deskripsi'}
                                </p>
                            </div>
                            <WorkspaceStatusBadge
                                tone="success"
                                label="Aktif"
                            />
                        </div>
                        <p className="mt-3 text-xs text-[#6e6e73]">
                            Piket yang dibuat akan langsung terhubung ke UP ini
                            dan siap mengakses POS.
                        </p>
                    </div>
                ) : (
                    <div className="rounded-[8px] border-l-4 border-l-[#ff9500] bg-white p-4">
                        <p className="text-sm font-semibold text-[#9a5500]">
                            UP Jurusan belum tersedia
                        </p>
                        <p className="mt-1 text-sm leading-6 text-[#6e6e73]">
                            Buat UP Jurusan terlebih dahulu sebelum membuat akun
                            petugas piket.
                        </p>
                        <Button
                            asChild
                            size="sm"
                            className="mt-3 min-h-11 sm:min-h-9"
                        >
                            <Link href="/admin-jurusan/up-jurusan">
                                Buat UP Jurusan
                            </Link>
                        </Button>
                    </div>
                )}
            </WorkspaceSection>

            {hasPicket && upJurusan && (
                <WorkspaceSection
                    title="Petugas Piket Sudah Terhubung"
                    description="Satu UP Jurusan hanya memiliki satu akun petugas piket."
                >
                    <div className="space-y-3">
                        {upJurusan.picket_officers.map((picket) => (
                            <div
                                key={picket.id}
                                className="flex items-center gap-3 rounded-[8px] bg-white p-4"
                            >
                                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#34c759]/12 text-sm font-semibold text-[#1b7432]">
                                    {picket.name.charAt(0).toUpperCase()}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium text-[#1d1d1f]">
                                        {picket.name}
                                    </p>
                                    <p className="truncate text-sm text-[#6e6e73]">
                                        {picket.email}
                                    </p>
                                </div>
                                <WorkspaceStatusBadge
                                    tone="success"
                                    label="Terhubung"
                                />
                            </div>
                        ))}
                        <div className="rounded-[8px] border-l-4 border-l-[#0071e3] bg-white p-3 text-sm leading-6 text-[#1d1d1f]">
                            Untuk mengganti petugas piket, lepas penugasan dari
                            halaman detail UP Jurusan lalu buat akun baru.
                        </div>
                    </div>
                </WorkspaceSection>
            )}

            {upJurusan && !hasPicket && (
                <WorkspaceSection
                    title="Informasi Akun Piket"
                    description="Password dapat diganti oleh petugas piket setelah login."
                >
                    <Form
                        action={`/admin-jurusan/up-jurusan/${upJurusan.id}/pickets`}
                        method="post"
                        className="space-y-5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="name"
                                            className="text-[#1d1d1f]"
                                        >
                                            Nama *
                                        </Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            placeholder="Contoh: Budi Piket"
                                            required
                                            aria-invalid={Boolean(errors.name)}
                                        />
                                        <InputError
                                            message={errors.name}
                                            className="text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="email"
                                            className="text-[#1d1d1f]"
                                        >
                                            Email *
                                        </Label>
                                        <Input
                                            id="email"
                                            name="email"
                                            type="email"
                                            placeholder="picket@example.sch.id"
                                            required
                                            aria-invalid={Boolean(errors.email)}
                                        />
                                        <InputError
                                            message={errors.email}
                                            className="text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="password"
                                            className="text-[#1d1d1f]"
                                        >
                                            Password *
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                id="password"
                                                name="password"
                                                type={
                                                    showPw ? 'text' : 'password'
                                                }
                                                placeholder="Minimal 8 karakter"
                                                required
                                                className="pr-11"
                                                aria-invalid={Boolean(
                                                    errors.password,
                                                )}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowPw(!showPw)
                                                }
                                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[6px] text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                                                aria-label={
                                                    showPw
                                                        ? 'Sembunyikan password'
                                                        : 'Tampilkan password'
                                                }
                                            >
                                                {showPw ? (
                                                    <EyeOff className="size-4" />
                                                ) : (
                                                    <Eye className="size-4" />
                                                )}
                                            </button>
                                        </div>
                                        <InputError
                                            message={errors.password}
                                            className="text-xs"
                                        />
                                        <p className="text-xs text-[#6e6e73]">
                                            Gunakan kombinasi huruf, angka, dan
                                            simbol.
                                        </p>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="password_confirmation"
                                            className="text-[#1d1d1f]"
                                        >
                                            Konfirmasi Password *
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                id="password_confirmation"
                                                name="password_confirmation"
                                                type={
                                                    showConfirm
                                                        ? 'text'
                                                        : 'password'
                                                }
                                                placeholder="Ulangi password"
                                                required
                                                className="pr-11"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowConfirm(!showConfirm)
                                                }
                                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[6px] text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                                                aria-label={
                                                    showConfirm
                                                        ? 'Sembunyikan konfirmasi password'
                                                        : 'Tampilkan konfirmasi password'
                                                }
                                            >
                                                {showConfirm ? (
                                                    <EyeOff className="size-4" />
                                                ) : (
                                                    <Eye className="size-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col-reverse gap-3 border-t border-[#d2d2d7]/60 pt-5 sm:flex-row sm:justify-end">
                                    <Button
                                        asChild
                                        type="button"
                                        variant="outline"
                                    >
                                        <Link href="/admin-jurusan/up-jurusan">
                                            Batal
                                        </Link>
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing
                                            ? 'Membuat...'
                                            : 'Buat & Hubungkan'}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </WorkspaceSection>
            )}
        </WorkspacePage>
    );
}

CreatePicketOfficer.layout = {
    breadcrumbs: [
        { title: 'UP Jurusan', href: '/admin-jurusan/up-jurusan' },
        {
            title: 'Buat Picket Officer',
            href: '/admin-jurusan/picket-officer/create',
        },
    ],
};
