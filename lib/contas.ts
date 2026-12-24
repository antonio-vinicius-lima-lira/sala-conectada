import { z } from 'zod'
import { app, CADASTRO, type Papel } from './config.ts'
import { banco, consultar, type Conexao } from './db.ts'
import { ErroHttp, naoEncontrado, proibido } from './erros.ts'
import { LOCAL, tentar, type Origem } from './limite.ts'
import { conferirSenha, gerarHash, hashAntigo, hashToken, novoToken, senhaFraca, senhaInicial } from './senha.ts'

export interface Sessao {
  usuarioId: string
  nome: string
  papel: Papel
  escolaId: string
  escola: string
  plano: string
  limite: number | null
  trocarSenha: boolean
  lembrar: boolean
  demo: boolean
}

const senha = z.string().max(200)
const email = z.string().trim().toLowerCase().pipe(z.email('E-mail inválido'))
export const texto = (max = 120) => z.string().trim().min(1, 'Preencha este campo').max(max)

export const novaEscola = z.object({ escola: texto(), nome: texto(), email, senha })
export const novoUsuario = z.object({ nome: texto(), email, senha, papel: z.enum(app.papeis) })
export const trocaDeSenha = z.object({ atual: z.string().min(1).max(200), nova: senha })
export const credenciais = z.object({ login: z.string().trim().toLowerCase().min(1).max(200), senha: z.string().min(1).max(200), lembrar: z.literal('on').optional() })

function exigirSenhaForte(senha: string, pessoais: string[]) {
  const motivo = senhaFraca(senha, pessoais)
  if (motivo) throw new ErroHttp(422, motivo)
}

export async function criarEscola(d: z.infer<typeof novaEscola>) {
  exigirSenhaForte(d.senha, [d.nome, d.email, d.escola])
  const hash = await gerarHash(d.senha)
  return (await banco()).tx(async (c) => {
    const [e] = await c.query<{ id: string }>('insert into escolas (nome) values ($1) returning id', [d.escola])
    const [u] = await c.query<{ id: string }>(
      `insert into usuarios (escola_id, nome, login, senha_hash, papel) values ($1, $2, $3, $4, 'gestor') returning id`,
      [e.id, d.nome, d.email, hash])
    return { escolaId: e.id, usuarioId: u.id }
  })
}

/** Freia quem cria contas em série. */
export const conferirCadastro = (o: Origem) =>
  tentar('+cadastro', o, [{ filtro: 'ambos', max: 5, minutos: 60 }], 'Muitas contas criadas deste lugar. Tente de novo em uma hora.')

const HASH_FALSO = `2:${'00'.repeat(16)}:${'00'.repeat(64)}`
const ESPERE = 'Muitas tentativas. Espere 15 minutos e tente de novo.'
const contaDemo = (login: string) => process.env.DEMO === '1' && app.exemplo.some((c) => c.email === login)

export async function entrar(d: z.infer<typeof credenciais>, o: Origem = LOCAL) {
  const limpar = await tentar(d.login, o, [
    { filtro: 'ambos', max: 5, minutos: 15 }, // a mesma conta, do mesmo lugar
    { filtro: 'rede', max: 100, minutos: 15 }, // muitas contas do mesmo lugar; folga porque a escola inteira sai por uma rede só
    // A mesma conta, de vários lugares. As contas de teste ficam de fora: a senha delas é pública e isso só serviria para travá-las.
    ...(contaDemo(d.login) ? [] : [{ filtro: 'chave' as const, max: 30, minutos: 15 }]),
  ], ESPERE)
  const [u] = await consultar('select id, senha_hash, ativo from usuarios where lower(login) = $1', [d.login])
  // Calcula o hash mesmo sem usuário, para o tempo de resposta não revelar quais logins existem.
  const certa = await conferirSenha(d.senha, u?.senha_hash ?? HASH_FALSO)
  if (!u || !certa || !u.ativo) throw new ErroHttp(401, 'Login ou senha incorretos')
  await limpar()
  if (hashAntigo(u.senha_hash)) await consultar('update usuarios set senha_hash = $2 where id = $1 and senha_hash = $3', [u.id, await gerarHash(d.senha), u.senha_hash])
  return abrirSessao(u.id, { lembrar: d.lembrar === 'on', aparelho: o.aparelho })
}

