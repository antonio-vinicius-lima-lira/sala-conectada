import { ENSINAM } from '../../../../lib/config.ts'
import { apagarAtividade, editarAtividade } from '../../../../lib/editar.ts'
import { novaAtividade } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota(ENSINAM, async ({ sessao, params, corpo }) => editarAtividade(sessao, params.id, await corpo(novaAtividade)))
export const DELETE = rota(ENSINAM, ({ sessao, params }) => apagarAtividade(sessao, params.id))
