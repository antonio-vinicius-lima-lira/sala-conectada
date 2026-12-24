import { corrigir, novaNota } from '../../../../../lib/sala.ts'
import { rota } from '../../../../../lib/web.ts'

export const PUT = rota(['professor', 'gestor'], async ({ sessao, params, corpo }) => corrigir(sessao, params.id, await corpo(novaNota)))
