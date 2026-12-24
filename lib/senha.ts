import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { promisify } from 'node:util'

const derivar = promisify(scrypt) as (senha: string, sal: Buffer, n: number, o: ScryptOptions) => Promise<Buffer>

// Custo do scrypt recomendado pela OWASP. Hash antigo, sem o "2:", ainda é aceito e é refeito no próximo login.
const CUSTO: ScryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

export async function gerarHash(senha: string) {
  const sal = randomBytes(16)
  return `2:${sal.toString('hex')}:${(await derivar(senha, sal, 64, CUSTO)).toString('hex')}`
}

export const hashAntigo = (guardado: string) => !guardado.startsWith('2:')

export async function conferirSenha(senha: string, guardado: string) {
  const antigo = hashAntigo(guardado)
  const [sal, hash] = (antigo ? guardado : guardado.slice(2)).split(':').map((p) => Buffer.from(p, 'hex'))
  return timingSafeEqual(await derivar(senha, sal, 64, antigo ? {} : CUSTO), hash)
}

export const MINIMO = 10
const COMUNS = new Set(['senha', 'minhasenha', 'password', 'admin', 'administrador', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'mudar', 'mudarsenha', 'teste', 'escola', 'minhaescola', 'professor', 'professora', 'aluno', 'aluna', 'estudante', 'gestor', 'secretaria', 'brasil', 'maranhao', 'saoluis', 'iema', 'flamengo', 'corinthians', 'palmeiras', 'vasco', 'saopaulo', 'deusefiel', 'jesus', 'jesuscristo', 'teamo', 'euteamo', 'familia', 'amor', 'futebol', 'salaconectada', 'abc', 'abcdefghij', 'iloveyou', 'welcome'])
const simples = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

/** Devolve o motivo da recusa, ou null. `pessoais`: nome, login e escola, que não podem ser a senha. */
export function senhaFraca(senha: string, pessoais: string[] = []): string | null {
  if (senha.length < MINIMO) return `A senha precisa ter pelo menos ${MINIMO} caracteres`
  const s = simples(senha)
  const semNumeros = s.replace(/^\d+|\d+$/g, '')
  if (new Set(senha).size < 5 || '01234567890123456789 98765432109876543210'.includes(s) || semNumeros === '' || COMUNS.has(semNumeros))
    return 'Essa senha é fácil de adivinhar. Junte três ou quatro palavras que só você lembraria.'
  const partes = pessoais.flatMap((p) => p.split('@')[0].split(/[\s._-]+/)).map(simples).filter((p) => p.length >= 4)
  // Sobra pouco além do nome: "helena2026" cai, "helena-gosta-de-pequi" passa.
  if (partes.some((p) => s.includes(p) && s.replace(p, '').replace(/\d/g, '').length < 5)) return 'Não use o seu nome ou login como senha'
  return null
}

const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789' // sem 0, o, 1, i e l, que confundem no papel
export const senhaInicial = () => Array.from({ length: MINIMO }, () => LETRAS[randomInt(LETRAS.length)]).join('')

export const novoToken = () => randomBytes(32).toString('base64url')
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex')
