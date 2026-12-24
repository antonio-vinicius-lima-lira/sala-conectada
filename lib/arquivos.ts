/** A Vercel recusa corpo acima de 4,5 MB; o limite fica um pouco abaixo. */
export const LIMITE_MB = 4
export const LIMITE = LIMITE_MB * 1024 * 1024

export const TIPOS = {
  pdf: { nome: 'PDF', mime: 'application/pdf' },
  docx: { nome: 'Word', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  xlsx: { nome: 'Excel', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
} as const
export type Tipo = keyof typeof TIPOS
export const ACEITOS = Object.entries(TIPOS).flatMap(([k, t]) => [`.${k}`, t.mime]).join(',')

export const extensao = (nome: string) => nome.split('.').pop()?.toLowerCase() ?? ''

/** Confere o conteúdo, não só o nome: um programa renomeado para .pdf não passa. */
export function reconhecer(nome: string, dados: Uint8Array): Tipo | null {
  const b = Buffer.from(dados.buffer, dados.byteOffset, dados.byteLength)
  const ext = extensao(nome)
  if (ext === 'pdf') return b.subarray(0, 1024).includes('%PDF-') ? 'pdf' : null
  if (ext !== 'docx' && ext !== 'xlsx') return null
  // Word e Excel atuais são um zip. Os nomes internos não são comprimidos.
  const certo = b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4])) && b.includes(ext === 'docx' ? 'word/document.xml' : 'xl/workbook.xml')
  return certo && !b.includes('vbaProject.bin') ? ext : null
}
