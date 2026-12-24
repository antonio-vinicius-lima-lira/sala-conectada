import { importacao, importarTurmas } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const POST = rota(['gestor'], async ({ sessao, corpo }) => importarTurmas(sessao, await corpo(importacao)))
