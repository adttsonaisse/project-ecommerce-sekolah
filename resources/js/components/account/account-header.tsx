import { Link } from '@inertiajs/react';
import { ChevronRight, Mail, Phone, Store } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';

export function AccountHeader({
    name,
    email,
    phone,
    avatar,
    onOpen,
}: {
    name: string;
    email: string;
    phone?: string | null;
    avatar?: string | null;
    onOpen: () => void;
}) {
    const getInitials = useInitials();

    return (
        <div className="overflow-hidden rounded-[12px] border border-[#d2d2d7]/60 bg-[#f5f5f7]">
            <button
                type="button"
                onClick={onOpen}
                aria-label="Lihat dan ubah profil"
                className="flex w-full items-center gap-4 border-b border-[#d2d2d7]/50 bg-white px-5 py-5 text-left transition-colors hover:bg-[#f5f5f7]/60 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
                <Avatar className="size-14 shrink-0 rounded-full border border-[#d2d2d7] bg-[#f5f5f7]">
                    <AvatarImage src={avatar ?? undefined} alt={name} />
                    <AvatarFallback className="rounded-full bg-[#0071e3]/10 text-base font-semibold text-[#0071e3]">
                        {getInitials(name)}
                    </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate font-heading text-lg font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                        {name}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-xs font-medium text-[#6e6e73]">
                        <Mail
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="truncate">{email}</span>
                    </p>
                    {phone && (
                        <p className="flex items-center gap-1.5 truncate text-xs font-medium text-[#6e6e73]">
                            <Phone
                                className="size-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span>{phone}</span>
                        </p>
                    )}
                </div>

                <ChevronRight
                    className="size-5 shrink-0 text-[#6e6e73]"
                    aria-hidden="true"
                />
            </button>

            <div className="bg-[#f5f5f7] px-5 py-3.5">
                <Button
                    asChild
                    variant="pill"
                    data-test="register-seller-button"
                    className="w-full"
                >
                    <Link href="/seller-application">
                        <Store className="size-4" aria-hidden="true" />
                        Daftar sebagai Penjual
                    </Link>
                </Button>
            </div>
        </div>
    );
}
