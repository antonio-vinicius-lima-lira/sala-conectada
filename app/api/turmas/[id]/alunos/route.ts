import { z } from 'zod'
import { boletim, matricular } from '../../../../../lib/sala.ts'
import { rota } from '../../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => boletim(sessao, params.id))
export const POST = rota(['gestor'], async ({ sessao, params, corpo }) =>
  matricular(sessao, params.id, (await corpo(z.object({ aluno: z.uuid() }))).aluno))
