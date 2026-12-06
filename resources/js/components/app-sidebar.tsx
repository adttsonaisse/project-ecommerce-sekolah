import { Link, router, usePage } from '@inertiajs/react';
import {
    Boxes,
    ClipboardCheck,
    ClipboardList,
    FileText,
    LayoutDashboard,
    MessageCircle,
    MessageSquareWarning,
    Package,
    Settings,
    ShieldAlert,
    ShoppingBag,
    ShoppingCart,
    Store,
    Tags,
    UserRoundCheck,
    Users,
    Warehouse,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import AppLogo from '@/components/app-logo';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useChatUnreadCount } from '@/hooks/use-chat-unread';
import { useCurrentUrl } from '@/hooks/use-current-url';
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
import { enter as enterShoppingMode } from '@/routes/shopping-mode';
import type { NavItem } from '@/types';

const darkTooltip = {
    className:
        'bg-slate-900 text-slate-50 ring-1 ring-slate-700 shadow-md [&>svg]:bg-slate-900 [&>svg]:fill-slate-900',
};

const roleSubtitleMap: Record<string, string> = {
    admin: 'Konsol Super Admin',
    admin_jurusan: 'Konsol Jurusan',
    picket_officer: 'Terminal Piket',
    seller: 'Konsol Penjual',
};

