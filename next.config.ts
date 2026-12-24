import type { NextConfig } from 'next'

// Só carrega o que vem do próprio site, e ninguém consegue colocar a tela de login dentro de outra página.
const dev = process.env.NODE_ENV === 'development'
const CSP = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ')

const config: NextConfig = {
  // A raiz é sempre esta pasta, mesmo que exista outro package-lock.json acima dela.
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      ],
    }, {
      source: '/((?!api/).*)', // o leitor de PDF do navegador não abre o anexo com esta regra
      headers: [{ key: 'Content-Security-Policy', value: CSP }],
    }]
  },
}
export default config
