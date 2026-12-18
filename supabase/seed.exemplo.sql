-- Central da Casa — dados iniciais de exemplo
-- Dados iniciais ----------------------------------------------------------------
-- Copie este arquivo, troque nomes, WhatsApps pessoais (55 + DDD + número, só dígitos) e e-mails,
-- e rode no SQL Editor. NÃO faça commit da sua cópia com dados reais.
-- O número do robô (WhatsApp Business) não entra aqui.
with c as (insert into casas (nome) values ('Casa') returning id)
insert into membros (casa_id, nome, whatsapp, email)
select c.id, m.nome, m.whatsapp, m.email from c,
  (values ('Pessoa 1', '5500000000001', 'pessoa1@exemplo.com'),
          ('Pessoa 2', '5500000000002', 'pessoa2@exemplo.com')) as m(nome, whatsapp, email);

insert into listas (casa_id, nome)
select id, n from casas, unnest(array['Mercado','Farmácia','Casa']) as n
where nome = 'Casa';
