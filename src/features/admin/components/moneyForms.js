import { useState } from 'react';
import { makeId } from '@/lib/id';
import { toPaise } from '@/lib/orders';

/** A typed amount in rupees. Throws in words that a form can show. */
export function readAmount(text) {
  const amount = toPaise(Number(text));
  if (!(amount > 0)) throw new Error('Enter an amount above zero.');
  return amount;
}

/** The id is made once, so pressing Save again after a lost answer cannot write it down twice. */
export const useEntryId = () => useState(makeId)[0];
