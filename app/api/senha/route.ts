import { trocaDeSenha, trocarSenha } from '../../../lib/contas.ts'
import { gravarCookie, origemDe, rota } from '../../../lib/web.ts'

export const PUT = rota([], async ({ sessao, corpo, req }) =>
  gravarCookie(await trocarSenha(sessao, await corpo(trocaDeSenha), origemDe(req)), sessao.lembrar), { comSenhaInicial: true, gestorPode: true })
