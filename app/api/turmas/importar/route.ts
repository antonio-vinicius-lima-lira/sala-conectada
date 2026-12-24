import { CADASTRO } from '../../../../lib/config.ts'
import { importacao, importarTurmas } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const POST = rota([CADASTRO], async ({ sessao, corpo }) => importarTurmas(sessao, await corpo(importacao)))
