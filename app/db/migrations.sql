-- Roda a cada início do servidor, depois do schema.sql. Tudo aqui precisa ser idempotente
-- (if not exists), porque o banco de produção já existe e não pode ser recriado.

-- 2026-11-01: funil de conversão (vem das "actions" do Meta, por anúncio e por dia).
alter table ad_insights_daily add column if not exists link_clicks bigint not null default 0;
alter table ad_insights_daily add column if not exists landing_page_views bigint not null default 0;
alter table ad_insights_daily add column if not exists add_to_cart bigint not null default 0;
alter table ad_insights_daily add column if not exists initiate_checkout bigint not null default 0;

-- 2026-11-01: checkouts brasileiros e modo "capturar" (guarda o evento para escrever o adaptador depois).
alter table webhooks drop constraint if exists webhooks_platform_check;
alter table webhooks add constraint webhooks_platform_check
  check (platform in ('shopify','generic','kiwify','hotmart','yampi','eduzz','capture')) not valid;

-- 2026-11-01: forma de pagamento, para "vendas por forma de pagamento" e taxa de aprovação.
alter table orders add column if not exists payment_method text;
alter table orders drop constraint if exists orders_payment_method_check;
alter table orders add constraint orders_payment_method_check
  check (payment_method is null or payment_method in ('pix','card','boleto','other')) not valid;

-- 2026-11-01: lucro real (pacote 1). Imposto sobre o anúncio, custo por produto e despesas fixas.
alter table workspaces add column if not exists ad_tax_bps integer not null default 0;
alter table workspaces add column if not exists default_product_cost_cents bigint not null default 0;
alter table workspaces add column if not exists default_shipping_cents bigint not null default 0;

create table if not exists product_costs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  product_name text not null,                 -- casa com orders.product_name, sem diferenciar maiúsculas
  cost_cents bigint not null default 0 check (cost_cents >= 0),
  shipping_cents bigint not null default 0 check (shipping_cents >= 0),
  updated_at timestamptz not null default now()
);
create unique index if not exists product_costs_ws_name on product_costs (workspace_id, lower(product_name));

create table if not exists fixed_expenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  monthly_cents bigint not null check (monthly_cents >= 0),
  created_at timestamptz not null default now()
);
create index if not exists fixed_expenses_ws on fixed_expenses (workspace_id);
create index if not exists orders_ws_product on orders (workspace_id, lower(product_name));

-- 2026-11-01: recuperar senha. Só o hash do token fica no banco; vale 1 hora e uma vez só.
create table if not exists password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user on password_resets (user_id);

-- 2026-11-01: pixel pelo servidor (API de Conversões do Meta).
-- Dados de correspondência do comprador, já com hash (ver src/lib/capi.ts). Apagados 8 dias
-- depois do pedido: o Meta não aceita compra com mais de 7 dias, então não servem para mais nada.
alter table orders add column if not exists capi_match jsonb;

create table if not exists pixels (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  pixel_id text not null,                      -- ID do conjunto de dados no Gerenciador de Eventos
  access_token_enc text not null,              -- token da API de Conversões, AES-256-GCM
  test_event_code text,                        -- opcional: manda para a aba "Eventos de teste"
  webhook_id uuid references webhooks(id) on delete cascade, -- null = vendas de todos os checkouts
  enabled boolean not null default true,
  last_event_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (workspace_id, pixel_id, webhook_id)
);
create index if not exists pixels_ws on pixels (workspace_id);

create table if not exists capi_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  pixel_id uuid not null references pixels(id) on delete cascade,
  order_id uuid references orders(id) on delete cascade, -- null = evento de teste
  event_name text not null default 'Purchase',
  status text not null default 'sending' check (status in ('sending','sent','failed','skipped')),
  fields text[] not null default '{}',         -- o que foi junto, em português (e-mail, telefone...)
  attempts integer not null default 0,
  response text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
-- Uma compra por pixel: o webhook pode chegar repetido, o envio não.
create unique index if not exists capi_events_once on capi_events (pixel_id, order_id, event_name) where order_id is not null;
create index if not exists capi_events_ws on capi_events (workspace_id, created_at desc);

-- 2026-11-04: script de tracking first-party (Clickify Tracking).
-- Sites (chave pública do snippet), visitantes e cliques com UTMs/click IDs persistidos.
create table if not exists tracking_sites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  public_key text not null unique,              -- ck_... (vai no data-site do snippet)
  name text not null,
  domain text,                                   -- ex.: t.loja.com, quando usar CNAME
  created_at timestamptz not null default now()
);
create index if not exists tracking_sites_workspace_idx on tracking_sites (workspace_id);

create table if not exists tracking_visitors (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references tracking_sites(id) on delete cascade,
  visitor_key text not null,                     -- uuid gerado no navegador (cookie ck_vid)
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (site_id, visitor_key)
);
create index if not exists tracking_visitors_site_idx on tracking_visitors (site_id);

create table if not exists tracking_clicks (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references tracking_sites(id) on delete cascade,
  visitor_id uuid not null references tracking_visitors(id) on delete cascade,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  fbclid text,
  gclid text,
  gbraid text,
  wbraid text,
  ttclid text,
  msclkid text,
  landing_url text,
  referrer text,
  created_at timestamptz not null default now()
);
create index if not exists tracking_clicks_visitor_idx on tracking_clicks (visitor_id, created_at desc);
create index if not exists tracking_clicks_site_idx on tracking_clicks (site_id, created_at desc);


