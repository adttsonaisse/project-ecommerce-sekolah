import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/product/product-card';
import type { ProductCardProduct } from '@/components/product/product-card';
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton';
import { ProductGrid } from '@/components/product/product-grid';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { index as catalogIndex } from '@/routes/catalog';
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

type CatalogIndexProps = {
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

    return (
        <>
            <Head title="EduCart" />

            <div className="flex w-full flex-col">
                {/* Apple Store Light Editorial Hero */}
                <section className="w-full border-b border-[#d2d2d7]/50 bg-[#f5f5f7] text-[#1d1d1f]">
                    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 sm:py-10 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-12">
                        <div className="max-w-3xl space-y-3">
                            <p className="text-xs font-semibold tracking-[0.06em] text-[#0066cc] uppercase">
                                Etalase Komunitas Sekolah
                            </p>
                            <h1 className="font-heading text-3xl leading-[1.1] font-semibold tracking-[-0.03em] text-[#1d1d1f] sm:text-4xl lg:text-[44px]">
                                {firstName ? (
                                    <>
                                        Halo, {firstName}.{' '}
                                        <span className="text-[#6e6e73]">
                                            Cari kebutuhan sekolahmu.
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        EduCart.{' '}
                                        <span className="text-[#6e6e73]">
                                            Belanja karya siswa dan perlengkapan
                                            sekolah.
                                        </span>
                                    </>
                                )}
                            </h1>
                            <p className="max-w-2xl text-sm leading-relaxed text-[#6e6e73] sm:text-base">
                                Pilih produk siap ambil atau pesan pre-order
                                langsung dari unit produksi jurusan dan toko
                                siswa terverifikasi.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
                            <a
                                href="#katalog-produk"
                                className="inline-flex h-10.5 items-center justify-center rounded-[980px] bg-[#0071e3] px-6 text-sm font-medium text-white transition hover:opacity-88 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                            >
                                Lihat Produk
                            </a>
                            <span className="inline-flex h-10.5 items-center rounded-[980px] border border-[#d2d2d7]/80 bg-white px-5 text-xs font-medium text-[#1d1d1f] tabular-nums">
                                {products.total} produk tersedia
                            </span>
                        </div>
                    </div>
                </section>

                {/* White Canvas Category Capsule Rail */}
                <section className="w-full border-b border-[#d2d2d7]/50 bg-white">
                    <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-heading text-sm font-semibold tracking-[-0.018em] text-[#1d1d1f]">
                                Jelajahi Kategori
                            </h2>
                            <span className="text-xs font-medium text-[#6e6e73] tabular-nums">
                                {categories.length + 1} pilihan
                            </span>
                        </div>

                        <div
                            role="navigation"
                            aria-label="Filter kategori produk"
                            className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
                        >
                            <Link
                                href={home({
                                    query: filters.search
                                        ? { search: filters.search }
                                        : {},
                                })}
                                aria-current={
                                    filters.category === '' ? 'page' : undefined
                                }
                                className={cn(
                                    'inline-flex min-h-10 shrink-0 items-center rounded-[980px] px-4.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none',
                                    filters.category === ''
                                        ? 'bg-[#0071e3] text-white'
                                        : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]',
                                )}
                            >
                                Semua
                            </Link>

                            {categories.map((category) => {
                                const active =
                                    filters.category === category.slug;

                                return (
                                    <Link
                                        key={category.id}
                                        href={home({
                                            query: {
                                                ...(filters.search
                                                    ? { search: filters.search }
                                                    : {}),
                                                category: category.slug,
                                            },
                                        })}
                                        aria-current={
                                            active ? 'page' : undefined
                                        }
                                        className={cn(
                                            'inline-flex min-h-10 shrink-0 items-center rounded-[980px] px-4.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none',
                                            active
                                                ? 'bg-[#0071e3] text-white'
                                                : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]',
                                        )}
                                    >
                                        {category.name}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Product Showcase Band on White Canvas */}
                <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                    {(filters.search || activeCategoryName) && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#f5f5f7] px-4 py-3 text-sm">
                            <p className="text-[#6e6e73]">
                                Menampilkan hasil
                                {activeCategoryName && (
                                    <>
                                        {' '}
                                        di kategori{' '}
                                        <strong className="font-semibold text-[#1d1d1f]">
                                            {activeCategoryName}
                                        </strong>
                                    </>
                                )}
                                {filters.search && (
                                    <>
                                        {' '}
                                        untuk{' '}
                                        <strong className="font-semibold text-[#1d1d1f]">
                                            "{filters.search}"
                                        </strong>
                                    </>
                                )}
                                .
                            </p>
                            <Button
                                type="button"
                                variant="pill"
                                size="sm"
                                onClick={clearAllFilters}
                            >
                                Reset Filter
                            </Button>
                        </div>
                    )}

                    <section
                        id="katalog-produk"
                        aria-label="Daftar produk katalog"
                        className="space-y-6"
                    >
                        <div className="flex items-end justify-between gap-4">
                            <div>
                                <h2 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f] sm:text-[36px] sm:leading-[1.12]">
                                    {activeCategoryName ?? 'Produk Pilihan'}
                                </h2>
                                <p className="mt-1.5 text-sm text-[#6e6e73] sm:text-base">
                                    Harga transparan dan siap diambil di titik
                                    pickup sekolah atau diantar.
                                </p>
                            </div>
                        </div>

                        {isLoading ? (
                            <ProductGridSkeleton count={8} />
                        ) : products.data.length === 0 ? (
                            <WorkspaceEmptyState
                                icon={Package}
                                title="Belum ada produk yang cocok"
                                description="Coba ubah kata kunci pencarian atau tampilkan semua kategori untuk melihat katalog yang tersedia."
                                action={{
                                    label: 'Tampilkan Semua Produk',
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
                </div>
            </div>
        </>
    );
}
