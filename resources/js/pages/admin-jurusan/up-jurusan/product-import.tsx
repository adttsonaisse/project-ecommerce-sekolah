import { Head } from '@inertiajs/react';
import { ProductBulkImportWorkspace } from '@/components/products/product-bulk-import-workspace';
import type {
    ImportBatchProduct,
    ImportBatchSummary,
} from '@/components/products/product-bulk-import-workspace';
import { show as upJurusanShow } from '@/routes/admin-jurusan/up-jurusan';
import {
    store as importStore,
    template as importTemplate,
} from '@/routes/admin-jurusan/up-jurusan/products/import';
import { store as photosStore } from '@/routes/admin-jurusan/up-jurusan/products/import/photos';

type Props = {
    upJurusan: {
        id: number;
        name: string;
    };
    batchProducts: ImportBatchProduct[];
    importSummary: ImportBatchSummary | null;
    hasActiveBatch: boolean;
};

export default function AdminJurusanUpJurusanProductImport({
    upJurusan,
    batchProducts,
    importSummary,
    hasActiveBatch,
}: Props) {
    return (
        <>
            <Head title={`Import Produk — ${upJurusan.name}`} />
            <ProductBulkImportWorkspace
                mode="up_jurusan"
                title={`Import Produk ${upJurusan.name}`}
                description="Import banyak produk UP Jurusan dari Excel lalu pasang fotonya sekaligus sebelum dipublikasikan."
                backHref={upJurusanShow(upJurusan.id).url}
                backLabel={`Kembali ke ${upJurusan.name}`}
                templateUrl={importTemplate(upJurusan.id).url}
                importActionUrl={importStore(upJurusan.id).url}
                photosActionUrl={photosStore(upJurusan.id).url}
                batchProducts={batchProducts}
                importSummary={importSummary}
                hasActiveBatch={hasActiveBatch}
            />
        </>
    );
}

AdminJurusanUpJurusanProductImport.layout = {
    breadcrumbs: [
        { title: 'UP Jurusan', href: '/admin-jurusan/up-jurusan' },
        { title: 'Import Produk', href: '#' },
    ],
};
