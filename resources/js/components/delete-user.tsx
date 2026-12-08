import { Form } from '@inertiajs/react';
import { TriangleAlert } from 'lucide-react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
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
import { Label } from '@/components/ui/label';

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
            <DialogContent className="bg-canvas sm:max-w-md">
                <DialogTitle>Hapus akun ini?</DialogTitle>
                <DialogDescription className="text-sm leading-6 text-subtle">
                    Tindakan ini akan menghapus akun secara permanen dan tidak
                    dapat dibatalkan. Masukkan password untuk melanjutkan.
                </DialogDescription>

                <Form
                    {...ProfileController.destroy.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    onError={() => passwordInput.current?.focus()}
                    resetOnSuccess
                    className="space-y-5 pt-2"
                >
                    {({ resetAndClearErrors, processing, errors }) => (
                        <>
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="delete-password"
                                    className="text-sm font-medium text-ink"
                                >
                                    Konfirmasi password
                                </Label>

                                <PasswordInput
                                    id="delete-password"
                                    name="password"
                                    ref={passwordInput}
                                    placeholder="Masukkan password saat ini"
                                    autoComplete="current-password"
                                    aria-label="Password untuk hapus akun"
                                />

                                <InputError message={errors.password} />
                                <p className="text-xs text-subtle">
                                    Masukkan password Anda untuk mengonfirmasi
                                    penghapusan akun.
                                </p>
                            </div>

                            <DialogFooter className="gap-2 sm:gap-3">
                                <DialogClose asChild>
                                    <Button
                                        variant="outline"
                                        className="min-h-11 sm:min-h-9"
                                        onClick={() => resetAndClearErrors()}
                                    >
                                        Batal
                                    </Button>
                                </DialogClose>

                                <Button
                                    variant="destructive"
                                    disabled={processing}
                                    className="min-h-11 px-5 font-semibold sm:min-h-9"
                                    asChild
                                >
                                    <button
                                        type="submit"
                                        data-test="confirm-delete-user-button"
                                    >
                                        {processing
                                            ? 'Menghapus...'
                                            : 'Ya, Hapus Akun'}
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
                <div className="flex gap-3 rounded-[16px] bg-[#FEE2E2] p-4">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#B91C1C]" />
                    <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#B91C1C]">
                            Peringatan
                        </p>
                        <p className="text-sm leading-5 text-subtle">
                            Akun, pesanan, dan data terkait akan dihapus
                            permanen. Anda harus mendaftar ulang jika ingin
                            menggunakan aplikasi kembali.
                        </p>
                    </div>
                </div>

                {dialog}
                <p className="text-xs leading-4 text-subtle">
                    Butuh bantuan? Hubungi admin sebelum menghapus akun.
                </p>
            </CardContent>
        </Card>
    );
}
