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
        <div className="overflow-hidden rounded-2xl border border-[#E6E2D8] bg-white">
            <button
                type="button"
                onClick={onOpen}
                aria-label="Lihat dan ubah profil"
                className="flex w-full items-center gap-4 bg-[#0059B8] px-5 py-5 text-left transition-colors hover:bg-[#004999] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
                <Avatar className="size-14 shrink-0 rounded-full border-2 border-white/80 bg-white">
                    <AvatarImage src={avatar ?? undefined} alt={name} />
                    <AvatarFallback className="rounded-full bg-[#EDF4FC] text-base font-bold text-[#004999]">
                        {getInitials(name)}
                    </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-heading truncate text-lg font-bold text-white">
                        {name}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-xs font-medium text-blue-100">
                        <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{email}</span>
                    </p>
                    {phone && (
                        <p className="flex items-center gap-1.5 truncate text-xs font-medium text-blue-100">
                            <Phone
                                className="size-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span>{phone}</span>
                        </p>
                    )}
                </div>

                <ChevronRight
                    className="size-5 shrink-0 text-white"
                    aria-hidden="true"
                />
            </button>

            <div className="border-t border-[#E6E2D8] bg-[#FAF9F6] px-5 py-3.5">
                <Button
                    asChild
                    variant="outline"
                    data-test="register-seller-button"
                    className="w-full border-[#0059B8]/30 bg-white text-[#004999] hover:bg-[#EDF4FC]"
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
