import { ProductGrid } from '@/components/product/product-grid';
import { Skeleton } from '@/components/ui/skeleton';

export function ProductCardSkeleton() {
    return (
        <div className="flex h-full flex-col gap-3 rounded-[24px] bg-white p-2 sm:rounded-[28px] sm:p-2.5">
            <Skeleton className="aspect-[22/17] w-full rounded-[18px] bg-canvas sm:rounded-[20px]" />
            <div className="flex flex-col gap-1.5 px-1 sm:px-1.5">
                <Skeleton className="h-3 w-20 bg-canvas" />
                <Skeleton className="h-4 w-4/5 bg-canvas" />
            </div>
            <div className="mt-auto flex items-center gap-2 pl-1 sm:pl-1.5">
                <Skeleton className="h-4 w-20 flex-1 bg-canvas" />
                <Skeleton className="size-9 shrink-0 rounded-full bg-canvas" />
            </div>
        </div>
    );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
    return (
        <ProductGrid>
            {Array.from({ length: count }).map((_, i) => (
                <ProductCardSkeleton key={i} />
            ))}
        </ProductGrid>
    );
}
