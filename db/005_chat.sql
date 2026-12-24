-- Chat da turma: só quem dá a aula escreve, só quem está matriculado lê.
create table mensagens (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null,
  turma_id uuid not null,
  autor_id uuid not null,
  texto text not null default '',
  arquivo text,
  tipo text check (tipo in ('pdf', 'docx', 'xlsx')),
  tamanho int check (tamanho > 0),
  criada_em timestamptz not null default now(),
  expira_em timestamptz, -- só na demonstração pública
  check ((arquivo is null) = (tipo is null) and (arquivo is null) = (tamanho is null)),
  check (texto <> '' or arquivo is not null),
  foreign key (escola_id, turma_id) references turmas (escola_id, id) on delete cascade,
  foreign key (escola_id, autor_id) references usuarios (escola_id, id)
);
create index mensagens_turma on mensagens (turma_id, criada_em);
create index mensagens_escola on mensagens (escola_id);

-- O conteúdo fica separado para a lista de mensagens não carregar os arquivos.
create table anexos (
  mensagem_id uuid primary key references mensagens on delete cascade,
  dados bytea not null
);
