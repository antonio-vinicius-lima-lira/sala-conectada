import { listarAulas, novaAula, registrarAula } from '../../../../../lib/sala.ts'
import { rota } from '../../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => listarAulas(sessao, params.id))
export const POST = rota(['professor', 'gestor'], async ({ sessao, params, corpo }) => registrarAula(sessao, params.id, await corpo(novaAula)))
