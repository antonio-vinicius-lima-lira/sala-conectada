const papeis = ['gestor', 'professor', 'secretaria', 'aluno'] as const
export type Papel = (typeof papeis)[number]
export const NOME_PAPEL: Record<Papel, string> = { gestor: 'Gestor', professor: 'Professor', secretaria: 'Administrativo', aluno: 'Aluno' }
export const EQUIPE: Papel[] = ['gestor', 'professor', 'secretaria']
/** Quem cadastra. O gestor acompanha tudo, mas só olha. */
export const CADASTRO = 'secretaria' satisfies Papel
export const CONTAS: Papel[] = [CADASTRO, 'gestor']
/** Em escola pequena, quem cadastra também dá aula. Cada um só mexe nas próprias matérias. */
export const ENSINAM: Papel[] = ['professor', CADASTRO]
export const SENHA_EXEMPLO = 'sala-exemplo'

export const app = {
  nome: 'Sala Conectada',
  descricao: 'Turmas, chamada, atividades e notas para professores e alunos do ensino técnico.',
  papeis,
  menu: [
    { href: '/painel', rotulo: 'Turmas' },
    { href: '/painel/materias', rotulo: 'Matérias', papeis: EQUIPE },
    { href: '/painel/acompanhar', rotulo: 'Notas e faltas', papeis: EQUIPE },
    { href: '/painel/acessos', rotulo: 'Contas dos alunos', papeis: [CADASTRO] },
    { href: '/painel/importar', rotulo: 'Importar', papeis: [CADASTRO] },
    { href: '/painel/usuarios', rotulo: 'Equipe', papeis: CONTAS },
    { href: '/painel/backup', rotulo: 'Backup', papeis: CONTAS },
  ] as { href: string; rotulo: string; papeis?: Papel[] }[],
  exemplo: [
    { rotulo: 'Professora', email: 'professora@exemplo.br' },
    { rotulo: 'Aluno', email: 'aluno1@exemplo.br' },
    { rotulo: 'Administrativo', email: 'administrativo@exemplo.br' },
    { rotulo: 'Gestor', email: 'gestor@exemplo.br' },
  ],
}
