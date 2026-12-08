import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    GraduationCap,
    HandCoins,
    Package,
    ShoppingBag,
    Store,
    UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BuyerPage, BuyerPageTitle } from '@/components/buyer/buyer-page';
import { StatusPill } from '@/components/buyer/status-pill';
import { ProductCard } from '@/components/product/product-card';
import type { ProductCardProduct } from '@/components/product/product-card';
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton';
import { ProductGrid } from '@/components/product/product-grid';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
} from '@/components/workspace';
import type { OrderStage } from '@/lib/order-stage';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { index as catalogIndex } from '@/routes/catalog';
import { index as ordersIndex, show as orderShow } from '@/routes/orders';
import type { Auth } from '@/types';

type CatalogCategory = {
    id: number;
    name: string;
    slug: string;
};

type CatalogProduct = ProductCardProduct;

type CatalogPaginator = {
    data: CatalogProduct[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type ActiveOrders = {
    total: number;
    orders: Array<{
        id: number;
        code: string;
        outlet: string;
        outlet_type: 'seller' | 'up_jurusan' | null;
        stage: OrderStage;
        pickup_method: string | null;
    }>;
};

type CatalogIndexProps = {
    active_orders: ActiveOrders | null;
    categories: CatalogCategory[];
    filters: {
        search: string;
        category: string;
    };
    products: CatalogPaginator;
};

type PageProps = {
    auth: Auth;
} & SharedPageProps;

export default function CatalogIndex({
    active_orders: activeOrders,
    categories,
    filters,
    products,
}: CatalogIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const stopStart = router.on('start', (event) => {
            const path = event.detail.visit.url.pathname;

            if (path === '/' || path.startsWith('/catalog')) {
                setIsLoading(true);
            }
        });
        const stopFinish = router.on('finish', () => setIsLoading(false));

        return () => {
            stopStart();
            stopFinish();
        };
    }, []);

    const isShopper =
        auth.user?.role === 'buyer' || auth.user?.role === 'seller';
    const firstName = isShopper ? auth.user?.name.split(' ')[0] : null;

    const activeCategoryName =
        categories.find((cat) => cat.slug === filters.category)?.name ?? null;

    const pageHref = (page: number) =>
        catalogIndex({
            query: {
                search: filters.search || undefined,
                category: filters.category || undefined,
                page: page > 1 ? page : undefined,
            },
        }).url;

    const clearAllFilters = () => {
        router.visit(home());
    };

    const today = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
    }).format(new Date());

    const categoryHref = (slug: string | null) =>
        home({
            query: {
                ...(filters.search ? { search: filters.search } : {}),
                ...(slug ? { category: slug } : {}),
            },
        });

    return (
        <>
            <Head title="Beranda" />

            <BuyerPage>
                <BuyerPageTitle
                    title={
                        firstName
                            ? `Hai ${firstName}, mau pesan apa?`
                            : 'Belanja di outlet sekolah'
                    }
                    subtitle={`${today} · ${products.total} produk dari kantin, koperasi & UP jurusan`}
                />

                <div className="flex flex-col gap-[18px] lg:flex-row">
                    <HowItWorksCard />
                    {activeOrders && <ActiveOrdersCard data={activeOrders} />}
                </div>

                <section
                    id="katalog-produk"
                    aria-label="Daftar produk katalog"
                    className="flex flex-col gap-4"
                >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <h2 className="flex-1 text-base font-extrabold text-ink sm:text-lg">
                            {activeCategoryName ??
                                (filters.search
                                    ? `Hasil untuk "${filters.search}"`
                                    : 'Populer di semua outlet')}
                        </h2>
                        <nav
                            aria-label="Filter kategori produk"
                            className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0"
                        >
                            <CategoryChip
                                href={categoryHref(null)}
                                active={filters.category === ''}
                            >
                                Semua
                            </CategoryChip>
                            {categories.map((category) => (
                                <CategoryChip
                                    key={category.id}
                                    href={categoryHref(category.slug)}
                                    active={filters.category === category.slug}
                                >
                                    {category.name}
                                </CategoryChip>
                            ))}
                        </nav>
                    </div>

                    {(filters.search || activeCategoryName) && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-white px-4 py-3 text-sm">
                            <p className="font-medium text-subtle">
                                Menampilkan {products.total} produk
                                {activeCategoryName && (
                                    <>
                                        {' '}
                                        di{' '}
                                        <strong className="font-bold text-ink">
                                            {activeCategoryName}
                                        </strong>
                                    </>
                                )}
                                {filters.search && (
                                    <>
                                        {' '}
                                        untuk{' '}
                                        <strong className="font-bold text-ink">
                                            "{filters.search}"
                                        </strong>
                                    </>
                                )}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={clearAllFilters}
                            >
                                Reset filter
                            </Button>
                        </div>
                    )}

                    {isLoading ? (
                        <ProductGridSkeleton count={10} />
                    ) : products.data.length === 0 ? (
                        <WorkspaceEmptyState
                            icon={Package}
                            title="Belum ada produk yang cocok"
                            description="Coba ubah kata kunci pencarian atau tampilkan semua kategori untuk melihat katalog yang tersedia."
                            action={{
                                label: 'Tampilkan semua produk',
                                href: home(),
                            }}
                        />
                    ) : (
                        <ProductGrid>
                            {products.data.map((product, index) => (
                                <ProductCard
                                    key={product.id}
                                    product={product}
                                    priority={index < 2}
                                />
                            ))}
                        </ProductGrid>
                    )}
                </section>

                <WorkspacePagination
                    prevUrl={
                        products.current_page > 1
                            ? pageHref(products.current_page - 1)
                            : null
                    }
                    nextUrl={
                        products.current_page < products.last_page
                            ? pageHref(products.current_page + 1)
                            : null
                    }
                    currentPage={products.current_page}
                    lastPage={products.last_page}
                    from={products.from}
                    to={products.to}
                    total={products.total}
                    itemLabel="produk"
                />
            </BuyerPage>
        </>
    );
}

