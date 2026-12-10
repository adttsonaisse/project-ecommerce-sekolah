import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    ModalCheck,
    ModalChoice,
    ModalChoices,
    ModalGroup,
    ModalHead,
    ModalPill,
} from '@/components/ui/modal-kit';

type Option = {
    value: string;
    label: string;
    description?: string;
    icon?: LucideIcon;
};

export type ExportSection = {
    key: string;
    label: string;
    /** "choice" = one card, "pill" = one pill, "check" = many checkboxes. */
    type: 'choice' | 'pill' | 'check';
    options: Option[];
    /** Initial value; checkboxes start all ticked. */
    initial?: string;
    /** Hide the section unless this returns true. */
    when?: (values: ExportValues) => boolean;
};

export type ExportValues = Record<string, string[]>;

export const EXCEL_OR_CSV: ExportSection = {
    key: 'format',
    label: 'Format',
    type: 'choice',
    options: [
        { value: 'xlsx', label: 'Excel', description: '.xlsx' },
        { value: 'csv', label: 'CSV', description: '.csv' },
    ],
};

export const PDF_OR_EXCEL: ExportSection = {
    key: 'format',
    label: 'Format',
    type: 'choice',
    options: [
        {
            value: 'pdf',
            label: 'PDF',
            description: 'Siap cetak',
            icon: FileText,
        },
        {
            value: 'csv',
            label: 'Excel',
            description: 'Angka mentah (.csv)',
            icon: FileSpreadsheet,
        },
    ],
};

export function downloadFile(url: string) {
    const link = document.createElement('a');
    link.href = url;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
}

function initialValues(sections: ExportSection[]): ExportValues {
    return Object.fromEntries(
        sections.map((section) => [
            section.key,
            section.type === 'check'
                ? section.options.map((option) => option.value)
                : [section.initial ?? section.options[0].value],
        ]),
    );
}

/** The SmeCart "… · Export" popups, shared by every role. */
export function ExportDialog({
    open,
    onOpenChange,
    title,
    description,
    icon = Download,
    sections,
    submitLabel,
    onExport,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    icon?: LucideIcon;
    sections: ExportSection[];
    submitLabel: string | ((values: ExportValues) => string);
    onExport: (values: ExportValues) => void;
    children?: React.ReactNode;
}) {
    const [values, setValues] = useState(() => initialValues(sections));
    const set = (key: string, value: string[]) =>
        setValues((current) => ({ ...current, [key]: value }));
    const shown = sections.filter((section) => section.when?.(values) ?? true);
    const incomplete = shown.some(
        (section) => section.type === 'check' && !values[section.key]?.length,
    );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[560px]">
                <ModalHead icon={icon}>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </ModalHead>

                {shown.map((section) => {
                    const value = values[section.key] ?? [];

                    if (section.type === 'choice') {
                        return (
                            <ModalChoices
                                key={section.key}
                                label={section.label}
                                columns={section.options.length === 3 ? 3 : 2}
                            >
                                {section.options.map((option) => (
                                    <ModalChoice
                                        key={option.value}
                                        name={`export-${section.key}`}
                                        value={option.value}
                                        checked={value[0] === option.value}
                                        onChange={(next) =>
                                            set(section.key, [next])
                                        }
                                        title={option.label}
                                        description={option.description}
                                        icon={option.icon}
                                    />
                                ))}
                            </ModalChoices>
                        );
                    }

                    return (
                        <ModalGroup key={section.key} label={section.label}>
                            {section.type === 'pill' ? (
                                <div className="flex flex-wrap gap-2">
                                    {section.options.map((option) => (
                                        <ModalPill
                                            key={option.value}
                                            tone="ink"
                                            selected={value[0] === option.value}
                                            onClick={() =>
                                                set(section.key, [option.value])
                                            }
                                        >
                                            {option.label}
                                        </ModalPill>
                                    ))}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                                    {section.options.map((option) => (
                                        <ModalCheck
                                            key={option.value}
                                            checked={value.includes(
                                                option.value,
                                            )}
                                            onChange={(checked) =>
                                                set(
                                                    section.key,
                                                    // Keep the listed order.
                                                    section.options
                                                        .map(
                                                            (item) =>
                                                                item.value,
                                                        )
                                                        .filter((item) =>
                                                            item ===
                                                            option.value
                                                                ? checked
                                                                : value.includes(
                                                                      item,
                                                                  ),
                                                        ),
                                                )
                                            }
                                        >
                                            {option.label}
                                        </ModalCheck>
                                    ))}
                                </div>
                            )}
                        </ModalGroup>
                    );
                })}

                {children}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        disabled={incomplete}
                        onClick={() => {
                            onExport(values);
                            onOpenChange(false);
                        }}
                    >
                        <Download className="size-4" aria-hidden="true" />
                        {typeof submitLabel === 'string'
                            ? submitLabel
                            : submitLabel(values)}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
