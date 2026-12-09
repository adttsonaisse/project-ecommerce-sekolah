import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    Boxes,
    Download,
    FileSpreadsheet,
    FileText,
    ImagePlus,
    PackagePlus,
    Search,
    Tag,
    UserPlus,
    Wallet,
    Warehouse,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { UpJurusanRevenueChart } from '@/components/admin-jurusan/up-jurusan/revenue-chart';
import { UpJurusanSummary } from '@/components/admin-jurusan/up-jurusan/summary';
import InputError from '@/components/input-error';
import { VariantStockChips } from '@/components/product/variant-stock-chips';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { exportMethod as upJurusanProductsExport } from '@/routes/admin-jurusan/up-jurusan/products';
import { index as upJurusanProductsImport } from '@/routes/admin-jurusan/up-jurusan/products/import';

type UpJurusan = {
    id: number;
    name: string;
    description: string | null;
    picket_officers: {
        id: number;
        name: string;
        email: string;
        up_jurusan_id: number | null;
    }[];
    products: {
        id: number;
        name: string;
        category_name: string;
        price: number;
        stock: number;
        variant_label: string | null;
        variants: { id: number; name: string; price: number; stock: number }[];
        status: { code: string; label: string };
    }[];
    revenue_chart: { day: string; revenue: number }[];
    summary: {
        revenue_7_days: number;
        up_product_count: number;
        active_consignment_count: number;
        available_stock: number;
        picket_names: string[];
    };
};

