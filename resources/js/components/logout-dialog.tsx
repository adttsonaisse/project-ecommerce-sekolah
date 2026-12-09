import { router } from '@inertiajs/react';
import { Info, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import type { User } from '@/types';

const EVENT = 'smecart:logout-request';

const ROLE_LABEL: Record<User['role'], string> = {
    admin: 'Super Admin',
    admin_jurusan: 'Admin Jurusan',
    buyer: 'Pembeli',
    seller: 'Penjual',
    picket_officer: 'Petugas Piket',
};

type LogoutRequest = { name: string; role: User['role'] };

/** Opens the shared "Keluar dari SmeCart?" confirmation (works from inside dropdowns that unmount). */
export function requestLogout(user: Pick<User, 'name' | 'role'>) {
    window.dispatchEvent(
        new CustomEvent<LogoutRequest>(EVENT, {
            detail: { name: user.name, role: user.role },
        }),
    );
}

/** Mounted once at the app root; renders the confirmation when requestLogout() fires. */
export function LogoutDialogHost() {
    const [request, setRequest] = useState<LogoutRequest | null>(null);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        let frame = 0;
        const listener = (event: Event) => {
            const detail = (event as CustomEvent<LogoutRequest>).detail;
            const startedAt = performance.now();
            // Opened from a dropdown: wait until the menu has finished closing,
            // otherwise its focus restore steals focus from the dialog.
            const openWhenMenuGone = () => {
                const menuOpen = document.querySelector(
                    '[data-slot="dropdown-menu-content"]',
                );

                if (menuOpen && performance.now() - startedAt < 600) {
                    frame = requestAnimationFrame(openWhenMenuGone);

                    return;
                }

                setRequest(detail);
            };

            cancelAnimationFrame(frame);
            openWhenMenuGone();
        };

        window.addEventListener(EVENT, listener);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener(EVENT, listener);
        };
    }, []);

    const confirm = () => {
        router.flushAll();
        setProcessing(true);
        router.post(
            logout().url,
            {},
            {
                onFinish: () => {
                    setProcessing(false);
                    setRequest(null);
                },
            },
        );
    };

    const isPicket = request?.role === 'picket_officer';

    return (
        <Dialog
            open={request !== null}
            onOpenChange={(open) => !open && !processing && setRequest(null)}
        >
            <DialogContent
                className="sm:max-w-[440px]"
                showCloseButton={!processing}
            >
                {request && (
                    <>
                        <ModalHead icon={LogOut} tone="danger">
                            <DialogTitle>
                                {isPicket ? 'Keluar?' : 'Keluar dari SmeCart?'}
                            </DialogTitle>
                            <DialogDescription>
                                {request.name} · {ROLE_LABEL[request.role]}
                            </DialogDescription>
                        </ModalHead>
                        <ModalNotice icon={Info}>
                            {isPicket
                                ? 'Kirim laporan harian dulu sebelum keluar supaya penjualan hari ini tercatat ke admin jurusan.'
                                : 'Keranjang dan pesananmu tetap tersimpan. Kamu perlu masuk lagi untuk melanjutkan.'}
                        </ModalNotice>
                        <DialogFooter>
                            {isPicket ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={processing}
                                    onClick={() => {
                                        setRequest(null);
                                        router.visit('/picket/reports');
                                    }}
                                >
                                    Kirim laporan dulu
                                </Button>
                            ) : (
                                <DialogClose asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        Batal
                                    </Button>
                                </DialogClose>
                            )}
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={processing}
                                onClick={confirm}
                                data-test="confirm-logout-button"
                            >
                                {processing ? (
                                    <Spinner className="size-4" />
                                ) : (
                                    <LogOut className="size-4" aria-hidden />
                                )}
                                Keluar
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
