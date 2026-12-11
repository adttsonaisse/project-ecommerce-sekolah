import { Form } from '@inertiajs/react';

import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { ModalField, ModalHead } from '@/components/ui/modal-kit';
import {} from '@/components/ui/label';

export default function DeleteUser({ compact = false }: { compact?: boolean }) {
    const passwordInput = useRef<HTMLInputElement>(null);

    const trigger = compact ? (
        <button
            type="button"
            data-test="delete-user-button"
            className="inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-xs font-bold text-[#B91C1C] transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:outline-none"
        >
            Hapus akun…
        </button>
    ) : (
        <Button
            variant="destructive"
            data-test="delete-user-button"
            className="min-h-11 px-5 font-semibold sm:min-h-9"
        >
            Hapus Akun
        </Button>
    );

    const dialog = (
        <Dialog>
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent variant="alert">
                <ModalHead tone="danger">
                    <DialogTitle>Hapus akun ini?</DialogTitle>
                    <DialogDescription>
                        Profil, riwayat pesanan, dan data tokomu ikut terhapus
                        dan tidak bisa dipulihkan.
                    </DialogDescription>
                </ModalHead>

                <Form
                    {...ProfileController.destroy.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    onError={() => passwordInput.current?.focus()}
                    resetOnSuccess
                    className="contents"
                >
                    {({ resetAndClearErrors, processing, errors }) => (
                        <>
                            <ModalField
                                label="Ketik password untuk konfirmasi"
                                htmlFor="delete-password"
                            >
                                <PasswordInput
                                    id="delete-password"
                                    name="password"
                                    ref={passwordInput}
                                    placeholder="Masukkan password saat ini"
                                    autoComplete="current-password"
                                    aria-label="Password untuk hapus akun"
                                />

                                <InputError message={errors.password} />
                            </ModalField>

                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button
                                        variant="outline"
                                        onClick={() => resetAndClearErrors()}
                                    >
                                        Batal
                                    </Button>
                                </DialogClose>

                                <Button
                                    variant="destructive"
                                    disabled={processing}
                                    asChild
                                >
                                    <button
                                        type="submit"
                                        data-test="confirm-delete-user-button"
                                    >
                                        {processing
                                            ? 'Menghapus...'
                                            : 'Hapus akun'}
                                    </button>
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );

    if (compact) {
        return (
            <div className="space-y-1.5 rounded-[24px] bg-[#FEE2E2] p-4">
                <p className="text-[13px] font-bold text-[#B91C1C]">
                    Hapus akun
                </p>
                <p className="text-xs leading-relaxed font-medium text-[#B91C1C]">
                    Hapus akun dan semua datanya secara permanen.
                </p>
                <div className="pt-1.5">{dialog}</div>
            </div>
        );
    }

    return (
        <Card className="overflow-hidden">
            <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-ink">
                    Hapus Akun
                </CardTitle>
                <CardDescription className="text-sm leading-5 text-subtle">
                    Hapus akun dan semua data terkait secara permanen. Tindakan
                    ini tidak bisa dibatalkan.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <Alert tone="danger" role="note" title="Peringatan">
                    Akun, pesanan, dan data terkait akan dihapus permanen. Kamu
                    harus mendaftar ulang jika ingin menggunakan aplikasi
                    kembali.
                </Alert>

                {dialog}
                <p className="text-xs leading-4 text-subtle">
                    Butuh bantuan? Hubungi admin sebelum menghapus akun.
                </p>
            </CardContent>
        </Card>
    );
}
