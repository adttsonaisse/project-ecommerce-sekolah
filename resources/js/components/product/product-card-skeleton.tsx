import { ProductGrid } from '@/components/product/product-grid';
import { Skeleton } from '@/components/ui/skeleton';

export function ProductCardSkeleton() {
    return (
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E6E2D8] bg-white">
            <Skeleton className="aspect-square w-full rounded-none bg-[#F3F1EC]" />
            <div className="flex flex-1 flex-col gap-2.5 p-3 sm:p-4">
                <div className="flex justify-between gap-2">
                    <Skeleton className="h-3.5 w-20 bg-[#F3F1EC]" />
                    <Skeleton className="h-3.5 w-12 bg-[#F3F1EC]" />
                </div>
                <div className="space-y-1.5">
                    <Skeleton className="h-4 w-full bg-[#F3F1EC]" />
                    <Skeleton className="h-4 w-4/5 bg-[#F3F1EC]" />
                </div>
                <Skeleton className="h-5 w-24 bg-[#F3F1EC]" />
                <div className="mt-auto space-y-2.5 border-t border-[#F3F1EC] pt-2.5">
                    <Skeleton className="h-3.5 w-28 bg-[#F3F1EC]" />
                    <div className="flex items-center gap-2">
                        <Skeleton className="size-11 shrink-0 rounded-[10px] bg-[#F3F1EC]" />
                        <Skeleton className="h-11 flex-1 rounded-[10px] bg-[#F3F1EC]" />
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
