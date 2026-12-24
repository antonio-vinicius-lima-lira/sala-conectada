import { trocaDeSenha, trocarSenha } from '../../../lib/contas.ts'
import { gravarCookie, rota } from '../../../lib/web.ts'

export const PUT = rota([], async ({ sessao, corpo }) => gravarCookie(await trocarSenha(sessao, await corpo(trocaDeSenha))), { comSenhaInicial: true })
