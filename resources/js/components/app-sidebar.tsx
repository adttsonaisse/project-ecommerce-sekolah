import { Link, usePage } from '@inertiajs/react';
import {
    Activity,
    ChartColumn,
    ChevronsUpDown,
    ClipboardCheck,
    ClipboardList,
    Handshake,
    History,
    LayoutDashboard,
    MessageCircle,
    MessageSquareHeart,
    MessageSquareWarning,
    Package,
    Receipt,
    Settings,
    ShieldAlert,
    ShoppingCart,
    Store,
    Tags,
    UserRound,
    Users,
    Warehouse,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import AppLogo from '@/components/app-logo';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useChatUnreadCount } from '@/hooks/use-chat-unread';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn, toUrl } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as adminProductModerationIndex } from '@/routes/admin/products/moderation';
import { index as adminReviewsIndex } from '@/routes/admin/reviews';
import { edit as adminDeliveryFeeEdit } from '@/routes/admin/settings/delivery-fee';
import { index as cartIndex } from '@/routes/cart';
import { index as catalogIndex } from '@/routes/catalog';
import { index as chatsIndex } from '@/routes/chats';
import { index as ordersIndex } from '@/routes/orders';
import { edit } from '@/routes/profile';
import { dashboard as sellerDashboard } from '@/routes/seller';
import { index as sellerInventoryIndex } from '@/routes/seller/inventory';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import { index as sellerProductsIndex } from '@/routes/seller/products';
import { index as sellerReportsIndex } from '@/routes/seller/reports';
import type { NavItem } from '@/types';

const darkTooltip = {
    className:
        'bg-ink text-canvas border-0 shadow-[3px_5px_30px_rgba(0,0,0,0.35)] [&>svg]:bg-ink [&>svg]:fill-ink',
};

const profileMenuClassName =
    'w-60 rounded-[18px] border border-line bg-white text-ink shadow-[0_16px_40px_rgba(15,23,42,0.18)] [&_[data-slot=dropdown-menu-item]]:text-ink [&_[data-slot=dropdown-menu-item]]:focus:bg-canvas [&_[data-slot=dropdown-menu-item]]:focus:text-brand [&_[data-slot=dropdown-menu-label]]:text-subtle [&_[data-slot=dropdown-menu-separator]]:bg-line/60';

const roleSubtitleMap: Record<string, string> = {
    admin: 'Super Admin',
    admin_jurusan: 'Admin Jurusan',
    picket_officer: 'Petugas piket · bertugas',
    seller: 'Pemilik toko',
};

