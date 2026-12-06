import { Head } from '@inertiajs/react';
import { ProductBulkImportWorkspace } from '@/components/products/product-bulk-import-workspace';
import type {
    ImportBatchProduct,
    ImportBatchSummary,
} from '@/components/products/product-bulk-import-workspace';
import { index as sellerProductsIndex } from '@/routes/seller/products';
import {
    store as importStore,
    template as importTemplate,
} from '@/routes/seller/products/import';
import { store as photosStore } from '@/routes/seller/products/import/photos';

type Props = {
    batchProducts: ImportBatchProduct[];
    importSummary: ImportBatchSummary | null;
    hasActiveBatch: boolean;
};

export default function SellerProductsImport({
    batchProducts,
    importSummary,
    hasActiveBatch,
}: Props) {
    return (
        <>
            <Head title="Import Produk Excel" />
            <ProductBulkImportWorkspace
                mode="seller"
                title="Import Produk Massal"
                description="Import daftar produk dari Excel lalu lengkapi fotonya sekaligus sebelum diajukan moderasi."
                backHref={sellerProductsIndex().url}
                backLabel="Daftar Produk"
                templateUrl={importTemplate().url}
                importActionUrl={importStore().url}
                photosActionUrl={photosStore().url}
                batchProducts={batchProducts}
                importSummary={importSummary}
                hasActiveBatch={hasActiveBatch}
            />
        </>
    );
}

SellerProductsImport.layout = {
    breadcrumbs: [
        { title: 'Produk', href: '/seller/products' },
        { title: 'Import Excel', href: '/seller/products/import' },
    ],
};
