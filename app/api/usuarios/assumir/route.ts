import { assumirCadastro } from '../../../../lib/contas.ts'
import { rota } from '../../../../lib/web.ts'

export const POST = rota(['gestor'], ({ sessao }) => assumirCadastro(sessao), { gestorPode: true })
