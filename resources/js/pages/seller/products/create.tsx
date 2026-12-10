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
import { WorkspacePage } from '@/components/workspace';
import { cn } from '@/lib/utils';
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
    lowStockThreshold: number;
};

const DESCRIPTION_MAX = 5000;

export default function SellerProductCreate({
    categories,
    upJurusans,
    lowStockThreshold,
}: SellerProductCreateProps) {
    const [categoryId, setCategoryId] = useState('');
    const [isConsignment, setIsConsignment] = useState(false);
    const [isPreOrder, setIsPreOrder] = useState(false);
    const [upJurusanId, setUpJurusanId] = useState('');
    const [hasVariants, setHasVariants] = useState(false);
    const [price, setPrice] = useState('');
    const [originalPrice, setOriginalPrice] = useState('');
    const description = useCharacterCount();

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
            <Head title="Tambah Produk" />

            <Form
                {...sellerProductsStore.form()}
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
                            title="Tambah produk"
                            subtitle="Produk  /  Produk baru · kolom bertanda * wajib diisi"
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
                                    {!isConsignment && (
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
                                        type="button"
                                        onClick={askPublish}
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
                                        {isConsignment
                                            ? 'Ajukan titipan'
                                            : 'Ajukan produk'}
                                    </button>
                                </>
                            }
                        />

                        <input
                            type="hidden"
                            name="sales_method"
                            value={
                                isConsignment ? 'up_jurusan' : 'self_managed'
                            }
                        />
                        <input
                            type="hidden"
                            name="fulfillment_type"
                            value={isPreOrder ? 'pre_order' : 'ready_stock'}
                        />

                        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
                            <div className="space-y-4">
                                <ProductFormCard
                                    title="Informasi dasar"
                                    hint="Yang dilihat pembeli di halaman produk"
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
                                            autoFocus
                                            maxLength={120}
                                            placeholder="Mis. Hoodie SMK 1 Navy"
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
                                            onChange={description.onChange}
                                            placeholder="Jelaskan bahan, ukuran, atau catatan penting produk."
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
                                                    placeholder="5000"
                                                    value={price}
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
                                                    : 'Kosongkan jika produk tidak diskon'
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
                                        <PreOrderFields errors={errors} />
                                    ) : (
                                        <div className="grid gap-3.5 sm:grid-cols-2">
                                            {hasVariants ? (
                                                <ProductFormField
                                                    label={
                                                        isConsignment
                                                            ? 'Jumlah titip'
                                                            : 'Stok'
                                                    }
                                                >
                                                    <ProductFormNote>
                                                        Diatur per varian di
                                                        bawah
                                                    </ProductFormNote>
                                                </ProductFormField>
                                            ) : isConsignment ? (
                                                <ProductFormField
                                                    label="Jumlah titip"
                                                    htmlFor="requested_quantity"
                                                    required
                                                    hint="Jumlah barang yang diserahkan ke UP"
                                                    error={
                                                        errors.requested_quantity
                                                    }
                                                    errorId="requested_quantity-error"
                                                >
                                                    <AffixInput
                                                        id="requested_quantity"
                                                        name="requested_quantity"
                                                        type="number"
                                                        suffix="pcs"
                                                        required
                                                        min={1}
                                                        max={100000}
                                                        step={1}
                                                        inputMode="numeric"
                                                        placeholder="20"
                                                        aria-invalid={Boolean(
                                                            errors.requested_quantity,
                                                        )}
                                                    />
                                                </ProductFormField>
                                            ) : (
                                                <ProductFormField
                                                    label="Stok"
                                                    htmlFor="stock"
                                                    required
                                                    error={errors.stock}
                                                    errorId="stock-error"
                                                >
                                                    <AffixInput
                                                        id="stock"
                                                        name="stock"
                                                        type="number"
                                                        suffix="pcs"
                                                        required
                                                        min={0}
                                                        max={100000}
                                                        step={1}
                                                        inputMode="numeric"
                                                        placeholder="10"
                                                        aria-invalid={Boolean(
                                                            errors.stock,
                                                        )}
                                                    />
                                                </ProductFormField>
                                            )}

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

                                <ProductFormCard
                                    title="Varian"
                                    hint="Opsional · setiap varian punya harga dan stok sendiri"
                                >
                                    <ProductVariantsEditor
                                        onEnabledChange={setHasVariants}
                                        stockMode={
                                            isPreOrder
                                                ? 'none'
                                                : isConsignment
                                                  ? 'consignment'
                                                  : 'stock'
                                        }
                                        errors={errors}
                                    />
                                </ProductFormCard>
                            </div>

                            <div className="space-y-4">
                                <ProductPhotoCard error={errors.image} />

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
                                        hint="Disimpan dan dijual oleh UP"
                                        checked={isConsignment}
                                        onCheckedChange={setIsConsignment}
                                    />

                                    {isConsignment && (
                                        <ProductFormField
                                            label="UP Jurusan tujuan"
                                            htmlFor="up_jurusan_id"
                                            required
                                            error={errors.up_jurusan_id}
                                            errorId="up_jurusan_id-error"
                                        >
                                            <Select
                                                name="up_jurusan_id"
                                                value={upJurusanId}
                                                onValueChange={setUpJurusanId}
                                                required
                                            >
                                                <SelectTrigger
                                                    id="up_jurusan_id"
                                                    className={pillSelectClass}
                                                    aria-invalid={Boolean(
                                                        errors.up_jurusan_id,
                                                    )}
                                                >
                                                    <SelectValue placeholder="Pilih UP Jurusan" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectLabel>
                                                            UP Jurusan
                                                        </SelectLabel>
                                                        {upJurusans.map(
                                                            (up) => (
                                                                <SelectItem
                                                                    key={up.id}
                                                                    value={String(
                                                                        up.id,
                                                                    )}
                                                                >
                                                                    {up.name}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </ProductFormField>
                                    )}

                                    <p className="rounded-[20px] bg-canvas px-4 py-3 text-xs leading-5 font-medium text-subtle">
                                        {isConsignment
                                            ? 'Titipan direview admin jurusan sebelum tampil di katalog.'
                                            : 'Produk jual mandiri direview admin sebelum tampil di katalog.'}
                                    </p>
                                    <InputError
                                        message={
                                            errors.status ??
                                            errors.sales_method ??
                                            errors.fulfillment_type
                                        }
                                    />
                                </ProductFormCard>
                            </div>
                        </div>

                        <PublishProductDialogs
                            open={popup}
                            onOpenChange={setPopup}
                            canSaveDraft={!isConsignment}
                            consignment={isConsignment}
                        />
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
