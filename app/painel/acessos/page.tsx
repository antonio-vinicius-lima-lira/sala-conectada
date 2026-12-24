import { CADASTRO } from '../../../lib/config.ts'
import { Acao } from '../../../components/Formulario.tsx'
import { GerarAcessos } from '../../../components/Acessos.tsx'
import { NovaSenha } from '../../../components/NovaSenha.tsx'
import { listarAlunos, nomesDeTurma } from '../../../lib/contas.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Contas dos alunos' }

export default async function Acessos({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  const s = await exigir(CADASTRO)
  const turmas = await nomesDeTurma(s)
  const pedida = (await searchParams).turma
  const turma = pedida === '' || (pedida && turmas.includes(pedida)) ? pedida : turmas[0] ?? ''
  const alunos = await listarAlunos(s, turma)
  return (
    <><div className="naoimprime"><h1>Contas dos alunos</h1><p>Cada aluno recebe um login e uma senha para o primeiro acesso. Depois ele cria a própria senha.</p></div>
      <form className="filtros naoimprime"><label className="campo"><span>Turma</span><select name="turma" defaultValue={turma}>{turmas.map((t) => <option key={t}>{t}</option>)}<option value="">Alunos sem turma</option></select></label><button>Mostrar</button></form>
      <GerarAcessos key={turma} turma={turma} alunos={alunos.filter((a) => !a.login).map((a) => a.id)} />
      {alunos.length ? <div className="rolar naoimprime"><table><thead><tr><th>Aluno</th><th>Login</th><th>Situação</th><th>Conta</th><th>Senha</th></tr></thead>
        <tbody>{alunos.map((a) => <tr key={a.id} className={a.ativo ? '' : 'apagado'}><td>{a.nome}</td><td>{a.login ?? '–'}</td>
          <td><span className={`etiqueta ${!a.ativo ? 'ruim' : a.login && !a.trocar_senha ? 'boa' : ''}`}>{!a.ativo ? 'Bloqueada' : !a.login ? 'Sem conta' : a.trocar_senha ? 'Ainda não entrou' : 'Em uso'}</span></td>
          <td>{a.login && <Acao url={`/api/usuarios/${a.id}`} metodo="PATCH" dados={{ ativo: !a.ativo }}>{a.ativo ? 'Bloquear' : 'Liberar'}</Acao>}</td>
          <td>{a.login && <NovaSenha key={a.id} id={a.id} nome={a.nome.split(' ')[0]} />}</td></tr>)}</tbody></table></div>
        : <p className="vazio naoimprime">Nenhum aluno aqui.</p>}</>
  )
}
