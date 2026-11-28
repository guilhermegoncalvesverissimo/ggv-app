-- Foto de ícone dos projetos (imagem pequena, guardada como data URL).
alter table public.ggv_projects add column if not exists icon text;
