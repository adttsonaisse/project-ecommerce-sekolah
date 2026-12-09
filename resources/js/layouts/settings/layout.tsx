import { Link, router, usePage } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import {
    Bell,
    Calculator,
    CalendarClock,
    Check,
    Clock,
    Handshake,
    LayoutDashboard,
    Lock,
    LogOut,
    ShieldCheck,
    Store,
    UserRound,
    Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import DeleteUser from '@/components/delete-user';
import { requestLogout } from '@/components/logout-dialog';
import { WorkspaceHeader, WorkspacePage } from '@/components/workspace';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { dashboard as sellerDashboard } from '@/routes/seller';
import { index as sellerConsignmentsIndex } from '@/routes/seller/consignments';
import { leave as leaveShoppingMode } from '@/routes/shopping-mode';

/** The profile form lives in the page; the header buttons drive it by id. */
export const PROFILE_FORM_ID = 'profile-form';

type SectionLink = {
    title: string;
    href: NonNullable<InertiaLinkProps['href']>;
    icon: LucideIcon;
    /** Anchors and links out of settings never show as the active section. */
    passive?: boolean;
    onClick?: (event: React.MouseEvent) => void;
};

const roleDescriptions: Record<string, string> = {
    seller: 'Profil toko, jam istirahat, pembayaran dan notifikasi toko kamu',
    admin: 'Profil dan keamanan akun Super Admin',
    admin_jurusan:
        'Profil jurusan, aturan titipan, tenggat laporan dan notifikasi',
    picket_officer: 'Profil, penugasan piket, dan preferensi kasir POS',
};

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl, isCurrentUrl } = useCurrentUrl();
    const { auth, shoppingMode } = usePage().props;
    const isSeller = auth.user?.role === 'seller';
    const isPicket = auth.user?.role === 'picket_officer';
    const isAdminJurusan = auth.user?.role === 'admin_jurusan';
    const onProfile = isCurrentUrl(edit());
    const profileUrl = toUrl(edit());

    const sections: SectionLink[] = isSeller
        ? [
              { title: 'Profil toko', href: edit(), icon: Store },
              {
                  title: 'Jam istirahat',
                  href: `${profileUrl}#jam`,
                  icon: Clock,
                  passive: true,
              },
              {
                  title: 'Pembayaran',
                  href: `${profileUrl}#pembayaran`,
                  icon: Wallet,
                  passive: true,
              },
              {
                  title: 'Aturan titip',
                  href: sellerConsignmentsIndex(),
                  icon: Handshake,
                  passive: true,
              },
              {
                  title: 'Notifikasi',
                  href: `${profileUrl}#notifikasi`,
                  icon: Bell,
                  passive: true,
              },
              { title: 'Keamanan', href: editSecurity(), icon: ShieldCheck },
          ]
        : isPicket
          ? [
                { title: 'Profil saya', href: edit(), icon: UserRound },
                {
                    title: 'Tugas & outlet',
                    href: `${profileUrl}#tugas-outlet`,
                    icon: CalendarClock,
                    passive: true,
                },
                {
                    title: 'Preferensi POS',
                    href: `${profileUrl}#preferensi-pos`,
                    icon: Calculator,
                    passive: true,
                },
                {
                    title: 'Notifikasi',
                    href: `${profileUrl}#notifikasi`,
                    icon: Bell,
                    passive: true,
                },
                {
                    title: 'Kata sandi & keamanan',
                    href: editSecurity(),
                    icon: Lock,
                },
            ]
          : isAdminJurusan
            ? [
                  { title: 'Profil jurusan', href: edit(), icon: Store },
                  {
                      title: 'Aturan titipan',
                      href: `${profileUrl}#aturan-titipan`,
                      icon: Handshake,
                      passive: true,
                  },
                  {
                      title: 'Laporan & tenggat',
                      href: `${profileUrl}#laporan-tenggat`,
                      icon: CalendarClock,
                      passive: true,
                  },
                  {
                      title: 'Akun piket',
                      href: '/admin-jurusan/picket-officer/create',
                      icon: UserRound,
                      passive: true,
                  },
                  {
                      title: 'Notifikasi',
                      href: `${profileUrl}#notifikasi`,
                      icon: Bell,
                      passive: true,
                  },
                  {
                      title: 'Keamanan',
                      href: editSecurity(),
                      icon: ShieldCheck,
                  },
              ]
            : [
                  { title: 'Profil', href: edit(), icon: UserRound },
                  {
                      title: 'Keamanan',
                      href: editSecurity(),
                      icon: ShieldCheck,
                  },
              ];

    if (isSeller && shoppingMode === 'buyer') {
        sections.unshift({
            title: 'Dashboard Seller',
            href: sellerDashboard(),
            icon: LayoutDashboard,
            passive: true,
            onClick: (event) => {
                event.preventDefault();
                router.post(leaveShoppingMode().url);
            },
        });
    }

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <WorkspaceHeader
                title="Pengaturan"
                description={
                    roleDescriptions[auth.user?.role ?? ''] ??
                    'Kelola profil dan keamanan akun SmeCart'
                }
                actions={
                    onProfile ? (
                        <>
                            <button
                                type="reset"
                                form={PROFILE_FORM_ID}
                                className="inline-flex h-11 items-center rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                Batalkan
                            </button>
                            <button
                                type="submit"
                                form={PROFILE_FORM_ID}
                                data-test="update-profile-button"
                                className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-[18px] text-[13px] font-bold text-white transition-colors hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
                            >
                                <Check className="size-4" aria-hidden />
                                Simpan perubahan
                            </button>
                        </>
                    ) : undefined
                }
            />

            <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[240px_minmax(0,1fr)]">
                <aside className="flex min-w-0 flex-col gap-1 rounded-[32px] bg-white p-4 lg:sticky lg:top-5 lg:min-h-[calc(100dvh-8.5rem)]">
                    <p className="px-1 pb-1.5 text-[11px] font-bold tracking-wider text-subtle uppercase">
                        Preferensi
                    </p>
                    <nav
                        aria-label="Menu Pengaturan"
                        className="flex gap-1 overflow-x-auto max-lg:-mx-1 max-lg:px-1 lg:flex-col"
                    >
                        {sections.map((section) => {
                            const active =
                                !section.passive &&
                                isCurrentOrParentUrl(section.href);
                            const Icon = section.icon;

                            return (
                                <Link
                                    key={section.title}
                                    href={section.href}
                                    onClick={section.onClick}
                                    aria-current={active ? 'page' : undefined}
                                    className={cn(
                                        'inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                        active
                                            ? 'bg-brand-soft font-bold text-ink'
                                            : 'font-medium text-subtle hover:bg-canvas hover:text-ink',
                                    )}
                                >
                                    <Icon
                                        className={cn(
                                            'size-4 shrink-0',
                                            active
                                                ? 'text-brand'
                                                : 'text-subtle',
                                        )}
                                        aria-hidden
                                    />
                                    {section.title}
                                </Link>
                            );
                        })}
                    </nav>
                    <div className="hidden flex-1 lg:block" />
                    <div className="hidden pt-3 lg:block">
                        {isPicket ? (
                            <button
                                type="button"
                                onClick={() =>
                                    auth.user && requestLogout(auth.user)
                                }
                                className="inline-flex h-10 w-full items-center gap-2 rounded-full bg-[#FEE2E2] px-4 text-[13px] font-bold text-[#B91C1C] transition hover:bg-[#FECACA]"
                            >
                                <LogOut className="size-4" aria-hidden="true" />
                                Keluar
                            </button>
                        ) : (
                            <DeleteUser compact />
                        )}
                    </div>
                </aside>

                <div className="min-w-0 space-y-[18px]">
                    {children}
                    <div className="lg:hidden">
                        {isPicket ? (
                            <button
                                type="button"
                                onClick={() =>
                                    auth.user && requestLogout(auth.user)
                                }
                                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FEE2E2] px-4 text-sm font-bold text-[#B91C1C] transition hover:bg-[#FECACA]"
                            >
                                <LogOut className="size-4" aria-hidden="true" />
                                Keluar
                            </button>
                        ) : (
                            <DeleteUser compact />
                        )}
                    </div>
                </div>
            </div>
        </WorkspacePage>
    );
}
