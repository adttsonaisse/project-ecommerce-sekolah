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

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);

    return (
        <Card className="overflow-hidden rounded-xl border-slate-200 bg-white">
            <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-slate-900">
                    Hapus Akun
                </CardTitle>
                <CardDescription className="text-sm leading-5 text-slate-600">
                    Hapus akun dan semua data terkait secara permanen. Tindakan
                    ini tidak bisa dibatalkan.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-700" />
                    <div className="space-y-1">
                        <p className="text-sm font-semibold text-rose-900">
                            Peringatan
                        </p>
                        <p className="text-sm leading-5 text-rose-800">
                            Akun, pesanan, dan data terkait akan dihapus
                            permanen. Anda harus mendaftar ulang jika ingin
                            menggunakan aplikasi kembali.
                        </p>
                    </div>
                </div>

                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="destructive"
                            data-test="delete-user-button"
                            className="min-h-11 px-5 font-semibold sm:min-h-9"
                        >
                            Hapus Akun
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white sm:max-w-md">
                        <DialogTitle>Hapus akun ini?</DialogTitle>
                        <DialogDescription className="text-sm leading-6 text-slate-600">
                            Tindakan ini akan menghapus akun secara permanen dan
                            tidak dapat dibatalkan. Masukkan password untuk
                            melanjutkan.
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
                                            className="text-sm font-medium text-slate-700"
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
                                        <p className="text-xs text-slate-600">
                                            Masukkan password Anda untuk
                                            mengonfirmasi penghapusan akun.
                                        </p>
                                    </div>

                                    <DialogFooter className="gap-2 sm:gap-3">
                                        <DialogClose asChild>
                                            <Button
                                                variant="outline"
                                                className="min-h-11 sm:min-h-9"
                                                onClick={() =>
                                                    resetAndClearErrors()
                                                }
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
                <p className="text-xs leading-4 text-slate-600">
                    Butuh bantuan? Hubungi admin sebelum menghapus akun.
                </p>
            </CardContent>
        </Card>
    );
}
