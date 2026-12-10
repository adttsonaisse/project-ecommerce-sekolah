import { Form, Head, router } from '@inertiajs/react';
import { Check, FileText } from 'lucide-react';
import { useRef, useState } from 'react';
import InputError from '@/components/input-error';
import {
    AffixInput,
    PreOrderFields,
    ProductFormCard,
    ProductFormField,
    ProductFormHeader,
    ProductFormNote,
    ProductPhotoCard,
    ProductToggleRow,
    headerActionClass,
    pillInputClass,
    pillSelectClass,
    pillTextareaClass,
    useCharacterCount,
} from '@/components/product/product-form-kit';
import { ProductVariantsEditor } from '@/components/product/product-variants-editor';
import type { EditableVariant } from '@/components/product/product-variants-editor';
import { PublishProductDialogs } from '@/components/seller/publish-product-dialogs';
import { Input } from '@/components/ui/input';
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
import { WorkspacePage, WorkspaceStatusBadge } from '@/components/workspace';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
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
    /** Someone consigns it here, at a price they agreed to. */
    price_locked: boolean;
    rejection_reason: string | null;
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
    lowStockThreshold: number;
};

const DESCRIPTION_MAX = 5000;

export default function SellerProductEdit({
    categories,
    product,
    lowStockThreshold,
}: SellerProductEditProps) {
    const [categoryId, setCategoryId] = useState(String(product.category_id));
    const [isPreOrder, setIsPreOrder] = useState(
        product.fulfillment_type.code === 'pre_order',
    );
    const [hasVariants, setHasVariants] = useState(product.variants.length > 0);
    const [price, setPrice] = useState(String(product.price));
    const [originalPrice, setOriginalPrice] = useState(
        product.original_price === null ? '' : String(product.original_price),
    );
    const description = useCharacterCount(product.description);
    const isDraft = product.status.code === 'draft';

    const [popup, setPopup] = useState<'publish' | 'discard' | null>(null);
    const touched = useRef(false);
    const askDiscard = () =>
        touched.current
            ? setPopup('discard')
            : router.visit(sellerProductsIndex());
    const askPublish = (event: React.MouseEvent<HTMLButtonElement>) => {
        if (event.currentTarget.form?.reportValidity()) {
            setPopup('publish');
        }
    };

    const discount =
        !hasVariants &&
        Number(price) > 0 &&
        Number(originalPrice) > Number(price)
            ? Math.round((1 - Number(price) / Number(originalPrice)) * 100)
            : null;

    return (
        <WorkspacePage>
            <Head title={`Edit ${product.name}`} />

            <Form
                {...sellerProductsUpdate.form(product.id)}
                disableWhileProcessing
                onChange={() => {
                    touched.current = true;
                }}
                className="space-y-[18px]"
            >
                {({ processing, errors }) => (
                    <>
                        <ProductFormHeader
                            backHref={sellerProductsIndex()}
                            title="Edit produk"
                            subtitle={`Produk  /  ${product.name}`}
                            badge={
                                <WorkspaceStatusBadge
                                    status={product.status.code}
                                    label={product.status.label}
                                />
                            }
                            actions={
                                <>
                                    <button
                                        type="button"
                                        onClick={askDiscard}
                                        className={cn(
                                            headerActionClass,
                                            'bg-white text-ink',
                                        )}
                                    >
                                        Batal
                                    </button>
                                    {isDraft && (
                                        <button
                                            type="submit"
                                            name="status"
                                            value="draft"
                                            disabled={processing}
                                            className={cn(
                                                headerActionClass,
                                                'bg-white text-ink',
                                            )}
                                        >
                                            <FileText
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            Simpan draft
                                        </button>
                                    )}
                                    <button
                                        type={isDraft ? 'button' : 'submit'}
                                        onClick={
                                            isDraft ? askPublish : undefined
                                        }
                                        disabled={processing}
                                        aria-busy={processing}
                                        className={cn(
                                            headerActionClass,
                                            'bg-ink text-white',
                                        )}
                                    >
                                        {processing ? (
                                            <Spinner
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {isDraft
                                            ? 'Ajukan produk'
                                            : 'Simpan perubahan'}
                                    </button>
                                </>
                            }
                        />

                        <input
                            type="hidden"
                            name="fulfillment_type"
                            value={isPreOrder ? 'pre_order' : 'ready_stock'}
                        />

                        {product.status.code === 'rejected' &&
                            product.rejection_reason && (
                                <p className="rounded-[20px] bg-[#FEE2E2] px-4 py-3 text-[13px] leading-5 font-medium break-words text-[#991B1B]">
                                    <span className="font-bold">
                                        Alasan ditolak:
                                    </span>{' '}
                                    {product.rejection_reason}
                                </p>
                            )}

                        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
                            <div className="space-y-4">
                                <ProductFormCard
                                    title="Informasi dasar"
                                    hint={`Alamat produk: /${product.slug}`}
                                >
                                    <ProductFormField
                                        label="Nama produk"
                                        htmlFor="name"
                                        required
                                        error={errors.name}
                                        errorId="name-error"
                                    >
                                        <Input
                                            id="name"
                                            name="name"
                                            required
                                            maxLength={120}
                                            defaultValue={product.name}
                                            className={pillInputClass}
                                            aria-invalid={Boolean(errors.name)}
                                            aria-describedby={
                                                errors.name
                                                    ? 'name-error'
                                                    : undefined
                                            }
                                        />
                                    </ProductFormField>

                                    <ProductFormField
                                        label="Kategori"
                                        htmlFor="category_id"
                                        required
                                        error={errors.category_id}
                                        errorId="category_id-error"
                                    >
                                        <Select
                                            name="category_id"
                                            value={categoryId}
                                            onValueChange={setCategoryId}
                                            required
                                        >
                                            <SelectTrigger
                                                id="category_id"
                                                className={pillSelectClass}
                                                aria-invalid={Boolean(
                                                    errors.category_id,
                                                )}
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
                                    </ProductFormField>

                                    <ProductFormField
                                        label="Deskripsi"
                                        htmlFor="description"
                                        required
                                        hint={`${description.count} / ${DESCRIPTION_MAX} karakter`}
                                        error={errors.description}
                                        errorId="description-error"
                                    >
                                        <Textarea
                                            id="description"
                                            name="description"
                                            required
                                            minLength={10}
                                            maxLength={DESCRIPTION_MAX}
                                            defaultValue={product.description}
                                            onChange={description.onChange}
                                            className={pillTextareaClass}
                                            aria-invalid={Boolean(
                                                errors.description,
                                            )}
                                        />
                                    </ProductFormField>
                                </ProductFormCard>

                                <ProductFormCard title="Harga & stok">
                                    <div className="grid gap-3.5 sm:grid-cols-2">
                                        <ProductFormField
                                            label="Harga jual"
                                            htmlFor={
                                                hasVariants
                                                    ? undefined
                                                    : 'price'
                                            }
                                            required={!hasVariants}
                                            hint={
                                                product.price_locked
                                                    ? 'Sesuai perjanjian dengan penitip'
                                                    : undefined
                                            }
                                            error={errors.price}
                                            errorId="price-error"
                                        >
                                            {hasVariants ? (
                                                <ProductFormNote>
                                                    Diatur per varian · katalog
                                                    pakai harga termurah
                                                </ProductFormNote>
                                            ) : (
                                                <AffixInput
                                                    id="price"
                                                    name="price"
                                                    type="number"
                                                    prefix="Rp"
                                                    required
                                                    min={1}
                                                    max={100000000}
                                                    step={1}
                                                    inputMode="numeric"
                                                    value={price}
                                                    readOnly={
                                                        product.price_locked
                                                    }
                                                    className={
                                                        product.price_locked
                                                            ? 'cursor-not-allowed bg-canvas text-subtle'
                                                            : undefined
                                                    }
                                                    onChange={(event) =>
                                                        setPrice(
                                                            event.target.value,
                                                        )
                                                    }
                                                    aria-invalid={Boolean(
                                                        errors.price,
                                                    )}
                                                />
                                            )}
                                        </ProductFormField>

                                        <ProductFormField
                                            label="Harga sebelum diskon"
                                            htmlFor="original_price"
                                            hint={
                                                discount !== null
                                                    ? `Pembeli melihat diskon ${discount}%`
                                                    : 'Kosongkan untuk menghapus diskon'
                                            }
                                            error={errors.original_price}
                                            errorId="original_price-error"
                                        >
                                            <AffixInput
                                                id="original_price"
                                                name="original_price"
                                                type="number"
                                                prefix="Rp"
                                                min={1}
                                                max={100000000}
                                                step={1}
                                                inputMode="numeric"
                                                placeholder="Opsional"
                                                value={originalPrice}
                                                onChange={(event) =>
                                                    setOriginalPrice(
                                                        event.target.value,
                                                    )
                                                }
                                                aria-invalid={Boolean(
                                                    errors.original_price,
                                                )}
                                            />
                                        </ProductFormField>
                                    </div>

                                    {isPreOrder ? (
                                        <PreOrderFields
                                            errors={errors}
                                            defaults={{
                                                estimate_days:
                                                    product.pre_order_estimate_days,
                                                note: product.pre_order_note,
                                                deadline:
                                                    product.pre_order_deadline,
                                                min_quantity:
                                                    product.pre_order_min_quantity,
                                            }}
                                        />
                                    ) : (
                                        <div className="grid gap-3.5 sm:grid-cols-2">
                                            <ProductFormField
                                                label={
                                                    product.is_consigned
                                                        ? 'Stok di UP Jurusan'
                                                        : 'Stok'
                                                }
                                                hint={
                                                    product.is_consigned
                                                        ? 'Tambah stok lewat titip barang ke UP'
                                                        : 'Ubah stok lewat menu Inventori'
                                                }
                                            >
                                                <ProductFormNote>
                                                    {hasVariants
                                                        ? 'Per varian di bawah'
                                                        : `${product.stock} pcs`}
                                                </ProductFormNote>
                                            </ProductFormField>

                                            <ProductFormField
                                                label="Peringatan stok menipis"
                                                hint="Notifikasi otomatis untuk seller"
                                            >
                                                <ProductFormNote>
                                                    Saat sisa ≤{' '}
                                                    {lowStockThreshold} pcs
                                                </ProductFormNote>
                                            </ProductFormField>
                                        </div>
                                    )}
                                </ProductFormCard>

                                {!product.price_locked && (
                                    <ProductFormCard
                                        title="Varian"
                                        hint={
                                            product.is_consigned
                                                ? 'Varian baru diajukan sebagai titipan ke UP Jurusan · stok varian lama diatur oleh UP'
                                                : 'Opsional · setiap varian punya harga dan stok sendiri'
                                        }
                                    >
                                        <ProductVariantsEditor
                                            onEnabledChange={setHasVariants}
                                            initialLabel={product.variant_label}
                                            initialVariants={product.variants}
                                            stockMode={
                                                isPreOrder
                                                    ? 'none'
                                                    : product.is_consigned
                                                      ? 'consignment'
                                                      : 'stock'
                                            }
                                            errors={errors}
                                        />
                                    </ProductFormCard>
                                )}
                            </div>

                            <div className="space-y-4">
                                <ProductPhotoCard
                                    currentUrl={productImageUrl(product.image)}
                                    productName={product.name}
                                    error={errors.image}
                                />

                                <ProductFormCard
                                    title="Ketersediaan"
                                    className="space-y-4 p-6 sm:p-6"
                                >
                                    <ProductToggleRow
                                        id="toggle-pre-order"
                                        label="Terima pre-order"
                                        hint="Produk dibuat setelah dipesan"
                                        checked={isPreOrder}
                                        onCheckedChange={setIsPreOrder}
                                    />
                                    <ProductToggleRow
                                        id="toggle-consignment"
                                        label="Titip ke UP Jurusan"
                                        hint="Tidak bisa diubah setelah produk dibuat"
                                        checked={product.is_consigned}
                                        onCheckedChange={() => undefined}
                                        disabled
                                    />

                                    <p className="rounded-[20px] bg-canvas px-4 py-3 text-xs leading-5 font-medium text-subtle">
                                        {isDraft
                                            ? 'Produk masih draft. Simpan untuk lanjut nanti, atau ajukan agar masuk antrean moderasi.'
                                            : product.status.code === 'approved'
                                              ? 'Ganti harga langsung tampil. Kalau nama, deskripsi, kategori, foto, atau nama varian berubah, admin mereview ulang dulu.'
                                              : product.status.code ===
                                                  'rejected'
                                                ? 'Setelah disimpan, produk diajukan lagi ke admin.'
                                                : isPreOrder
                                                  ? 'Pastikan estimasi dan deadline pre-order sesuai kemampuan produksi.'
                                                  : 'Perubahan disimpan ke produk ini.'}
                                    </p>
                                    <InputError
                                        message={
                                            errors.status ??
                                            errors.fulfillment_type
                                        }
                                    />
                                </ProductFormCard>
                            </div>
                        </div>

                        <PublishProductDialogs
                            open={popup}
                            onOpenChange={setPopup}
                            hasPhoto={Boolean(product.image)}
                            canSaveDraft={isDraft}
                        />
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
