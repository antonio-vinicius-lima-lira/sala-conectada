import { z } from 'zod'
import { CONTAS, EQUIPE } from '../../../lib/config.ts'
import { criarUsuario, listarUsuarios, novoUsuario } from '../../../lib/contas.ts'
import { rota } from '../../../lib/web.ts'

// Conta de aluno nasce só da planilha ou de uma turma; aqui entra apenas a equipe.
const daEquipe = novoUsuario.extend({ papel: z.enum(EQUIPE) })

export const GET = rota(CONTAS, ({ sessao }) => listarUsuarios(sessao))
export const POST = rota(CONTAS, async ({ sessao, corpo }) => criarUsuario(sessao, await corpo(daEquipe)), { gestorPode: true })
