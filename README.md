# Sala Conectada

Sistema para professores e alunos: turmas, chamada, atividades com prazo, correção, média e frequência.

Projeto de portfólio de Antônio Vinicius Lima Lira, inspirado na rotina de uma escola técnica. Não é um sistema oficial de nenhuma instituição. Pessoas e contatos de exemplo são fictícios.

![Tela do sistema](docs/tela.png)

**Tecnologias:** Next.js (App Router e Route Handlers), TypeScript, React, PostgreSQL, Zod e Vitest.

## O que faz

- **Professor:** faz a chamada, cria atividades e corrige com comentário.
- **Chat da turma:** só o professor escreve e envia PDF, Word e Excel; só os alunos matriculados leem e abrem.
- **Aluno:** vê o que vence primeiro, entrega, reenvia até o prazo e acompanha média e frequência.
- **Administrativo:** importa turmas e alunos de uma planilha do Excel (colunas Nome, Turma e, se quiser, Curso e Disciplinas), cria contas, turmas e matrículas, e consulta chamada, notas e faltas. O plano grátis vai até 20 turmas.
- **Contas individuais:** login e senha inicial por aluno, em bilhetes para imprimir, com troca obrigatória no primeiro acesso.
- **Uma pessoa, dois papéis:** o administrativo também pode dar aula com a mesma conta.
- **Gestor:** acompanha tudo e não altera nada. A exceção é a conta do administrativo: ele cria a primeira e pode gerar senha ou bloquear.

É um SaaS: cada escola cria a própria conta, tem um plano com limite e só enxerga os próprios dados. A cobrança do plano pago ainda não foi implementada.

## Rodar no computador

Precisa só do Node.js 22.18 ou mais novo. Não precisa instalar banco: sem configuração, o sistema usa um PostgreSQL embutido (PGlite).

```
npm install
npm run dev
```

Abra http://localhost:3000 e entre com professora@exemplo.br, aluno1@exemplo.br, administrativo@exemplo.br, gestor@exemplo.br. A senha é `sala-exemplo`.

Para recomeçar do zero, pare o sistema e apague a pasta `.dados`.

## Testes

```
npm test
```

São 70 testes, que rodam em um PostgreSQL de verdade: embutido no computador e versão 16 no GitHub Actions.

## Como foi organizado

| Pasta | O que tem |
|---|---|
| `db/` | Tabelas e índices em SQL, aplicados em ordem por `lib/migrar.ts` |
| `lib/sala.ts` | Regras do sistema e consultas SQL |
| `lib/editar.ts` | Corrigir e apagar turma, matéria, atividade, aula e estudante |
| `lib/backup.ts`, `lib/excel.ts` | Reúne os dados da escola e gera o arquivo Excel, sem biblioteca |
| `lib/contas.ts` | Escolas, usuários, login e limite do plano |
| `lib/web.ts` | Sessão, permissão, validação e erros de todas as rotas |
| `app/api/` | Rotas da API |
| `app/painel/` | Telas |

## API

Todas pedem login e recebem JSON, menos o envio de arquivo, que recebe o arquivo puro.

| Método | Rota |
|---|---|
| GET | `/api/backup` (Excel) |
| GET, POST | `/api/turmas` |
| PATCH, DELETE | `/api/turmas/:id` (matéria) |
| PATCH, DELETE | `/api/salas` (turma com todas as matérias) |
| POST, DELETE | `/api/salas/alunos` |
| GET, POST | `/api/turmas/:id/alunos` |
| GET, POST | `/api/turmas/:id/aulas` |
| GET, POST | `/api/turmas/:id/atividades` |
| GET, POST | `/api/turmas/:id/mensagens` |
| GET, DELETE | `/api/mensagens/:id` |
| POST | `/api/turmas/importar` |
| POST | `/api/turmas/materia` (professor escolhe turma e matéria) |
| POST | `/api/acessos` |
| GET, PATCH | `/api/alunos/:id` |
| PATCH, DELETE | `/api/atividades/:id` |
| DELETE | `/api/aulas/:id` |
| POST | `/api/usuarios/:id/senha` |
| PUT | `/api/senha` |
| PUT | `/api/atividades/:id/entrega` |
| PUT | `/api/atividades/:id/notas` |
| GET, POST | `/api/usuarios` |

## Decisões

- **A planilha é lida no navegador** e só nome, turma e disciplina vão para o servidor. A importação é tudo ou nada e pode ser repetida sem duplicar.
- **A chamada inteira é gravada em uma transação.** Refazer a do mesmo dia corrige a anterior (`on conflict do update`).
- **O arquivo do chat é conferido pelo conteúdo**, não só pelo nome, e cada abertura verifica de novo a matrícula. Arquivos com macro são recusados.
- **Apagar avisa antes o que some junto** e pede o nome quando há notas. Tirar um estudante da turma guarda as notas, que voltam se ele voltar.
- **O gestor só olha, por padrão.** `rota`, em `lib/web.ts`, recusa qualquer ação dele que não esteja liberada por escrito.
- **O aluno só recebe a própria nota.** O filtro fica no SQL, não na tela (`boletim`, em `lib/sala.ts`).
- **Atividade vencida sem entrega conta zero** na média; atividade ainda não corrigida não conta.
- **Uma escola não acessa dados da outra.** As consultas filtram pela escola da sessão, e chaves estrangeiras compostas (`escola_id, id`) ligam os cadastros principais, então o banco recusa misturas nelas.
- **Senha com scrypt, sessão em cookie `HttpOnly` com prefixo `__Host-`** e só o hash do token no banco. Sem "manter conectado", a sessão cai com duas horas parada ou ao fechar o navegador.
- **Limite de tentativas por conta e por rede**, registrado antes de conferir a senha, para pedidos simultâneos não furarem. Errar a senha de alguém não trava a pessoa em outra rede, até 30 erros.
- **Senhas comuns, com o próprio nome ou com menos de 10 caracteres são recusadas.**

## Publicar

1. Crie um banco PostgreSQL, por exemplo no Neon.
2. Importe este repositório na Vercel e cadastre a variável `DATABASE_URL` com o endereço do banco. Para uma demonstração pública, cadastre também `DEMO=1`.
3. Publique. O comando `vercel-build` cria as tabelas e, em um banco vazio, os dados fictícios.

Antes de usar com alunos reais, a escola precisa autorizar e definir as regras de LGPD: quem acessa, por quanto tempo guarda e como apaga.
