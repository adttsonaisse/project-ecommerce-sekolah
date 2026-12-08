import { Link } from '@inertiajs/react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

type SmeCartMarkProps = {
    size?: number;
    className?: string;
};

/**
 * SmeCart rounded-square brand mark extracted from SmeCart.pen (`wnwJY`).
 */
export function SmeCartMark({ size = 44, className }: SmeCartMarkProps) {
    const clipId = useId();

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 200 200"
            aria-hidden="true"
            className={cn('shrink-0', className)}
        >
            <defs>
                <clipPath id={clipId}>
                    <rect width="200" height="200" rx="56" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                <rect width="200" height="200" rx="56" fill="#4f46e5" />
                <path
                    transform="translate(43.9734 67.9452)"
                    d="M86.068 .057c4.766-.116 8.873-.349 12.912 2.728 2.136 1.601 3.714 3.833 4.507 6.381 .707 2.238 .999 5.707 1.287 8.116 .394 3.262 .805 6.523 1.234 9.781 1.818 15.228 3.723 30.446 5.72 45.653 .384 2.943 .567 5.104-.254 8.011-1.656 5.867-6.766 10.385-12.826 11.178-1.794 .236-4.056 .123-5.924 .119l-9.257-.015-30.901 .004-26.744-.001-7.748 .011c-1.321 .002-3.436 .074-4.692-.089-2.796-.383-5.435-1.518-7.638-3.282-3.213-2.566-5.242-6.482-5.691-10.553-.311-2.949 .838-9.15 1.203-12.447 14.507-.211 29.529-.02 44.061-.02l13.154 .002c5.426 .003 10.805 .478 16.024-1.182 14.798-4.707 14.773-23.913 3.307-32.291-3.356-2.45-6.772-3.716-10.527-5.385l-12.711-5.641c-2.244-.986-4.525-1.946-6.753-2.966-.555-.273-1.475-.78-1.57-1.478-.144-1.065 .532-1.427 1.413-1.472 1.992-.102 3.974-.051 5.961-.038l8.902 .023h23.475c.1-5.075-.02-10.097 .076-15.147z"
                    fill="#ffffff"
                />
                <path
                    transform="translate(74.1733 40)"
                    d="M39.777 81.287c.401-1.053 .614-1.758 .688-2.887 .421-6.28-5.201-7.616-9.794-9.606l-12.602-5.568c-3.093-1.36-8.417-3.451-10.919-5.35-2.627-1.991-4.655-4.667-5.863-7.735-1.945-5.037-1.038-13.163-1.222-18.692-.159-4.782-.153-10.358 1.539-14.842 2.401-6.357 7.231-11.497 13.425-14.289 6.404-2.877 13.69-3.084 20.246-.575 4.674 1.836 7.07 3.799 10.448 7.367-1.616 .93-5.63 2.226-7.638 3.129-4.049-1.593-8.124-3.117-12.225-4.57-5.486 1.986-10.959 4.003-16.421 6.053 1.153 .454 2.486 .931 3.554 1.53-3.552 4.861-3.725 8.453-3.521 14.276 5.408-1.97 9.414-1.564 15.021-1.562l17.678 .004c.014-.406 .018-1.308 .063-1.671-.109-3.654-.36-6.099-2.33-9.359-4.492 1.386-9.474 3.449-13.954 5.046-1.935-1.266-4.323-2.616-6.352-3.776l.283-.33c2.017 .731 4.029 1.472 6.038 2.225l17.274-6.922c.005 1.715 .202 4.935-.364 6.41-.377 .985-.65 1.081-.334 2.204 .362 .391 .436 .285 1.093 .416 .64-.11 1.02-.045 1.479-.367 .715-1.32-.34-1.958-.465-3.089-.218-1.984 .036-4.109-.12-6.102l2.865-1.211c4.184 6.008 4.241 11.497 4.246 18.377l.004 9.038-24.208-.028-6.798-.022c-1.413-.005-2.727-.064-4.182 .116-4.761 .592-6.275 6.57-2.961 9.744 .933 .827 2.138 1.331 3.277 1.807 6.633 2.774 13.162 5.823 19.747 8.706 1.664 .796 3.593 1.497 5.22 2.332 3.298 1.692 7.728 4.899 7.846 9.022 .158 5.492-4.872 9.57-9.761 10.751z"
                    fill="#ffffff"
                />
                <path
                    transform="translate(46.6778 67.9618)"
                    d="M17.15 .091c1.301-.161 4.628-.062 6.09-.049 .098 5.022-.041 10.046 .059 15.069 .021 1.027 .032 2.053 .141 3.076 .794 7.006 4.873 13.218 10.988 16.73 1.952 1.142 6.351 2.949 8.594 3.944l13.252 5.838c1.836 .803 4.729 1.943 6.428 3.033 .533 .474 .901 1.553 .893 2.204-.062 4.482-5.974 3.892-8.959 3.886l-8.045-.022-46.591 .037c.967-9.092 2.297-18.502 3.42-27.609l1.231-9.966c.252-2.033 .443-4.17 .898-6.163 1.321-5.773 5.893-9.234 11.601-10.008z"
                    fill="#ffffff"
                />
            </g>
        </svg>
    );
}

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
                    <SmeCartMark size={44} />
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
                        <SmeCartMark size={36} />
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
