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
                    className="-ml-2 text-sm font-semibold text-[#4B5563] hover:bg-[#F3F1EC] hover:text-[#111827]"
                >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Kembali ke Akun Saya
                </Button>
            </div>

            <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 sm:p-6">
                <div className="border-b border-[#F3F1EC] pb-4">
                    <h1 className="font-heading text-xl font-bold text-[#111827]">
                        Profil Saya
                    </h1>
                    <p className="mt-1 text-sm text-[#57534E]">
                        Perbarui nama lengkap, alamat email, dan nomor WhatsApp
                        aktifmu.
                    </p>
                </div>

                <div className="mt-5 flex items-center gap-3.5 rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-3.5">
                    <Avatar className="size-12 shrink-0 rounded-full border border-[#E6E2D8] bg-white">
                        <AvatarImage src={user.avatar} alt={user.name} />
                        <AvatarFallback className="rounded-full bg-[#EDF4FC] text-sm font-bold text-[#004999]">
                            {getInitials(user.name)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#111827]">
                            {user.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#57534E]">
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
                                    className="text-sm font-semibold text-[#111827]"
                                >
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="name"
                                    className="border-[#E6E2D8]"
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
                                    className="text-sm font-semibold text-[#111827]"
                                >
                                    Email
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    className="border-[#E6E2D8]"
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
                                    className="text-sm font-semibold text-[#111827]"
                                >
                                    Nomor WhatsApp
                                </Label>
                                <Input
                                    id="phone"
                                    type="tel"
                                    className="border-[#E6E2D8]"
                                    defaultValue={user.phone ?? ''}
                                    name="phone"
                                    autoComplete="tel"
                                    placeholder="08..."
                                    aria-invalid={Boolean(errors.phone)}
                                />
                                <InputError message={errors.phone} />
                            </div>

                            <div className="border-t border-[#F3F1EC] pt-5">
                                <Button
                                    disabled={processing}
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
