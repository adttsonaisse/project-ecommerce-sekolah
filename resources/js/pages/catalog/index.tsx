import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Package, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/product/product-card';
import type { ProductCardProduct } from '@/components/product/product-card';
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton';
import { ProductGrid } from '@/components/product/product-grid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    const [searchInput, setSearchInput] = useState(filters.search);
    const [syncedFilterSearch, setSyncedFilterSearch] = useState(
        filters.search,
    );
    const [isLoading, setIsLoading] = useState(false);

    if (syncedFilterSearch !== filters.search) {
        setSyncedFilterSearch(filters.search);
        setSearchInput(filters.search);
    }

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

    const submitInlineSearch = (event: React.FormEvent) => {
        event.preventDefault();
        const trimmed = searchInput.trim();
        router.visit(
            home({
                query: {
                    ...(trimmed ? { search: trimmed } : {}),
                    ...(filters.category ? { category: filters.category } : {}),
                },
            }),
        );
    };

    const clearAllFilters = () => {
        setSearchInput('');
        router.visit(home());
    };

    return (
        <>
            <Head title="EduCart" />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                {/* Editorial Storefront Masthead */}
                <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 sm:p-7">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                        <div className="max-w-2xl space-y-2.5">
                            <p className="text-xs font-bold tracking-wider text-[#0059B8] uppercase">
                                Etalase Komunitas Sekolah
                            </p>
                            <h1 className="font-heading text-2xl leading-tight font-bold tracking-tight text-[#111827] sm:text-4xl">
                                {firstName
                                    ? `Halo, ${firstName}. Cari kebutuhan sekolahmu di sini.`
                                    : 'Belanja karya siswa dan perlengkapan sekolah.'}
                            </h1>
                            <p className="text-sm leading-relaxed text-[#4B5563] sm:text-base">
                                Pilih produk siap ambil atau pesan pre-order
                                langsung dari unit produksi jurusan dan toko
                                siswa terverifikasi.
                            </p>
                        </div>

                        {/* Mobile-visible inline search */}
                        <form
                            onSubmit={submitInlineSearch}
                            className="flex w-full gap-2 md:hidden"
                        >
                            <div className="relative flex-1">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#57534E]"
                                    aria-hidden="true"
                                />
                                <Input
                                    value={searchInput}
                                    onChange={(event) =>
                                        setSearchInput(event.target.value)
                                    }
                                    type="search"
                                    placeholder="Cari produk atau kategori..."
                                    aria-label="Cari produk di katalog"
                                    className="border-[#E6E2D8] bg-[#FAF9F6] pr-9 pl-10"
                                />
                                {searchInput && (
                                    <button
                                        type="button"
                                        onClick={clearAllFilters}
                                        aria-label="Hapus kata kunci"
                                        className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3F1EC]"
                                    >
                                        <X className="size-4" aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                            <Button type="submit">Cari</Button>
                        </form>
                    </div>

                    {/* Category Rail */}
                    <div className="mt-6 border-t border-[#F3F1EC] pt-5">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-heading text-sm font-semibold text-[#111827]">
                                Jelajahi Kategori
                            </h2>
                            <span className="text-xs font-medium text-[#57534E] tabular-nums">
                                {products.total} produk tersedia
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
                                    'inline-flex min-h-11 shrink-0 items-center rounded-[10px] border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none',
                                    filters.category === ''
                                        ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                        : 'border-[#E6E2D8] bg-[#FAF9F6] text-[#111827] hover:border-[#0059B8]/40 hover:bg-[#EDF4FC]',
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
                                            'inline-flex min-h-11 shrink-0 items-center rounded-[10px] border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none',
                                            active
                                                ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                                : 'border-[#E6E2D8] bg-[#FAF9F6] text-[#111827] hover:border-[#0059B8]/40 hover:bg-[#EDF4FC]',
                                        )}
                                    >
                                        {category.name}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Active filter strip */}
                {(filters.search || activeCategoryName) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E2D8] bg-white px-4 py-3 text-sm">
                        <p className="text-[#4B5563]">
                            Menampilkan hasil
                            {activeCategoryName && (
                                <>
                                    {' '}
                                    di kategori{' '}
                                    <strong className="text-[#111827]">
                                        {activeCategoryName}
                                    </strong>
                                </>
                            )}
                            {filters.search && (
                                <>
                                    {' '}
                                    untuk{' '}
                                    <strong className="text-[#111827]">
                                        "{filters.search}"
                                    </strong>
                                </>
                            )}
                            .
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={clearAllFilters}
                            className="border-[#E6E2D8]"
                        >
                            Reset Filter
                        </Button>
                    </div>
                )}

                {/* Product Grid Section */}
                <section aria-label="Daftar produk katalog" className="space-y-4">
                    <div className="flex items-end justify-between gap-4">
                        <div>
                            <h2 className="font-heading text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
                                {activeCategoryName ?? 'Produk Pilihan'}
                            </h2>
                            <p className="mt-0.5 text-sm text-[#57534E]">
                                Harga transparan dan siap diambil di titik pickup
                                sekolah atau diantar.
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
                            className="border-[#E6E2D8]"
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
                    className="border-[#E6E2D8]"
                />
            </div>
        </>
    );
}
