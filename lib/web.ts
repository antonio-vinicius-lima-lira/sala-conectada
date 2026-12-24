import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { ZodError, type ZodType } from 'zod'
import type { Papel } from './config.ts'
import { buscarSessao, type Sessao } from './contas.ts'
import { ErroHttp, proibido } from './erros.ts'
import type { Origem } from './limite.ts'

const PRODUCAO = process.env.NODE_ENV === 'production'
// O prefixo __Host- faz o navegador exigir HTTPS e impedir que outro subdomínio troque o cookie.
const COOKIE = PRODUCAO ? '__Host-sessao' : 'sessao'
const PROTECAO = { httpOnly: true, sameSite: 'lax', secure: PRODUCAO, path: '/' } as const

/** Sem "manter conectado", o cookie some ao fechar o navegador. */
export async function gravarCookie(token: string, lembrar = false) {
  ;(await cookies()).set(COOKIE, token, { ...PROTECAO, ...(lembrar && { maxAge: 7 * 86400 }) })
}

const achar = (t: string, nomes: [RegExp, string][], padrao: string) => nomes.find(([r]) => r.test(t))?.[1] ?? padrao

export function origemDe(req: Request): Origem {
  // Só a Vercel garante este cabeçalho. Fora dela, qualquer um poderia inventar o endereço.
  const ip = process.env.VERCEL ? req.headers.get('x-real-ip') ?? '' : ''
  const ua = req.headers.get('user-agent') ?? ''
  const navegador = achar(ua, [[/Edg/, 'Edge'], [/OPR/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']], 'Navegador')
  const sistema = achar(ua, [[/Android/, 'Android'], [/iPhone|iPad/, 'iPhone ou iPad'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/CrOS/, 'Chromebook'], [/Linux/, 'Linux']], 'aparelho desconhecido')
  return { rede: ip && createHash('sha256').update(ip).digest('hex').slice(0, 32), aparelho: `${navegador} em ${sistema}` }
}

export async function lerCookie() { return (await cookies()).get(COOKIE)?.value }
export async function apagarCookie() { (await cookies()).set(COOKIE, '', { ...PROTECAO, maxAge: 0 }) }

export async function sessaoAtual() {
  const token = await lerCookie()
  return token ? buscarSessao(token) : null
}

/** Para páginas: manda ao login quem não entrou e esconde o que o perfil não pode ver. */
export async function exigir(...papeis: Papel[]): Promise<Sessao> {
  const s = await sessaoAtual()
  if (!s) redirect('/entrar')
  if (s.trocarSenha) redirect('/senha')
  if (papeis.length && !papeis.includes(s.papel)) notFound()
  return s
}

/** Para páginas: transforma o erro 404 do serviço na página "não encontrado". */
export async function ou404<T>(p: Promise<T>): Promise<T> {
  try { return await p } catch (e) {
    if ((e instanceof ErroHttp && e.status === 404) || (e as any)?.code === '22P02') notFound()
    throw e
  }
}

interface Contexto<P> { sessao: Sessao; params: P; corpo: <T>(esquema: ZodType<T>) => Promise<T>; req: Request }

/** Envolve as rotas da API: sessão, perfil, validação e erros ficam em um lugar só. */
export function rota<P = Record<string, string>>(papeis: Papel[] | 'publica', fn: (c: Contexto<P>) => Promise<unknown>, { comSenhaInicial = false, gestorPode = false, tipo = 'application/json' } = {}) {
  return async (req: Request, ctx: { params: Promise<any> }): Promise<Response> => {
    try {
      // Só aceita JSON (ou arquivo puro, onde a rota pede): formulário de outro site não consegue enviar esse tipo sem permissão (CSRF).
      if (req.method !== 'GET' && !req.headers.get('content-type')?.startsWith(tipo))
        throw new ErroHttp(415, `Envie os dados como ${tipo}`)
      if (req.method !== 'GET' && req.headers.get('sec-fetch-site') === 'cross-site') throw proibido()
      const sessao = papeis === 'publica' ? null : await sessaoAtual()
      if (papeis !== 'publica') {
        if (!sessao) throw new ErroHttp(401, 'Entre na sua conta')
        if (sessao.trocarSenha && !comSenhaInicial) throw new ErroHttp(403, 'Troque a senha inicial primeiro')
        if (papeis.length && !papeis.includes(sessao.papel)) throw proibido()
        // O gestor só olha. Rota nova já nasce fechada para ele; a exceção precisa ser escrita.
        if (sessao.papel === 'gestor' && req.method !== 'GET' && !gestorPode) throw new ErroHttp(403, 'O gestor acompanha, mas não altera')
      }
      const corpo = async <T>(esquema: ZodType<T>) => esquema.parse(await req.json().catch(() => null))
      const r = await fn({ sessao: sessao as Sessao, params: await ctx.params, corpo, req })
      return r instanceof Response ? r : Response.json(r ?? { ok: true }, { status: req.method === 'POST' ? 201 : 200 })
    } catch (e) {
      return responderErro(e)
    }
  }
}

function responderErro(e: unknown) {
  const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status })
  if (e instanceof ErroHttp) return erro(e.status, e.message)
  if (e instanceof ZodError) {
    const i = e.issues[0]
    return erro(422, i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)
  }
  switch ((e as any)?.code) {
    case '23505': return erro(409, 'Esse registro já existe')
    case '23503': return erro(422, 'Registro ligado não encontrado nesta escola')
    case '22P02': return erro(404, 'Não encontrado')
  }
  console.error(e)
  return erro(500, 'Erro no servidor')
}
