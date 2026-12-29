import { useSyncExternalStore } from 'react';

/**
 * The shopper's cart, kept in their browser. It holds only which products and how many:
 * names and prices always come from the catalogue, through getCartItems in lib/shopOrder.js.
 */
const KEY = 'vedmeet-cart-1';

export const MAX_QUANTITY = 99;

const isValid = (line) => line?.productId != null && Number.isInteger(line.quantity) && line.quantity > 0;

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter(isValid) : [];
  } catch {
    // Nothing saved yet, or the browser does not allow it.
    return [];
  }
}

let lines = readSaved();
const listeners = new Set();

function show(next) {
  lines = next;
  listeners.forEach((listener) => listener());
}

function update(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is full or blocked: the cart lasts until the page is closed.
  }
  show(next);
}

// The same cart in every open tab.
window.addEventListener('storage', ({ key }) => {
  if (key === KEY || key === null) show(readSaved());
});

const isFor = (productId, variantId = null) => (line) => line.productId === productId && line.variantId === variantId;
const getQuantity = (productId, variantId) => lines.find(isFor(productId, variantId))?.quantity ?? 0;

/** Puts exactly this many in the cart. 0 takes the product out. */
export function setCartQuantity(productId, variantId = null, quantity) {
  const wanted = Math.min(quantity, MAX_QUANTITY);
  const matches = isFor(productId, variantId);
  if (wanted <= 0) update(lines.filter((line) => !matches(line)));
  else if (lines.some(matches)) update(lines.map((line) => (matches(line) ? { ...line, quantity: wanted } : line)));
  else update([...lines, { productId, variantId, quantity: wanted }]);
}

export const addToCart = (productId, variantId, quantity) =>
  setCartQuantity(productId, variantId, getQuantity(productId, variantId) + quantity);

/** Puts at least this many in the cart: "Order now" after "Add to cart" does not add them twice. */
export const ensureInCart = (productId, variantId, quantity) =>
  setCartQuantity(productId, variantId, Math.max(quantity, getQuantity(productId, variantId)));

export const removeFromCart = (unwanted) => update(lines.filter((line) => !unwanted.includes(line)));

export const emptyCart = () => update([]);

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The lines of the cart: { productId, variantId, quantity } */
export const useCart = () => useSyncExternalStore(subscribe, () => lines);

export const useCartCount = () => useCart().reduce((sum, { quantity }) => sum + quantity, 0);

/** How many of this product and size are in the cart. */
export const useCartQuantity = (productId, variantId) => useCart().find(isFor(productId, variantId))?.quantity ?? 0;
