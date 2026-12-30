const PHONE_NUMBER = /(?:\d[\s()-]*){10,}/;

/**
 * The company's contact line without its phone number: "support@… | +91…" becomes "support@…".
 * Settings and older bills were saved with a number in it, and the shop does not show one.
 */
export const withoutPhone = (line) =>
  (line ?? '')
    .split(/[|,]/)
    .map((part) => part.trim())
    .filter((part) => part && (part.includes('@') || !PHONE_NUMBER.test(part)))
    .join(' | ');