export async function abrirSessao(usuarioId: string, { lembrar = false, aparelho = '' } = {}) {
  const token = novoToken()
  await consultar('delete from sessoes where expira_em < now()')
  await consultar(
    `insert into sessoes (token_hash, usuario_id, lembrar, aparelho, expira_em) values ($1, $2, $3::boolean, $4, now() + case when $3::boolean then interval '7 days' else interval '12 hours' end)`,
    [hashToken(token), usuarioId, lembrar, aparelho])
  return token
}

// Sem "manter conectado", duas horas parada encerram a sessão: computador de laboratório é de todos.
const VALIDA = `s.expira_em > now() and (s.lembrar or s.usada_em > now() - interval '2 hours')`

export async function buscarSessao(token: string): Promise<Sessao | null> {
  const hash = hashToken(token)
  const [s] = await consultar<Sessao & { login: string; parada: boolean }>(
    `select u.id "usuarioId", u.nome, u.papel, e.id "escolaId", e.nome escola, p.nome plano, p.limite, u.trocar_senha "trocarSenha",
            s.lembrar, u.login, s.usada_em < now() - interval '5 minutes' parada
       from sessoes s join usuarios u on u.id = s.usuario_id join escolas e on e.id = u.escola_id
       join planos p on p.codigo = e.plano
      where s.token_hash = $1 and ${VALIDA} and u.ativo`, [hash])
  if (!s) return null
  if (s.parada) await consultar('update sessoes set usada_em = now() where token_hash = $1', [hash])
  const { login, parada: _, ...sessao } = s
  return { ...sessao, demo: contaDemo(login) }
}

export interface Aparelho { id: string; aparelho: string; criada_em: Date; usada_em: Date; atual: boolean }

export const listarAparelhos = (s: Sessao, token: string) => consultar<Aparelho>(
  `select s.id, s.aparelho, s.criada_em, s.usada_em, s.token_hash = $2 atual from sessoes s
    where s.usuario_id = $1 and ${VALIDA} order by atual desc, s.usada_em desc limit 20`, [s.usuarioId, hashToken(token)])

export async function sairDosOutros(s: Sessao, token: string) {
  if (s.demo) throw new ErroHttp(403, 'Esta é uma conta de demonstração, usada por várias pessoas')
  await consultar('delete from sessoes where usuario_id = $1 and token_hash <> $2', [s.usuarioId, hashToken(token)])
}

export const fecharSessao = (token: string) => consultar('delete from sessoes where token_hash = $1', [hashToken(token)])

export const listarUsuarios = (s: Sessao) =>
  consultar<{ id: string; nome: string; login: string; papel: Papel; ativo: boolean }>(`select id, nome, login, papel, ativo from usuarios where escola_id = $1 and papel <> 'aluno' order by nome`, [s.escolaId])

export const temCadastro = async (s: Sessao) =>
  (await consultar('select 1 from usuarios where escola_id = $1 and papel = $2 and ativo limit 1', [s.escolaId, CADASTRO])).length > 0

/** O administrativo cuida de todas as contas. O gestor só mexe na conta do administrativo, para a escola não ficar trancada. */
async function conferirConta(s: Sessao, id: string, papelDoAlvo?: string) {
  if (s.papel !== CADASTRO && s.papel !== 'gestor') throw proibido()
  const papel = papelDoAlvo ?? (await consultar<{ papel: string }>('select papel from usuarios where escola_id = $1 and id = $2', [s.escolaId, id]))[0]?.papel
  if (!papel) throw naoEncontrado('Usuário')
  if (s.papel === 'gestor' && papel !== CADASTRO) throw new ErroHttp(403, 'O gestor acompanha, mas não altera. Peça ao administrativo.')
  return papel
}

