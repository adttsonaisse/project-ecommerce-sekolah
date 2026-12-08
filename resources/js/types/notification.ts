// Notification type system for frontend - exports both type and config
export type NotificationType =
    | 'order' // Buyer/Seller orders
    | 'stock' // Low stock warnings
    | 'product' // Product approvals/moderation
    | 'review' // Review submissions/moderation
    | 'payment' // Payment confirmations (future)
    | 'system' // System maintenance/announcements (future)
    | 'promotion'; // Promotional messages (future)

// Icon name mapping (matches lucide-react icon names)
export type NotificationIconName =
    | 'ShoppingCart'
    | 'Boxes'
    | 'Package'
    | 'MessageSquare'
    | 'CreditCard'
    | 'Settings'
    | 'Gift';

// Configuration for each notification type
export interface NotificationTypeConfig {
    icon: NotificationIconName;
    accentColor: string;
    label: string;
}

/**
 * SmeCart Design System semantic mapping:
 * - primary #4F46E5 → order/payment/promotion (aksi utama, Info)
 * - warning #EA580C bg #FFF7ED → stock (stok hampir habis)
 * - success #16A34A bg #ECFDF3 → product (moderasi berhasil)
 * - neutral slate → system
 * Sesuai design.md:115-130 Aturan penggunaan warna.
 */
export interface NotificationTypeStyle {
    accent: string;
    bg: string;
    border: string;
    iconBg: string;
    iconColor: string;
}

export const NOTIFICATION_TYPE_STYLE: Record<
    NotificationType,
    NotificationTypeStyle
> = {
    order: {
        accent: '#4F46E5',
        bg: '#EEF0F3',
        border: '#E2E8F0',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#4F46E5',
    },
    payment: {
        accent: '#4F46E5',
        bg: '#EEF0F3',
        border: '#E2E8F0',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#4F46E5',
    },
    promotion: {
        accent: '#4F46E5',
        bg: '#EEF0F3',
        border: '#E2E8F0',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#4F46E5',
    },
    stock: {
        accent: '#D97706',
        bg: '#FEF3C7',
        border: '#D97706',
        iconBg: 'rgba(255, 149, 0, 0.12)',
        iconColor: '#92400E',
    },
    product: {
        accent: '#16A34A',
        bg: '#F0FDF4',
        border: '#16A34A',
        iconBg: 'rgba(52, 199, 89, 0.12)',
        iconColor: '#15803D',
    },
    review: {
        accent: '#4F46E5',
        bg: '#EEF0F3',
        border: '#E2E8F0',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#4F46E5',
    },
    system: {
        accent: '#64748B',
        bg: '#EEF0F3',
        border: '#E2E8F0',
        iconBg: '#EEF0F3',
        iconColor: '#64748B',
    },
};

// Type configuration object - exported for use in components
export const NOTIFICATION_TYPE_CONFIG: Record<
    NotificationType,
    NotificationTypeConfig
> = {
    order: {
        icon: 'ShoppingCart',
        accentColor: NOTIFICATION_TYPE_STYLE.order.accent,
        label: 'Pesanan',
    },
    stock: {
        icon: 'Boxes',
        accentColor: NOTIFICATION_TYPE_STYLE.stock.accent,
        label: 'Stok',
    },
    product: {
        icon: 'Package',
        accentColor: NOTIFICATION_TYPE_STYLE.product.accent,
        label: 'Produk',
    },
    review: {
        icon: 'MessageSquare',
        accentColor: NOTIFICATION_TYPE_STYLE.review.accent,
        label: 'Ulasan',
    },
    payment: {
        icon: 'CreditCard',
        accentColor: NOTIFICATION_TYPE_STYLE.payment.accent,
        label: 'Pembayaran',
    },
    system: {
        icon: 'Settings',
        accentColor: NOTIFICATION_TYPE_STYLE.system.accent,
        label: 'Sistem',
    },
    promotion: {
        icon: 'Gift',
        accentColor: NOTIFICATION_TYPE_STYLE.promotion.accent,
        label: 'Promosi',
    },
};
