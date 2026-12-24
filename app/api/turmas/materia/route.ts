import { ENSINAM } from '../../../../lib/config.ts'
import { assumirMateria, novaMateria } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const POST = rota(ENSINAM, async ({ sessao, corpo }) => assumirMateria(sessao, await corpo(novaMateria)))
