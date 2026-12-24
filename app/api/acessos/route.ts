import { z } from 'zod'
import { CADASTRO } from '../../../lib/config.ts'
import { gerarAcessos } from '../../../lib/contas.ts'
import { rota } from '../../../lib/web.ts'

const pedido = z.object({ alunos: z.array(z.uuid()).min(1).max(120) })
export const POST = rota([CADASTRO], async ({ sessao, corpo }) => gerarAcessos(sessao, (await corpo(pedido)).alunos))
