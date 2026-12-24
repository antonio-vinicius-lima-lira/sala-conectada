import { ENSINAM } from '../../../../../lib/config.ts'
import { LIMITE, LIMITE_MB } from '../../../../../lib/arquivos.ts'
import { enviarMensagem, listarMensagens, novaMensagem } from '../../../../../lib/chat.ts'
import { ErroHttp } from '../../../../../lib/erros.ts'
import { rota } from '../../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => listarMensagens(sessao, params.id))

/** O corpo é o arquivo puro; texto e nome vão no cabeçalho, em JSON codificado. */
export const POST = rota(ENSINAM, async ({ sessao, params, req }) => {
  if (Number(req.headers.get('content-length')) > LIMITE) throw new ErroHttp(413, `O arquivo passa de ${LIMITE_MB} MB`)
  let dados: unknown
  try { dados = JSON.parse(decodeURIComponent(req.headers.get('x-mensagem') ?? '')) } catch { throw new ErroHttp(422, 'Mensagem inválida') }
  const d = novaMensagem.parse(dados)
  return enviarMensagem(sessao, params.id, d, d.arquivo === null ? null : new Uint8Array(await req.arrayBuffer()))
}, { tipo: 'application/octet-stream' })
