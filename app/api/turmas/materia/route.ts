import { assumirMateria, novaMateria } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const POST = rota(['professor'], async ({ sessao, corpo }) => assumirMateria(sessao, await corpo(novaMateria)))
