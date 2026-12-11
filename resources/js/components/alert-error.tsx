import { Alert } from '@/components/ui/alert';

export default function AlertError({
    errors,
    title = 'Ada yang salah.',
}: {
    errors: string[];
    title?: string;
}) {
    return (
        <Alert tone="danger" title={title}>
            <ul className="list-inside list-disc">
                {Array.from(new Set(errors)).map((error) => (
                    <li key={error}>{error}</li>
                ))}
            </ul>
        </Alert>
    );
}
