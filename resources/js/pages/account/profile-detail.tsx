import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Mail } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useInitials } from '@/hooks/use-initials';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
} & SharedPageProps;

export default function ProfileDetail() {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;
    const getInitials = useInitials();

    if (!user) {
        return null;
    }

    return (
        <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
            <div>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={() => router.get('/settings/profile')}
                    className="-ml-2 text-sm font-medium text-[#0066cc] hover:bg-[#f5f5f7] hover:text-[#0071e3]"
                >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Kembali ke Akun Saya
                </Button>
            </div>

            <section className="rounded-[12px] border-0 bg-[#f5f5f7] p-5 sm:p-6">
                <div className="border-b border-[#d2d2d7]/60 pb-4">
                    <h1 className="font-heading text-xl font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                        Profil Saya
                    </h1>
                    <p className="mt-1 text-sm text-[#6e6e73]">
                        Perbarui nama lengkap, alamat email, dan nomor WhatsApp
                        aktifmu.
                    </p>
                </div>

                <div className="mt-5 flex items-center gap-3.5 rounded-[8px] bg-white p-3.5">
                    <Avatar className="size-12 shrink-0 rounded-full border border-[#d2d2d7]/60 bg-white">
                        <AvatarImage src={user.avatar} alt={user.name} />
                        <AvatarFallback className="rounded-full bg-[#0071e3]/10 text-sm font-semibold text-[#0071e3]">
                            {getInitials(user.name)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                            {user.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#6e6e73]">
                            <Mail
                                className="size-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span className="truncate">{user.email}</span>
                        </p>
                    </div>
                </div>

                <Form
                    {...ProfileController.update.form()}
                    options={{ preserveScroll: true }}
                    className="mt-6 space-y-5"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="name"
                                    className="text-sm font-medium text-[#1d1d1f]"
                                >
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="name"
                                    defaultValue={user.name}
                                    name="name"
                                    required
                                    autoComplete="name"
                                    placeholder="Nama lengkap"
                                    aria-invalid={Boolean(errors.name)}
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="email"
                                    className="text-sm font-medium text-[#1d1d1f]"
                                >
                                    Email
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    defaultValue={user.email}
                                    name="email"
                                    required
                                    autoComplete="username"
                                    placeholder="Alamat email"
                                    aria-invalid={Boolean(errors.email)}
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="phone"
                                    className="text-sm font-medium text-[#1d1d1f]"
                                >
                                    Nomor WhatsApp
                                </Label>
                                <Input
                                    id="phone"
                                    type="tel"
                                    defaultValue={user.phone ?? ''}
                                    name="phone"
                                    autoComplete="tel"
                                    placeholder="08..."
                                    aria-invalid={Boolean(errors.phone)}
                                />
                                <InputError message={errors.phone} />
                            </div>

                            <div className="border-t border-[#d2d2d7]/60 pt-5">
                                <Button
                                    disabled={processing}
                                    className="rounded-[980px]"
                                    data-test="update-profile-button"
                                >
                                    {processing && (
                                        <Spinner className="size-4" />
                                    )}
                                    {processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Perubahan'}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <DeleteUser />
        </div>
    );
}
