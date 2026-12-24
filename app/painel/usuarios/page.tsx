import { Campo } from '../../../components/Campo.tsx'
import { NovaSenha } from '../../../components/NovaSenha.tsx'
import { Acao, Formulario } from '../../../components/Formulario.tsx'
import { CADASTRO, CONTAS, EQUIPE, NOME_PAPEL, type Papel } from '../../../lib/config.ts'
import { listarUsuarios } from '../../../lib/contas.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Equipe' }

export default async function Usuarios() {
  const s = await exigir(...CONTAS)
  const lista = await listarUsuarios(s)
  const gestor = s.papel === 'gestor'
  const falta = !lista.some((u) => u.papel === CADASTRO && u.ativo)
  const cuida = (u: { id: string; papel: string }) => u.id !== s.usuarioId && (!gestor || u.papel === CADASTRO)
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
                <td>{u.id === s.usuarioId ? 'Você' : !cuida(u) || u.papel === 'gestor' ? (u.ativo ? 'Ativo' : 'Bloqueado') : <Acao url={`/api/usuarios/${u.id}`} metodo="PATCH" dados={{ ativo: !u.ativo }}>{u.ativo ? 'Bloquear' : 'Liberar'}</Acao>}</td>
                <td>{cuida(u) && <NovaSenha id={u.id} nome={u.nome.split(' ')[0]} />}</td>
              </tr>))}</tbody>
          </table>
        </section>
        {gestor && !falta ? <aside><h2>Só acompanhar</h2><p>Quem cria as contas é o administrativo. Você pode gerar uma senha nova para ele ou bloquear o acesso dele.</p></aside> : <aside>
          <h2>{gestor ? 'Criar conta do administrativo' : 'Novo usuário'}</h2>
          {gestor && <p>É ele quem cadastra o resto da escola.</p>}
          <Formulario url="/api/usuarios" botao="Adicionar" sucesso="Usuário criado">
            <Campo rotulo="Nome" name="nome" />
            <Campo rotulo="E-mail" name="email" type="email" />
            <Campo rotulo="Perfil"><select name="papel">{(gestor ? [CADASTRO as Papel] : EQUIPE).map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}</select></Campo>
            <Campo rotulo="Senha inicial, trocada no primeiro acesso" name="senha" type="password" minLength={10} autoComplete="new-password" />
          </Formulario>
        </aside>}
      </div>
    </>
  )
}
