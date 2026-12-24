import { Campo } from '../../../components/Campo.tsx'
import { NovaSenha } from '../../../components/NovaSenha.tsx'
import { Acao, Formulario } from '../../../components/Formulario.tsx'
import { EQUIPE, NOME_PAPEL, type Papel } from '../../../lib/config.ts'
import { listarUsuarios } from '../../../lib/contas.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Equipe' }

export default async function Usuarios() {
  const s = await exigir('gestor')
  const lista = await listarUsuarios(s)
  return (
    <>
      <h1>Equipe da escola</h1>
      <div className="colunas">
        <section className="rolar">
          <table>
            <thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Acesso</th><th>Senha</th></tr></thead>
            <tbody>{lista.map((u) => (
              <tr key={u.id} className={u.ativo ? '' : 'apagado'}>
                <td>{u.nome}</td><td>{u.login}</td><td>{NOME_PAPEL[u.papel as Papel]}</td>
                <td>{u.id === s.usuarioId ? 'Você' : <Acao url={`/api/usuarios/${u.id}`} metodo="PATCH" dados={{ ativo: !u.ativo }}>{u.ativo ? 'Bloquear' : 'Liberar'}</Acao>}</td>
                <td>{u.id !== s.usuarioId && <NovaSenha id={u.id} nome={u.nome.split(' ')[0]} />}</td>
              </tr>))}</tbody>
          </table>
        </section>
        <aside>
          <h2>Novo usuário</h2>
          <Formulario url="/api/usuarios" botao="Adicionar" sucesso="Usuário criado">
            <Campo rotulo="Nome" name="nome" />
            <Campo rotulo="E-mail" name="email" type="email" />
            <Campo rotulo="Perfil"><select name="papel">{EQUIPE.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}</select></Campo>
            <Campo rotulo="Senha inicial, trocada no primeiro acesso" name="senha" type="password" minLength={10} autoComplete="new-password" />
          </Formulario>
        </aside>
      </div>
    </>
  )
}
