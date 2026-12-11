import { router } from '@inertiajs/react';
import { MessageSquareHeart } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FeedbackDialog } from '@/components/feedback/feedback-dialog';
import type { FeedbackPrompt } from '@/components/feedback/feedback-dialog';
import { FEEDBACK_EVENT, requestFeedback } from '@/lib/feedback';

/** Let people see that what they did worked before asking about it. */
const PROMPT_DELAY = 1500;

const OPEN_POPUPS =
    '[role="dialog"], [role="alertdialog"], [data-slot="dropdown-menu-content"]';

/** Runs `callback` once no menu or popup is in the way. */
function whenScreenIsFree(callback: () => void, delay: number): () => void {
    let timer = window.setTimeout(function check() {
        if (document.querySelector(OPEN_POPUPS)) {
            timer = window.setTimeout(check, 300);

            return;
        }

        callback();
    }, delay);

    return () => window.clearTimeout(timer);
}

/**
 * Mounted once at the app root: the tab on the edge of every page, and the
 * popup that sometimes follows an activity.
 */
export function FeedbackHost() {
    const [signedIn, setSignedIn] = useState(false);
    const [open, setOpen] = useState(false);
    const [prompt, setPrompt] = useState<FeedbackPrompt | null>(null);
    const [page, setPage] = useState('');
    // A fresh form every time it opens.
    const [round, setRound] = useState(0);
    const cancel = useRef<() => void>(() => {});

    useEffect(() => {
        const show = (next: FeedbackPrompt | null, delay: number) => {
            cancel.current();
            cancel.current = whenScreenIsFree(() => {
                setPrompt(next);
                setRound((value) => value + 1);
                setOpen(true);
            }, delay);
        };

        const onRequest = () => show(null, 0);
        const offNavigate = router.on('navigate', (event) => {
            const { component, props } = event.detail.page;
            const hasUser = Boolean(props.auth?.user);

            setPage(component);
            setSignedIn(hasUser);

            if (!hasUser) {
                cancel.current();
                setOpen(false);
            }
        });
        const offFlash = router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const asked = flash?.feedbackPrompt as FeedbackPrompt | undefined;

            if (asked) {
                show(asked, PROMPT_DELAY);
            }
        });

        window.addEventListener(FEEDBACK_EVENT, onRequest);

        return () => {
            cancel.current();
            offNavigate();
            offFlash();
            window.removeEventListener(FEEDBACK_EVENT, onRequest);
        };
    }, []);

    if (!signedIn) {
        return null;
    }

    return (
        <>
            <button
                type="button"
                onClick={requestFeedback}
                aria-label="Kritik & saran"
                title="Kritik & saran"
                className="fixed top-1/2 right-0 z-30 flex min-h-12 w-8 -translate-y-1/2 items-center justify-center gap-2 rounded-l-[14px] bg-brand pt-3.5 pb-3.5 text-white shadow-[0_8px_24px_rgba(15,23,42,0.2)] transition-colors outline-none [writing-mode:vertical-rl] hover:bg-brand-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 print:hidden"
            >
                <MessageSquareHeart
                    className="size-4 shrink-0"
                    aria-hidden="true"
                />
                <span className="hidden rotate-180 text-xs font-bold lg:inline">
                    Kritik & saran
                </span>
            </button>
            <FeedbackDialog
                key={round}
                open={open}
                onOpenChange={setOpen}
                prompt={prompt}
                page={page}
            />
        </>
    );
}
