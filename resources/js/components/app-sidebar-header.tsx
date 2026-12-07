import { Link, router, usePage } from '@inertiajs/react';
import {
    Boxes,
    ChevronDown,
    CircleHelp,
    Menu,
    Package,
    Search,
    ShoppingCart,
    Tags,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { NotificationBellTrigger } from '@/components/notifications/notification-bell-trigger';
import { NotificationDropdown } from '@/components/notifications/notification-dropdown';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { login, register } from '@/routes';
import { index as cartIndex } from '@/routes/cart';
import { index as catalogIndex } from '@/routes/catalog';
import { index as buyerOrdersIndex } from '@/routes/orders';
import { index as inventoryIndex } from '@/routes/seller/inventory';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import { index as productsIndex } from '@/routes/seller/products';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

const roleLabels: Record<string, string> = {
    admin: 'Super Admin',
    admin_jurusan: 'Admin Jurusan',
    seller: 'Penjual',
    buyer: 'Pembeli',
    picket_officer: 'Petugas Piket',
};

const userMenuClassName =
    'w-60 rounded-[12px] border-0 bg-white/95 text-[#1d1d1f] shadow-[3px_5px_30px_rgba(0,0,0,0.22)] backdrop-blur-[20px] [&_[data-slot=dropdown-menu-item]]:text-[#1d1d1f] [&_[data-slot=dropdown-menu-item]]:focus:bg-[#f5f5f7] [&_[data-slot=dropdown-menu-item]]:focus:text-[#0071e3] [&_[data-slot=dropdown-menu-label]]:text-[#6e6e73] [&_[data-slot=dropdown-menu-separator]]:bg-[#d2d2d7]/60';

export function getSearchConfig(role: string | undefined, query: string) {
    if (role === 'buyer' || !role) {
        return {
            ariaLabel: 'Pencarian katalog',
            placeholder: 'Cari produk di katalog...',
            targets: [
                {
                    label: 'Katalog',
                    icon: Package,
                    href: catalogIndex({ query: { search: query } }),
                },
            ],
        };
    }

    if (role === 'seller') {
        return {
            ariaLabel: 'Pencarian seller',
            placeholder: 'Cari pesanan, produk, stok...',
            targets: [
                {
                    label: 'Produk',
                    icon: Package,
                    href: productsIndex({ query: { q: query } }),
                },
                {
                    label: 'Inventori',
                    icon: Boxes,
                    href: inventoryIndex({ query: { q: query } }),
                },
                {
                    label: 'Pesanan',
                    icon: ShoppingCart,
                    href: sellerOrdersIndex({ query: { q: query } }),
                },
                {
                    label: 'Katalog',
                    icon: Package,
                    href: catalogIndex({ query: { search: query } }),
                },
            ],
        };
    }

    if (role === 'admin') {
        return {
            ariaLabel: 'Pencarian admin',
            placeholder: 'Cari produk, order, user, kategori...',
            targets: [
                {
                    label: 'Produk',
                    icon: Package,
                    href: `/admin/products?q=${encodeURIComponent(query)}`,
                },
                {
                    label: 'Pesanan',
                    icon: ShoppingCart,
                    href: `/admin/orders?q=${encodeURIComponent(query)}`,
                },
                {
                    label: 'Pengguna',
                    icon: Users,
                    href: `/admin/users?q=${encodeURIComponent(query)}`,
                },
                {
                    label: 'Kategori',
                    icon: Tags,
                    href: `/admin/categories?q=${encodeURIComponent(query)}`,
                },
            ],
        };
    }

    if (role === 'picket_officer') {
        return {
            ariaLabel: 'Pencarian picket',
            placeholder: 'Cari produk POS, pesanan, laporan...',
            targets: [
                {
                    label: 'POS',
                    icon: ShoppingCart,
                    href: `/picket/pos`,
                },
                {
                    label: 'Pesanan',
                    icon: Package,
                    href: `/picket/orders`,
                },
                {
                    label: 'Terima Barang',
                    icon: Boxes,
                    href: `/picket/receiving`,
                },
            ],
        };
    }

    return null;
}

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const {
        adminHeader,
        adminJurusanHeader,
        auth,
        buyerHeader,
        notificationBadge,
        picketOfficerHeader,
        sellerHeader,
    } = usePage().props;

    const { toggleSidebar } = useSidebar();
    const unreadCount = notificationBadge?.count ?? 0;
    const [search, setSearch] = useState('');
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
    const getInitials = useInitials();
    const currentBreadcrumb = breadcrumbs[breadcrumbs.length - 1];
    const title = currentBreadcrumb?.title ?? 'Dashboard';
    const role = auth.user?.role;
    const userRole = role ? roleLabels[role] : undefined;
    const query = search.trim();
    const searchConfig = getSearchConfig(role, query);

    const submitSearch = (event: React.FormEvent) => {
        event.preventDefault();

        if (query && searchConfig) {
            setMobileSearchOpen(false);
            router.visit(searchConfig.targets[0].href);
        }
    };

    return (
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#d2d2d7]/60 bg-white/80 px-4 backdrop-blur-[20px] sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <SidebarTrigger className="hidden size-10 rounded-[8px] text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] md:inline-flex" />

                <Button
                    type="button"
                    variant="outline"
                    onClick={toggleSidebar}
                    aria-label="Buka menu navigasi"
                    className="h-10 gap-1.5 px-3 text-[#1d1d1f] md:hidden"
                >
                    <Menu className="size-4" aria-hidden="true" />
                    <span>Menu</span>
                </Button>

                <div className="min-w-0">
                    {breadcrumbs.length > 1 ? (
                        <div className="hidden sm:block">
                            <Breadcrumbs breadcrumbs={breadcrumbs} />
                        </div>
                    ) : null}
                    <p
                        className={
                            breadcrumbs.length > 1
                                ? 'truncate font-heading text-sm font-semibold tracking-[-0.021em] text-[#1d1d1f] sm:hidden'
                                : 'truncate font-heading text-sm font-semibold tracking-[-0.021em] text-[#1d1d1f] sm:text-base'
                        }
                    >
                        {title}
                    </p>
                </div>

                {searchConfig && (
                    <form
                        onSubmit={submitSearch}
                        className="group relative hidden w-full max-w-sm xl:ml-3 xl:block"
                    >
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]"
                            aria-hidden="true"
                        />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className="h-10 rounded-[8px] border-[#d2d2d7] bg-[#f5f5f7] pr-4 pl-9 text-sm text-[#1d1d1f] focus-visible:bg-white"
                            placeholder={searchConfig.placeholder}
                            type="search"
                            aria-label={searchConfig.ariaLabel}
                        />
                        {query && (
                            <div className="absolute top-11 z-30 hidden w-full rounded-[12px] border-0 bg-white/95 p-1.5 shadow-[3px_5px_30px_rgba(0,0,0,0.22)] backdrop-blur-[20px] group-focus-within:block">
                                {searchConfig.targets.map(
                                    ({ label, icon: Icon, href }) => (
                                        <Link
                                            key={label}
                                            href={href}
                                            className="flex min-h-10 items-center gap-2 rounded-[8px] px-3 py-2 text-sm font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] hover:text-[#0071e3] focus-visible:bg-[#f5f5f7] focus-visible:outline-none"
                                        >
                                            <Icon
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            <span>Cari di {label}</span>
                                        </Link>
                                    ),
                                )}
                            </div>
                        )}
                    </form>
                )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                {searchConfig && (
                    <Dialog
                        open={mobileSearchOpen}
                        onOpenChange={setMobileSearchOpen}
                    >
                        <DialogTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={searchConfig.ariaLabel}
                                className="rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] xl:hidden"
                            >
                                <Search className="size-5" aria-hidden="true" />
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="rounded-[12px] sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle>
                                    {searchConfig.ariaLabel}
                                </DialogTitle>
                                <DialogDescription>
                                    Ketik kata kunci lalu pilih tujuan
                                    pencarian.
                                </DialogDescription>
                            </DialogHeader>
                            <form onSubmit={submitSearch} className="space-y-3">
                                <Input
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder={searchConfig.placeholder}
                                    type="search"
                                    aria-label={searchConfig.ariaLabel}
                                    autoFocus
                                />
                                {query ? (
                                    <div className="space-y-1">
                                        {searchConfig.targets.map(
                                            ({ label, icon: Icon, href }) => (
                                                <Link
                                                    key={label}
                                                    href={href}
                                                    onClick={() =>
                                                        setMobileSearchOpen(
                                                            false,
                                                        )
                                                    }
                                                    className="flex min-h-11 items-center gap-2.5 rounded-[8px] bg-[#f5f5f7] px-3 py-2 text-sm font-medium text-[#1d1d1f] hover:bg-[#0071e3]/10 hover:text-[#0071e3]"
                                                >
                                                    <Icon
                                                        className="size-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    <span>Cari di {label}</span>
                                                </Link>
                                            ),
                                        )}
                                    </div>
                                ) : null}
                            </form>
                        </DialogContent>
                    </Dialog>
                )}

                {role === 'buyer' ? (
                    <>
                        <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            className="relative rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#0071e3]"
                        >
                            <Link href={cartIndex()} aria-label="Keranjang">
                                <ShoppingCart
                                    className="size-5"
                                    aria-hidden="true"
                                />
                                {Boolean(buyerHeader?.cartItemsCount) && (
                                    <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-[#0071e3] px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums ring-2 ring-white">
                                        {buyerHeader?.cartItemsCount}
                                    </span>
                                )}
                            </Link>
                        </Button>

                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="hidden text-[#1d1d1f] hover:bg-[#f5f5f7] hover:text-[#0071e3] md:inline-flex"
                        >
                            <Link href={buyerOrdersIndex()}>Pesanan</Link>
                        </Button>

                        <NotificationDropdown
                            notifications={buyerHeader?.notifications}
                            unreadCount={unreadCount}
                            emptyTitle="Belum ada notifikasi baru"
                            emptyText="Kabar terbaru soal pesanan kamu akan muncul di sini."
                        >
                            <NotificationBellTrigger
                                count={unreadCount}
                                ariaLabel="Notifikasi"
                            />
                        </NotificationDropdown>
                    </>
                ) : role === 'seller' ? (
                    <>
                        <NotificationDropdown
                            notifications={sellerHeader?.notifications}
                            unreadCount={unreadCount}
                            ariaLabel="Notifikasi"
                        >
                            <NotificationBellTrigger
                                count={unreadCount}
                                ariaLabel="Notifikasi"
                            />
                        </NotificationDropdown>

                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="hidden rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#0071e3] sm:inline-flex"
                                    aria-label="Panduan Penjual"
                                >
                                    <CircleHelp
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="rounded-[12px]">
                                <DialogHeader>
                                    <DialogTitle>Panduan Penjual</DialogTitle>
                                    <DialogDescription>
                                        Kelola katalog di Produk, perbarui stok
                                        di Inventori, proses transaksi di
                                        Pesanan, dan pantau ringkasan toko di
                                        Dashboard.
                                    </DialogDescription>
                                </DialogHeader>
                            </DialogContent>
                        </Dialog>

                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="hidden text-[#1d1d1f] hover:bg-[#f5f5f7] hover:text-[#0071e3] md:inline-flex"
                                >
                                    Bantuan
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="rounded-[12px]">
                                <DialogHeader>
                                    <DialogTitle>Bantuan Penjual</DialogTitle>
                                    <DialogDescription>
                                        {sellerHeader?.supportEmail ? (
                                            <>
                                                Hubungi admin sekolah melalui{' '}
                                                <a
                                                    href={`mailto:${sellerHeader.supportEmail}`}
                                                    className="font-medium text-[#0071e3] underline"
                                                >
                                                    {sellerHeader.supportEmail}
                                                </a>
                                                .
                                            </>
                                        ) : (
                                            'Hubungi admin sekolah untuk mendapatkan bantuan.'
                                        )}
                                    </DialogDescription>
                                </DialogHeader>
                            </DialogContent>
                        </Dialog>
                    </>
                ) : role === 'admin' || role === 'admin_jurusan' ? (
                    <>
                        <NotificationDropdown
                            notifications={
                                role === 'admin_jurusan'
                                    ? (adminJurusanHeader?.notifications ??
                                      adminHeader?.notifications)
                                    : adminHeader?.notifications
                            }
                            unreadCount={unreadCount}
                            ariaLabel={`Notifikasi ${userRole || 'Admin'}`}
                        >
                            <NotificationBellTrigger
                                count={unreadCount}
                                ariaLabel={`Notifikasi ${userRole || 'Admin'}`}
                            />
                        </NotificationDropdown>

                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="hidden rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#0071e3] sm:inline-flex"
                                    aria-label={`Panduan ${userRole}`}
                                >
                                    <CircleHelp
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="rounded-[12px]">
                                <DialogHeader>
                                    <DialogTitle>
                                        Panduan {userRole}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {role === 'admin'
                                            ? 'Moderasi produk, ulasan, dan pengajuan seller, pantau transaksi, serta atur sanksi dan ongkos kirim sekolah.'
                                            : 'Kelola unit produksi di UP Jurusan, setujui titipan seller, pantau laporan harian, dan kelola akun petugas piket.'}
                                    </DialogDescription>
                                </DialogHeader>
                            </DialogContent>
                        </Dialog>
                    </>
                ) : role === 'picket_officer' ? (
                    <>
                        <NotificationDropdown
                            notifications={picketOfficerHeader?.notifications}
                            unreadCount={unreadCount}
                            ariaLabel={`Notifikasi ${userRole}`}
                        >
                            <NotificationBellTrigger
                                count={unreadCount}
                                ariaLabel={`Notifikasi ${userRole}`}
                            />
                        </NotificationDropdown>

                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="hidden rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#0071e3] sm:inline-flex"
                                    aria-label="Panduan Petugas Piket"
                                >
                                    <CircleHelp
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="rounded-[12px]">
                                <DialogHeader>
                                    <DialogTitle>
                                        Panduan Petugas Piket
                                    </DialogTitle>
                                    <DialogDescription>
                                        Gunakan POS Terminal untuk penjualan
                                        langsung, Terima Barang untuk mencatat
                                        barang masuk, Pesanan untuk memproses
                                        order titipan, dan Laporan untuk tutup
                                        hari.
                                    </DialogDescription>
                                </DialogHeader>
                            </DialogContent>
                        </Dialog>
                    </>
                ) : !auth.user ? (
                    <>
                        <Button asChild variant="ghost" size="sm">
                            <Link href={login()}>Masuk</Link>
                        </Button>
                        <Button asChild size="sm">
                            <Link href={register()}>Daftar</Link>
                        </Button>
                    </>
                ) : null}

                {auth.user && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                className="h-11 gap-2 rounded-[8px] px-2 text-[#1d1d1f] hover:bg-[#f5f5f7] aria-expanded:bg-[#f5f5f7]"
                            >
                                <Avatar className="size-8 overflow-hidden rounded-full border border-[#d2d2d7]">
                                    <AvatarImage
                                        src={auth.user.avatar}
                                        alt={auth.user.name}
                                    />
                                    <AvatarFallback className="rounded-full bg-[#0071e3]/10 text-xs font-semibold text-[#0071e3]">
                                        {getInitials(auth.user.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <span className="hidden min-w-0 flex-col items-start md:flex">
                                    <span className="max-w-36 truncate text-sm leading-none font-semibold text-[#1d1d1f]">
                                        {auth.user.name}
                                    </span>
                                    {userRole && (
                                        <span className="mt-1 max-w-36 truncate text-xs leading-none text-[#6e6e73]">
                                            {userRole}
                                        </span>
                                    )}
                                </span>
                                <ChevronDown
                                    className="hidden size-4 text-[#6e6e73] md:block"
                                    aria-hidden="true"
                                />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            className={userMenuClassName}
                            align="end"
                        >
                            <UserMenuContent user={auth.user} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    );
}
