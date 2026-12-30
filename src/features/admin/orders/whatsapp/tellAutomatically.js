import { tellCustomer } from '@/services/whatsapp';

/**
 * Sends the message that belongs to something staff just saved, when the owner switched it on. `settings` are the
 * WhatsApp settings, or null while it is off. A message that fails never undoes what was saved: staff are told.
 */
export async function tellAutomatically({ settings, orderId, key, amount, notifyError }) {
  if (!settings?.messages[key]?.isAutomatic) return;
  try {
    await tellCustomer({ orderId, key, amount, isAutomatic: true });
  } catch (error) {
    console.error('Error telling the customer on WhatsApp:', error);
    notifyError(`It is saved, but the customer was not told on WhatsApp. ${error.message}`);
  }
}
