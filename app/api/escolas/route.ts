import { abrirSessao, criarEscola, novaEscola } from '../../../lib/contas.ts'
import { gravarCookie, rota } from '../../../lib/web.ts'

export const POST = rota('publica', async ({ corpo }) => {
  const { usuarioId } = await criarEscola(await corpo(novaEscola))
  await gravarCookie(await abrirSessao(usuarioId))
})
