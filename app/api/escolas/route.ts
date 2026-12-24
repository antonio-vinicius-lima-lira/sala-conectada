import { abrirSessao, conferirCadastro, criarEscola, novaEscola } from '../../../lib/contas.ts'
import { gravarCookie, origemDe, rota } from '../../../lib/web.ts'

export const POST = rota('publica', async ({ corpo, req }) => {
  const d = await corpo(novaEscola)
  const origem = origemDe(req)
  await conferirCadastro(origem)
  const { usuarioId } = await criarEscola(d)
  await gravarCookie(await abrirSessao(usuarioId, { aparelho: origem.aparelho }))
})
