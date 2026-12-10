<?php

namespace App\Http\Requests\Seller;

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public const int MAX_VARIANTS = 20;

    /**
     * Variant rows arrive from a multipart form: trim them, and derive the
     * product price (cheapest variant) so `original_price` keeps comparing
     * against what buyers pay at minimum.
     */
    protected function prepareForValidation(): void
    {
        $rows = $this->input('variants');

        if (! is_array($rows) || $rows === []) {
            $this->merge(['variants' => null]);

            return;
        }

        $variants = array_values(array_map(function (mixed $row): mixed {
            if (! is_array($row)) {
                return $row;
            }

            $sku = is_string($row['sku'] ?? null) ? trim($row['sku']) : null;

            return [
                'id' => $row['id'] ?? null,
                'name' => is_string($row['name'] ?? null) ? trim($row['name']) : ($row['name'] ?? null),
                'sku' => $sku === '' ? null : $sku,
                'price' => $row['price'] ?? null,
                'stock' => $row['stock'] ?? null,
            ];
        }, $rows));

        $prices = array_filter(
            array_map(fn (mixed $row): mixed => is_array($row) ? $row['price'] : null, $variants),
            fn (mixed $price): bool => is_numeric($price),
        );
        $label = $this->input('variant_label');

        $this->merge([
            'variants' => $variants,
            'variant_label' => is_string($label) ? trim($label) : $label,
            ...($prices !== [] ? ['price' => (int) min($prices)] : []),
        ]);
    }

    public function hasVariants(): bool
    {
        return is_array($this->input('variants')) && $this->input('variants') !== [];
    }

    protected function isReadyStock(): bool
    {
        return $this->input('fulfillment_type', ProductFulfillmentType::ReadyStock->value) !== ProductFulfillmentType::PreOrder->value;
    }

    protected function isConsignment(): bool
    {
        return $this->input('sales_method', ProductSalesMethod::SelfManaged->value) === ProductSalesMethod::UpJurusan->value;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    protected function variantRules(): array
    {
        return [
            'variant_label' => [
                Rule::requiredIf(fn () => $this->hasVariants()),
                'nullable',
                'string',
                'max:40',
            ],
            // An option name without any variant means the seller switched
            // variants on and removed every row.
            'variants' => ['nullable', 'required_with:variant_label', 'array', 'max:'.self::MAX_VARIANTS],
            'variants.*' => ['array'],
            'variants.*.id' => ['nullable', 'integer', 'min:1'],
            'variants.*.name' => ['required', 'string', 'max:60', 'distinct:ignore_case'],
            'variants.*.sku' => ['nullable', 'string', 'max:64'],
            'variants.*.price' => ['required', 'integer', 'min:1', 'max:100000000'],
            'variants.*.stock' => [
                Rule::requiredIf(fn () => $this->isReadyStock()),
                'nullable',
                'integer',
                'min:0',
                'max:100000',
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function variantMessages(): array
    {
        return [
            'variant_label.required' => 'Nama opsi varian wajib diisi, misalnya Ukuran atau Rasa.',
            'variant_label.max' => 'Nama opsi varian maksimal :max karakter.',
            'variants.required_with' => 'Tambahkan minimal satu varian, atau matikan pilihan varian.',
            'variants.max' => 'Maksimal :max varian per produk.',
            'variants.*.name.required' => 'Nama varian wajib diisi.',
            'variants.*.name.max' => 'Nama varian maksimal :max karakter.',
            'variants.*.name.distinct' => 'Nama varian tidak boleh sama.',
            'variants.*.sku.max' => 'SKU varian maksimal :max karakter.',
            'variants.*.price.required' => 'Harga varian wajib diisi.',
            'variants.*.price.integer' => 'Harga varian harus berupa angka bulat.',
            'variants.*.price.min' => 'Harga varian minimal Rp 1.',
            'variants.*.price.max' => 'Harga varian terlalu besar.',
            'variants.*.stock.required' => 'Stok varian wajib diisi.',
            'variants.*.stock.integer' => 'Stok varian harus berupa angka bulat.',
            'variants.*.stock.min' => 'Stok varian tidak boleh negatif.',
            'variants.*.stock.max' => 'Stok varian terlalu besar.',
        ];
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:3', 'max:120'],
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
            'price' => ['required', 'integer', 'min:1', 'max:100000000'],
            'original_price' => [
                'nullable',
                'integer',
                'min:1',
                'max:100000000',
                'gt:price',
            ],
            'sales_method' => ['nullable', Rule::in(ProductSalesMethod::values())],
            'fulfillment_type' => ['nullable', Rule::in(ProductFulfillmentType::values())],
            'pre_order_estimate_days' => [
                Rule::requiredIf(fn () => $this->input('fulfillment_type', ProductFulfillmentType::ReadyStock->value) === ProductFulfillmentType::PreOrder->value),
                'nullable',
                'integer',
                'min:1',
                'max:365',
            ],
            'pre_order_deadline' => [
                'nullable',
                'date',
                'after_or_equal:today',
            ],
            'pre_order_min_quantity' => [
                'nullable',
                'integer',
                'min:1',
                'max:100000',
            ],
            'pre_order_note' => [
                'nullable',
                'string',
                'max:255',
            ],
            'status' => ['nullable', Rule::in([ProductStatus::Draft->value, ProductStatus::Pending->value])],
            'stock' => [
                Rule::requiredIf(fn () => ! $this->hasVariants()
                    && $this->input('sales_method', ProductSalesMethod::SelfManaged->value) !== ProductSalesMethod::UpJurusan->value
                    && $this->input('fulfillment_type', ProductFulfillmentType::ReadyStock->value) !== ProductFulfillmentType::PreOrder->value),
                'nullable',
                'integer',
                'min:0',
                'max:100000',
            ],
            'up_jurusan_id' => [
                Rule::requiredIf(fn () => $this->input('sales_method') === ProductSalesMethod::UpJurusan->value),
                'nullable',
                'integer',
                Rule::exists('up_jurusans', 'id')->where('accepts_consignment', true),
            ],
            'requested_quantity' => [
                Rule::requiredIf(fn () => ! $this->hasVariants()
                    && $this->input('sales_method') === ProductSalesMethod::UpJurusan->value
                    && $this->input('fulfillment_type', ProductFulfillmentType::ReadyStock->value) === ProductFulfillmentType::ReadyStock->value),
                'nullable',
                'integer',
                'min:1',
                'max:100000',
            ],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            ...$this->variantRules(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama produk wajib diisi.',
            'name.min' => 'Nama produk minimal :min karakter.',
            'name.max' => 'Nama produk maksimal :max karakter.',
            'category_id.required' => 'Kategori produk wajib dipilih.',
            'category_id.exists' => 'Kategori produk yang dipilih tidak valid.',
            'description.required' => 'Deskripsi produk wajib diisi.',
            'description.min' => 'Deskripsi produk minimal :min karakter.',
            'description.max' => 'Deskripsi produk maksimal :max karakter.',
            'price.required' => 'Harga produk wajib diisi.',
            'price.integer' => 'Harga produk harus berupa angka bulat.',
            'price.min' => 'Harga produk minimal Rp 1.',
            'price.max' => 'Harga produk terlalu besar.',
            'original_price.integer' => 'Harga sebelum diskon harus berupa angka bulat.',
            'original_price.min' => 'Harga sebelum diskon minimal Rp 1.',
            'original_price.max' => 'Harga sebelum diskon terlalu besar.',
            'original_price.gt' => 'Harga sebelum diskon harus lebih tinggi dari harga jual.',
            'sales_method.in' => 'Metode penjualan tidak valid.',
            'fulfillment_type.in' => 'Tipe pemenuhan produk tidak valid.',
            'pre_order_estimate_days.required' => 'Estimasi pre-order wajib diisi.',
            'pre_order_estimate_days.integer' => 'Estimasi pre-order harus berupa angka hari.',
            'pre_order_estimate_days.min' => 'Estimasi pre-order minimal 1 hari.',
            'pre_order_estimate_days.max' => 'Estimasi pre-order maksimal 365 hari.',
            'pre_order_deadline.date' => 'Deadline pre-order harus berupa tanggal valid.',
            'pre_order_deadline.after_or_equal' => 'Deadline pre-order tidak boleh sebelum hari ini.',
            'pre_order_min_quantity.integer' => 'Minimum kuota pre-order harus berupa angka.',
            'pre_order_min_quantity.min' => 'Minimum kuota pre-order minimal 1.',
            'pre_order_min_quantity.max' => 'Minimum kuota pre-order terlalu besar.',
            'pre_order_note.max' => 'Catatan pre-order maksimal :max karakter.',
            'status.in' => 'Status produk tidak valid.',
            'stock.required' => 'Stok produk wajib diisi.',
            'stock.integer' => 'Stok produk harus berupa angka bulat.',
            'stock.min' => 'Stok produk tidak boleh negatif.',
            'stock.max' => 'Stok produk terlalu besar.',
            'up_jurusan_id.required' => 'UP Jurusan wajib dipilih.',
            'up_jurusan_id.exists' => 'UP Jurusan yang dipilih tidak valid.',
            'requested_quantity.required' => 'Jumlah titip wajib diisi.',
            'requested_quantity.integer' => 'Jumlah titip harus berupa angka bulat.',
            'requested_quantity.min' => 'Jumlah titip minimal 1.',
            'requested_quantity.max' => 'Jumlah titip terlalu besar.',
            'image.image' => 'File gambar harus berupa gambar.',
            'image.mimes' => 'Gambar produk harus berformat JPG, JPEG, PNG, atau WEBP.',
            'image.max' => 'Ukuran gambar produk maksimal 2 MB.',
            ...$this->variantMessages(),
        ];
    }
}
