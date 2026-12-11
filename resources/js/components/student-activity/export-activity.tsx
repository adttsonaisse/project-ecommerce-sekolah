import {
    EXCEL_OR_CSV,
    ExportDialog,
    downloadFile,
} from '@/components/export-dialog';

export function ExportActivity({
    title,
    description,
    url,
    query,
    open,
    onOpenChange,
}: {
    title: string;
    description: string;
    url: string;
    query: Record<string, string | number | null>;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <ExportDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            sections={[EXCEL_OR_CSV]}
            submitLabel="Ekspor"
            onExport={(values) => {
                const params = new URLSearchParams({
                    format: values.format[0],
                });

                for (const [key, value] of Object.entries(query)) {
                    if (value !== null && value !== '') {
                        params.set(key, String(value));
                    }
                }

                downloadFile(`${url}?${params}`);
            }}
        />
    );
}
