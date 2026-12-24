-- O aluno entra com um login curto (maria.silva), não precisa de e-mail.
alter table usuarios rename column email to login;
alter index usuarios_email rename to usuarios_login;
alter table tentativas_login rename column email to login;
-- Senha entregue em papel vale só para o primeiro acesso.
alter table usuarios add column trocar_senha boolean not null default false;