export async function criarUsuario(s: Sessao, d: z.infer<typeof novoUsuario>, trocar = true) {
  await conferirConta(s, '', d.papel)
  if (s.papel === 'gestor' && await temCadastro(s)) throw new ErroHttp(403, 'A escola já tem administrativo. Peça a ele para criar as contas.')
  exigirSenhaForte(d.senha, [d.nome, d.email])
  const [u] = await consultar<{ id: string }>(
    'insert into usuarios (escola_id, nome, login, senha_hash, papel, trocar_senha) values ($1, $2, $3, $4, $5, $6) returning id',
    [s.escolaId, d.nome, d.email, await gerarHash(d.senha), d.papel, trocar])
  return u
}

/** A escola de exemplo é usada por todos os visitantes: dá para criar, mas não para mudar nem apagar. */
export async function conferirEscolaAberta(s: Sessao) {
  if (process.env.DEMO !== '1') return
  const [demo] = await consultar('select 1 from usuarios where escola_id = $1 and login = any($2::text[]) limit 1', [s.escolaId, app.exemplo.map((c) => c.email)])
  if (demo) throw new ErroHttp(403, 'Na escola de demonstração não dá para mudar nem apagar, porque várias pessoas usam. Crie a sua escola para testar.')
}

/** Na demonstração pública, ninguém tranca as contas de teste para os próximos visitantes. */
async function protegerDemo(id: string) {
  if (process.env.DEMO !== '1') return
  const [u] = await consultar('select 1 from usuarios where id = $1 and login = any($2::text[])', [id, app.exemplo.map((c) => c.email)])
  if (u) throw new ErroHttp(403, 'Esta é uma conta de demonstração e não pode ser alterada')
}

export async function mudarAcesso(s: Sessao, id: string, ativo: boolean) {
  if (id === s.usuarioId) throw new ErroHttp(422, 'Você não pode bloquear o próprio acesso')
  const papel = await conferirConta(s, id)
  if (papel === 'gestor') throw new ErroHttp(403, 'A conta do gestor não pode ser bloqueada')
  await protegerDemo(id)
  const [u] = await consultar('update usuarios set ativo = $3 where escola_id = $1 and id = $2 returning id', [s.escolaId, id, ativo])
  if (!u) throw naoEncontrado('Usuário')
  if (!ativo) await consultar('delete from sessoes where usuario_id = $1', [id])
}

/** Quem criou a escola e faz tudo sozinho troca o papel de gestor pelo de administrativo, que também dá aula. */
export async function assumirCadastro(s: Sessao) {
  if (s.papel !== 'gestor') throw proibido()
  await protegerDemo(s.usuarioId)
  const [u] = await consultar(
    `update usuarios set papel = $3 where id = $1 and papel = 'gestor'
        and not exists (select 1 from usuarios where escola_id = $2 and papel = $3 and ativo) returning id`, [s.usuarioId, s.escolaId, CADASTRO])
  if (!u) throw new ErroHttp(409, 'A escola já tem administrativo')
}

/** Trava a linha da escola antes de contar: dois cadastros ao mesmo tempo não furam o limite do plano. */
export async function conferirLimite(c: Conexao, s: Sessao, tabela: 'turmas' | 'alunos' | 'livros') {
  const [p] = await c.query('select p.limite, p.nome from escolas e join planos p on p.codigo = e.plano where e.id = $1 for update of e', [s.escolaId])
  if (p.limite === null) return
  const [{ n }] = await c.query<{ n: number }>(`select count(*) n from ${tabela} where escola_id = $1`, [s.escolaId])
  if (n >= p.limite) throw new ErroHttp(402, `O plano ${p.nome} vai até ${p.limite} ${tabela}`)
}

export const listarAlunos = (s: Sessao, turma: string) => consultar<{ id: string; nome: string; login: string | null; ativo: boolean; trocar_senha: boolean }>(
  `select u.id, u.nome, u.login, u.ativo, u.trocar_senha from usuarios u where u.escola_id = $1 and u.papel = 'aluno'
      and case when $2 = '' then not exists (select 1 from matriculas m where m.aluno_id = u.id)
          else exists (select 1 from matriculas m join turmas t on t.id = m.turma_id where m.aluno_id = u.id and t.nome = $2) end order by u.nome`, [s.escolaId, turma])

