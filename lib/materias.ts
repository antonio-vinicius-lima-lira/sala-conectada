// Matérias para escolher em cada turma. A lista é um ponto de partida: "Outra matéria" aceita qualquer nome.
export const MATERIAS: { grupo: string; curso?: string; itens: string[] }[] = [
  { grupo: 'Base comum', itens: ['Arte', 'Biologia', 'Educação Física', 'Filosofia', 'Física', 'Geografia', 'História', 'Língua Espanhola', 'Língua Inglesa', 'Língua Portuguesa', 'Matemática', 'Química', 'Redação', 'Sociologia'] },
  { grupo: 'Tempo integral', itens: ['Avaliação Semanal', 'Eletiva', 'Estudo Orientado', 'Práticas Experimentais', 'Projeto de Vida', 'Protagonismo', 'Robótica Educacional', 'Tutoria'] },
  { grupo: 'Técnico em Informática', curso: 'Informática', itens: ['Análise de Sistemas', 'Banco de Dados', 'Desenvolvimento Web', 'Estrutura de Dados', 'Fundamentos da Informática', 'Introdução a Algoritmos', 'Manutenção de Computadores', 'Programação Orientada a Objetos', 'Redes de Computadores', 'Segurança da Informação', 'Sistemas Operacionais'] },
  { grupo: 'Técnico em Administração', curso: 'Administração', itens: ['Contabilidade Geral', 'Empreendedorismo', 'Fundamentos da Administração', 'Gestão da Produção', 'Gestão de Pessoas', 'Gestão Financeira', 'Legislação Trabalhista', 'Logística', 'Marketing'] },
  { grupo: 'Técnico em Agropecuária', curso: 'Agropecuária', itens: ['Agroindústria', 'Culturas Anuais', 'Extensão Rural e Associativismo', 'Forragicultura', 'Fruticultura', 'Gestão Rural', 'Horticultura', 'Irrigação e Drenagem', 'Mecanização Agrícola', 'Solos e Adubação', 'Topografia', 'Zootecnia'] },
  { grupo: 'Comuns aos cursos técnicos', itens: ['Estágio Supervisionado', 'Ética e Cidadania', 'Projeto Integrador', 'Saúde e Segurança do Trabalho'] },
]

export const CURSOS = MATERIAS.flatMap((g) => g.curso ?? [])

/** As do curso vêm primeiro; depois as que toda turma tem. As de outro curso não aparecem. */
export const materiasDoCurso = (curso: string) => [...MATERIAS.filter((g) => g.curso && g.curso === curso), ...MATERIAS.filter((g) => !g.curso)]

const simples = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim()

/** "TÉCNICO EM INFORMÁTICA", como vem na planilha, vira "Informática". */
export function nomeDoCurso(texto: string) {
  const curto = texto.trim().replace(/\s+/g, ' ').replace(/^(curso )?t[ée]c(nico|\.)? em /i, '')
  return CURSOS.find((c) => simples(c) === simples(curto)) ?? (curto && curto[0].toUpperCase() + curto.slice(1).toLowerCase())
}
