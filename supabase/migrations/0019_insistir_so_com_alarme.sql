-- Coelho, a central da casa — migração 0019: só insiste enquanto o alarme (ou a casa vazia) estiver ligado.
-- O vigia espelha o estado do Home Assistant em casas.alarme_noite / casas.casa_vazia em ~2 s (sincronizar_modos).
drop function if exists alarme_quem_ligar(timestamptz);
create function alarme_quem_ligar(p_disparo timestamptz)
returns table (telefone text, nome text, local text)
language sql stable security definer set search_path = public as $$
  select '+' || m.whatsapp, m.nome, coalesce(c.alarme_disparo_local, 'casa') from casas c join membros m on m.casa_id = c.id and m.ativo
   where c.alarme_disparo_em = p_disparo
     and (c.alarme_visto_em is null or c.alarme_visto_em < c.alarme_disparo_em)
     and (c.alarme_noite or c.casa_vazia);
$$;
revoke all on function alarme_quem_ligar(timestamptz) from public, anon, authenticated;
