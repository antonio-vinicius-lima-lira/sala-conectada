import { reunirDados } from '../../../lib/backup.ts'
import { CONTAS } from '../../../lib/config.ts'
import { gerarExcel } from '../../../lib/excel.ts'
import { rota } from '../../../lib/web.ts'

export const GET = rota(CONTAS, async ({ sessao }) => {
  const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Fortaleza' })
  // Enviado aos poucos, porque a Vercel limita o tamanho de uma resposta inteira.
  return new Response(new Blob([new Uint8Array(gerarExcel(await reunirDados(sessao)))]).stream(), { headers: {
    'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
    'content-disposition': `attachment; filename="backup-sala-conectada-${dia}.xlsx"` } })
})
