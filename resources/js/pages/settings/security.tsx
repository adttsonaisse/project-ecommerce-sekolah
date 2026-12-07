import { Form, Head } from '@inertiajs/react';
import { useRef } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import InputError from '@/components/input-error';
import type { Props as ManageTwoFactorProps } from '@/components/manage-two-factor';
import ManageTwoFactor from '@/components/manage-two-factor';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { edit } from '@/routes/security';

type Props = {
    passwordRules: string;
} & ManageTwoFactorProps;

export default function Security(props: Props) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    return (
        <>
            <Head title="Pengaturan keamanan" />

            <h1 className="sr-only">Pengaturan keamanan</h1>

            <Card>
                <CardHeader className="pb-4">
                    <CardTitle className="text-base font-semibold text-[#1d1d1f]">
                        Ubah Password
                    </CardTitle>
                    <CardDescription className="text-sm leading-5 text-[#6e6e73]">
                        Gunakan password yang kuat untuk menjaga akun tetap aman
                        dan jangan bagikan ke siapa pun.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Form
                        {...SecurityController.update.form()}
                        options={{
                            preserveScroll: true,
                        }}
                        resetOnError={[
                            'password',
                            'password_confirmation',
                            'current_password',
                        ]}
                        resetOnSuccess
                        onError={(errors) => {
                            if (errors.password) {
                                passwordInput.current?.focus();
                            }

                            if (errors.current_password) {
                                currentPasswordInput.current?.focus();
                            }
                        }}
                        className="space-y-5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="current_password"
                                        className="text-sm font-medium text-[#1d1d1f]"
                                    >
                                        Password saat ini
                                    </Label>

                                    <PasswordInput
                                        id="current_password"
                                        ref={currentPasswordInput}
                                        name="current_password"
                                        className="block w-full"
                                        autoComplete="current-password"
                                        placeholder="Masukkan password saat ini"
                                    />

                                    <InputError
                                        message={errors.current_password}
                                    />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="password"
                                        className="text-sm font-medium text-[#1d1d1f]"
                                    >
                                        Password baru
                                    </Label>

                                    <PasswordInput
                                        id="password"
                                        ref={passwordInput}
                                        name="password"
                                        className="block w-full"
                                        autoComplete="new-password"
                                        placeholder="Buat password baru"
                                        passwordrules={props.passwordRules}
                                    />

                                    <p className="text-xs leading-4 text-[#6e6e73]">
                                        Minimal 8 karakter dengan kombinasi
                                        huruf besar, huruf kecil, angka, dan
                                        simbol.
                                    </p>
                                    <InputError message={errors.password} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="password_confirmation"
                                        className="text-sm font-medium text-[#1d1d1f]"
                                    >
                                        Konfirmasi password baru
                                    </Label>

                                    <PasswordInput
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        className="block w-full"
                                        autoComplete="new-password"
                                        placeholder="Ulangi password baru"
                                        passwordrules={props.passwordRules}
                                    />

                                    <InputError
                                        message={errors.password_confirmation}
                                    />
                                </div>

                                <div className="flex flex-wrap items-center gap-3 border-t border-[#d2d2d7]/60 pt-5">
                                    <Button
                                        disabled={processing}
                                        data-test="update-password-button"
                                        className="min-h-11 px-5 font-semibold sm:min-h-9"
                                    >
                                        {processing && (
                                            <Spinner className="size-4" />
                                        )}
                                        {processing
                                            ? 'Menyimpan...'
                                            : 'Simpan Password'}
                                    </Button>
                                    <span className="text-xs text-[#6e6e73]">
                                        Password akan langsung berlaku untuk
                                        login berikutnya.
                                    </span>
                                </div>
                            </>
                        )}
                    </Form>
                </CardContent>
            </Card>

            <ManageTwoFactor
                canManageTwoFactor={props.canManageTwoFactor}
                requiresConfirmation={props.requiresConfirmation}
                twoFactorEnabled={props.twoFactorEnabled}
            />
        </>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Pengaturan keamanan',
            href: edit(),
        },
    ],
};
