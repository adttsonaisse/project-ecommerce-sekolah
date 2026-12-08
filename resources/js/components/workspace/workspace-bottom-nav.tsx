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
            className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-[420px] md:hidden"
        >
            <div className="grid h-[60px] grid-cols-5 gap-0.5 rounded-[30px] border border-line bg-white/90 p-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.1)] backdrop-blur-md">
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
                                'flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[24px] px-1 text-[10px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                isActive
                                    ? 'bg-brand-soft text-brand'
                                    : 'text-subtle hover:text-ink',
                            )}
                        >
                            <Icon className="size-[22px]" aria-hidden="true" />
                            <span className="max-w-full truncate">
                                {tab.title}
                            </span>
                        </Link>
                    );
                })}

                <button
                    type="button"
                    onClick={() => setOpenMobile(true)}
                    className="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[24px] px-1 text-[10px] font-semibold text-subtle transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <Menu className="size-[22px]" aria-hidden="true" />
                    <span>Menu</span>
                </button>
            </div>
        </nav>
    );
}
