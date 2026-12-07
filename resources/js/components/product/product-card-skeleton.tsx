import { ProductGrid } from '@/components/product/product-grid';
import { Skeleton } from '@/components/ui/skeleton';

export function ProductCardSkeleton() {
    return (
        <div className="flex h-full flex-col overflow-hidden rounded-[8px] border-0 bg-[#f5f5f7]">
            <Skeleton className="aspect-square w-full rounded-none bg-[#e8e8ed]" />
            <div className="flex flex-1 flex-col gap-2.5 p-3.5 sm:p-4">
                <div className="flex justify-between gap-2">
                    <Skeleton className="h-3.5 w-20 bg-[#e8e8ed]" />
                    <Skeleton className="h-3.5 w-12 bg-[#e8e8ed]" />
                </div>
                <div className="space-y-1.5">
                    <Skeleton className="h-4 w-full bg-[#e8e8ed]" />
                    <Skeleton className="h-4 w-4/5 bg-[#e8e8ed]" />
                </div>
                <Skeleton className="h-5 w-24 bg-[#e8e8ed]" />
                <div className="mt-auto space-y-2.5 pt-2.5">
                    <Skeleton className="h-3.5 w-28 bg-[#e8e8ed]" />
                    <div className="flex items-center gap-2">
                        <Skeleton className="size-10 shrink-0 rounded-[8px] bg-[#e8e8ed]" />
                        <Skeleton className="h-10 flex-1 rounded-[980px] bg-[#e8e8ed]" />
                    </div>
                </div>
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
