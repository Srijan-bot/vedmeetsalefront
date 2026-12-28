import { createContext, useContext } from 'react';

export const FeedbackContext = createContext(null);

/**
 * Messages and questions, in place of the browser's alert and confirm boxes:
 *   notify(text)            a short confirmation at the bottom of the screen
 *   notifyError(text)       the same, for something that went wrong
 *   ask({ title, text, confirmLabel, cancelLabel, danger })
 *                           resolves to true or false
 */
export const useFeedback = () => useContext(FeedbackContext);
