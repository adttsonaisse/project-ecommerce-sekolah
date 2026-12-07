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
        <footer className="bg-[#f5f5f7] text-[#1d1d1f]">
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                <div className="space-y-1.5">
                    <Link
                        href={home()}
                        className="inline-flex items-center rounded-[8px] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                    >
                        <AppLogo
                            title="EduCart"
                            subtitle="Marketplace Komunitas Sekolah"
                        />
                    </Link>
                    <p className="max-w-md text-xs leading-relaxed text-[#6e6e73]">
                        Karya siswa, produk unit produksi jurusan, dan
                        perlengkapan harian sekolah dalam satu tempat.
                    </p>
                </div>

                <nav
                    aria-label="Tautan cepat EduCart"
                    className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#6e6e73]"
                >
                    <Link
                        href={home()}
                        className="inline-flex min-h-11 items-center transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                    >
                        Beranda
                    </Link>
                    {canShop ? (
                        <>
                            <Link
                                href={cartIndex()}
                                className="inline-flex min-h-11 items-center transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                            >
                                Keranjang
                            </Link>
                            <Link
                                href={wishlistIndex()}
                                className="inline-flex min-h-11 items-center transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                            >
                                Wishlist
                            </Link>
                            <Link
                                href={ordersIndex()}
                                className="inline-flex min-h-11 items-center transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                            >
                                Pesanan
                            </Link>
                        </>
                    ) : (
                        <Link
                            href={login()}
                            className="inline-flex min-h-11 items-center transition-colors hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                        >
                            Masuk
                        </Link>
                    )}
                    {isBuyer && (
                        <Link
                            href="/seller-application"
                            className="inline-flex min-h-11 items-center text-[#0066cc] hover:underline focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                        >
                            Daftar jadi Penjual
                        </Link>
                    )}
                </nav>
            </div>
        </footer>
    );
}
