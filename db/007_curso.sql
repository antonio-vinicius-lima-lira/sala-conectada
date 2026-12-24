-- O curso da turma decide quais matérias aparecem para escolher.
alter table turmas add column curso text not null default '';
update turmas set curso = 'Informática' where nome ilike '%inform_tica%';
update turmas set curso = 'Administração' where nome ilike '%administra__o%';
update turmas set curso = 'Agropecuária' where nome ilike '%agropecu_ria%';
