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
 * EduCart Design System semantic mapping:
 * - primary #0080FF → order/payment/promotion (aksi utama, Info)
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
        accent: '#0071e3',
        bg: '#f5f5f7',
        border: '#d2d2d7',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#0071e3',
    },
    payment: {
        accent: '#0071e3',
        bg: '#f5f5f7',
        border: '#d2d2d7',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#0071e3',
    },
    promotion: {
        accent: '#0071e3',
        bg: '#f5f5f7',
        border: '#d2d2d7',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#0071e3',
    },
    stock: {
        accent: '#ff9500',
        bg: '#fff9f0',
        border: '#ff9500',
        iconBg: 'rgba(255, 149, 0, 0.12)',
        iconColor: '#9a5500',
    },
    product: {
        accent: '#34c759',
        bg: '#f2fcf5',
        border: '#34c759',
        iconBg: 'rgba(52, 199, 89, 0.12)',
        iconColor: '#1b7432',
    },
    review: {
        accent: '#0071e3',
        bg: '#f5f5f7',
        border: '#d2d2d7',
        iconBg: 'rgba(0, 113, 227, 0.1)',
        iconColor: '#0071e3',
    },
    system: {
        accent: '#6e6e73',
        bg: '#f5f5f7',
        border: '#d2d2d7',
        iconBg: '#f5f5f7',
        iconColor: '#6e6e73',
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
