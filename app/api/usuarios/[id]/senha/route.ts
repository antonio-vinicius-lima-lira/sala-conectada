import { CONTAS } from '../../../../../lib/config.ts'
import { redefinirSenha } from '../../../../../lib/contas.ts'
import { rota } from '../../../../../lib/web.ts'

export const POST = rota(CONTAS, ({ sessao, params }) => redefinirSenha(sessao, params.id), { gestorPode: true })
