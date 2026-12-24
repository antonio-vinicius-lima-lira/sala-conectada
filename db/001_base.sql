-- Base do SaaS: cada escola é um cliente e só enxerga os próprios dados.
create table planos (
  codigo text primary key,
  nome text not null,
  limite int check (limite > 0) -- nulo = sem limite
);

create table escolas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  plano text not null default 'gratis' references planos,
  criada_em timestamptz not null default now()
);

create table usuarios (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references escolas on delete cascade,
  nome text not null,
  email text not null,
  senha_hash text not null,
  papel text not null check (papel in ('gestor', 'professor', 'aluno', 'secretaria', 'bibliotecario')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  -- Alvo das chaves compostas: o banco recusa ligar dados de escolas diferentes.
  unique (escola_id, id)
);
create unique index usuarios_email on usuarios (lower(email));

create table sessoes (
  token_hash text primary key, -- só o hash fica no banco
  usuario_id uuid not null references usuarios on delete cascade,
  expira_em timestamptz not null
);
create index sessoes_usuario on sessoes (usuario_id);

create table tentativas_login (
  email text not null,
  em timestamptz not null default now()
);
create index tentativas_login_email on tentativas_login (email, em);

create function hoje() returns date language sql stable
as $$ select (now() at time zone 'America/Fortaleza')::date $$;
