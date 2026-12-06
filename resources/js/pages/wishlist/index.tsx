import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, router, usePage } from '@inertiajs/react';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ProductCard } from '@/components/product/product-card';
import type { ProductCardProduct } from '@/components/product/product-card';
import { ProductGrid } from '@/components/product/product-grid';
import { Badge } from '@/components/ui/badge';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
} from '@/components/workspace';
import { home } from '@/routes';
import {
    index as wishlistIndex,
    toggle as wishlistToggle,
} from '@/routes/wishlist';
import type { Auth } from '@/types';

type WishlistPaginator = {
    data: ProductCardProduct[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type PageProps = {
    auth: Auth;
    products: WishlistPaginator;
} & SharedPageProps;

export default function WishlistIndex() {
    const { products } = usePage<PageProps>().props;
    const [items, setItems] = useState(products.data);
    const [syncedItems, setSyncedItems] = useState(products.data);

    if (syncedItems !== products.data) {
        setSyncedItems(products.data);
        setItems(products.data);
    }

    const removedCount = products.data.length - items.length;
    const displayTotal = Math.max(0, products.total - removedCount);

    const pageHref = (page: number) =>
        wishlistIndex({
            query: {
                page: page > 1 ? page : undefined,
            },
        }).url;

    const handleWishlistToggle = (
        product: ProductCardProduct,
        next: boolean,
    ) => {
        if (next) {
            return;
        }

        const previous = items;
        setItems((current) => current.filter((item) => item.id !== product.id));
        router.post(
            wishlistToggle(product.slug).url,
            {},
            {
                preserveScroll: true,
                preserveUrl: true,
                onSuccess: () => {
                    toast.success('Dihapus dari wishlist');
                },
                onError: () => {
                    setItems(previous);
                    toast.error('Gagal menghapus dari wishlist');
                },
            },
        );
    };

    return (
        <>
            <Head title="Wishlist" />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                <header className="border-b border-[#E6E2D8] pb-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                            Wishlist Saya
                        </h1>
                        <Badge variant="default" className="tabular-nums">
                            {displayTotal} produk
                        </Badge>
                    </div>
                    <p className="mt-1 text-sm text-[#4B5563]">
                        Produk favorit yang kamu simpan untuk dibeli nanti.
                    </p>
                </header>

                {items.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={Heart}
                        title="Wishlist kamu masih kosong"
                        description="Ketuk ikon hati pada produk di katalog untuk menyimpannya di sini."
                        action={{
                            label: 'Jelajahi Katalog',
                            href: home(),
                        }}
                        className="border-[#E6E2D8]"
                    />
                ) : (
                    <ProductGrid>
                        {items.map((product, index) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                priority={index < 2}
                                onWishlistToggle={handleWishlistToggle}
                            />
                        ))}
                    </ProductGrid>
                )}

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
                    total={displayTotal}
                    itemLabel="produk"
                    className="border-[#E6E2D8]"
                />
            </div>
        </>
    );
}

WishlistIndex.layout = {
    breadcrumbs: [
        {
            title: 'Wishlist',
            href: wishlistIndex(),
        },
    ],
};
