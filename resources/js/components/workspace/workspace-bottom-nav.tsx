import { Link, usePage } from '@inertiajs/react';
import {
    Boxes,
    ClipboardCheck,
    ClipboardList,
    FileText,
    LayoutDashboard,
    Menu,
    Package,
    ShoppingCart,
    Store,
    Warehouse,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useSidebar } from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as adminProductModerationIndex } from '@/routes/admin/products/moderation';
import { dashboard as sellerDashboard } from '@/routes/seller';
import { index as sellerInventoryIndex } from '@/routes/seller/inventory';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import { index as sellerProductsIndex } from '@/routes/seller/products';
import type { NavItem } from '@/types';

type MobileOpsTab = {
    title: string;
    href: NavItem['href'];
    icon: LucideIcon;
};

function getOpsBottomTabs(role: string | undefined): MobileOpsTab[] {
    if (role === 'admin') {
        return [
            { title: 'Beranda', href: dashboard(), icon: LayoutDashboard },
            {
                title: 'Moderasi',
                href: adminProductModerationIndex(),
                icon: ClipboardCheck,
            },
            {
                title: 'Pengajuan',
                href: '/admin/seller-applications',
                icon: Store,
            },
            { title: 'Pesanan', href: '/admin/orders', icon: ShoppingCart },
        ];
    }

    if (role === 'admin_jurusan') {
        return [
            {
                title: 'Beranda',
                href: '/admin-jurusan/dashboard',
                icon: LayoutDashboard,
            },
            {
                title: 'UP Jurusan',
                href: '/admin-jurusan/up-jurusan',
                icon: Warehouse,
            },
            {
                title: 'Titipan',
                href: '/admin-jurusan/consignments',
                icon: ClipboardCheck,
            },
            {
                title: 'Laporan',
                href: '/admin-jurusan/reports',
                icon: FileText,
            },
        ];
    }

    if (role === 'picket_officer') {
        return [
            {
                title: 'Beranda',
                href: '/picket/dashboard',
                icon: LayoutDashboard,
            },
            { title: 'POS', href: '/picket/pos', icon: ShoppingCart },
            {
                title: 'Terima',
                href: '/picket/receiving',
                icon: ClipboardCheck,
            },
            { title: 'Pesanan', href: '/picket/orders', icon: ClipboardList },
        ];
    }

    if (role === 'seller') {
        return [
            {
                title: 'Beranda',
                href: sellerDashboard(),
                icon: LayoutDashboard,
            },
            { title: 'Produk', href: sellerProductsIndex(), icon: Package },
            { title: 'Pesanan', href: sellerOrdersIndex(), icon: ShoppingCart },
            { title: 'Stok', href: sellerInventoryIndex(), icon: Boxes },
        ];
    }

    return [];
}

export function WorkspaceBottomNav() {
    const page = usePage();
    const { auth } = page.props;
    const { setOpenMobile } = useSidebar();
    const { isCurrentOrParentUrl } = useCurrentUrl();

    // POS terminal uses a dedicated sticky mobile cart bar at the bottom edge.
    if (page.url.startsWith('/picket/pos')) {
        return null;
    }

    const tabs = getOpsBottomTabs(auth.user?.role);

    if (tabs.length === 0) {
        return null;
    }

    const activeHref = tabs
        .filter((item) => isCurrentOrParentUrl(item.href))
        .map((item) => toUrl(item.href))
        .sort((a, b) => b.length - a.length)[0];

    return (
        <nav
            aria-label="Navigasi operasional mobile"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d2d2d7]/60 bg-white/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-[20px] md:hidden"
        >
            <div className="mx-auto grid max-w-lg grid-cols-5 items-stretch">
                {tabs.map((tab) => {
                    const href = toUrl(tab.href);
                    const isActive = href === activeHref;
                    const Icon = tab.icon;

                    return (
                        <Link
                            key={tab.title}
                            href={tab.href}
                            prefetch
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                                'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none',
                                isActive
                                    ? 'text-[#0071e3]'
                                    : 'text-[#6e6e73] hover:text-[#1d1d1f]',
                            )}
                        >
                            {isActive && (
                                <span
                                    aria-hidden="true"
                                    className="absolute top-0 h-0.5 w-8 rounded-full bg-[#0071e3]"
                                />
                            )}
                            <Icon className="size-5" aria-hidden="true" />
                            <span className="max-w-full truncate">
                                {tab.title}
                            </span>
                        </Link>
                    );
                })}

                <button
                    type="button"
                    onClick={() => setOpenMobile(true)}
                    className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                >
                    <Menu className="size-5" aria-hidden="true" />
                    <span>Menu</span>
                </button>
            </div>
        </nav>
    );
}
