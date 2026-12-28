/** Details that entries in the accounts carry in their tags, as "name:value". No React and no database calls. */

/** What is written after "bill:", "gst:" and so on. Empty when there is no such tag. */
export const readTag = ({ tags }, name) => tags?.find((tag) => tag.startsWith(`${name}:`))?.slice(name.length + 1) ?? '';

/** A tag that holds several details. Null when it is missing or cannot be read. */
export function readJsonTag(entry, name) {
  try {
    return JSON.parse(readTag(entry, name));
  } catch {
    return null;
  }
}

export const jsonTag = (name, value) => `${name}:${JSON.stringify(value)}`;
