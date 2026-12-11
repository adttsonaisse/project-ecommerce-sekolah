import { useFlashToast } from '@/hooks/use-flash-toast';

// Dipanggil sekali secara global agar semua halaman (wishlist, checkout,
// orders, dll.) mendapat flash toast dari redirect backend.
export function GlobalFlashToast() {
    useFlashToast();

    return null;
}
