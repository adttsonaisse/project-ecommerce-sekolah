import { Link, router, usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Settings,
    ShieldCheck,
    UserRound,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { cn, toUrl } from '@/lib/utils';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { dashboard as sellerDashboard } from '@/routes/seller';
import { leave as leaveShoppingMode } from '@/routes/shopping-mode';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profil',
        href: edit(),
        icon: UserRound,
    },
    {
        title: 'Keamanan',
        href: editSecurity(),
        icon: ShieldCheck,
    },
];

const roleLabels: Record<string, string> = {
    admin: 'Super Admin',
    admin_jurusan: 'Admin Jurusan',
    seller: 'Seller',
    buyer: 'Buyer',
    picket_officer: 'Petugas Piket',
};

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { auth } = usePage().props;
    const getInitials = useInitials();
    const roleLabel = auth.user?.role
        ? (roleLabels[auth.user.role] ?? auth.user.role)
        : null;

    const navItems: NavItem[] =
        auth.user?.role === 'seller'
            ? [
                  {
                      title: 'Dashboard Seller',
                      href: sellerDashboard(),
                      icon: LayoutDashboard,
                  },
                  ...sidebarNavItems,
              ]
            : sidebarNavItems;

    return (
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <Heading
                    title="Pengaturan"
                    description="Kelola profil dan keamanan akun EduCart"
                />
                {auth.user && (
                    <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 sm:flex">
                        <Settings className="size-3.5 text-slate-600" />
                        <span className="text-xs font-medium text-slate-600">
                            {roleLabel ?? 'Akun'}
                        </span>
                        <span
                            className="size-1 rounded-full bg-slate-300"
                            aria-hidden
                        />
                        <span className="max-w-36 truncate text-xs font-semibold text-slate-900">
                            {auth.user.name}
                        </span>
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-6 lg:flex-row lg:space-x-10">
                <aside className="w-full max-w-xl lg:w-52 lg:shrink-0">
                    <div className="space-y-4 lg:sticky lg:top-20">
                        {auth.user && (
                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                                <Avatar className="size-10 shrink-0 rounded-full border border-slate-200">
                                    <AvatarImage
                                        src={auth.user.avatar}
                                        alt={auth.user.name}
                                    />
                                    <AvatarFallback className="rounded-full bg-[#EDF4FC] text-sm font-semibold text-[#004999]">
                                        {getInitials(auth.user.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm leading-tight font-semibold text-slate-900">
                                        {auth.user.name}
                                    </p>
                                    <p className="mt-0.5 truncate text-xs text-slate-600">
                                        {auth.user.email}
                                    </p>
                                    {roleLabel && (
                                        <Badge
                                            variant="secondary"
                                            className="mt-1.5 h-5 px-1.5 text-[11px] font-medium text-slate-700"
                                        >
                                            {roleLabel}
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        )}

                        <nav
                            className="flex flex-col space-y-1"
                            aria-label="Menu Pengaturan"
                        >
                            {navItems.map((item, index) => {
                                const isActive = isCurrentOrParentUrl(
                                    item.href,
                                );
                                const Icon = item.icon;
                                const exitsShoppingMode =
                                    auth.user?.role === 'seller' &&
                                    toUrl(item.href) ===
                                        toUrl(sellerDashboard());

                                return (
                                    <Button
                                        key={`${toUrl(item.href)}-${index}`}
                                        size="sm"
                                        variant="ghost"
                                        asChild
                                        className={cn(
                                            'min-h-11 w-full justify-start gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors',
                                            isActive
                                                ? 'bg-[#EDF4FC] font-semibold text-[#004999] hover:bg-[#EDF4FC] hover:text-[#004999]'
                                                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                                        )}
                                    >
                                        <Link
                                            href={item.href}
                                            aria-current={
                                                isActive ? 'page' : undefined
                                            }
                                            onClick={
                                                exitsShoppingMode
                                                    ? (event) => {
                                                          event.preventDefault();
                                                          router.post(
                                                              leaveShoppingMode()
                                                                  .url,
                                                          );
                                                      }
                                                    : undefined
                                            }
                                        >
                                            {Icon && (
                                                <Icon className="size-4 shrink-0" />
                                            )}
                                            {item.title}
                                        </Link>
                                    </Button>
                                );
                            })}
                        </nav>
                    </div>
                </aside>

                <Separator className="lg:hidden" />

                <div className="flex-1 md:max-w-2xl">
                    <section className="max-w-xl space-y-6">{children}</section>
                </div>
            </div>
        </div>
    );
}
