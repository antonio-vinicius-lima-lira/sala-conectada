import { credenciais, entrar } from '../../../lib/contas.ts'
import { gravarCookie, rota } from '../../../lib/web.ts'

export const POST = rota('publica', async ({ corpo }) => gravarCookie(await entrar(await corpo(credenciais))))
