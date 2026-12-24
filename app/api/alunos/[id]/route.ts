import { fichaDoAluno } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => fichaDoAluno(sessao, params.id))
