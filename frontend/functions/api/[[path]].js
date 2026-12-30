/**
 * Cloudflare Pages Function: proxies /api/* to the FastAPI backend (env.API_ORIGIN).
 * Keeps auth (f2f_access_token / f2f_refresh_token) and visitor (f2f_anon_id) cookies
 * same-origin with no CORS changes needed on the backend.
 */
export async function onRequest({ request, env }) {
  const rawOrigin = (env.API_ORIGIN || '').trim().replace(/\/$/, '')
  if (!rawOrigin) {
    return new Response(JSON.stringify({ detail: 'API_ORIGIN is not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let parsedOrigin
  try {
    parsedOrigin = new URL(rawOrigin)
  } catch {
    return new Response(JSON.stringify({ detail: 'API_ORIGIN is invalid' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    return new Response(JSON.stringify({ detail: 'API_ORIGIN must use http or https' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const incoming = new URL(request.url)
  const target = `${parsedOrigin.origin}${incoming.pathname}${incoming.search}`
  const headers = new Headers(request.headers)
  headers.delete('host')

  const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body

  try {
    return await fetch(new Request(target, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
    }))
  } catch {
    return new Response(JSON.stringify({ detail: 'Could not reach the backend service' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
