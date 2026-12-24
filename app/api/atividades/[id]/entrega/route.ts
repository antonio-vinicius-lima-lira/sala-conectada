import { entregar, novaEntrega } from '../../../../../lib/sala.ts'
import { rota } from '../../../../../lib/web.ts'

export const PUT = rota(['aluno'], async ({ sessao, params, corpo }) => entregar(sessao, params.id, await corpo(novaEntrega)))
