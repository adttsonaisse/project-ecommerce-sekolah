import { ORDER_STAGE_CLASS, ORDER_STAGE_LABEL } from '@/lib/order-stage';
import type { OrderStage } from '@/lib/order-stage';
import { cn } from '@/lib/utils';

type Props = {
    stage: OrderStage;
    label?: string;
    size?: 'sm' | 'md';
    className?: string;
};

export function StatusPill({ stage, label, size = 'sm', className }: Props) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center rounded-full font-bold whitespace-nowrap',
                size === 'sm'
                    ? 'px-[9px] py-[3px] text-[10px]'
                    : 'px-3 py-1 text-xs',
                ORDER_STAGE_CLASS[stage],
                className,
            )}
        >
            {label ?? ORDER_STAGE_LABEL[stage]}
        </span>
    );
}
