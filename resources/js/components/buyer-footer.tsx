import { Link, usePage } from '@inertiajs/react';
import AppLogo from '@/components/app-logo';
import { home, login } from '@/routes';
import { index as cartIndex } from '@/routes/cart';
import { index as ordersIndex } from '@/routes/orders';
import { index as wishlistIndex } from '@/routes/wishlist';

export function BuyerFooter() {
    const { auth, shoppingMode } = usePage().props;
    const isBuyer = auth.user?.role === 'buyer';
    const canShop =
        isBuyer || (auth.user?.role === 'seller' && shoppingMode === 'buyer');

    return (
        <footer className="bg-white text-ink">
            <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                        <Link
                            href={home()}
                            className="inline-flex items-center rounded-[16px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <AppLogo
                                title="SmeCart"
                                subtitle="Marketplace Komunitas Sekolah"
                            />
                        </Link>
                        <p className="max-w-md text-xs leading-relaxed text-subtle">
                            Karya siswa, produk unit produksi jurusan, dan
                            perlengkapan harian sekolah dalam satu tempat.
                        </p>
                    </div>

                    <nav
                        aria-label="Tautan cepat SmeCart"
                        className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-subtle"
                    >
                        <Link
                            href={home()}
                            className="inline-flex min-h-11 items-center transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            Beranda
                        </Link>
                        {canShop ? (
                            <>
                                <Link
                                    href={cartIndex()}
                                    className="inline-flex min-h-11 items-center transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    Keranjang
                                </Link>
                                <Link
                                    href={wishlistIndex()}
                                    className="inline-flex min-h-11 items-center transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    Wishlist
                                </Link>
                                <Link
                                    href={ordersIndex()}
                                    className="inline-flex min-h-11 items-center transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    Pesanan
                                </Link>
                            </>
                        ) : (
                            <Link
                                href={login()}
                                className="inline-flex min-h-11 items-center transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                Masuk
                            </Link>
                        )}
                        {isBuyer && (
                            <Link
                                href="/seller-application"
                                className="inline-flex min-h-11 items-center text-brand-strong hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                Daftar jadi Penjual
                            </Link>
                        )}
                    </nav>
                </div>

                <div className="mt-8 flex flex-col gap-2 border-t border-line/70 pt-6 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between">
                    <p>
                        © {new Date().getFullYear()} SmeCart. Dibuat oleh{' '}
                        <a
                            href="https://adttsonaisse.vercel.app/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-ink underline-offset-4 transition-colors hover:text-brand hover:underline"
                        >
                            Muhammad Aditya Nurdiansyah
                        </a>
                        .
                    </p>
                </div>
            </div>
        </footer>
    );
}
