import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Camera, Mail } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { ChangePhotoDialog } from '@/components/change-photo-dialog';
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
        <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pt-2 pb-10 sm:px-6 lg:pt-4">
            <div>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={() => router.get('/settings/profile')}
                    className="-ml-2 text-sm font-medium text-brand-strong hover:bg-white hover:text-brand"
                >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Kembali ke Akun Saya
                </Button>
            </div>

            <section className="rounded-[28px] bg-white p-5 sm:p-6">
                <div className="border-b border-line/60 pb-4">
                    <h1 className="text-xl font-extrabold text-ink">
                        Profil Saya
                    </h1>
                    <p className="mt-1 text-sm text-subtle">
                        Perbarui nama lengkap, alamat email, dan nomor WhatsApp
                        aktifmu.
                    </p>
                </div>

                <div className="mt-5 flex items-center gap-3.5 rounded-[20px] bg-canvas p-3.5">
                    <Avatar className="size-12 shrink-0 rounded-full bg-white">
                        <AvatarImage src={user.avatar} alt={user.name} />
                        <AvatarFallback className="rounded-full bg-[#FDE68A] text-sm font-extrabold text-[#92400E]">
                            {getInitials(user.name)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-ink">
                            {user.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-subtle">
                            <Mail
                                className="size-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span className="truncate">{user.email}</span>
                        </p>
                    </div>
                    <ChangePhotoDialog
                        name={user.name}
                        current={user.avatar}
                        subtitle="Dilihat penjual saat kamu pesan dan chat"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 shrink-0 bg-white text-[13px]"
                        >
                            <Camera className="size-4" aria-hidden="true" />
                            Ganti foto
                        </Button>
                    </ChangePhotoDialog>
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
                                    className="text-sm font-medium text-ink"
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
                                    className="text-sm font-medium text-ink"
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
                                    className="text-sm font-medium text-ink"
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

                            <div className="border-t border-line/60 pt-5">
                                <Button
                                    disabled={processing}
                                    className="rounded-full"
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
