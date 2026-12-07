import { Head, router, usePage } from '@inertiajs/react';
import { Search, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    WorkspaceEmptyState,
    WorkspaceFilterBar,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';

type AdminCategory = {
    id: number;
    name: string;
    slug: string;
    products_count: number;
};

type Props = {
    categories: {
        data: AdminCategory[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from: number | null;
        to: number | null;
        total: number;
    };
    filters: { q: string };
};

export default function AdminCategoriesIndex({ categories, filters }: Props) {
    const { flash, errors } = usePage().props;
    const [q, setQ] = useState(filters.q);
    const [name, setName] = useState('');
    const [editing, setEditing] = useState<Record<number, string>>({});
    const [creating, setCreating] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        router.get('/admin/categories', q ? { q } : {}, {
            preserveState: true,
            replace: true,
        });
    };

    const createCategory = (event: React.FormEvent) => {
        event.preventDefault();
        setCreating(true);
        router.post(
            '/admin/categories',
            { name },
            {
                preserveScroll: true,
                onSuccess: () => setName(''),
                onFinish: () => setCreating(false),
            },
        );
    };

    const updateCategory = (category: AdminCategory) => {
        setBusyId(category.id);
        router.put(
            `/admin/categories/${category.id}`,
            { name: editing[category.id] ?? category.name },
            {
                preserveScroll: true,
                onFinish: () => setBusyId(null),
            },
        );
    };

    const deleteCategory = (category: AdminCategory) => {
        setBusyId(category.id);
        router.delete(`/admin/categories/${category.id}`, {
            preserveScroll: true,
            onFinish: () => setBusyId(null),
        });
    };

    return (
        <>
            <Head title="Kategori Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Kategori Produk"
                    description={`Kelola pengelompokan produk di katalog (${categories.total} kategori terdaftar).`}
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={errors.category || flash.error}
                />

                <WorkspaceSection
                    title="Tambah Kategori Baru"
                    description="Slug URL akan dibuat otomatis dari nama kategori."
                >
                    <form
                        onSubmit={createCategory}
                        className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start"
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="create-category-name">
                                Nama kategori
                            </Label>
                            <Input
                                id="create-category-name"
                                value={name}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                placeholder="Contoh: Seragam Sekolah"
                                required
                                aria-invalid={Boolean(errors.name)}
                            />
                            <InputError message={errors.name} />
                        </div>
                        <Button
                            type="submit"
                            disabled={creating}
                            className="sm:mt-6"
                        >
                            {creating && <Spinner />}
                            Simpan Kategori
                        </Button>
                    </form>
                </WorkspaceSection>

                <WorkspaceFilterBar onSubmit={submitFilters}>
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <div className="relative">
                            <Label
                                htmlFor="search-category"
                                className="sr-only"
                            >
                                Cari kategori
                            </Label>
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#6e6e73]"
                                aria-hidden="true"
                            />
                            <Input
                                id="search-category"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder="Cari nama atau slug kategori..."
                                className="pl-10"
                            />
                        </div>
                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                className="flex-1 sm:flex-none"
                            >
                                Terapkan
                            </Button>
                            {filters.q && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setQ('');
                                        router.get('/admin/categories');
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </WorkspaceFilterBar>

                <WorkspaceSection
                    title="Daftar Kategori"
                    description={`${categories.from ?? 0} sampai ${categories.to ?? 0} dari ${categories.total} kategori`}
                    noPadding
                >
                    {categories.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={Tags}
                                title="Kategori tidak ditemukan"
                                description="Tambahkan kategori baru di atas atau ubah kata kunci pencarian."
                            />
                        </div>
                    ) : (
                        <>
                            {/* Mobile Cards */}
                            <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                                {categories.data.map((category) => (
                                    <div
                                        key={category.id}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex items-center justify-between gap-2 text-xs text-[#6e6e73]">
                                            <span>Slug: {category.slug}</span>
                                            <span className="font-semibold tabular-nums">
                                                {category.products_count} produk
                                            </span>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor={`cat-mobile-${category.id}`}
                                            >
                                                Nama kategori
                                            </Label>
                                            <Input
                                                id={`cat-mobile-${category.id}`}
                                                value={
                                                    editing[category.id] ??
                                                    category.name
                                                }
                                                onChange={(event) =>
                                                    setEditing({
                                                        ...editing,
                                                        [category.id]:
                                                            event.target.value,
                                                    })
                                                }
                                            />
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                disabled={
                                                    busyId === category.id
                                                }
                                                className="flex-1"
                                                onClick={() =>
                                                    updateCategory(category)
                                                }
                                            >
                                                {busyId === category.id && (
                                                    <Spinner />
                                                )}
                                                Perbarui
                                            </Button>
                                            <DeleteCategoryDialog
                                                category={category}
                                                busy={busyId === category.id}
                                                onDelete={() =>
                                                    deleteCategory(category)
                                                }
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden bg-white md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Kategori</TableHead>
                                            <TableHead>Slug</TableHead>
                                            <TableHead>Produk</TableHead>
                                            <TableHead className="text-right">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {categories.data.map((category) => (
                                            <TableRow key={category.id}>
                                                <TableCell>
                                                    <Input
                                                        aria-label={`Nama kategori ${category.name}`}
                                                        value={
                                                            editing[
                                                                category.id
                                                            ] ?? category.name
                                                        }
                                                        onChange={(event) =>
                                                            setEditing({
                                                                ...editing,
                                                                [category.id]:
                                                                    event.target
                                                                        .value,
                                                            })
                                                        }
                                                        className="max-w-sm"
                                                    />
                                                </TableCell>
                                                <TableCell className="text-[#6e6e73]">
                                                    {category.slug}
                                                </TableCell>
                                                <TableCell className="tabular-nums">
                                                    {category.products_count}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex justify-end gap-2">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={
                                                                busyId ===
                                                                category.id
                                                            }
                                                            onClick={() =>
                                                                updateCategory(
                                                                    category,
                                                                )
                                                            }
                                                        >
                                                            {busyId ===
                                                                category.id && (
                                                                <Spinner />
                                                            )}
                                                            Perbarui
                                                        </Button>
                                                        <DeleteCategoryDialog
                                                            category={category}
                                                            busy={
                                                                busyId ===
                                                                category.id
                                                            }
                                                            onDelete={() =>
                                                                deleteCategory(
                                                                    category,
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </>
                    )}
                </WorkspaceSection>

                <WorkspacePagination
                    links={categories.links}
                    prevUrl={categories.prev_page_url}
                    nextUrl={categories.next_page_url}
                    currentPage={categories.current_page}
                    lastPage={categories.last_page}
                    from={categories.from}
                    to={categories.to}
                    total={categories.total}
                    itemLabel="kategori"
                />
            </WorkspacePage>
        </>
    );
}

function DeleteCategoryDialog({
    category,
    busy,
    onDelete,
}: {
    category: AdminCategory;
    busy: boolean;
    onDelete: () => void;
}) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={busy}
                    className="border-[#ff3b30]/35 bg-white text-[#c92a22] hover:bg-[#ff3b30]/10"
                    aria-label={`Hapus ${category.name}`}
                >
                    <Trash2 className="size-4" aria-hidden="true" />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-[12px]">
                <AlertDialogHeader>
                    <AlertDialogTitle>Hapus kategori?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Kategori "{category.name}" akan dihapus permanen jika
                        belum memiliki produk terkait.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </AlertDialogCancel>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={busy}
                        onClick={onDelete}
                    >
                        Hapus Kategori
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

AdminCategoriesIndex.layout = {
    breadcrumbs: [{ title: 'Kategori', href: '/admin/categories' }],
};
