import { fecharSessao } from '../../../lib/contas.ts'
import { apagarCookie, lerCookie, rota } from '../../../lib/web.ts'

export const POST = rota('publica', async () => {
  const token = await lerCookie()
  if (token) await fecharSessao(token)
  await apagarCookie()
})
