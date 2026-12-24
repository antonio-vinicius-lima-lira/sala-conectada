import Link from 'next/link'
import { CADASTRO } from '../../../lib/config.ts'
import { Importador } from '../../../components/Importador.tsx'
import { consultar } from '../../../lib/db.ts'
import { listarProfessores } from '../../../lib/sala.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Importar' }

export default async function Importar() {
  const s = await exigir(CADASTRO)
  const [professores, [{ ano }]] = await Promise.all([listarProfessores(s), consultar<{ ano: number }>('select extract(year from hoje())::int ano')])
  return (
    <><div><h1>Importar turmas</h1><p>Use uma planilha do Excel (.xlsx) com as colunas <strong>Nome</strong> e <strong>Turma</strong>. As colunas <strong>Curso</strong> e <strong>Disciplinas</strong> são opcionais; separe as disciplinas com ponto e vírgula.</p></div>
      {professores.length ? <Importador professores={professores} eu={s.usuarioId} ano={ano} /> : <p className="vazio">Antes de importar, crie a conta de um professor em <Link href="/painel/usuarios">Equipe</Link>.</p>}</>
  )
}