-- 2026-11-04: dashboard personalizável (ordem e visibilidade dos indicadores por workspace).
create table if not exists dashboard_layouts (
  workspace_id uuid primary key references workspaces(id) on delete cascade,
  metric_order text[] not null,
  hidden text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- 2026-11-06: acesso comercial (teste e assinatura por workspace).
-- O provedor continua abstrato até a conta de cobrança ser escolhida e configurada.
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references workspaces(id) on delete cascade,
  provider text not null default 'manual' check (provider in ('manual','stripe','mercadopago','asaas')),
  provider_customer_id text,
  provider_subscription_id text unique,
  plan text not null default 'trial' check (plan in ('trial','starter','pro','agency')),
  status text not null default 'trialing' check (status in ('trialing','active','past_due','canceled','incomplete')),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_status_idx on subscriptions (status);
insert into subscriptions (workspace_id, plan, status, current_period_end)
select w.id, 'trial', 'trialing', now() + interval '14 days'
from workspaces w
where not exists (select 1 from subscriptions s where s.workspace_id = w.id);

-- 2026-11-07: piloto automático. Vem desligado; "ensaio" registra o que faria sem mexer no Meta.
create table if not exists autopilot_settings (
  workspace_id uuid primary key references workspaces(id) on delete cascade,
  mode text not null default 'off' check (mode in ('off','dry_run','live')),
  rule_pause_no_sale boolean not null default true,
  rule_pause_loss boolean not null default true,
  rule_scale boolean not null default true,
  max_budget_cents bigint not null default 30000,
  max_actions_per_day int not null default 5,
  dry_run_started_at timestamptz,
  last_run_at timestamptz,
  last_run_note text,
  updated_at timestamptz not null default now()
);
-- Campanhas que o piloto não toca (nem a campanha, nem os conjuntos e anúncios dela).
alter table ad_objects add column if not exists autopilot_skip boolean not null default false;
create table if not exists autopilot_actions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  created_at timestamptz not null default now(),
  mode text not null check (mode in ('dry_run','live')),
  kind text not null check (kind in ('pause','scale')),
  level text not null check (level in ('campaign','adset','ad')),
  external_id text not null,
  name text not null,
  budget_before_cents bigint,
  budget_after_cents bigint,
  reason text not null,
  impact_cents bigint not null default 0,
  result text not null check (result in ('done','failed','simulated','undone')),
  error text,
  undone_at timestamptz
);
create index if not exists autopilot_actions_ws_idx on autopilot_actions (workspace_id, created_at desc);
-- Rotinas agendadas que rodam dentro do próprio servidor (a Hostinger não tem o cron da Vercel).
create table if not exists job_runs (
  name text primary key,
  last_run_at timestamptz not null,
  note text
);

-- 2026-11-07: confirmação de e-mail. Quem já tinha conta antes disso conta como confirmado.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'users' and column_name = 'email_verified_at') then
    alter table users add column email_verified_at timestamptz;
    update users set email_verified_at = created_at;
  end if;
end $$;
create table if not exists email_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists email_verifications_user_idx on email_verifications (user_id);

-- 2026-11-08: resumo diário por e-mail (ligado por padrão; desliga em Configurações).
alter table workspaces add column if not exists daily_summary boolean not null default true;
create table if not exists summary_sends (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  day date not null,
  sent_at timestamptz not null default now(),
  primary key (workspace_id, day)
);

-- 2026-11-08: limite de tentativas (login, senha, cadastro) no banco. Na memória, cada processo da
-- Hostinger tinha a sua contagem e ela zerava a cada reinício.
create table if not exists rate_limits (
  key text primary key,
  count int not null,
  reset_at timestamptz not null
);
create index if not exists rate_limits_reset_idx on rate_limits (reset_at);

-- 2026-11-08: Espiar anúncios. Concorrentes acompanhados e anúncios guardados como referência.
create table if not exists spy_competitors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  page_id text,            -- página do Facebook (abre todos os anúncios dela)
  query text,              -- sem a página: busca pelo nome
  created_at timestamptz not null default now()
);
create index if not exists spy_competitors_ws_idx on spy_competitors (workspace_id, created_at desc);
create table if not exists spy_refs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  url text not null,       -- link do anúncio na Biblioteca do Meta
  title text not null,
  niche text,
  format text check (format in ('video','image','carousel')),
  started_on date,         -- "no ar desde", como a biblioteca mostra
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists spy_refs_ws_idx on spy_refs (workspace_id, created_at desc);

-- NOT VALID nas constraints: linha antiga fora da lista nunca derruba a abertura do banco
-- (foi o erro de producao 2026-12-17, webhook wiapy). Vale para inserts/updates novos.
-- 2026-11-09: checkouts Perfect Pay, Ticto, Cakto, Greenn, Monetizze e Braip.
alter table webhooks drop constraint if exists webhooks_platform_check;
alter table webhooks add constraint webhooks_platform_check
  check (platform in ('shopify','generic','kiwify','hotmart','yampi','eduzz','capture',
                      'perfectpay','ticto','cakto','greenn','monetizze','braip',
                      'wiapy','kirvano','lastlink','hubla','assiny')) not valid;
