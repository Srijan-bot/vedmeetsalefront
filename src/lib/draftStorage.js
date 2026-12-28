/**
 * Keeps a long form while the staff member looks something up, or reloads the page. Gone when the tab is closed.
 * `makeDraft` gives an empty form: a draft from before a field was added gets that field's usual value from it.
 */
export function makeDraftStorage(key, makeDraft) {
  return {
    read() {
      try {
        const draft = JSON.parse(sessionStorage.getItem(key));
        return draft?.id && Array.isArray(draft.lines) ? { ...makeDraft(), ...draft } : null;
      } catch {
        return null;
      }
    },
    write(draft) {
      try {
        sessionStorage.setItem(key, JSON.stringify(draft));
      } catch {
        // Private browsing can refuse storage; the form still works without it.
      }
    },
    /** Forgets the draft and returns an empty one. */
    reset() {
      sessionStorage.removeItem(key);
      return makeDraft();
    },
  };
}
