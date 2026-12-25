import { ABAS, FORA } from '../../../lib/backup.ts'
import { CONTAS } from '../../../lib/config.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Backup' }

export default async function Backup() {
  await exigir(...CONTAS)
  return (
    <><div><h1>Backup</h1><p>Baixe uma cópia dos dados da escola em Excel. Faça isso toda semana e antes de apagar algo importante.</p></div>
      <p><a className="botao" href="/api/backup" download>Baixar backup em Excel</a></p>
      <section className="pilha"><h2>O que vem no arquivo</h2><p>{new Intl.ListFormat('pt-BR').format(ABAS)}. Cada assunto fica em uma aba.</p></section>
      <section className="pilha"><h2>O que não vem</h2><p>{FORA.join(' ')}</p></section>
      <section className="pilha"><h2>Cuidados</h2><p>O arquivo tem dados pessoais. Guarde em lugar protegido e não mande em grupos. Ele serve para consultar e cadastrar de novo: o sistema não restaura tudo sozinho.</p></section></>
  )
}
