import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';

type AuthSplitLayoutProps = {
    headline: string;
    body: string;
    asideFooter?: ReactNode;
    topBar?: ReactNode;
    children: ReactNode;
};

export const authPillInputWrapperClassName =
    'flex h-[52px] items-center gap-3 rounded-full bg-white px-5 ring-1 ring-inset ring-line transition focus-within:ring-2 focus-within:ring-brand';

export const authPillInputErrorClassName =
    'ring-2 ring-danger focus-within:ring-danger';

export const authBareInputClassName =
    'w-full min-w-0 bg-transparent text-[15px] font-semibold text-ink placeholder:font-medium placeholder:text-[#94A3B8] focus:outline-none';

export const authSplitPrimaryButtonClassName =
    'inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-bold text-white transition hover:bg-ink/90 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50';

export default function AuthSplitLayout({
    headline,
    body,
    asideFooter,
    topBar,
    children,
}: AuthSplitLayoutProps) {
    return (
        <div className="flex min-h-svh w-full flex-col bg-canvas text-ink lg:flex-row lg:gap-5 lg:p-5">
            {/* Panel brand kiri (desktop) */}
            <aside className="hidden lg:flex lg:w-[440px] lg:shrink-0 lg:flex-col lg:gap-7 lg:rounded-[36px] lg:bg-ink lg:p-10 lg:text-white xl:w-[560px] xl:p-12">
                <Link
                    href={home()}
                    aria-label="Kembali ke beranda SmeCart"
                    className="inline-flex w-fit items-center gap-3 rounded-2xl focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:outline-none"
                >
                    <AppLogoIcon size={44} />
                    <span className="font-heading text-2xl font-extrabold tracking-[-0.025em]">
                        <span className="text-white">Sme</span>
                        <span className="text-[#A5B4FC]">Cart</span>
                    </span>
                </Link>

                <div className="flex-1" />

                <div className="flex flex-col gap-5">
                    <h2 className="font-heading text-[34px] leading-[1.15] font-extrabold tracking-[-0.025em] text-white xl:text-[40px]">
                        {headline}
                    </h2>
                    <p className="text-[15px] leading-[1.6] font-medium text-[#94A3B8]">
                        {body}
                    </p>
                </div>

                {asideFooter}
            </aside>

            {/* Area form kanan */}
            <div className="flex flex-1 flex-col px-5 py-6 sm:px-8 lg:px-10 lg:py-7">
                <header className="flex w-full items-center justify-between gap-4 lg:justify-end">
                    <Link
                        href={home()}
                        aria-label="Kembali ke beranda SmeCart"
                        className="inline-flex items-center gap-2.5 rounded-xl focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none lg:hidden"
                    >
                        <AppLogoIcon size={36} />
                        <span className="font-heading text-xl font-extrabold tracking-[-0.025em]">
                            <span className="text-ink">Sme</span>
                            <span className="text-brand">Cart</span>
                        </span>
                    </Link>

                    {topBar && (
                        <div className="flex items-center gap-1.5 text-[13px]">
                            {topBar}
                        </div>
                    )}
                </header>

                <main className="flex flex-1 items-center justify-center py-8 lg:py-6">
                    <div className="w-full max-w-[440px]">{children}</div>
                </main>
            </div>
        </div>
    );
}
