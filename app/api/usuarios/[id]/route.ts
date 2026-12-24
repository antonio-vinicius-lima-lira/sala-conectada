import { z } from 'zod'
import { CONTAS } from '../../../../lib/config.ts'
import { mudarAcesso } from '../../../../lib/contas.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota(CONTAS, async ({ sessao, params, corpo }) =>
  mudarAcesso(sessao, params.id, (await corpo(z.object({ ativo: z.boolean() }))).ativo), { gestorPode: true })