export const nomesDeTurma = async (s: Sessao) =>
  (await consultar<{ nome: string }>('select distinct nome from turmas where escola_id = $1 order by nome', [s.escolaId])).map((t) => t.nome)

export const sugerirLogin = (nome: string) => {
  const p = nome.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').split(' ').filter((x) => x && !['de', 'da', 'do', 'das', 'dos', 'e'].includes(x))
  return (p.length > 1 ? `${p[0]}.${p.at(-1)}` : p[0] ?? 'aluno').slice(0, 60)
}

export interface Acesso { nome: string; login: string; senha: string }

/** Cria login para vários alunos. As senhas voltam só nesta resposta; o banco guarda apenas o hash. */
export async function gerarAcessos(s: Sessao, ids: string[]): Promise<Acesso[]> {
  const senhas = await Promise.all(ids.map(async (id) => { const senha = senhaInicial(); return { id, senha, hash: await gerarHash(senha) } }))
  return (await banco()).tx(async (c) => {
    const alunos = new Map((await c.query<{ id: string; nome: string }>(
      `select id, nome from usuarios where escola_id = $1 and id = any($2::uuid[]) and papel = 'aluno' and login is null order by nome for update`, [s.escolaId, ids])).map((a) => [a.id, a.nome]))
    const acessos: Acesso[] = []
    for (const { id, senha, hash } of senhas) {
      const nome = alunos.get(id)
      if (!nome) continue
      const base = sugerirLogin(nome)
      const usados = new Set((await c.query<{ login: string }>('select login from usuarios where login like $1', [`${base}%`])).map((u) => u.login))
      let login = base
      for (let n = 2; usados.has(login); n++) login = `${base}${n}`
      await c.query('update usuarios set login = $2, senha_hash = $3, trocar_senha = true where id = $1', [id, login, hash])
      acessos.push({ nome, login, senha })
    }
    return acessos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  })
}

export async function redefinirSenha(s: Sessao, id: string): Promise<Acesso> {
  if (id === s.usuarioId) throw new ErroHttp(422, 'Troque a própria senha em “Minha senha”')
  await conferirConta(s, id)
  await protegerDemo(id)
  const senha = senhaInicial()
  const [u] = await consultar<{ nome: string; login: string }>(
    'update usuarios set senha_hash = $3, trocar_senha = true where escola_id = $1 and id = $2 and login is not null returning nome, login', [s.escolaId, id, await gerarHash(senha)])
  if (!u) throw naoEncontrado('Usuário com login')
  await consultar('delete from sessoes where usuario_id = $1', [id])
  // Quem esqueceu a senha costuma ter errado várias vezes: a nova precisa funcionar na hora.
  await consultar('delete from tentativas_login where login = lower($1)', [u.login])
  return { ...u, senha }
}

/** Troca a senha e derruba as outras sessões. Devolve o token da sessão nova. */
export async function trocarSenha(s: Sessao, d: z.infer<typeof trocaDeSenha>, o: Origem = LOCAL) {
  await protegerDemo(s.usuarioId)
  const limpar = await tentar(`+senha ${s.usuarioId}`, o, [{ filtro: 'chave', max: 5, minutos: 15 }], ESPERE)
  const [u] = await consultar('select senha_hash, login from usuarios where id = $1', [s.usuarioId])
  if (!(await conferirSenha(d.atual, u.senha_hash))) throw new ErroHttp(422, 'A senha atual está incorreta')
  await limpar()
  if (d.atual === d.nova) throw new ErroHttp(422, 'Escolha uma senha diferente da atual')
  exigirSenhaForte(d.nova, [s.nome, u.login, s.escola])
  await consultar('update usuarios set senha_hash = $2, trocar_senha = false where id = $1', [s.usuarioId, await gerarHash(d.nova)])
  await consultar('delete from sessoes where usuario_id = $1', [s.usuarioId])
  return abrirSessao(s.usuarioId, { lembrar: s.lembrar, aparelho: o.aparelho })
}
