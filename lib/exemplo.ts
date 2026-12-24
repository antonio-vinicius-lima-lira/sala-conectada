// Pessoas, turmas e notas inventadas. Tudo passa pelas mesmas regras que a API usa.
import { SENHA_EXEMPLO as senha, type Papel } from './config.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario } from './contas.ts'
import { consultar } from './db.ts'
import { corrigir, criarAtividade, criarTurma, entregar, matricular, registrarAula } from './sala.ts'

const dia = async (n: number) => (await consultar<{ d: string }>('select hoje() + $1::int d', [n]))[0].d
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!

export async function criarExemplo() {
  const g = await criarEscola({ escola: 'Escola Técnica Modelo', nome: 'Gustavo Prado', email: 'gestor@exemplo.br', senha })
  const gestor = await como(g.usuarioId)
  const adm = await como((await criarUsuario(gestor, { nome: 'Marina Lopes', email: 'administrativo@exemplo.br', papel: 'secretaria', senha }, false)).id)
  const novo = (nome: string, email: string, papel: Papel) => criarUsuario(adm, { nome, email, papel, senha }, false)
  const prof = await novo('Helena Matos', 'professora@exemplo.br', 'professor')
  const alunos: string[] = []
  for (const [i, nome] of ['Caio Ferreira', 'Beatriz Nunes', 'Davi Moura', 'Lara Pinheiro', 'Rafael Costa', 'Yasmin Alves'].entries())
    alunos.push((await novo(nome, `aluno${i + 1}@exemplo.br`, 'aluno')).id)

  const ano = Number((await dia(0)).slice(0, 4))
  const rob = await criarTurma(adm, { turma: '1º ano A', curso: 'Informática', disciplina: 'Robótica', ano, professor: prof.id })
  const alg = await criarTurma(adm, { turma: '2º ano B', curso: 'Informática', disciplina: 'Algoritmos', ano, professor: prof.id })
  for (const a of alunos) await matricular(adm, rob.id, a)
  for (const a of alunos.slice(0, 4)) await matricular(adm, alg.id, a)

  const p = await como(prof.id)
  const aulas = ['Partes do Arduino Uno e cuidados na montagem', 'Piscar um LED: pinMode, digitalWrite e delay', 'Leitura de botão e resistor de pull-up', 'Sensor de umidade do solo e leitura analógica']
  for (const [i, conteudo] of aulas.entries())
    await registrarAula(p, rob.id, { data: await dia(-21 + i * 6), conteudo, presentes: alunos.filter((_, j) => (i + j) % 5 !== 0) })
  await registrarAula(p, alg.id, { data: await dia(-4), conteudo: 'Busca linear e busca binária', presentes: alunos.slice(0, 3) })

  const semaforo = await criarAtividade(p, rob.id, { titulo: 'Semáforo com três LEDs', descricao: 'Monte um semáforo e explique, com suas palavras, a ordem dos tempos. Cole o código na resposta.', prazo: await dia(3), valor: 10 })
  await criarAtividade(p, rob.id, { titulo: 'Irrigação: quando ligar a bomba?', descricao: 'Defina o valor de umidade que liga e o que desliga a bomba. Justifique por que os dois não podem ser iguais.', prazo: await dia(9), valor: 10 })
  await criarAtividade(p, alg.id, { titulo: 'Busca binária passo a passo', descricao: 'Mostre os valores de início, meio e fim até encontrar o 23 na lista 3, 8, 15, 23, 42, 57.', prazo: await dia(5), valor: 5 })
  const respostas = ['Verde 5 s, amarelo 2 s e vermelho 5 s. O amarelo avisa que vai fechar.', 'Usei os pinos 8, 9 e 10. Cada LED apaga antes do próximo acender.', 'Verde, amarelo e vermelho, com um delay para cada um.', 'O vermelho fica mais tempo por causa dos pedestres.']
  for (const [i, resposta] of respostas.entries()) await entregar(await como(alunos[i + 1]), semaforo.id, { resposta })
  await corrigir(p, semaforo.id, { aluno: alunos[1], nota: 9, devolutiva: 'Boa explicação do amarelo.' })
  await corrigir(p, semaforo.id, { aluno: alunos[2], nota: 7.5, devolutiva: 'Faltou dizer os tempos.' })
}
