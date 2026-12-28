alter table public.webhook_provider_icons
  drop constraint webhook_provider_icons_provider_check,
  add constraint webhook_provider_icons_provider_check check (provider in (
    'hotmart','kiwify','cakto','eduzz','kirvano','braip',
    'perfectpay','greenn','ticto','monetizze','stripe','mercadopago'
  )),
  add column connected_at timestamptz;
comment on column public.webhook_provider_icons.connected_at is 'Data de vinculação ao painel. Não comprova entrega de eventos.';
