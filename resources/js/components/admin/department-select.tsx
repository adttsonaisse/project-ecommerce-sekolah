import { router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { department } from '@/routes/admin/users';

/** Which department's students an admin jurusan may see. */
export function DepartmentSelect({
    user,
    departments,
}: {
    user: { id: number; name: string; major_group_id: number | null };
    departments: { id: number; name: string }[];
}) {
    const [saving, setSaving] = useState(false);

    return (
        <Select
            value={user.major_group_id?.toString() ?? ''}
            disabled={saving}
            onValueChange={(value) =>
                router.put(
                    department.url(user.id),
                    { major_group_id: Number(value) },
                    {
                        preserveScroll: true,
                        onStart: () => setSaving(true),
                        onFinish: () => setSaving(false),
                        onError: (errors) =>
                            toast.error(Object.values(errors)[0]),
                    },
                )
            }
        >
            <SelectTrigger
                size="sm"
                aria-label={`Jurusan ${user.name}`}
                className="w-full max-w-64 bg-white"
            >
                <SelectValue placeholder="Pilih jurusan" />
            </SelectTrigger>
            <SelectContent>
                {departments.map(({ id, name }) => (
                    <SelectItem key={id} value={String(id)}>
                        {name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
