import { Angry, Frown, Laugh, Meh, Smile } from 'lucide-react';

/** Faces from 1 to 5. */
export const RATINGS = [
    { value: 1, label: 'Buruk', icon: Angry },
    { value: 2, label: 'Kurang', icon: Frown },
    { value: 3, label: 'Biasa', icon: Meh },
    { value: 4, label: 'Bagus', icon: Smile },
    { value: 5, label: 'Bagus sekali', icon: Laugh },
];

export const FEEDBACK_EVENT = 'smecart:feedback-request';

/** Opens the feedback popup from anywhere, such as a menu that is closing. */
export function requestFeedback() {
    window.dispatchEvent(new Event(FEEDBACK_EVENT));
}
