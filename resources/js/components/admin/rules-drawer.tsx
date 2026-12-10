import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { ModalHead, ModalRuleSection } from '@/components/ui/modal-kit';

type Section = {
    title: string;
    rules: string[];
    tone?: 'allowed' | 'blocked';
};

/** SmeCart "Moderation · Rules" and "Sanctions · Rules". */
export function RulesDrawer({
    label,
    title,
    description,
    sections,
}: {
    label: string;
    title: string;
    description: string;
    sections: Section[];
}) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <BookOpen className="size-4" aria-hidden="true" />
                    {label}
                </button>
            </DialogTrigger>
            <DialogContent variant="drawer">
                <ModalHead icon={BookOpen}>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </ModalHead>
                {sections.map((section) => (
                    <ModalRuleSection key={section.title} {...section} />
                ))}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Tutup
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
