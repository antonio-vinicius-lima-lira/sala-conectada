import { ENSINAM } from '../../../../lib/config.ts'
import { TIPOS } from '../../../../lib/arquivos.ts'
import { apagarMensagem, baixarAnexo } from '../../../../lib/chat.ts'
import { rota } from '../../../../lib/web.ts'

export const GET = rota([], async ({ sessao, params }) => {
  const a = await baixarAnexo(sessao, params.id)
  return new Response(new Uint8Array(a.dados), {
    headers: {
      'content-type': TIPOS[a.tipo].mime,
      // PDF abre no navegador. Word e Excel são baixados e abrem no programa.
      'content-disposition': `${a.tipo === 'pdf' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(a.arquivo).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      'cache-control': 'private, no-store',
    },
  })
})
export const DELETE = rota(ENSINAM, ({ sessao, params }) => apagarMensagem(sessao, params.id))
