import { Head, Link, router } from '@inertiajs/react';
import { ClipboardList, LogOut, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { logout } from '@/routes';
import { unassigned as picketUnassigned } from '@/routes/picket';

export default function PicketUnassigned() {
    return (
        <WorkspacePage maxWidth="3xl">
            <Head title="Piket Belum Ditugaskan" />

            <WorkspaceHeader
                title="Akun Belum Ditugaskan ke UP Jurusan"
                description="Dashboard piket, POS, penerimaan barang, pesanan, dan laporan baru dapat digunakan setelah akun Anda dihubungkan ke satu UP Jurusan."
                badge={
                    <WorkspaceStatusBadge tone="warning" label="Akses Piket" />
                }
            />

            <WorkspaceSection
                title="Hubungi Admin Jurusan"
                description="Admin jurusan perlu menghubungkan akun petugas piket ini ke UP Jurusan yang dikelola. Setelah terhubung, akses terbuka otomatis."
            >
                <div className="space-y-4 text-sm leading-6 text-[#6e6e73]">
                    <div className="flex flex-wrap items-center gap-2 rounded-[8px] border-l-4 border-l-[#ff9500] bg-white px-4 py-3">
                        <ClipboardList className="size-4 shrink-0 text-[#9a5500]" />
                        <span>Status akun:</span>
                        <span className="font-semibold text-[#1d1d1f]">
                            Menunggu penugasan UP Jurusan
                        </span>
                    </div>
                    <p>
                        Jika penugasan baru saja dilakukan, muat ulang halaman
                        ini atau keluar lalu masuk kembali untuk memperbarui hak
                        akses.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1">
                        <Button
                            type="button"
                            onClick={() => router.reload()}
                            className="min-h-11 font-semibold sm:min-h-9"
                        >
                            <RefreshCw className="size-4" />
                            Muat Ulang Halaman
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="min-h-11 sm:min-h-9"
                        >
                            <Link href={logout()} method="post" as="button">
                                <LogOut className="size-4" />
                                Keluar
                            </Link>
                        </Button>
                    </div>
                </div>
            </WorkspaceSection>

            <WorkspaceSection title="Mengapa Halaman Ini Tampil?">
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-[#6e6e73]">
                    <li>
                        Akun petugas piket sudah dibuat tetapi belum terhubung
                        ke UP Jurusan tertentu.
                    </li>
                    <li>
                        Satu UP Jurusan hanya dapat memiliki satu petugas piket
                        aktif pada satu waktu.
                    </li>
                    <li>
                        Setelah ditugaskan, akun Anda otomatis diarahkan ke
                        Dashboard Piket.
                    </li>
                </ul>
            </WorkspaceSection>
        </WorkspacePage>
    );
}

PicketUnassigned.layout = {
    breadcrumbs: [{ title: 'Unassigned', href: picketUnassigned() }],
};