export function AppSidebar() {
    const {
        adminJurusanHeader,
        auth,
        buyerHeader,
        picketOfficerHeader,
        sellerHeader,
    } = usePage().props;
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { state } = useSidebar();
    const isMobile = useIsMobile();
    const getInitials = useInitials();
    const chatUnreadCount = useChatUnreadCount();
    const role = auth.user?.role;

    const dashboardHref =
        role === 'seller'
            ? sellerDashboard()
            : role === 'admin'
              ? dashboard()
              : role === 'admin_jurusan'
                ? '/admin-jurusan/dashboard'
                : role === 'picket_officer'
                  ? '/picket/dashboard'
                  : catalogIndex();

    const mainNavItems = getMainNavItems(role, dashboardHref);
    const activeHref = mainNavItems
        .filter((item) => isCurrentOrParentUrl(item.href))
        .map((item) => toUrl(item.href))
        .sort((a, b) => b.length - a.length)[0];

    const groupedItems = mainNavItems.reduce<
        Array<{ label: string; items: NavItem[] }>
    >((acc, item) => {
        const label = item.group ?? 'Navigasi';
        const existing = acc.find((group) => group.label === label);

        if (existing) {
            existing.items.push(item);
        } else {
            acc.push({ label, items: [item] });
        }

        return acc;
    }, []);

    const roleSubtitle =
        role === 'admin_jurusan' && adminJurusanHeader?.upJurusanName
            ? `Admin Jurusan · ${adminJurusanHeader.upJurusanName}`
            : role
              ? (roleSubtitleMap[role] ?? 'Portal Sekolah')
              : 'Portal Sekolah';
    const settingsActive = isCurrentOrParentUrl(edit());

    const badgeFor = (item: NavItem): number => {
        if (role === 'admin_jurusan') {
            if (item.title === 'Titip Barang') {
                return Number(
                    adminJurusanHeader?.pendingConsignmentsCount ?? 0,
                );
            }

            return 0;
        }

        if (role === 'picket_officer') {
            if (item.title === 'Terima Barang') {
                return Number(picketOfficerHeader?.pendingReceivingCount ?? 0);
            }

            return 0;
        }

        if (role !== 'buyer' && role !== 'seller') {
            return 0;
        }

        if (role === 'seller' && item.title === 'Pesanan') {
            return Number(sellerHeader?.pendingOrdersCount ?? 0);
        }

        if (item.title === 'Keranjang') {
            return Number(buyerHeader?.cartItemsCount ?? 0);
        }

        if (item.title === 'Chat' || item.title === 'Chat Pembeli') {
            return chatUnreadCount;
        }

        return 0;
    };

    return (
        <Sidebar
            collapsible="icon"
            variant="floating"
            className="text-white md:p-5 md:pr-0 md:group-data-[collapsible=icon]:p-2 md:group-data-[collapsible=icon]:pr-0 [&>[data-sidebar=sidebar]]:rounded-[36px] [&>[data-sidebar=sidebar]]:shadow-none [&>[data-sidebar=sidebar]]:ring-0 md:group-data-[collapsible=icon]:[&>[data-sidebar=sidebar]]:rounded-[28px]"
            style={
                {
                    '--sidebar': '#0F172A',
                    '--sidebar-foreground': '#FFFFFF',
                    '--sidebar-accent': 'rgba(255,255,255,0.08)',
                    '--sidebar-accent-foreground': '#FFFFFF',
                    '--sidebar-border': '#1E293B',
                    '--sidebar-primary': '#4F46E5',
                    '--sidebar-primary-foreground': '#ffffff',
                    '--sidebar-ring': '#4F46E5',
                } as CSSProperties
            }
        >
            <SidebarHeader className="px-4 pt-7 pb-6 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:pt-4 group-data-[collapsible=icon]:pb-4">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="h-auto rounded-full px-2.5 py-1 group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:bg-white/8"
                        >
                            <Link href={dashboardHref} prefetch>
                                <AppLogo variant="dark" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="gap-1.5 px-4 group-data-[collapsible=icon]:px-2">
                {groupedItems.map((group) => (
                    <SidebarGroup
                        key={group.label}
                        aria-label={group.label}
                        className="p-0"
                    >
                        <SidebarGroupContent>
                            <SidebarMenu className="gap-1.5">
                                {group.items.map((item) => {
                                    const href = toUrl(item.href);
                                    const isActive = href === activeHref;
                                    const badge = badgeFor(item);

                                    return (
                                        <SidebarMenuItem key={item.title}>
                                            <SidebarMenuButton
                                                asChild
                                                isActive={isActive}
                                                tooltip={{
                                                    children: item.title,
                                                    ...darkTooltip,
                                                }}
                                                className={navButtonClass}
                                            >
                                                <Link
                                                    href={item.href}
                                                    prefetch
                                                    aria-label={item.title}
                                                    aria-current={
                                                        isActive
                                                            ? 'page'
                                                            : undefined
                                                    }
                                                >
                                                    {item.icon && (
                                                        <item.icon
                                                            className="size-[18px] shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">
                                                        {item.title}
                                                    </span>
                                                    {badge > 0 && (
                                                        <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white tabular-nums group-data-[collapsible=icon]:hidden">
                                                            {badge > 99
                                                                ? '99+'
                                                                : badge}
                                                        </span>
                                                    )}
                                                </Link>
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    );
                                })}
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                ))}

                {auth.user && (
                    <SidebarGroup className="p-0">
                        <SidebarGroupContent>
                            <SidebarMenu>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        asChild
                                        isActive={settingsActive}
                                        tooltip={{
                                            children: 'Pengaturan',
                                            ...darkTooltip,
                                        }}
                                        className={navButtonClass}
                                    >
                                        <Link
                                            href={edit()}
                                            prefetch
                                            aria-label="Pengaturan"
                                            aria-current={
                                                settingsActive
                                                    ? 'page'
                                                    : undefined
                                            }
                                        >
                                            <Settings
                                                className="size-[18px] shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="group-data-[collapsible=icon]:hidden">
                                                Pengaturan
                                            </span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                )}
            </SidebarContent>

            {auth.user && (
                <SidebarFooter className="p-4 pt-2 pb-6 group-data-[collapsible=icon]:p-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label="Menu profil"
                                className="flex w-full items-center gap-3 rounded-[28px] bg-[#1E293B] px-3.5 py-3 text-left transition-colors group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:rounded-full group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 hover:bg-[#334155]/80 group-data-[collapsible=icon]:hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Avatar className="size-10 shrink-0 rounded-full">
                                    <AvatarImage
                                        src={auth.user.avatar}
                                        alt={auth.user.name}
                                    />
                                    <AvatarFallback className="rounded-full bg-[#E0E7FF] text-sm font-extrabold text-[#4F46E5]">
                                        {getInitials(auth.user.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5 group-data-[collapsible=icon]:hidden">
                                    <span className="truncate text-[13px] leading-tight font-bold text-white">
                                        {auth.user.name}
                                    </span>
                                    <span className="truncate text-xs leading-tight font-medium text-[#94A3B8]">
                                        {roleSubtitle}
                                    </span>
                                </div>
                                <ChevronsUpDown
                                    className="size-4 shrink-0 text-[#94A3B8] group-data-[collapsible=icon]:hidden"
                                    aria-hidden="true"
                                />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            className={profileMenuClassName}
                            side={
                                isMobile
                                    ? 'top'
                                    : state === 'collapsed'
                                      ? 'right'
                                      : 'top'
                            }
                            align={state === 'collapsed' ? 'end' : 'start'}
                            sideOffset={8}
                        >
                            <UserMenuContent user={auth.user} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                </SidebarFooter>
            )}
        </Sidebar>
    );
}

const navButtonClass = cn(
    'h-11 gap-3 rounded-full px-4 text-sm font-medium text-[#CBD5E1] transition-colors duration-150 [&>svg]:text-[#94A3B8]',
    'hover:bg-white/8 hover:text-white',
    'group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!',
    'data-active:bg-white data-active:font-bold data-active:text-ink data-active:hover:bg-white data-active:hover:text-ink data-active:[&>svg]:text-ink',
);

function getMainNavItems(
    role: string | undefined,
    dashboardHref: NavItem['href'],
): NavItem[] {
    if (role === 'seller') {
        return [
            {
                group: 'Ringkasan',
                title: 'Dashboard',
                href: dashboardHref,
                icon: LayoutDashboard,
            },
            {
                group: 'Operasional Toko',
                title: 'Produk',
                href: sellerProductsIndex(),
                icon: Package,
            },
            {
                group: 'Operasional Toko',
                title: 'Pesanan',
                href: sellerOrdersIndex(),
                icon: Receipt,
            },
            {
                group: 'Operasional Toko',
                title: 'Inventori',
                href: sellerInventoryIndex(),
                icon: Warehouse,
            },
            {
                group: 'Operasional Toko',
                title: 'Chat Pembeli',
                href: chatsIndex(),
                icon: MessageCircle,
            },
            {
                group: 'Konsinyasi',
                title: 'Titip Barang',
                href: '/seller/consignments',
                icon: Handshake,
            },
            {
                group: 'Pelaporan',
                title: 'Laporan',
                href: sellerReportsIndex(),
                icon: ChartColumn,
            },
        ];
    }

    if (role === 'admin_jurusan') {
        return [
            {
                group: 'Ringkasan',
                title: 'Dashboard',
                href: dashboardHref,
                icon: LayoutDashboard,
            },
            {
                group: 'Unit Produksi',
                title: 'UP Jurusan',
                href: '/admin-jurusan/up-jurusan',
                icon: Store,
            },
            {
                group: 'Unit Produksi',
                title: 'Titip Barang',
                href: '/admin-jurusan/consignments',
                icon: Handshake,
            },
            {
                group: 'Pelaporan & Tim',
                title: 'Petugas Piket',
                href: '/admin-jurusan/picket-officer/create',
                icon: UserRound,
            },
            {
                group: 'Pelaporan & Tim',
                title: 'Laporan',
                href: '/admin-jurusan/reports',
                icon: ChartColumn,
            },
            {
                group: 'Pelaporan & Tim',
                title: 'Log Aktivitas',
                href: '/admin-jurusan/activity-log',
                icon: History,
            },
            {
                group: 'Pelaporan & Tim',
                title: 'Aktivitas Siswa',
                href: '/admin-jurusan/student-activity',
                icon: Activity,
            },
        ];
    }

    if (role === 'picket_officer') {
        return [
            {
                group: 'Ringkasan',
                title: 'Dashboard',
                href: '/picket/dashboard',
                icon: LayoutDashboard,
            },
            {
                group: 'Operasional Piket',
                title: 'Kasir POS',
                href: '/picket/pos',
                icon: ShoppingCart,
            },
            {
                group: 'Operasional Piket',
                title: 'Terima Barang',
                href: '/picket/receiving',
                icon: ClipboardCheck,
            },
            {
                group: 'Operasional Piket',
                title: 'Pesanan',
                href: '/picket/orders',
                icon: Receipt,
            },
            {
                group: 'Pelaporan',
                title: 'Laporan',
                href: '/picket/reports',
                icon: ChartColumn,
            },
        ];
    }

    if (role === 'admin') {
        return [
            {
                group: 'Ringkasan',
                title: 'Dashboard',
                href: dashboardHref,
                icon: LayoutDashboard,
            },
            {
                group: 'Moderasi',
                title: 'Moderasi Produk',
                href: adminProductModerationIndex(),
                icon: ClipboardCheck,
            },
            {
                group: 'Moderasi',
                title: 'Moderasi Ulasan',
                href: adminReviewsIndex(),
                icon: MessageSquareWarning,
            },
            {
                group: 'Moderasi',
                title: 'Pengajuan Seller',
                href: '/admin/seller-applications',
                icon: Store,
            },
            {
                group: 'Katalog & Transaksi',
                title: 'Produk',
                href: '/admin/products',
                icon: Package,
            },
            {
                group: 'Katalog & Transaksi',
                title: 'Kategori',
                href: '/admin/categories',
                icon: Tags,
            },
            {
                group: 'Katalog & Transaksi',
                title: 'Pesanan',
                href: '/admin/orders',
                icon: Receipt,
            },
            {
                group: 'Tata Kelola',
                title: 'Pengguna',
                href: '/admin/users',
                icon: Users,
            },
            {
                group: 'Tata Kelola',
                title: 'Aktivitas Siswa',
                href: '/admin/student-activity',
                icon: Activity,
            },
            {
                group: 'Tata Kelola',
                title: 'Sanksi',
                href: '/admin/sanctions',
                icon: ShieldAlert,
            },
            {
                group: 'Tata Kelola',
                title: 'Kritik & Saran',
                href: '/admin/feedback',
                icon: MessageSquareHeart,
            },
            {
                group: 'Tata Kelola',
                title: 'Biaya Antar',
                href: adminDeliveryFeeEdit(),
                icon: Settings,
            },
        ];
    }

    if (role === 'buyer') {
        return [
            {
                group: 'Belanja',
                title: 'Katalog',
                href: catalogIndex(),
                icon: Package,
            },
            {
                group: 'Belanja',
                title: 'Keranjang',
                href: cartIndex(),
                icon: ShoppingCart,
            },
            {
                group: 'Belanja',
                title: 'Pesanan',
                href: ordersIndex(),
                icon: ClipboardList,
            },
            {
                group: 'Belanja',
                title: 'Chat',
                href: chatsIndex(),
                icon: MessageCircle,
            },
        ];
    }

    return [
        {
            group: 'Belanja',
            title: 'Katalog',
            href: catalogIndex(),
            icon: Package,
        },
    ];
}
