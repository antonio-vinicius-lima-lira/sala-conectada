// Gera um .xlsx sem biblioteca: o arquivo é um ZIP com alguns XML dentro.
import { crc32, deflateRawSync } from 'node:zlib'

export type Celula = string | number | boolean | Date | null
export interface Aba { nome: string; colunas: string[]; linhas: Celula[][] }

const MAX = 32767 // limite do Excel por célula
const CORTE = ' [texto cortado: passou do limite do Excel]'
const escapar = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const letra = (n: number): string => (n >= 26 ? letra(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26))

const DIA = 86400000
/** O Excel guarda datas como dias desde 30/12/1899 e não aceita nada antes de 1900. */
const serie = (utc: number) => { const n = (utc - Date.UTC(1899, 11, 30)) / DIA; return n > 60 ? n : null }
const LOCAL = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'medium' })

function celula(v: Celula, ref: string) {
  if (v === null || v === '') return ''
  if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`
  if (typeof v === 'boolean') v = v ? 'Sim' : 'Não'
  if (v instanceof Date) return `<c r="${ref}" s="3"><v>${serie(Date.parse(`${LOCAL.format(v).replace(' ', 'T')}Z`))}</v></c>`
  if (/^\d{4}-\d\d-\d\d$/.test(v)) {
    const n = serie(Date.parse(v))
    if (n) return `<c r="${ref}" s="2"><v>${n}</v></c>`
    v = v.split('-').reverse().join('/')
  }
  // Texto entra como texto: um nome começado com "=" não vira fórmula.
  const t = v.length > MAX ? v.slice(0, MAX - CORTE.length) + CORTE : v
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapar(t)}</t></is></c>`
}

function folha({ colunas, linhas }: Aba) {
  const largura = (i: number) => Math.min(60, Math.max(colunas[i].length + 4, ...linhas.slice(0, 200).map((l) => l[i] instanceof Date ? 18 : String(l[i] ?? '').length + 2)))
  const cabeca = colunas.map((c, i) => `<c r="${letra(i)}1" s="1" t="inlineStr"><is><t>${escapar(c)}</t></is></c>`).join('')
  const corpo = linhas.map((l, y) => `<row r="${y + 2}">${l.map((v, x) => celula(v, letra(x) + (y + 2))).join('')}</row>`).join('')
  return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${colunas.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${largura(i)}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData><row r="1">${cabeca}</row>${corpo}</sheetData><autoFilter ref="A1:${letra(colunas.length - 1)}${linhas.length + 1}"/></worksheet>`
}

const ESTILOS = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

export function gerarExcel(abas: Aba[]): Buffer {
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const pacote = 'http://schemas.openxmlformats.org/package/2006'
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  const arquivos: [string, string][] = [
    ['[Content_Types].xml', `<Types xmlns="${pacote}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<Relationships xmlns="${pacote}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${abas.map((a, i) => `<sheet name="${escapar(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${pacote}/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', ESTILOS],
    ...abas.map((a, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, folha(a)]),
  ]
  return zipar(arquivos.map(([nome, xml]) => [nome, Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml}`)]))
}

function zipar(arquivos: [string, Buffer][]) {
  const partes: Buffer[] = []; const indice: Buffer[] = []
  let posicao = 0
  for (const [nome, dados] of arquivos) {
    const n = Buffer.from(nome); const z = deflateRawSync(dados)
    const comum = Buffer.alloc(26) // versão, opções, método, hora, data, crc, tamanhos e nome: iguais nos dois cabeçalhos
    comum.writeUInt16LE(20, 0); comum.writeUInt16LE(0x0800, 2); comum.writeUInt16LE(8, 4); comum.writeUInt16LE(0x21, 8)
    comum.writeUInt32LE(crc32(dados), 10); comum.writeUInt32LE(z.length, 14); comum.writeUInt32LE(dados.length, 18); comum.writeUInt16LE(n.length, 22)
    partes.push(Buffer.from('PK\x03\x04', 'latin1'), comum, n, z)
    const fim = Buffer.alloc(14); fim.writeUInt32LE(posicao, 10)
    indice.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), comum, fim, n)
    posicao += 30 + n.length + z.length
  }
  const i = Buffer.concat(indice); const fim = Buffer.alloc(18)
  fim.writeUInt16LE(arquivos.length, 4); fim.writeUInt16LE(arquivos.length, 6); fim.writeUInt32LE(i.length, 8); fim.writeUInt32LE(posicao, 12)
  return Buffer.concat([...partes, i, Buffer.from('PK\x05\x06', 'latin1'), fim])
}
