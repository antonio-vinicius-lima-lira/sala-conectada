-- Tentativas contam também por origem. Guarda só um resumo do endereço, apagado em um dia.
alter table tentativas_login add column id bigint generated always as identity;
alter table tentativas_login add column origem text not null default '';
create index tentativas_login_origem on tentativas_login (origem, em);

-- Sessão curta por padrão, que cai quando fica parada; longa só se a pessoa pedir.
delete from sessoes;
alter table sessoes add column id uuid not null default gen_random_uuid();
alter table sessoes add column criada_em timestamptz not null default now();
alter table sessoes add column usada_em timestamptz not null default now();
alter table sessoes add column lembrar boolean not null default false;
alter table sessoes add column aparelho text not null default '';
