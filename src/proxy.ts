import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Cabeceras de seguridad de origen (M0.7).
 *
 * El nonce se genera por request y se pasa a la página vía header, para que
 * cualquier <script> inline legítimo lo reciba a través de un componente
 * (ver src/lib/nonce.ts) en vez de usar 'unsafe-inline'.
 */
export function proxy(request: NextRequest) {
  const panel = request.nextUrl.pathname.startsWith('/admin')
  if (panel && process.env.SITIO_PILOTO !== 'true') return NextResponse.next()

  const nonce = crypto.randomUUID().replace(/-/g, '')

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    panel ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `worker-src 'self' blob:`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
    `upgrade-insecure-requests`,
  ].join('; ')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })

  response.headers.set('Content-Security-Policy', csp)
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  )

  return response
}

// El panel del piloto requiere estilos de los controles de Payload. Los scripts
// siguen restringidos mediante un nonce independiente en cada respuesta.
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
