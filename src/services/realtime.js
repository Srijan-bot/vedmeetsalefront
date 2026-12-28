import { supabase } from '@/lib/supabase';

/** Channels still closing, by name. Supabase cannot reopen one until it has fully closed. */
const closing = new Map();

/**
 * Opens a realtime channel.
 * `subscribe` receives the new channel, adds its listeners and subscribes to it.
 * Returns { getChannel, close }; getChannel gives null until the channel is open.
 */
export function openChannel(name, subscribe) {
  let channel = null;
  let isWanted = true;

  Promise.resolve(closing.get(name)).then(() => {
    if (!isWanted) return;
    channel = supabase.channel(name);
    subscribe(channel);
  });

  return {
    getChannel: () => channel,
    close() {
      isWanted = false;
      if (channel) closing.set(name, supabase.removeChannel(channel).catch(console.error));
      channel = null;
    },
  };
}
