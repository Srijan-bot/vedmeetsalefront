import { config } from './config';
import { readEvents } from './events';
import { handleEvent } from './inbox';
import { answerStaff } from './staff';
import { getSettings } from './store';

/**
 * The WhatsApp server: one Supabase Edge Function with two kinds of visitors.
 *   WhatsApp   brings messages. Its signature shows that they are real.
 *   the admin  asks for a message to be sent. The login of the staff member goes with it.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const toJson = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const toText = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

/** Compares without telling, by the time it takes, how much was right. */
function isEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

async function isSigned(signature, bytes) {
  if (!config.appSecret || !signature) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(config.appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const code = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes));
  return isEqual(signature.toLowerCase(), `sha256=${[...code].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`);
}

/** Meta asks once, when the address is entered, whether it is really ours. */
function answerCheck(params) {
  const isRight = params.get('hub.mode') === 'subscribe' && isEqual(params.get('hub.verify_token'), config.verifyToken);
  return isRight ? toText(params.get('hub.challenge') ?? '') : toText('Not allowed', 403);
}

async function takeEvents(payload) {
  const events = readEvents(payload, config.isMeta ? config.phoneId : null);
  if (!events.length) return true;
  const settings = await getSettings();
  let isDone = true;
  // One after the other: the order of a customer's messages matters.
  for (const event of events) {
    try {
      await handleEvent(event, settings);
    } catch (error) {
      isDone = false;
      console.error(`Could not handle ${event.type} ${event.id}:`, error);
    }
  }
  return isDone;
}

async function answerWhatsApp(request, params, bytes) {
  // A provider may not pass on Meta's signature. It then proves itself with ?key= in the address.
  const hasKey = !config.isMeta && isEqual(params.get('key'), config.verifyToken);
  if (!hasKey && !(await isSigned(request.headers.get('x-hub-signature-256'), bytes))) return toText('Not allowed', 401);
  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return toText('Not readable', 400);
  }
  const work = takeEvents(payload).catch((error) => {
    console.error('Messages could not be handled:', error);
    return false;
  });
  // Keeps the work going when WhatsApp hangs up early.
  globalThis.EdgeRuntime?.waitUntil(work);
  // Anything but 200 makes WhatsApp send the same messages again later. Those that were handled are skipped then.
  return (await work) ? toText('OK') : toText('Try again', 500);
}

async function answerAdmin(request, bytes) {
  let details;
  try {
    details = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return toJson({ error: 'The request could not be read.' }, 400);
  }
  const { status, body } = await answerStaff(request.headers.get('authorization')?.replace(/^Bearer\s+/i, ''), details);
  return toJson(body, status);
}

export async function answer(request) {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const params = new URL(request.url).searchParams;
  if (request.method === 'GET') return answerCheck(params);
  if (request.method !== 'POST') return toText('Not allowed', 405);
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    const isFromWhatsApp = request.headers.has('x-hub-signature-256') || params.has('key');
    return await (isFromWhatsApp ? answerWhatsApp(request, params, bytes) : answerAdmin(request, bytes));
  } catch (error) {
    console.error('Request failed:', error);
    return toJson({ error: 'The WhatsApp server had a problem. Please try again.' }, 500);
  }
}

Deno.serve(answer);
