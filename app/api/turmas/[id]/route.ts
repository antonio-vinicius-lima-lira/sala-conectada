import { CADASTRO, ENSINAM } from '../../../../lib/config.ts'
import { apagarMateria, edicaoMateria, editarMateria } from '../../../../lib/editar.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota([CADASTRO], async ({ sessao, params, corpo }) => editarMateria(sessao, params.id, await corpo(edicaoMateria)))
export const DELETE = rota(ENSINAM, ({ sessao, params }) => apagarMateria(sessao, params.id))
