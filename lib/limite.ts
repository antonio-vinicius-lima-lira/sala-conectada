import { consultar } from './db.ts'
import { ErroHttp } from './erros.ts'

/** De onde veio o pedido: resumo do endereço de rede e nome do navegador. */
export interface Origem { rede: string; aparelho: string }
export const LOCAL: Origem = { rede: '', aparelho: '' }

interface Regra { filtro: 'chave' | 'rede' | 'ambos'; max: number; minutos: number }

/**
 * Registra a tentativa antes de conferir a senha: pedidos simultâneos não furam o limite.
 * Devolve uma função que apaga o registro quando dá certo.
 */
export async function tentar(chave: string, { rede }: Origem, regras: Regra[], aviso: string) {
  await consultar(`delete from tentativas_login where em < now() - interval '1 day'`)
  const [{ id }] = await consultar<{ id: number }>('insert into tentativas_login (login, origem) values ($1, $2) returning id', [chave, rede])
  for (const r of regras) {
    const [{ n }] = await consultar<{ n: number }>(
      `select count(*) n from tentativas_login where em > now() - make_interval(mins => $1)
          and ($2 = 'rede' or login = $3) and ($2 = 'chave' or origem = $4)`, [r.minutos, r.filtro, chave, rede])
    if (n <= r.max) continue
    await consultar('delete from tentativas_login where id = $1', [id]) // insistir não aumenta a espera
    throw new ErroHttp(429, aviso)
  }
  return () => consultar('delete from tentativas_login where login = $1 and origem = $2', [chave, rede])
}
