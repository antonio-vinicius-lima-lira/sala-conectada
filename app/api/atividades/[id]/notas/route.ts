import { ENSINAM } from '../../../../../lib/config.ts'
import { corrigir, novaNota } from '../../../../../lib/sala.ts'
import { rota } from '../../../../../lib/web.ts'

export const PUT = rota(ENSINAM, async ({ sessao, params, corpo }) => corrigir(sessao, params.id, await corpo(novaNota)))
