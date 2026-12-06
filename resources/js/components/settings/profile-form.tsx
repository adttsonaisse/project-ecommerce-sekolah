import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, Link, usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Mail, Store } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useInitials } from '@/hooks/use-initials';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
} & SharedPageProps;

export default function ProfileForm() {
    const { auth, flash } = usePage<PageProps>().props as PageProps & {
        flash?: { success?: string; error?: string };
    };
    const user = auth.user;
    const getInitials = useInitials();

    if (!user) {
        return null;
    }

    return (
        <>
            {(flash?.success || flash?.error) && (
                <div
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
                        flash.error
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                    role="status"
                    aria-live="polite"
                >
                    {flash.error ? (
                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-700" />
                    ) : (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                    )}
                    <p className="leading-5">{flash.error ?? flash.success}</p>
                </div>
            )}

            <Card className="rounded-xl border-slate-200 bg-white">
                <CardHeader className="pb-4">
                    <CardTitle className="text-base font-semibold text-slate-900">
                        Profil
                    </CardTitle>
                    <CardDescription className="text-sm leading-5 text-slate-600">
                        Perbarui nama dan email akun. Perubahan akan langsung
                        terlihat di seluruh aplikasi.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <Avatar className="size-11 shrink-0 rounded-full border border-slate-200 bg-white">
                            <AvatarImage src={user.avatar} alt={user.name} />
                            <AvatarFallback className="rounded-full bg-[#EDF4FC] text-sm font-semibold text-[#004999]">
                                {getInitials(user.name)}
                            </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                                {user.name}
                            </p>
                            <p className="flex items-center gap-1 truncate text-xs text-slate-600">
                                <Mail className="size-3 shrink-0" />
                                {user.email}
                            </p>
                        </div>
                    </div>

                    <Form
                        {...ProfileController.update.form()}
                        options={{
                            preserveScroll: true,
                        }}
                        className="space-y-5"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="name"
                                        className="text-sm font-medium text-slate-700"
                                    >
                                        Nama lengkap
                                    </Label>
                                    <Input
                                        id="name"
                                        className="block w-full"
                                        defaultValue={user.name}
                                        name="name"
                                        required
                                        autoComplete="name"
                                        placeholder="Nama lengkap"
                                        aria-invalid={Boolean(errors.name)}
                                    />
                                    <InputError message={errors.name} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="email"
                                        className="text-sm font-medium text-slate-700"
                                    >
                                        Email
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        className="block w-full"
                                        defaultValue={user.email}
                                        name="email"
                                        required
                                        autoComplete="username"
                                        placeholder="Alamat email"
                                        aria-invalid={Boolean(errors.email)}
                                    />
                                    <p className="text-xs leading-4 text-slate-600">
                                        Email digunakan untuk login dan
                                        notifikasi penting.
                                    </p>
                                    <InputError message={errors.email} />
                                </div>

                                <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
                                    <Button
                                        disabled={processing}
                                        data-test="update-profile-button"
                                        className="min-h-11 px-5 font-semibold sm:min-h-9"
                                    >
                                        {processing && (
                                            <Spinner className="size-4" />
                                        )}
                                        {processing
                                            ? 'Menyimpan...'
                                            : 'Simpan Perubahan'}
                                    </Button>
                                    <span className="text-xs text-slate-600">
                                        Tekan simpan untuk menerapkan perubahan.
                                    </span>
                                </div>
                            </>
                        )}
                    </Form>
                </CardContent>
            </Card>

            {user.role === 'buyer' && (
                <Card className="rounded-xl border-slate-200 bg-white">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                            <Store className="size-4 text-emerald-700" />
                            Akun Seller
                        </CardTitle>
                        <CardDescription className="text-sm leading-5 text-slate-600">
                            Ajukan akun seller jika ingin mulai menjual produk di
                            EduCart.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                    <h3 className="text-sm font-semibold text-slate-900">
                                        Ajukan Jadi Seller
                                    </h3>
                                    <p className="mt-1 text-sm leading-5 text-slate-600">
                                        Admin akan meninjau data toko sebelum
                                        akun Anda berubah menjadi seller.
                                    </p>
                                </div>
                                <Button
                                    asChild
                                    className="min-h-11 w-full shrink-0 px-5 font-semibold sm:min-h-9 sm:w-auto"
                                >
                                    <Link href="/seller-application">
                                        Buka Pengajuan
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <DeleteUser />
        </>
    );
}
