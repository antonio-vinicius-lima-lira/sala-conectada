insert into planos values ('gratis', 'Grátis', 5), ('escola', 'Escola', null);

create table turmas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references escolas on delete cascade,
  nome text not null,
  disciplina text not null,
  ano int not null check (ano between 2000 and 2100),
  professor_id uuid not null,
  unique (escola_id, id),
  unique (escola_id, nome, disciplina, ano),
  foreign key (escola_id, professor_id) references usuarios (escola_id, id)
);
create index turmas_professor on turmas (escola_id, professor_id);

create table matriculas (
  escola_id uuid not null,
  turma_id uuid not null,
  aluno_id uuid not null,
  primary key (turma_id, aluno_id),
  foreign key (escola_id, turma_id) references turmas (escola_id, id) on delete cascade,
  foreign key (escola_id, aluno_id) references usuarios (escola_id, id)
);
create index matriculas_aluno on matriculas (aluno_id);

create table aulas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references turmas on delete cascade,
  data date not null,
  conteudo text not null,
  unique (turma_id, data)
);

create table presencas (
  aula_id uuid not null references aulas on delete cascade,
  aluno_id uuid not null references usuarios,
  presente boolean not null,
  primary key (aula_id, aluno_id)
);
create index presencas_aluno on presencas (aluno_id);

create table atividades (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references turmas on delete cascade,
  titulo text not null,
  descricao text not null,
  prazo date not null,
  valor numeric(5, 2) not null check (valor > 0),
  criada_em timestamptz not null default now()
);
create index atividades_turma on atividades (turma_id, prazo);

create table entregas (
  atividade_id uuid not null references atividades on delete cascade,
  aluno_id uuid not null references usuarios,
  resposta text not null,
  enviada_em timestamptz not null default now(),
  nota numeric(5, 2) check (nota >= 0),
  devolutiva text not null default '',
  primary key (atividade_id, aluno_id)
);
create index entregas_aluno on entregas (aluno_id);
