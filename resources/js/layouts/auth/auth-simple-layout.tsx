import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { authCardClassName } from '@/components/auth-ui';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-svh flex-col bg-white text-ink">
            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
                <Link
                    href={home()}
                    className="flex min-h-11 items-center gap-2.5 rounded-[8px] px-1 focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
                    aria-label="Kembali ke beranda SmeCart"
                >
                    <AppLogoIcon size={32} />
                    <span className="font-heading text-lg font-semibold tracking-[-0.021em] text-ink">
                        SmeCart
                    </span>
                </Link>
                <p className="hidden text-xs font-medium text-subtle sm:block">
                    Jual beli aman di lingkungan sekolah
                </p>
            </header>

            <main className="mx-auto flex w-full max-w-5xl flex-1 items-start justify-center px-4 pt-4 pb-10 sm:items-center sm:px-6 sm:pt-6">
                <div className="w-full max-w-md">
                    <section
                        className={cn(authCardClassName, 'flex flex-col gap-6')}
                        aria-labelledby="auth-title"
                    >
                        <div className="space-y-1.5 text-center">
                            <h1
                                id="auth-title"
                                className="font-heading text-2xl leading-tight font-semibold tracking-[-0.025em] text-ink"
                            >
                                {title}
                            </h1>
                            {description ? (
                                <p className="mx-auto max-w-sm text-sm leading-6 text-balance text-subtle">
                                    {description}
                                </p>
                            ) : null}
                        </div>

                        {children}
                    </section>

                    <div className="mt-5 flex flex-col items-center gap-2 text-center">
                        <Link
                            href={home()}
                            className="inline-flex min-h-11 items-center gap-1.5 px-3 text-xs font-medium text-subtle transition-colors hover:text-ink hover:underline hover:underline-offset-4"
                        >
                            <ArrowLeft
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            Kembali belanja
                        </Link>
                    </div>
                </div>
            </main>
        </div>
    );
}
