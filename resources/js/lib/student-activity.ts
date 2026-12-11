export type Period = 'month' | 'semester' | 'year' | 'all';

export const PERIOD_LABELS: Record<Period, string> = {
    month: 'Bulan ini',
    semester: 'Semester ini',
    year: 'Tahun ajaran ini',
    all: 'Semua waktu',
};

export type StudentRow = {
    key: string;
    /** Null until the student activates an account. */
    user_id: number | null;
    name: string;
    identity_number: string | null;
    class: string | null;
    department: string | null;
    buys: number;
    sells: number;
    total: number;
    spent: number;
    sold: number;
    reviews: number;
    last_at: string | null;
};

export type ActivityGroup = {
    id: number | null;
    /** Departments only: their abbreviation. */
    code?: string;
    /** Classes only. */
    grade?: number;
    name: string;
    students: number;
    active: number;
    buys: number;
    sells: number;
};

export type Transaction = {
    id: string;
    kind: 'buy' | 'sell';
    channel: 'online' | 'pos' | 'consigned';
    code: string;
    quantity: number;
    amount: number;
    at: string;
    items: { name: string; quantity: number; amount: number }[];
};

export const CHANNEL_LABELS: Record<Transaction['channel'], string> = {
    online: 'Pesanan online',
    pos: 'Kasir UP Jurusan',
    consigned: 'Titipan di toko lain',
};

export const studentActivityUrl = (isAdmin: boolean) =>
    isAdmin ? '/admin/student-activity' : '/admin-jurusan/student-activity';

export const count = (value: number) => value.toLocaleString('id-ID');

export const percent = (part: number, whole: number) =>
    whole > 0 ? Math.round((part / whole) * 100) : 0;

const TIME_ZONE = 'Asia/Jakarta';

const dayOf = (date: Date) =>
    date.toLocaleDateString('en-CA', { timeZone: TIME_ZONE });

/** "Hari ini, 09.41" or "8 Des, 13.20". */
export function formatActivityDate(value: string | null): string {
    if (value === null) {
        return '–';
    }

    const date = new Date(value);
    const today = dayOf(new Date());
    const time = date.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: TIME_ZONE,
    });

    if (dayOf(date) === today) {
        return `Hari ini, ${time}`;
    }

    const day = date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        ...(dayOf(date).slice(0, 4) !== today.slice(0, 4) && {
            year: 'numeric',
        }),
        timeZone: TIME_ZONE,
    });

    return `${day}, ${time}`;
}
