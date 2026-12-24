-- Aluno importado de planilha existe só com o nome, até o gestor criar um login.
alter table usuarios alter column email drop not null;
alter table usuarios alter column senha_hash drop not null;
alter table usuarios add constraint login_completo check ((email is null) = (senha_hash is null));
update planos set limite = 20 where codigo = 'gratis';
