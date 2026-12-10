import { Link } from '@inertiajs/react';
import { Camera, Pencil, Store } from 'lucide-react';
import { ChangePhotoDialog } from '@/components/change-photo-dialog';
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
        <section
            aria-label="Profil"
            className="flex flex-col gap-4 rounded-[28px] bg-white p-4 sm:p-5"
        >
            <div className="flex items-center gap-3.5">
                <ChangePhotoDialog
                    name={name}
                    current={avatar}
                    subtitle="Dilihat penjual saat kamu pesan dan chat"
                >
                    <button
                        type="button"
                        aria-label="Ganti foto profil"
                        className="relative shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <Avatar className="size-14 rounded-full">
                            <AvatarImage src={avatar ?? undefined} alt={name} />
                            <AvatarFallback className="rounded-full bg-[#FDE68A] text-lg font-extrabold text-[#92400E]">
                                {getInitials(name)}
                            </AvatarFallback>
                        </Avatar>
                        <span className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white">
                            <Camera className="size-3" aria-hidden="true" />
                        </span>
                    </button>
                </ChangePhotoDialog>

                <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold text-ink">
                        {name}
                    </p>
                    {phone && (
                        <p className="truncate text-xs font-semibold text-subtle">
                            {phone}
                        </p>
                    )}
                    <p className="truncate text-xs font-medium text-subtle">
                        {email}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onOpen}
                    aria-label="Lihat dan ubah profil"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-canvas text-ink transition-colors hover:bg-brand-soft hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <Pencil className="size-4" aria-hidden="true" />
                </button>
            </div>

            <Button
                asChild
                variant="outline"
                data-test="register-seller-button"
                className="h-11 w-full border-line text-ink hover:bg-canvas"
            >
                <Link href="/seller-application">
                    <Store className="size-4" aria-hidden="true" />
                    Daftar sebagai Penjual
                </Link>
            </Button>
        </section>
    );
}
