import { Form, Head, Link } from '@inertiajs/react';
import { CircleDollarSign, Clock3, ImagePlus, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import { ProductVariantsEditor } from '@/components/product/product-variants-editor';
import { Button } from '@/components/ui/button';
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
} from '@/components/workspace';
import {
    create as sellerProductsCreate,
    index as sellerProductsIndex,
    store as sellerProductsStore,
} from '@/routes/seller/products';

type CategoryOption = {
    id: number;
    name: string;
    slug: string;
};

type SellerProductCreateProps = {
    categories: CategoryOption[];
    upJurusans: { id: number; name: string }[];
};

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function SellerProductCreate({
    categories,
    upJurusans,
}: SellerProductCreateProps) {
    const [categoryId, setCategoryId] = useState('');
    const [salesMethod, setSalesMethod] = useState('self_managed');
    const [fulfillmentType, setFulfillmentType] = useState('ready_stock');
    const [status, setStatus] = useState('pending');
    const [upJurusanId, setUpJurusanId] = useState('');
    const [hasVariants, setHasVariants] = useState(false);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [imageError, setImageError] = useState('');

    useEffect(() => {
        return () => {
            if (imagePreview) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);

    const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        setImageError('');

        if (imagePreview) {
            URL.revokeObjectURL(imagePreview);
            setImagePreview(null);
        }

        if (!file) {
            return;
        }

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            setImageError('Format gambar harus JPG, JPEG, PNG, atau WEBP.');
            event.target.value = '';

            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            setImageError('Ukuran gambar maksimal 2 MB.');
            event.target.value = '';

            return;
        }

        setImagePreview(URL.createObjectURL(file));
    };

    return (
        <WorkspacePage maxWidth="4xl">
            <Head title="Tambah Produk" />

            <WorkspaceHeader
                backHref={sellerProductsIndex().url}
                backLabel="Daftar Produk"
                title="Tambah Produk"
                description="Produk jual mandiri direview super admin, sedangkan titip barang direview admin jurusan."
            />

            <Form
                {...sellerProductsStore.form()}
                disableWhileProcessing
                className="space-y-6"
            >
                {({ processing, errors }) => (
                    <>
                        <WorkspaceSection
                            title="Informasi Dasar"
                            description="Nama, kategori, dan deskripsi produk."
                        >
                            <div className="space-y-5">
                                <div className="grid gap-5 md:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="name"
                                            className="text-sm font-medium text-ink"
                                        >
                                            Nama Produk
                                        </Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            required
                                            autoFocus
                                            maxLength={120}
                                            placeholder="Contoh: Pulpen Gel Hitam"
                                            aria-invalid={Boolean(errors.name)}
                                            aria-describedby={
                                                errors.name
                                                    ? 'name-error'
                                                    : undefined
                                            }
                                        />
                                        <InputError
                                            id="name-error"
                                            message={errors.name}
                                        />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="category_id"
                                            className="text-sm font-medium text-ink"
                                        >
                                            Kategori
                                        </Label>
                                        <Select
                                            name="category_id"
                                            value={categoryId}
                                            onValueChange={setCategoryId}
                                            required
                                        >
                                            <SelectTrigger
                                                id="category_id"
                                                className="w-full"
                                                aria-invalid={Boolean(
                                                    errors.category_id,
                                                )}
                                                aria-describedby={
                                                    errors.category_id
                                                        ? 'category_id-error'
                                                        : undefined
                                                }
                                            >
                                                <SelectValue placeholder="Pilih kategori" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>
                                                        Kategori
                                                    </SelectLabel>
                                                    {categories.map(
                                                        (category) => (
                                                            <SelectItem
                                                                key={
                                                                    category.id
                                                                }
                                                                value={String(
                                                                    category.id,
                                                                )}
                                                            >
                                                                {category.name}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            id="category_id-error"
                                            message={errors.category_id}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="description"
                                        className="text-sm font-medium text-ink"
                                    >
                                        Deskripsi
                                    </Label>
                                    <Textarea
                                        id="description"
                                        name="description"
                                        required
                                        minLength={10}
                                        maxLength={5000}
                                        placeholder="Jelaskan kondisi, ukuran, varian, atau catatan penting produk."
                                        aria-invalid={Boolean(
                                            errors.description,
                                        )}
                                        aria-describedby={
                                            errors.description
                                                ? 'description-error'
                                                : undefined
                                        }
                                        className="min-h-24"
                                    />
                                    <InputError
                                        id="description-error"
                                        message={errors.description}
                                    />
                                </div>
                            </div>
                        </WorkspaceSection>

                        <WorkspaceSection
                            title="Harga & Stok"
                            description="Metode penjualan, harga, dan ketersediaan produk."
                        >
                            <div className="space-y-5">
                                <div className="grid gap-5 md:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="sales_method"
                                            className="text-sm font-medium text-ink"
                                        >
                                            Metode Penjualan
                                        </Label>
                                        <Select
                                            name="sales_method"
                                            value={salesMethod}
                                            onValueChange={setSalesMethod}
                                            required
                                        >
                                            <SelectTrigger
                                                id="sales_method"
                                                className="w-full"
                                                aria-invalid={Boolean(
                                                    errors.sales_method,
                                                )}
                                                aria-describedby={
                                                    errors.sales_method
                                                        ? 'sales_method-error'
                                                        : undefined
                                                }
                                            >
                                                <SelectValue placeholder="Pilih metode penjualan" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>
                                                        Metode Penjualan
                                                    </SelectLabel>
                                                    <SelectItem value="self_managed">
                                                        Jual Mandiri
                                                    </SelectItem>
                                                    <SelectItem value="up_jurusan">
                                                        Titip ke UP Jurusan
                                                    </SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            id="sales_method-error"
                                            message={errors.sales_method}
                                        />
                                    </div>

                                    {salesMethod === 'up_jurusan' ? (
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="status-note"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Status Produk
                                            </Label>
                                            <div
                                                id="status-note"
                                                className="rounded-[16px] bg-brand-soft px-3 py-2.5 text-sm text-ink"
                                            >
                                                Status otomatis diajukan ke
                                                admin jurusan.
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="status"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Status Produk
                                            </Label>
                                            <Select
                                                name="status"
                                                value={status}
                                                onValueChange={setStatus}
                                                required
                                            >
                                                <SelectTrigger
                                                    id="status"
                                                    className="w-full"
                                                    aria-invalid={Boolean(
                                                        errors.status,
                                                    )}
                                                    aria-describedby={
                                                        errors.status
                                                            ? 'status-error'
                                                            : undefined
                                                    }
                                                >
                                                    <SelectValue placeholder="Pilih status produk" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectLabel>
                                                            Status Produk
                                                        </SelectLabel>
                                                        <SelectItem value="pending">
                                                            Ajukan Review
                                                        </SelectItem>
                                                        <SelectItem value="draft">
                                                            Simpan Draft
                                                        </SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                id="status-error"
                                                message={errors.status}
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="grid gap-5 md:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="fulfillment_type"
                                            className="text-sm font-medium text-ink"
                                        >
                                            Sistem Pemesanan
                                        </Label>
                                        <Select
                                            name="fulfillment_type"
                                            value={fulfillmentType}
                                            onValueChange={setFulfillmentType}
                                            required
                                        >
                                            <SelectTrigger
                                                id="fulfillment_type"
                                                className="w-full"
                                                aria-invalid={Boolean(
                                                    errors.fulfillment_type,
                                                )}
                                                aria-describedby={
                                                    errors.fulfillment_type
                                                        ? 'fulfillment_type-error'
                                                        : undefined
                                                }
                                            >
                                                <SelectValue placeholder="Pilih sistem pemesanan" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>
                                                        Sistem Pemesanan
                                                    </SelectLabel>
                                                    <SelectItem value="ready_stock">
                                                        Ready Stock
                                                    </SelectItem>
                                                    <SelectItem value="pre_order">
                                                        Pre-Order
                                                    </SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            id="fulfillment_type-error"
                                            message={errors.fulfillment_type}
                                        />
                                    </div>

                                    {hasVariants ? (
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="price-note"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Harga (Rp)
                                            </Label>
                                            <div
                                                id="price-note"
                                                className="rounded-[16px] bg-brand-soft px-3 py-2.5 text-sm text-ink"
                                            >
                                                Harga diatur per varian. Katalog
                                                menampilkan harga termurah.
                                            </div>
                                            <InputError
                                                message={errors.price}
                                            />
                                        </div>
                                    ) : (
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="price"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Harga (Rp)
                                            </Label>
                                            <div className="relative">
                                                <CircleDollarSign
                                                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
                                                    aria-hidden="true"
                                                />
                                                <Input
                                                    id="price"
                                                    name="price"
                                                    type="number"
                                                    required
                                                    min={1}
                                                    max={100000000}
                                                    step={1}
                                                    inputMode="numeric"
                                                    placeholder="5000"
                                                    className="pl-9 tabular-nums"
                                                    aria-invalid={Boolean(
                                                        errors.price,
                                                    )}
                                                    aria-describedby={
                                                        errors.price
                                                            ? 'price-error'
                                                            : undefined
                                                    }
                                                />
                                            </div>
                                            <InputError
                                                id="price-error"
                                                message={errors.price}
                                            />
                                        </div>
                                    )}

                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="original_price"
                                            className="text-sm font-medium text-ink"
                                        >
                                            Harga Sebelum Diskon (Rp)
                                        </Label>
                                        <div className="relative">
                                            <CircleDollarSign
                                                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
                                                aria-hidden="true"
                                            />
                                            <Input
                                                id="original_price"
                                                name="original_price"
                                                type="number"
                                                min={1}
                                                max={100000000}
                                                step={1}
                                                inputMode="numeric"
                                                placeholder="10000"
                                                className="pl-9 tabular-nums"
                                                aria-invalid={Boolean(
                                                    errors.original_price,
                                                )}
                                                aria-describedby={
                                                    errors.original_price
                                                        ? 'original_price-error'
                                                        : undefined
                                                }
                                            />
                                        </div>
                                        <p className="text-xs text-subtle">
                                            Kosongkan jika produk tidak diskon.
                                        </p>
                                        <InputError
                                            id="original_price-error"
                                            message={errors.original_price}
                                        />
                                    </div>

                                    {!hasVariants &&
                                        salesMethod === 'self_managed' &&
                                        fulfillmentType === 'ready_stock' && (
                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="stock"
                                                    className="text-sm font-medium text-ink"
                                                >
                                                    Stok Awal
                                                </Label>
                                                <Input
                                                    id="stock"
                                                    name="stock"
                                                    type="number"
                                                    required
                                                    min={0}
                                                    max={100000}
                                                    step={1}
                                                    inputMode="numeric"
                                                    placeholder="10"
                                                    aria-invalid={Boolean(
                                                        errors.stock,
                                                    )}
                                                    aria-describedby={
                                                        errors.stock
                                                            ? 'stock-error'
                                                            : undefined
                                                    }
                                                />
                                                <InputError
                                                    id="stock-error"
                                                    message={errors.stock}
                                                />
                                            </div>
                                        )}

                                    {!hasVariants &&
                                        salesMethod === 'up_jurusan' &&
                                        fulfillmentType === 'ready_stock' && (
                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="requested_quantity"
                                                    className="text-sm font-medium text-ink"
                                                >
                                                    Jumlah Titip
                                                </Label>
                                                <Input
                                                    id="requested_quantity"
                                                    name="requested_quantity"
                                                    type="number"
                                                    required
                                                    min={1}
                                                    max={100000}
                                                    step={1}
                                                    inputMode="numeric"
                                                    placeholder="20"
                                                    aria-invalid={Boolean(
                                                        errors.requested_quantity,
                                                    )}
                                                    aria-describedby={
                                                        errors.requested_quantity
                                                            ? 'requested_quantity-error'
                                                            : undefined
                                                    }
                                                />
                                                <InputError
                                                    id="requested_quantity-error"
                                                    message={
                                                        errors.requested_quantity
                                                    }
                                                />
                                            </div>
                                        )}
                                </div>
                            </div>
                        </WorkspaceSection>

                        <WorkspaceSection
                            title="Varian"
                            description="Opsional. Setiap varian punya harga dan stok sendiri."
                        >
                            <ProductVariantsEditor
                                enabled={hasVariants}
                                onEnabledChange={setHasVariants}
                                stockMode={
                                    fulfillmentType === 'pre_order'
                                        ? 'none'
                                        : salesMethod === 'up_jurusan'
                                          ? 'consignment'
                                          : 'stock'
                                }
                                errors={errors}
                            />
                        </WorkspaceSection>

                        <WorkspaceSection
                            title="Media & Pengaturan"
                            description="Gambar produk, tujuan UP Jurusan, dan opsi pre-order."
                        >
                            <div className="space-y-5">
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="image"
                                        className="text-sm font-medium text-ink"
                                    >
                                        Gambar Produk
                                    </Label>
                                    <div className="relative">
                                        <ImagePlus
                                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
                                            aria-hidden="true"
                                        />
                                        <Input
                                            id="image"
                                            name="image"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handleImageChange}
                                            className="pl-9"
                                            aria-invalid={Boolean(
                                                imageError || errors.image,
                                            )}
                                            aria-describedby="image-error"
                                        />
                                    </div>
                                    <p className="text-xs text-subtle">
                                        Maksimal 2 MB. Format JPG, JPEG, PNG,
                                        atau WEBP.
                                    </p>
                                    {imagePreview && (
                                        <img
                                            src={imagePreview}
                                            alt="Pratinjau gambar produk"
                                            className="h-32 w-32 rounded-[16px] border border-line/60 object-cover"
                                        />
                                    )}
                                    <InputError
                                        id="image-error"
                                        message={imageError || errors.image}
                                    />
                                </div>

                                {salesMethod === 'up_jurusan' && (
                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="up_jurusan_id"
                                            className="text-sm font-medium text-ink"
                                        >
                                            UP Jurusan
                                        </Label>
                                        <Select
                                            name="up_jurusan_id"
                                            value={upJurusanId}
                                            onValueChange={setUpJurusanId}
                                            required
                                        >
                                            <SelectTrigger
                                                id="up_jurusan_id"
                                                className="w-full"
                                                aria-invalid={Boolean(
                                                    errors.up_jurusan_id,
                                                )}
                                                aria-describedby={
                                                    errors.up_jurusan_id
                                                        ? 'up_jurusan_id-error'
                                                        : undefined
                                                }
                                            >
                                                <SelectValue placeholder="Pilih UP Jurusan" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>
                                                        UP Jurusan
                                                    </SelectLabel>
                                                    {upJurusans.map((up) => (
                                                        <SelectItem
                                                            key={up.id}
                                                            value={String(
                                                                up.id,
                                                            )}
                                                        >
                                                            {up.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            id="up_jurusan_id-error"
                                            message={errors.up_jurusan_id}
                                        />
                                    </div>
                                )}

                                {fulfillmentType === 'pre_order' && (
                                    <div className="grid gap-5 md:grid-cols-2">
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="pre_order_estimate_days"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Estimasi PO (hari)
                                            </Label>
                                            <div className="relative">
                                                <Clock3
                                                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
                                                    aria-hidden="true"
                                                />
                                                <Input
                                                    id="pre_order_estimate_days"
                                                    name="pre_order_estimate_days"
                                                    type="number"
                                                    required
                                                    min={1}
                                                    max={365}
                                                    step={1}
                                                    inputMode="numeric"
                                                    placeholder="7"
                                                    className="pl-9"
                                                    aria-invalid={Boolean(
                                                        errors.pre_order_estimate_days,
                                                    )}
                                                    aria-describedby={
                                                        errors.pre_order_estimate_days
                                                            ? 'pre_order_estimate_days-error'
                                                            : undefined
                                                    }
                                                />
                                            </div>
                                            <InputError
                                                id="pre_order_estimate_days-error"
                                                message={
                                                    errors.pre_order_estimate_days
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="pre_order_note"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Catatan PO
                                            </Label>
                                            <Input
                                                id="pre_order_note"
                                                name="pre_order_note"
                                                maxLength={255}
                                                placeholder="Contoh: Diproduksi setelah kuota pesanan terkumpul"
                                                aria-invalid={Boolean(
                                                    errors.pre_order_note,
                                                )}
                                                aria-describedby={
                                                    errors.pre_order_note
                                                        ? 'pre_order_note-error'
                                                        : undefined
                                                }
                                            />
                                            <InputError
                                                id="pre_order_note-error"
                                                message={errors.pre_order_note}
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="pre_order_deadline"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Deadline PO
                                            </Label>
                                            <Input
                                                id="pre_order_deadline"
                                                name="pre_order_deadline"
                                                type="date"
                                                aria-invalid={Boolean(
                                                    errors.pre_order_deadline,
                                                )}
                                                aria-describedby={
                                                    errors.pre_order_deadline
                                                        ? 'pre_order_deadline-error'
                                                        : undefined
                                                }
                                            />
                                            <InputError
                                                id="pre_order_deadline-error"
                                                message={
                                                    errors.pre_order_deadline
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="pre_order_min_quantity"
                                                className="text-sm font-medium text-ink"
                                            >
                                                Minimum Kuota
                                            </Label>
                                            <Input
                                                id="pre_order_min_quantity"
                                                name="pre_order_min_quantity"
                                                type="number"
                                                min={1}
                                                max={100000}
                                                step={1}
                                                inputMode="numeric"
                                                placeholder="Opsional"
                                                aria-invalid={Boolean(
                                                    errors.pre_order_min_quantity,
                                                )}
                                                aria-describedby={
                                                    errors.pre_order_min_quantity
                                                        ? 'pre_order_min_quantity-error'
                                                        : undefined
                                                }
                                            />
                                            <InputError
                                                id="pre_order_min_quantity-error"
                                                message={
                                                    errors.pre_order_min_quantity
                                                }
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </WorkspaceSection>

                        <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-3 rounded-[24px] border border-line/60 bg-white/85 p-4 backdrop-blur-[20px]">
                            <Button
                                asChild
                                type="button"
                                variant="outline"
                                className="min-h-11 sm:min-h-9"
                            >
                                <Link href={sellerProductsIndex()}>Batal</Link>
                            </Button>
                            <Button
                                type="submit"
                                className="min-h-11 font-semibold sm:min-h-9"
                                disabled={processing}
                                aria-busy={processing}
                            >
                                {processing ? (
                                    <Spinner
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Save
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                Simpan Produk
                            </Button>
                        </div>
                    </>
                )}
            </Form>
        </WorkspacePage>
    );
}

SellerProductCreate.layout = {
    breadcrumbs: [
        {
            title: 'Produk Seller',
            href: sellerProductsIndex(),
        },
        {
            title: 'Tambah Produk',
            href: sellerProductsCreate(),
        },
    ],
};
