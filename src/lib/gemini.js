import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '@/config/env';

/** Tried in this order. The larger models are often overloaded for hours, so the small one goes first. */
const MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash'];
const TIME_LIMIT_MS = 15000;

/** Google refuses the key itself: another model would not help. */
const isKeyRefused = ({ status, message }) => [401, 403].includes(status) || /API key/i.test(message ?? '');

/**
 * The model knows only the name, brand, category and concern. It is not asked for ingredients,
 * doses or directions: it would make them up, and customers take these medicines.
 */
export function buildPrompt({ name, brand, categoryName, concernName }) {
  return `
    You write product pages for an Indian online shop that sells Ayurvedic medicines.
    Write in plain, calm English for this product:
    Name: ${name}
    Brand: ${brand || 'not known'}
    Category: ${categoryName || 'Ayurvedic wellness'}
    Used for: ${concernName || 'general health'}

    Output ONLY a valid JSON object with these fields, all of them text:
    - meta_description: One sentence saying what it is and what it is traditionally used for (max 150 characters).
    - description: 2 short paragraphs for the product page, separated by an empty line.
    - benefits: 3-4 traditional uses, one per line, separated by newlines.
    - seo_title: A page title for Google (max 60 characters).
    - meta_keywords: 5-8 search words separated by commas.

    Never say that it cures, treats or prevents a disease. Never state ingredients, amounts, doses,
    certificates, test results or facts about the maker: you do not know them.
  `;
}

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Plain paragraphs as the HTML that the text editor and the product page use. */
const toHtml = (text) =>
  text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('');

/** Reads the answer even when the model puts words or a code block around the JSON. */
export function parseDraft(answer) {
  const json = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
  // Lists sometimes come as arrays although text was asked for.
  const toText = (value, separator) => (Array.isArray(value) ? value.join(separator) : typeof value === 'string' ? value : '').trim();
  const draft = {
    meta_description: toText(json.meta_description, ' '),
    description: toHtml(toText(json.description, '\n\n')),
    benefits: toText(json.benefits, '\n'),
    seo_title: toText(json.seo_title, ' '),
    meta_keywords: toText(json.meta_keywords, ', '),
  };
  const filled = Object.entries(draft).filter(([, text]) => text);
  if (!filled.length) throw new Error('The answer had no texts in it.');
  return Object.fromEntries(filled);
}

/** Drafts the texts of a product page from its name, brand, category and concern, as { field: text }. */
export async function generateProductContent(product) {
  if (!env.geminiApiKey) throw new Error('The AI key is missing.');
  const google = new GoogleGenerativeAI(env.geminiApiKey);
  const prompt = buildPrompt(product);

  let lastError;
  for (const name of MODELS) {
    try {
      const model = google.getGenerativeModel({ model: name, generationConfig: { responseMimeType: 'application/json' } }, { timeout: TIME_LIMIT_MS });
      const { response } = await model.generateContent(prompt);
      return parseDraft(response.text());
    } catch (error) {
      console.error(`No draft from ${name}:`, error);
      if (isKeyRefused(error)) throw new Error('Google did not accept the AI key. Check VITE_GEMINI_API_KEY.');
      lastError = error;
    }
  }
  throw lastError;
}
