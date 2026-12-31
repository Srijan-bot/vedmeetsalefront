/**
 * The build puts this in place of src/services/auth.js. What the server changes was not done by a staff member:
 * stock movements and the history of an order keep an empty name for it.
 */
const NOBODY = { id: null };

export const requireUser = async () => NOBODY;
export const getCurrentUser = async () => NOBODY;