export function AppSidebar() {
    const { auth, buyerHeader } = usePage().props;
    const { isCurrentOrParentUrl } = useCurrentUrl();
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

    return (
        <Sidebar
            collapsible="icon"
            variant="sidebar"
            className="border-r border-slate-800 bg-[#0F172A] text-slate-200"
            style={
                {
                    '--sidebar': '#0f172a',
                    '--sidebar-foreground': '#cbd5e1',
                    '--sidebar-accent': '#1e293b',
                    '--sidebar-accent-foreground': '#f8fafc',
                    '--sidebar-border': '#1e293b',
                    '--sidebar-primary': '#38bdf8',
                    '--sidebar-primary-foreground': '#0f172a',
                    '--sidebar-ring': '#38bdf8',
                } as CSSProperties
            }
        >
            <SidebarHeader className="border-b border-slate-800/90 px-3 py-3.5">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="h-auto rounded-xl px-2 py-1.5 text-slate-50 group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:bg-slate-800/80 hover:text-white data-[state=open]:bg-slate-800"
                        >
                            <Link href={dashboardHref} prefetch>
                                <AppLogo
                                    variant="dark"
                                    subtitle={
                                        role
                                            ? (roleSubtitleMap[role] ??
                                              'Portal Sekolah')
                                            : 'Portal Sekolah'
                                    }
                                />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="px-2.5 py-3">
                {groupedItems.map((group) => (
                    <SidebarGroup
                        key={group.label}
                        className="p-0 pb-3 last:pb-0"
                    >
                        <SidebarGroupLabel className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase group-data-[collapsible=icon]:hidden">
                            {group.label}
                        </SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu className="gap-1">
                                {group.items.map((item) => {
                                    const href = toUrl(item.href);
                                    const isActive = href === activeHref;

                                    return (
                                        <SidebarMenuItem key={item.title}>
                                            <SidebarMenuButton
                                                asChild
                                                isActive={isActive}
                                                tooltip={{
                                                    children: item.title,
                                                    ...darkTooltip,
                                                }}
                                                className={cn(
                                                    'relative h-11 rounded-[10px] px-3 text-sm font-medium text-slate-300 transition-colors duration-150',
                                                    'hover:bg-slate-800/80 hover:text-slate-50',
                                                    'group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!',
                                                    'data-active:bg-slate-800 data-active:font-semibold data-active:text-white data-active:hover:bg-slate-800',
                                                )}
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
                                                    {isActive && (
                                                        <span
                                                            aria-hidden="true"
                                                            className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-[#38BDF8]"
                                                        />
                                                    )}
                                                    {item.icon && (
                                                        <item.icon
                                                            className={cn(
                                                                'size-4.5 shrink-0',
                                                                isActive
                                                                    ? 'text-[#38BDF8]'
                                                                    : 'text-slate-300',
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <span className="group-data-[collapsible=icon]:hidden">
                                                        {item.title}
                                                    </span>
                                                    {(role === 'buyer' ||
                                                        role === 'seller') &&
                                                        item.title ===
                                                            'Keranjang' &&
                                                        Boolean(
                                                            buyerHeader?.cartItemsCount,
                                                        ) && (
                                                            <span className="ml-auto rounded-md bg-[#38BDF8]/20 px-2 py-0.5 text-xs font-semibold text-[#38BDF8] tabular-nums group-data-[collapsible=icon]:hidden">
                                                                {
                                                                    buyerHeader?.cartItemsCount
                                                                }
                                                            </span>
                                                        )}
                                                    {(role === 'buyer' ||
                                                        role === 'seller') &&
                                                        (item.title ===
                                                            'Chat' ||
                                                            item.title ===
                                                                'Chat Pembeli') &&
                                                        chatUnreadCount > 0 && (
                                                            <span className="ml-auto rounded-md bg-[#38BDF8]/20 px-2 py-0.5 text-xs font-semibold text-[#38BDF8] tabular-nums group-data-[collapsible=icon]:hidden">
                                                                {
                                                                    chatUnreadCount
                                                                }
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
            </SidebarContent>

            {auth.user && (
                <SidebarFooter className="border-t border-slate-800/90 px-2.5 py-3">
                    <SidebarMenu className="gap-1">
                        {role === 'seller' && (
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    asChild
                                    tooltip={{
                                        children: 'Mode Belanja',
                                        ...darkTooltip,
                                    }}
                                    className="h-11 rounded-[10px] px-3 text-sm font-medium text-slate-300 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:bg-slate-800/80 hover:text-white"
                                >
                                    <button
                                        type="button"
                                        aria-label="Masuk ke Mode Belanja"
                                        onClick={() =>
                                            router.post(enterShoppingMode().url)
                                        }
                                    >
                                        <ShoppingBag
                                            className="size-4.5 shrink-0 text-[#38BDF8]"
                                            aria-hidden="true"
                                        />
                                        <span className="group-data-[collapsible=icon]:hidden">
                                            Mode Belanja
                                        </span>
                                    </button>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        )}

                        <SidebarMenuItem>
                            <SidebarMenuButton
                                asChild
                                isActive={isCurrentOrParentUrl(edit())}
                                tooltip={{
                                    children: 'Pengaturan',
                                    ...darkTooltip,
                                }}
                                className="relative h-11 rounded-[10px] px-3 text-sm font-medium text-slate-300 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:bg-slate-800/80 hover:text-white data-active:bg-slate-800 data-active:text-white"
                            >
                                <Link
                                    href={edit()}
                                    prefetch
                                    aria-label="Pengaturan"
                                >
                                    <Settings
                                        className="size-4.5 shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="group-data-[collapsible=icon]:hidden">
                                        Pengaturan
                                    </span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>
            )}
        </Sidebar>
    );
}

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
                icon: ShoppingCart,
            },
            {
                group: 'Operasional Toko',
                title: 'Inventori',
                href: sellerInventoryIndex(),
                icon: Boxes,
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
                icon: ClipboardList,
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
                icon: Warehouse,
            },
            {
                group: 'Unit Produksi',
                title: 'Titipan',
                href: '/admin-jurusan/consignments',
                icon: ClipboardCheck,
            },
            {
                group: 'Pelaporan & Tim',
                title: 'Laporan',
                href: '/admin-jurusan/reports',
                icon: FileText,
            },
            {
                group: 'Pelaporan & Tim',
                title: 'Picket Officer',
                href: '/admin-jurusan/picket-officer/create',
                icon: UserRoundCheck,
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
                title: 'POS Terminal',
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
                icon: ClipboardList,
            },
            {
                group: 'Pelaporan',
                title: 'Laporan',
                href: '/picket/reports',
                icon: FileText,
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
                icon: ShoppingCart,
            },
            {
                group: 'Tata Kelola',
                title: 'Pengguna',
                href: '/admin/users',
                icon: Users,
            },
            {
                group: 'Tata Kelola',
                title: 'Sanksi',
                href: '/admin/sanctions',
                icon: ShieldAlert,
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