function CategoryChip({
    href,
    active,
    children,
}: {
    href: ReturnType<typeof home>;
    active: boolean;
    children: React.ReactNode;
}) {
    return (
        <Link
            href={href}
            preserveScroll
            aria-current={active ? 'page' : undefined}
            className={cn(
                'inline-flex h-9 shrink-0 items-center rounded-full px-4 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                active
                    ? 'bg-ink text-white'
                    : 'bg-white text-ink hover:bg-line',
            )}
        >
            {children}
        </Link>
    );
}

const HOW_IT_WORKS_STEPS = [
    {
        name: 'Pesan',
        description: 'dari outlet mana pun di SmeCart',
        icon: ShoppingBag,
    },
    {
        name: 'Petugas piket',
        description: 'menyiapkan & mengabari kamu',
        icon: UserCheck,
    },
    {
        name: 'Ambil & bayar',
        description: 'di counter outlet',
        icon: HandCoins,
    },
];

function HowItWorksCard() {
    return (
        <section
            aria-labelledby="how-it-works-title"
            className="flex flex-1 flex-col gap-5 rounded-[28px] bg-brand p-5 sm:rounded-[32px] sm:p-[22px] md:flex-row md:items-center md:gap-6"
        >
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-[10px] font-bold tracking-[1px] text-[#C7D2FE] uppercase sm:text-[11px]">
                    Kantin · Koperasi · UP Jurusan
                </p>
                <h2
                    id="how-it-works-title"
                    className="text-xl leading-tight font-extrabold text-white sm:text-[26px]"
                >
                    Pesan online, ambil di outlet
                </h2>
                <p className="text-[13px] leading-relaxed font-medium text-[#E0E7FF]">
                    Semua outlet bekerja dengan cara yang sama: petugas piket
                    yang bertugas menyiapkan pesananmu lalu menyerahkannya di
                    counter.
                </p>
            </div>
            <ol className="flex w-full flex-col gap-1 md:w-80 md:shrink-0">
                {HOW_IT_WORKS_STEPS.map((step, index) => (
                    <li
                        key={step.name}
                        className="flex items-center gap-2.5 rounded-full bg-white/10 py-1.5 pr-3 pl-1.5"
                    >
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-brand">
                            {index + 1}
                        </span>
                        <span className="text-xs font-extrabold whitespace-nowrap text-white">
                            {step.name}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-[#E0E7FF]">
                            {step.description}
                        </span>
                        <step.icon
                            className="size-3.5 shrink-0 text-[#C7D2FE]"
                            aria-hidden="true"
                        />
                    </li>
                ))}
            </ol>
        </section>
    );
}

const OUTLET_TINT: Record<string, string> = {
    up_jurusan: 'bg-[#FBCFE8]',
    seller: 'bg-brand-soft',
};

function ActiveOrdersCard({ data }: { data: ActiveOrders }) {
    const more = data.total - data.orders.length;

    return (
        <section
            aria-labelledby="active-orders-title"
            className="flex w-full flex-col gap-2 rounded-[28px] bg-white px-[18px] py-4 sm:rounded-[32px] lg:w-[380px] lg:shrink-0"
        >
            <div className="flex items-center gap-2">
                <h2
                    id="active-orders-title"
                    className="text-[13px] font-bold text-ink"
                >
                    Pesanan aktif
                </h2>
                <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
                    {data.total}
                </span>
                <Link
                    href={ordersIndex()}
                    className="ml-auto inline-flex items-center gap-0.5 rounded-full text-xs font-bold text-brand hover:text-brand-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    {more > 0 ? `+${more} lainnya` : 'Lihat semua'}
                    <ArrowRight className="size-[13px]" aria-hidden="true" />
                </Link>
            </div>

            {data.orders.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-[16px] bg-canvas px-4 py-5 text-center">
                    <p className="text-xs font-bold text-ink">
                        Belum ada pesanan aktif
                    </p>
                    <p className="text-[11px] font-medium text-subtle">
                        Pesanan yang sedang disiapkan akan muncul di sini.
                    </p>
                </div>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {data.orders.map((order) => {
                        const Icon =
                            order.outlet_type === 'up_jurusan'
                                ? GraduationCap
                                : Store;

                        return (
                            <li key={order.id}>
                                <Link
                                    href={orderShow(order.id)}
                                    className="flex items-center gap-2.5 rounded-[16px] bg-canvas px-2.5 py-2 transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <span
                                        className={cn(
                                            'flex size-7 shrink-0 items-center justify-center rounded-full',
                                            OUTLET_TINT[
                                                order.outlet_type ?? 'seller'
                                            ] ?? 'bg-brand-soft',
                                        )}
                                    >
                                        <Icon
                                            className="size-[13px] text-ink"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-xs font-bold text-ink">
                                            {order.code} · {order.outlet}
                                        </span>
                                        <span className="block truncate text-[11px] font-medium text-subtle">
                                            {order.pickup_method === 'delivery'
                                                ? 'Diantar ke lokasimu'
                                                : `Ambil di counter ${order.outlet}`}
                                        </span>
                                    </span>
                                    <StatusPill stage={order.stage} />
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
