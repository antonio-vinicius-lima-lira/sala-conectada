import { redefinirSenha } from '../../../../../lib/contas.ts'
import { rota } from '../../../../../lib/web.ts'

export const POST = rota(['gestor'], ({ sessao, params }) => redefinirSenha(sessao, params.id))
