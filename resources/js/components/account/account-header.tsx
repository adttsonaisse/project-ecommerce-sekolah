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
        <div className="overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
            <button
                type="button"
                onClick={onOpen}
                aria-label="Lihat dan ubah profil"
                className="flex w-full items-center gap-4 bg-black px-5 py-5 text-left transition-colors hover:bg-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#2997ff] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
                <Avatar className="size-14 shrink-0 rounded-full border border-white/20 bg-white">
                    <AvatarImage src={avatar ?? undefined} alt={name} />
                    <AvatarFallback className="rounded-full bg-[#2997ff]/20 text-base font-semibold text-[#2997ff]">
                        {getInitials(name)}
                    </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate font-heading text-lg font-semibold tracking-[-0.021em] text-white">
                        {name}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-xs font-medium text-[#98989d]">
                        <Mail
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="truncate">{email}</span>
                    </p>
                    {phone && (
                        <p className="flex items-center gap-1.5 truncate text-xs font-medium text-[#98989d]">
                            <Phone
                                className="size-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span>{phone}</span>
                        </p>
                    )}
                </div>

                <ChevronRight
                    className="size-5 shrink-0 text-[#98989d]"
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
