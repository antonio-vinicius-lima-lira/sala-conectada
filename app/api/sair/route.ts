import { fecharSessao, sairDosOutros } from '../../../lib/contas.ts'
import { apagarCookie, lerCookie, rota } from '../../../lib/web.ts'

export const POST = rota('publica', async () => {
  const token = await lerCookie()
  if (token) await fecharSessao(token)
  await apagarCookie()
})

/** Encerra as sessões dos outros aparelhos e mantém a atual. */
export const DELETE = rota([], async ({ sessao }) => sairDosOutros(sessao, (await lerCookie())!), { gestorPode: true })