type Props = {
    upJurusan: UpJurusan;
    categories: { id: number; name: string }[];
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

export default function UpJurusanShow({ upJurusan: up, categories }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const hasPicket = up.picket_officers.length > 0;
    const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
    const [productSearch, setProductSearch] = useState('');
    const [previewName, setPreviewName] = useState('');
    const [previewDescription, setPreviewDescription] = useState('');
    const [previewPrice, setPreviewPrice] = useState('');
    const [previewStock, setPreviewStock] = useState('');
    const [previewCategoryId, setPreviewCategoryId] = useState('');
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [imageInputKey, setImageInputKey] = useState(0);
    const previewImageUrlRef = useRef<string | null>(null);
    const [, setIsCategoryOpen] = useState(false);
    const selectOpenRef = useRef(false);

    const handleCategoryOpen = (open: boolean) => {
        selectOpenRef.current = open;
        setIsCategoryOpen(open);
    };

    const resetPreviewImage = () => {
        if (previewImageUrlRef.current) {
            URL.revokeObjectURL(previewImageUrlRef.current);
            previewImageUrlRef.current = null;
        }

        setPreviewImage(null);
        setImageInputKey((key) => key + 1);
    };

    const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;

        if (previewImageUrlRef.current) {
            URL.revokeObjectURL(previewImageUrlRef.current);
            previewImageUrlRef.current = null;
        }

        if (file) {
            const url = URL.createObjectURL(file);
            previewImageUrlRef.current = url;
            setPreviewImage(url);
        } else {
            setPreviewImage(null);
        }
    };

    useEffect(
        () => () => {
            if (previewImageUrlRef.current) {
                URL.revokeObjectURL(previewImageUrlRef.current);
            }
        },
        [],
    );

    const filteredProducts = useMemo(() => {
        if (!productSearch) {
            return up.products;
        }

        const q = productSearch.toLowerCase();

        return up.products.filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.category_name.toLowerCase().includes(q),
        );
    }, [up.products, productSearch]);

    return (
        <WorkspacePage>
            <Head title={up.name} />

            <WorkspaceHeader
                backHref="/admin-jurusan/up-jurusan"
                backLabel="UP Jurusan"
                title={up.name}
                description={
                    up.description ||
                    'Kelola petugas piket, produk UP, omzet, dan stok tersedia.'
                }
                badge={<WorkspaceStatusBadge tone="success" label="Aktif" />}
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            <section className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.8fr)]">
                <UpJurusanRevenueChart up={up} />
                <UpJurusanSummary up={up} />
            </section>

            <WorkspaceSection
                title="Petugas Piket Unit Produksi"
                description="Satu petugas piket bertugas mengelola POS dan penerimaan titipan pada unit produksi ini."
            >
                {hasPicket ? (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                        {up.picket_officers.map((picket) => (
                            <div
                                key={picket.id}
                                className="flex items-center gap-3 rounded-[16px] bg-canvas p-3.5"
                            >
                                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                                    {picket.name.charAt(0).toUpperCase()}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-ink">
                                        {picket.name}
                                    </p>
                                    <p className="truncate text-xs text-subtle">
                                        {picket.email}
                                    </p>
                                </div>
                                <WorkspaceStatusBadge
                                    tone="success"
                                    label="Terhubung"
                                />
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col gap-3 rounded-[16px] bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm leading-6 text-ink">
                            Belum ada petugas piket yang ditugaskan. Akun baru
                            otomatis terhubung ke{' '}
                            <span className="font-semibold">{up.name}</span>.
                        </p>
                        <Button asChild className="shrink-0">
                            <Link href="/admin-jurusan/picket-officer/create">
                                <UserPlus className="size-4" />
                                Buat Akun Piket
                            </Link>
                        </Button>
                    </div>
                )}
            </WorkspaceSection>

            <WorkspaceSection
                title={`Produk Milik ${up.name}`}
                description={`Menampilkan ${filteredProducts.length} dari ${up.products.length} produk unit produksi.`}
                headerAction={
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                        {up.products.length > 3 && (
                            <div className="relative w-full sm:w-64">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
                                <Input
                                    value={productSearch}
                                    onChange={(e) =>
                                        setProductSearch(e.target.value)
                                    }
                                    placeholder="Cari produk atau kategori"
                                    className="pl-9"
                                    aria-label="Cari produk UP"
                                />
                            </div>
                        )}
                        <Button
                            asChild
                            variant="outline"
                            className="w-full sm:w-auto"
                        >
                            <a
                                href={upJurusanProductsExport.url(up.id)}
                                download
                            >
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Export Excel
                            </a>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="w-full sm:w-auto"
                        >
                            <Link href={upJurusanProductsImport(up.id)}>
                                <FileSpreadsheet className="size-4" />
                                Import Excel
                            </Link>
                        </Button>
                        <Dialog
                            open={isProductDialogOpen}
                            onOpenChange={(open) => {
                                setIsProductDialogOpen(open);

                                if (!open) {
                                    setPreviewName('');
                                    setPreviewDescription('');
                                    setPreviewPrice('');
                                    setPreviewStock('');
                                    setPreviewCategoryId('');
                                    resetPreviewImage();
                                    setIsCategoryOpen(false);
                                    selectOpenRef.current = false;
                                }
                            }}
                        >
                            <DialogTrigger asChild>
                                <Button className="w-full sm:w-auto">
                                    <PackagePlus className="size-4" />
                                    Tambah Produk UP
                                </Button>
                            </DialogTrigger>
                            <DialogContent
                                className="flex max-h-[90vh] flex-col gap-0 overflow-hidden bg-canvas p-0 sm:max-w-xl"
                                onInteractOutside={(e) => {
                                    if (selectOpenRef.current) {
                                        e.preventDefault();
                                    }
                                }}
                                onPointerDownOutside={(e) => {
                                    if (selectOpenRef.current) {
                                        e.preventDefault();
                                    }
                                }}
                            >
                                <DialogHeader className="shrink-0 border-b border-line/60 p-6 pb-4 text-left">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1">
                                            <DialogTitle className="text-base font-semibold text-ink">
                                                Tambah Produk UP
                                            </DialogTitle>
                                            <DialogDescription className="mt-1 text-sm leading-6 text-subtle">
                                                Produk milik{' '}
                                                <span className="font-medium text-ink">
                                                    {up.name}
                                                </span>{' '}
                                                langsung aktif di POS dan
                                                katalog.
                                            </DialogDescription>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className="shrink-0 gap-1"
                                        >
                                            <Warehouse className="size-3.5" />
                                            {up.name}
                                        </Badge>
                                    </div>
                                </DialogHeader>
                                <Form
                                    action="/admin-jurusan/products"
                                    method="post"
                                    resetOnSuccess
                                    onSuccess={() => {
                                        setIsProductDialogOpen(false);
                                        setPreviewName('');
                                        setPreviewDescription('');
                                        setPreviewPrice('');
                                        setPreviewStock('');
                                        setPreviewCategoryId('');
                                        resetPreviewImage();
                                        setIsCategoryOpen(false);
                                        selectOpenRef.current = false;
                                    }}
                                    className="flex min-h-0 flex-1 flex-col"
                                >
                                    {({ errors, processing }) => {
                                        const selectedCategoryName =
                                            categories.find(
                                                (c) =>
                                                    String(c.id) ===
                                                    previewCategoryId,
                                            )?.name ?? '';
                                        const priceNum = Number(previewPrice);
                                        const hasPrice =
                                            previewPrice !== '' &&
                                            !Number.isNaN(priceNum) &&
                                            priceNum > 0;
                                        const stockNum = Number(previewStock);
                                        const hasStock =
                                            previewStock !== '' &&
                                            !Number.isNaN(stockNum);

                                        return (
                                            <>
                                                <div className="flex-1 space-y-6 overflow-y-auto p-6">
                                                    <input
                                                        type="hidden"
                                                        name="up_jurusan_id"
                                                        value={up.id}
                                                        readOnly
                                                    />

                                                    <div className="space-y-4">
                                                        <div className="flex items-center gap-2 border-b border-line/60 pb-2">
                                                            <Tag className="size-4 text-subtle" />
                                                            <h4 className="text-sm font-semibold text-ink">
                                                                Informasi Produk
                                                            </h4>
                                                            <span className="ml-auto text-xs text-subtle">
                                                                * wajib
                                                            </span>
                                                        </div>
                                                        <div className="grid gap-4 sm:grid-cols-2">
                                                            <div className="grid gap-2">
                                                                <Label
                                                                    htmlFor={`product-name-${up.id}`}
                                                                    className="text-sm font-medium text-ink"
                                                                >
                                                                    Nama produk
                                                                    *
                                                                </Label>
                                                                <Input
                                                                    id={`product-name-${up.id}`}
                                                                    name="name"
                                                                    placeholder="Contoh: Risol Mayo"
                                                                    required
                                                                    maxLength={
                                                                        120
                                                                    }
                                                                    value={
                                                                        previewName
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        setPreviewName(
                                                                            e
                                                                                .target
                                                                                .value,
                                                                        )
                                                                    }
                                                                    aria-invalid={Boolean(
                                                                        errors.name,
                                                                    )}
                                                                />
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <InputError
                                                                        message={
                                                                            errors.name
                                                                        }
                                                                    />
                                                                    <span className="ml-auto text-xs text-subtle tabular-nums">
                                                                        {
                                                                            previewName.length
                                                                        }
                                                                        /120
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="grid gap-2">
                                                                <Label
                                                                    htmlFor={`product-category-${up.id}`}
                                                                    className="text-sm font-medium text-ink"
                                                                >
                                                                    Kategori *
                                                                </Label>
                                                                <Select
                                                                    name="category_id"
                                                                    required
                                                                    value={
                                                                        previewCategoryId
                                                                    }
                                                                    onValueChange={
                                                                        setPreviewCategoryId
                                                                    }
                                                                    onOpenChange={
                                                                        handleCategoryOpen
                                                                    }
                                                                >
                                                                    <SelectTrigger
                                                                        id={`product-category-${up.id}`}
                                                                        aria-invalid={Boolean(
                                                                            errors.category_id,
                                                                        )}
                                                                        className="w-full"
                                                                    >
                                                                        <SelectValue placeholder="Pilih kategori" />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        <SelectGroup>
                                                                            <SelectLabel>
                                                                                Kategori
                                                                            </SelectLabel>
                                                                            {categories.map(
                                                                                (
                                                                                    category,
                                                                                ) => (
                                                                                    <SelectItem
                                                                                        key={
                                                                                            category.id
                                                                                        }
                                                                                        value={String(
                                                                                            category.id,
                                                                                        )}
                                                                                    >
                                                                                        {
                                                                                            category.name
                                                                                        }
                                                                                    </SelectItem>
                                                                                ),
                                                                            )}
                                                                        </SelectGroup>
                                                                    </SelectContent>
                                                                </Select>
                                                                <InputError
                                                                    message={
                                                                        errors.category_id
                                                                    }
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-3">
                                                        <div className="flex items-center gap-2 border-b border-line/60 pb-2">
                                                            <FileText className="size-4 text-subtle" />
                                                            <h4 className="text-sm font-semibold text-ink">
                                                                Detail Produk
                                                            </h4>
                                                        </div>
                                                        <div className="grid gap-2">
                                                            <Label
                                                                htmlFor={`product-description-${up.id}`}
                                                                className="text-sm font-medium text-ink"
                                                            >
                                                                Deskripsi *
                                                            </Label>
                                                            <Textarea
                                                                id={`product-description-${up.id}`}
                                                                name="description"
                                                                placeholder="Tulis bahan, varian, dan catatan penting untuk kasir dan pembeli..."
                                                                required
                                                                maxLength={5000}
                                                                rows={4}
                                                                value={
                                                                    previewDescription
                                                                }
                                                                onChange={(e) =>
                                                                    setPreviewDescription(
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                aria-invalid={Boolean(
                                                                    errors.description,
                                                                )}
                                                                className="min-h-24"
                                                            />
                                                            <div className="flex items-center justify-between gap-2">
                                                                <InputError
                                                                    message={
                                                                        errors.description
                                                                    }
                                                                />
                                                                <span className="ml-auto text-xs text-subtle tabular-nums">
                                                                    {
                                                                        previewDescription.length
                                                                    }
                                                                    /5000
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-3">
                                                        <div className="flex items-center gap-2 border-b border-line/60 pb-2">
                                                            <ImagePlus className="size-4 text-subtle" />
                                                            <h4 className="text-sm font-semibold text-ink">
                                                                Gambar Produk
                                                            </h4>
                                                            <span className="ml-auto text-xs text-subtle">
                                                                * wajib
                                                            </span>
                                                        </div>
                                                        <div className="flex items-start gap-3">
                                                            <div className="grid aspect-[3/4] w-14 shrink-0 place-items-center overflow-hidden rounded-[14px] border border-line/60 bg-white text-subtle">
                                                                {previewImage ? (
                                                                    <img
                                                                        src={
                                                                            previewImage
                                                                        }
                                                                        alt="Preview gambar produk"
                                                                        className="size-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <ImagePlus className="size-6" />
                                                                )}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <Input
                                                                    key={`product-image-${up.id}-${imageInputKey}`}
                                                                    id={`product-image-${up.id}`}
                                                                    name="image"
                                                                    type="file"
                                                                    accept="image/jpeg,image/png,image/webp"
                                                                    required
                                                                    onChange={
                                                                        handleImageChange
                                                                    }
                                                                    aria-invalid={Boolean(
                                                                        errors.image,
                                                                    )}
                                                                />
                                                                <p className="mt-1 text-xs text-subtle">
                                                                    JPG, PNG,
                                                                    atau WEBP.
                                                                    Maks 2 MB.
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <InputError
                                                            message={
                                                                errors.image
                                                            }
                                                        />
                                                    </div>

                                                    <div className="space-y-4">
                                                        <div className="flex items-center gap-2 border-b border-line/60 pb-2">
                                                            <Wallet className="size-4 text-subtle" />
                                                            <h4 className="text-sm font-semibold text-ink">
                                                                Harga & Stok
                                                            </h4>
                                                        </div>
                                                        <div className="grid gap-4 sm:grid-cols-2">
                                                            <div className="grid gap-2">
                                                                <Label
                                                                    htmlFor={`product-price-${up.id}`}
                                                                    className="text-sm font-medium text-ink"
                                                                >
                                                                    Harga (Rp) *
                                                                </Label>
                                                                <div className="relative">
                                                                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-subtle">
                                                                        Rp
                                                                    </span>
                                                                    <Input
                                                                        id={`product-price-${up.id}`}
                                                                        name="price"
                                                                        type="number"
                                                                        min={1}
                                                                        max={
                                                                            100000000
                                                                        }
                                                                        placeholder="10000"
                                                                        required
                                                                        value={
                                                                            previewPrice
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            setPreviewPrice(
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                            )
                                                                        }
                                                                        aria-invalid={Boolean(
                                                                            errors.price,
                                                                        )}
                                                                        className="pl-10 tabular-nums"
                                                                    />
                                                                </div>
                                                                <InputError
                                                                    message={
                                                                        errors.price
                                                                    }
                                                                />
                                                            </div>
                                                            <div className="grid gap-2">
                                                                <Label
                                                                    htmlFor={`product-original-price-${up.id}`}
                                                                    className="text-sm font-medium text-ink"
                                                                >
                                                                    Harga
                                                                    Sebelum
                                                                    Diskon (Rp)
                                                                </Label>
                                                                <Input
                                                                    id={`product-original-price-${up.id}`}
                                                                    name="original_price"
                                                                    type="number"
                                                                    min={1}
                                                                    max={
                                                                        100000000
                                                                    }
                                                                    placeholder="20000"
                                                                />
                                                                <InputError
                                                                    message={
                                                                        errors.original_price
                                                                    }
                                                                />
                                                            </div>
                                                            <div className="grid gap-2">
                                                                <Label
                                                                    htmlFor={`product-stock-${up.id}`}
                                                                    className="text-sm font-medium text-ink"
                                                                >
                                                                    Stok Awal *
                                                                </Label>
                                                                <div className="relative">
                                                                    <Input
                                                                        id={`product-stock-${up.id}`}
                                                                        name="stock"
                                                                        type="number"
                                                                        min={0}
                                                                        max={
                                                                            100000
                                                                        }
                                                                        placeholder="0"
                                                                        required
                                                                        value={
                                                                            previewStock
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            setPreviewStock(
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                            )
                                                                        }
                                                                        aria-invalid={Boolean(
                                                                            errors.stock,
                                                                        )}
                                                                        className="pr-14 tabular-nums"
                                                                    />
                                                                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-subtle">
                                                                        item
                                                                    </span>
                                                                </div>
                                                                <InputError
                                                                    message={
                                                                        errors.stock
                                                                    }
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-[16px] border border-dashed border-line bg-white p-4">
                                                        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-subtle uppercase">
                                                            <Boxes className="size-3.5" />
                                                            Preview Katalog &
                                                            POS
                                                        </p>
                                                        <div className="mt-3 flex gap-3 rounded-[16px] bg-canvas p-3">
                                                            <div className="grid aspect-[3/4] w-14 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-white text-subtle">
                                                                {previewImage ? (
                                                                    <img
                                                                        src={
                                                                            previewImage
                                                                        }
                                                                        alt="Preview gambar produk"
                                                                        className="size-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <PackagePlus className="size-6" />
                                                                )}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate text-sm font-semibold text-ink">
                                                                    {previewName ||
                                                                        'Nama produk akan tampil di sini'}
                                                                </p>
                                                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                                                    <Badge variant="outline">
                                                                        {selectedCategoryName ||
                                                                            'Kategori'}
                                                                    </Badge>
                                                                    <WorkspaceStatusBadge
                                                                        tone="success"
                                                                        label="Approved"
                                                                    />
                                                                </div>
                                                                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                                                                    <span className="font-semibold text-ink tabular-nums">
                                                                        {hasPrice
                                                                            ? formatRupiah(
                                                                                  priceNum,
                                                                              )
                                                                            : 'Rp -'}
                                                                    </span>
                                                                    <span className="text-subtle tabular-nums">
                                                                        Stok{' '}
                                                                        {hasStock
                                                                            ? stockNum
                                                                            : '-'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-line/60 bg-white/85 p-4 backdrop-blur-[20px] sm:flex-row sm:justify-end sm:p-6">
                                                    <DialogClose asChild>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            disabled={
                                                                processing
                                                            }
                                                        >
                                                            Batal
                                                        </Button>
                                                    </DialogClose>
                                                    <Button
                                                        type="submit"
                                                        disabled={processing}
                                                    >
                                                        {processing
                                                            ? 'Menyimpan...'
                                                            : 'Tambah Produk'}
                                                    </Button>
                                                </div>
                                            </>
                                        );
                                    }}
                                </Form>
                            </DialogContent>
                        </Dialog>
                    </div>
                }
                noPadding
            >
                {up.products.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<PackagePlus className="size-5" />}
                        title="Belum ada produk milik UP"
                        description="Tambah produk pertama agar UP bisa berjualan di POS dan katalog."
                    />
                ) : filteredProducts.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Search className="size-5" />}
                        title="Produk tidak ditemukan"
                        description={`Tidak ada produk yang cocok dengan "${productSearch}".`}
                    />
                ) : (
                    <>
                        <div className="hidden bg-canvas md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Produk
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Kategori
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Stok
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Harga
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Status
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredProducts.map((product) => (
                                        <TableRow key={product.id}>
                                            <TableCell className="px-5">
                                                <p className="font-medium text-ink">
                                                    {product.name}
                                                </p>
                                                <p className="text-xs text-subtle">
                                                    Dikelola {up.name}
                                                </p>
                                                <VariantStockChips
                                                    label={
                                                        product.variant_label
                                                    }
                                                    variants={product.variants}
                                                    surface="canvas"
                                                    className="mt-1.5"
                                                />
                                            </TableCell>
                                            <TableCell className="px-5 text-subtle">
                                                {product.category_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-right tabular-nums">
                                                <WorkspaceStatusBadge
                                                    tone={
                                                        product.stock === 0
                                                            ? 'danger'
                                                            : product.stock < 5
                                                              ? 'warning'
                                                              : 'neutral'
                                                    }
                                                    label={String(
                                                        product.stock,
                                                    )}
                                                />
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-ink tabular-nums">
                                                {product.variants.length >
                                                    0 && (
                                                    <span className="mr-1 text-xs font-semibold text-subtle">
                                                        mulai
                                                    </span>
                                                )}
                                                {formatRupiah(product.price)}
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                <WorkspaceStatusBadge
                                                    status={product.status.code}
                                                    label={product.status.label}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-line/60 bg-canvas md:hidden">
                            {filteredProducts.map((product) => (
                                <div key={product.id} className="space-y-2 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-ink">
                                                {product.name}
                                            </p>
                                            <p className="text-xs text-subtle">
                                                {product.category_name} /{' '}
                                                {up.name}
                                            </p>
                                            <VariantStockChips
                                                label={product.variant_label}
                                                variants={product.variants}
                                                surface="canvas"
                                                className="mt-1.5"
                                            />
                                        </div>
                                        <WorkspaceStatusBadge
                                            status={product.status.code}
                                            label={product.status.label}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="font-semibold text-ink tabular-nums">
                                            {product.variants.length > 0 &&
                                                'mulai '}
                                            {formatRupiah(product.price)}
                                        </span>
                                        <WorkspaceStatusBadge
                                            tone={
                                                product.stock === 0
                                                    ? 'danger'
                                                    : product.stock < 5
                                                      ? 'warning'
                                                      : 'neutral'
                                            }
                                            label={`Stok ${product.stock}`}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

UpJurusanShow.layout = {
    breadcrumbs: [
        { title: 'UP Jurusan', href: '/admin-jurusan/up-jurusan' },
        { title: 'Detail', href: '#' },
    ],
};
