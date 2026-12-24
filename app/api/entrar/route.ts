import { credenciais, entrar } from '../../../lib/contas.ts'
import { gravarCookie, origemDe, rota } from '../../../lib/web.ts'

export const POST = rota('publica', async ({ corpo, req }) => {
  const d = await corpo(credenciais)
  await gravarCookie(await entrar(d, origemDe(req)), d.lembrar === 'on')
})
