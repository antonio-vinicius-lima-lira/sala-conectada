import { ENSINAM } from '../../../../lib/config.ts'
import { apagarAula } from '../../../../lib/editar.ts'
import { rota } from '../../../../lib/web.ts'

export const DELETE = rota(ENSINAM, ({ sessao, params }) => apagarAula(sessao, params.id))
