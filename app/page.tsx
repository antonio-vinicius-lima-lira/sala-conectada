import Link from 'next/link'

export default function Inicio() {
  return (
    <main className="inicio">
      <section className="quadro">
        <p className="marca">Sala Conectada</p>
        <h1>A chamada, a atividade e a nota no mesmo lugar</h1>
        <p>O professor registra a aula, o aluno entrega pelo celular e a frequência se calcula sozinha.</p>
        <p className="botoes"><Link className="botao" href="/entrar">Entrar</Link> <Link className="botao leve" href="/cadastro">Criar conta da escola</Link></p>
      </section>
      <section className="quem-usa">
        <div><h2>Professor</h2><p>Faz a chamada, cria atividades com prazo e corrige com devolutiva.</p></div>
        <div><h2>Aluno</h2><p>Vê o que vence primeiro, entrega e acompanha a própria média e frequência.</p></div>
        <div><h2>Administrativo</h2><p>Cadastra turmas, matrículas e contas. O plano grátis vai até 20 turmas.</p></div>
        <div><h2>Gestor</h2><p>Acompanha turmas, chamada, notas e faltas de toda a escola, sem alterar.</p></div>
      </section>
      <footer>Projeto de portfólio de Antônio Vinicius Lima Lira. Os dados de exemplo são fictícios.</footer>
    </main>
  )
}
