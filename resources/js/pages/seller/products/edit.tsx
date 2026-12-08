import { Form, Head, Link } from '@inertiajs/react';
import {
    CircleDollarSign,
    Clock3,
    ImagePlus,
    Info,
    Save,
    Send,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { ProductVariantsEditor } from '@/components/product/product-variants-editor';
import type { EditableVariant } from '@/components/product/product-variants-editor';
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
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { productImageUrl } from '@/lib/product-image';
import {
    index as sellerProductsIndex,
    update as sellerProductsUpdate,
} from '@/routes/seller/products';

type ProductStatus = 'draft' | 'pending' | 'approved' | 'rejected';
type FulfillmentType = 'ready_stock' | 'pre_order';

type CategoryOption = {
    id: number;
    name: string;
    slug: string;
};

type SellerProduct = {
    id: number;
    name: string;
    slug: string;
    category_id: number;
    description: string;
    price: number;
    original_price: number | null;
    stock: number;
    is_consigned: boolean;
    variant_label: string | null;
    variants: EditableVariant[];
    fulfillment_type: {
        code: FulfillmentType;
        label: string;
    };
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_min_quantity: number | null;
    pre_order_note: string | null;
    image: string | null;
    status: {
        code: ProductStatus;
        label: string;
    };
};

type SellerProductEditProps = {
    categories: CategoryOption[];
    product: SellerProduct;
};

export default function SellerProductEdit({
    categories,
    product,
}: SellerProductEditProps) {
    const [categoryId, setCategoryId] = useState(String(product.category_id));
    const [fulfillmentType, setFulfillmentType] = useState(
        product.fulfillment_type.code,
    );
    const [hasVariants, setHasVariants] = useState(product.variants.length > 0);

    return (
        <WorkspacePage maxWidth="4xl">
            <Head title={`Edit ${product.name}`} />

            <WorkspaceHeader
                backHref={sellerProductsIndex().url}
                backLabel="Daftar Produk"
                title="Edit Produk"
                description="Perbarui informasi produk toko."
                badge={
                    <WorkspaceStatusBadge
                        status={product.status.code}
                        label={product.status.label}
                    />
                }
            />

            <Form
                {...sellerProductsUpdate.form(product.id)}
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
                                            defaultValue={product.name}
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
                                        defaultValue={product.description}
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

                                <p className="text-xs text-subtle">
                                    Slug:{' '}
                                    <span className="font-mono font-medium text-ink">
                                        {product.slug}
                                    </span>
                                </p>
                            </div>
                        </WorkspaceSection>

                        <WorkspaceSection
                            title="Harga & Stok"
                            description="Harga, diskon, dan sistem pemesanan."
                        >
                            <div className="space-y-5">
                                <div className="grid gap-5 md:grid-cols-2">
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
                                                    defaultValue={product.price}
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
                                                placeholder={String(
                                                    product.price + 5000,
                                                )}
                                                defaultValue={
                                                    product.original_price ?? ''
                                                }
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
                                            Kosongkan untuk menghapus diskon.
                                        </p>
                                        <InputError
                                            id="original_price-error"
                                            message={errors.original_price}
                                        />
                                    </div>
                                </div>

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
                                        onValueChange={(value) =>
                                            setFulfillmentType(
                                                value as FulfillmentType,
                                            )
                                        }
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

                                <div className="rounded-[16px] bg-brand-soft p-4">
                                    <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                                        <Info className="size-4 shrink-0 text-brand" />
                                        Informasi Stok
                                    </p>
                                    <p className="mt-1 text-sm leading-6 text-subtle">
                                        Stok dikelola melalui menu Inventori
                                        untuk produk yang sudah disetujui.
                                    </p>
                                </div>

                                {product.status.code === 'draft' && (
                                    <div className="rounded-[16px] bg-brand-soft p-4 text-sm leading-6">
                                        <p className="font-semibold text-ink">
                                            Produk masih draf
                                        </p>
                                        <p className="mt-1 text-subtle">
                                            Simpan draf untuk melanjutkan nanti,
                                            atau ajukan produk agar masuk
                                            antrean moderasi.
                                        </p>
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
                                                    defaultValue={
                                                        product.pre_order_estimate_days ??
                                                        7
                                                    }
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
                                                defaultValue={
                                                    product.pre_order_note ?? ''
                                                }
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
                                                defaultValue={
                                                    product.pre_order_deadline ??
                                                    ''
                                                }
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
                                                defaultValue={
                                                    product.pre_order_min_quantity ??
                                                    ''
                                                }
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

                        <WorkspaceSection
                            title="Varian"
                            description={
                                product.is_consigned
                                    ? 'Varian baru diajukan sebagai titipan ke UP Jurusan. Stok varian lama diatur oleh UP.'
                                    : 'Opsional. Setiap varian punya harga dan stok sendiri.'
                            }
                        >
                            <ProductVariantsEditor
                                enabled={hasVariants}
                                onEnabledChange={setHasVariants}
                                initialLabel={product.variant_label}
                                initialVariants={product.variants}
                                stockMode={
                                    fulfillmentType === 'pre_order'
                                        ? 'none'
                                        : product.is_consigned
                                          ? 'consignment'
                                          : 'stock'
                                }
                                errors={errors}
                            />
                        </WorkspaceSection>

                        <WorkspaceSection
                            title="Media & Pengaturan"
                            description="Gambar produk dan detail pre-order."
                        >
                            <div className="space-y-4">
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor="image"
                                        className="text-sm font-medium text-ink"
                                    >
                                        Gambar Produk
                                    </Label>
                                    {product.image ? (
                                        <div className="overflow-hidden rounded-[16px] border border-line/60 bg-canvas">
                                            <img
                                                src={
                                                    productImageUrl(
                                                        product.image,
                                                    ) ?? ''
                                                }
                                                alt={`Gambar produk ${product.name}`}
                                                className="h-48 w-full object-cover object-center"
                                                loading="lazy"
                                            />
                                            <p
                                                className="truncate px-3 py-2 text-xs text-subtle"
                                                title={product.image}
                                            >
                                                Gambar saat ini: {product.image}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="grid place-items-center rounded-[16px] border border-dashed border-line bg-canvas px-4 py-8 text-center">
                                            <ImagePlus className="size-6 text-subtle" />
                                            <p className="mt-2 text-sm text-subtle">
                                                Belum ada gambar
                                            </p>
                                        </div>
                                    )}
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
                                            className="pl-9"
                                            aria-invalid={Boolean(errors.image)}
                                            aria-describedby={
                                                errors.image
                                                    ? 'image-error'
                                                    : undefined
                                            }
                                        />
                                    </div>
                                    <p className="text-xs text-subtle">
                                        Biarkan kosong jika tidak ingin
                                        mengganti gambar. Format: JPEG, PNG,
                                        WebP.
                                    </p>
                                    <InputError
                                        id="image-error"
                                        message={errors.image}
                                    />
                                </div>

                                {fulfillmentType === 'pre_order' &&
                                    product.status.code !== 'draft' && (
                                        <div className="rounded-[16px] bg-brand-soft p-3 text-sm text-ink">
                                            Pengaturan pre-order aktif. Pastikan
                                            estimasi dan deadline sesuai
                                            kemampuan produksi.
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
                            {product.status.code === 'draft' ? (
                                <>
                                    <Button
                                        type="submit"
                                        name="status"
                                        value="draft"
                                        variant="outline"
                                        className="min-h-11 sm:min-h-9"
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
                                        Simpan Draft
                                    </Button>
                                    <Button
                                        type="submit"
                                        name="status"
                                        value="pending"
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
                                            <Send
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                        Ajukan Produk
                                    </Button>
                                </>
                            ) : (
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
                                    Simpan Perubahan
                                </Button>
                            )}
                        </div>
                    </>
                )}
            </Form>
        </WorkspacePage>
    );
}

SellerProductEdit.layout = {
    breadcrumbs: [
        {
            title: 'Produk Seller',
            href: sellerProductsIndex(),
        },
        {
            title: 'Edit Produk',
            href: '#',
        },
    ],
};
