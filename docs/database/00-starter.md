# Starter

[Database guide](README.md)

Status — Installed by Laravel migrations.

[users](00-starter.md#users) · [sessions](00-starter.md#sessions) · [password_reset_tokens](00-starter.md#password_reset_tokens) · [passkeys](00-starter.md#passkeys) · [organizations](00-starter.md#organizations) · [memberships](00-starter.md#memberships) · [personal_notes](00-starter.md#personal_notes) · [cache](00-starter.md#cache) · [cache_locks](00-starter.md#cache_locks) · [jobs](00-starter.md#jobs) · [job_batches](00-starter.md#job_batches) · [failed_jobs](00-starter.md#failed_jobs)

## users

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('users_id_seq'::regclass)` |
| `name` | character varying(255) | required | — |
| `email` | character varying(255) | required | — |
| `email_verified_at` | timestamp(0) without time zone | optional | — |
| `password` | character varying(255) | required | — |
| `remember_token` | character varying(100) | optional | — |
| `created_at` | timestamp(0) without time zone | optional | — |
| `updated_at` | timestamp(0) without time zone | optional | — |
| `two_factor_secret` | text | optional | — |
| `two_factor_recovery_codes` | text | optional | — |
| `two_factor_confirmed_at` | timestamp(0) without time zone | optional | — |
| `locale` | character varying(35) | required | `'en-GB'::character varying` |
| `avatar_path` | character varying(255) | optional | — |
| `timezone` | character varying(64) | required | `'Africa/Lome'::character varying` |

### Keys and checks

- `UNIQUE (email)`
- `PRIMARY KEY (id)`

**Referenced by** [memberships](00-starter.md#memberships) · [messages](04-delivery-and-client-portal.md#messages) · [passkeys](00-starter.md#passkeys) · [personal_notes](00-starter.md#personal_notes) · [portal_access](04-delivery-and-client-portal.md#portal_access)

## sessions

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | character varying(255) | required | — |
| `user_id` | bigint | optional | — |
| `ip_address` | character varying(45) | optional | — |
| `user_agent` | text | optional | — |
| `payload` | text | required | — |
| `last_activity` | integer | required | — |

### Keys and checks

- `PRIMARY KEY (id)`

## password_reset_tokens

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `email` | character varying(255) | required | — |
| `token` | character varying(255) | required | — |
| `created_at` | timestamp(0) without time zone | optional | — |

### Keys and checks

- `PRIMARY KEY (email)`

## passkeys

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('passkeys_id_seq'::regclass)` |
| `user_id` | bigint | required | — |
| `name` | character varying(255) | required | — |
| `credential_id` | character varying(255) | required | — |
| `credential` | json | required | — |
| `last_used_at` | timestamp(0) without time zone | optional | — |
| `created_at` | timestamp(0) without time zone | optional | — |
| `updated_at` | timestamp(0) without time zone | optional | — |

### Keys and checks

- `UNIQUE (credential_id)`
- `PRIMARY KEY (id)`

### Foreign keys

- `user_id` → [users](00-starter.md#users) `id` · 1 parent per row · 0..many children per parent · delete CASCADE

## organizations

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('organizations_id_seq'::regclass)` |
| `name` | character varying(160) | required | — |
| `slug` | character varying(80) | required | — |
| `currency` | character(3) | required | `'XOF'::bpchar` |
| `created_at` | timestamp(0) with time zone | optional | — |
| `updated_at` | timestamp(0) with time zone | optional | — |

### Keys and checks

- `PRIMARY KEY (id)`
- `UNIQUE (slug)`

**Referenced by** [accounts](03-sales-and-relationships.md#accounts) · [allocations](08-finance-and-operations.md#allocations) · [annual_plans](07-strategy-and-performance.md#annual_plans) · [answers](03-sales-and-relationships.md#answers) · [applications](06-people-and-recruitment.md#applications) · [appraisals](07-strategy-and-performance.md#appraisals) · [approval_requests](01-access-and-governance.md#approval_requests) · [approval_steps](01-access-and-governance.md#approval_steps) · [assets](01-access-and-governance.md#assets) · [audit_events](01-access-and-governance.md#audit_events) · [bank_accounts](08-finance-and-operations.md#bank_accounts) · [bank_transactions](08-finance-and-operations.md#bank_transactions) · [board_columns](04-delivery-and-client-portal.md#board_columns) · [brand_profiles](05-documents-and-communication.md#brand_profiles) · [campaigns](03-sales-and-relationships.md#campaigns) · [candidates](06-people-and-recruitment.md#candidates) · [change_requests](04-delivery-and-client-portal.md#change_requests) · [client_decisions](04-delivery-and-client-portal.md#client_decisions) · [contacts](03-sales-and-relationships.md#contacts) · [content_blocks](02-publishing-and-service-catalogue.md#content_blocks) · [contracts](03-sales-and-relationships.md#contracts) · [control_domains](04-delivery-and-client-portal.md#control_domains) · [control_reviews](04-delivery-and-client-portal.md#control_reviews) · [criteria](06-people-and-recruitment.md#criteria) · [deliverable_versions](04-delivery-and-client-portal.md#deliverable_versions) · [deliverables](04-delivery-and-client-portal.md#deliverables) · [depreciation_entries](08-finance-and-operations.md#depreciation_entries) · [document_versions](05-documents-and-communication.md#document_versions) · [documents](05-documents-and-communication.md#documents) · [employee_benefits](06-people-and-recruitment.md#employee_benefits) · [employee_goals](07-strategy-and-performance.md#employee_goals) · [employees](06-people-and-recruitment.md#employees) · [employment_contracts](06-people-and-recruitment.md#employment_contracts) · [enquiries](03-sales-and-relationships.md#enquiries) · [evaluations](07-strategy-and-performance.md#evaluations) · [external_tasks](09-technology-and-reporting.md#external_tasks) · [fiscal_periods](08-finance-and-operations.md#fiscal_periods) · [fixed_assets](08-finance-and-operations.md#fixed_assets) · [follow_ups](03-sales-and-relationships.md#follow_ups) · [goal_evidence](07-strategy-and-performance.md#goal_evidence) · [goal_scores](07-strategy-and-performance.md#goal_scores) · [hiring_stages](06-people-and-recruitment.md#hiring_stages) · [indicators](07-strategy-and-performance.md#indicators) · [initiatives](07-strategy-and-performance.md#initiatives) · [integrations](09-technology-and-reporting.md#integrations) · [interview_scores](06-people-and-recruitment.md#interview_scores) · [interviews](06-people-and-recruitment.md#interviews) · [invitations](01-access-and-governance.md#invitations) · [invoice_lines](08-finance-and-operations.md#invoice_lines) · [invoices](08-finance-and-operations.md#invoices) · [job_offers](06-people-and-recruitment.md#job_offers) · [journal_entries](08-finance-and-operations.md#journal_entries) · [journal_lines](08-finance-and-operations.md#journal_lines) · [leave_balances](06-people-and-recruitment.md#leave_balances) · [leave_requests](06-people-and-recruitment.md#leave_requests) · [leave_types](06-people-and-recruitment.md#leave_types) · [ledger_accounts](08-finance-and-operations.md#ledger_accounts) · [locales](02-publishing-and-service-catalogue.md#locales) · [locations](01-access-and-governance.md#locations) · [mail_queue](05-documents-and-communication.md#mail_queue) · [measurements](07-strategy-and-performance.md#measurements) · [media_attachments](10-shared-media-library.md#media_attachments) · [media_collection_entries](10-shared-media-library.md#media_collection_entries) · [media_collections](10-shared-media-library.md#media_collections) · [media_consents](10-shared-media-library.md#media_consents) · [media_events](10-shared-media-library.md#media_events) · [media_filing_rules](10-shared-media-library.md#media_filing_rules) · [media_folders](10-shared-media-library.md#media_folders) · [media_grants](10-shared-media-library.md#media_grants) · [media_holds](10-shared-media-library.md#media_holds) · [media_item_tags](10-shared-media-library.md#media_item_tags) · [media_items](10-shared-media-library.md#media_items) · [media_libraries](10-shared-media-library.md#media_libraries) · [media_publications](10-shared-media-library.md#media_publications) · [media_renditions](10-shared-media-library.md#media_renditions) · [media_rights](10-shared-media-library.md#media_rights) · [media_scans](10-shared-media-library.md#media_scans) · [media_shares](10-shared-media-library.md#media_shares) · [media_tags](10-shared-media-library.md#media_tags) · [media_translations](10-shared-media-library.md#media_translations) · [media_upload_parts](10-shared-media-library.md#media_upload_parts) · [media_uploads](10-shared-media-library.md#media_uploads) · [media_versions](10-shared-media-library.md#media_versions) · [member_profiles](01-access-and-governance.md#member_profiles) · [memberships](00-starter.md#memberships) · [menu_items](02-publishing-and-service-catalogue.md#menu_items) · [menus](02-publishing-and-service-catalogue.md#menus) · [messages](04-delivery-and-client-portal.md#messages) · [notifications](05-documents-and-communication.md#notifications) · [objectives](07-strategy-and-performance.md#objectives) · [offer_outputs](02-publishing-and-service-catalogue.md#offer_outputs) · [offer_prices](02-publishing-and-service-catalogue.md#offer_prices) · [offer_results](07-strategy-and-performance.md#offer_results) · [offer_strategies](07-strategy-and-performance.md#offer_strategies) · [offers](02-publishing-and-service-catalogue.md#offers) · [onboarding_plans](06-people-and-recruitment.md#onboarding_plans) · [onboarding_tasks](06-people-and-recruitment.md#onboarding_tasks) · [opportunities](03-sales-and-relationships.md#opportunities) · [outbox_events](09-technology-and-reporting.md#outbox_events) · [page_routes](02-publishing-and-service-catalogue.md#page_routes) · [page_versions](02-publishing-and-service-catalogue.md#page_versions) · [pages](02-publishing-and-service-catalogue.md#pages) · [pay_components](06-people-and-recruitment.md#pay_components) · [pay_rules](06-people-and-recruitment.md#pay_rules) · [pay_runs](06-people-and-recruitment.md#pay_runs) · [payments](08-finance-and-operations.md#payments) · [payslip_lines](06-people-and-recruitment.md#payslip_lines) · [payslips](06-people-and-recruitment.md#payslips) · [permissions](01-access-and-governance.md#permissions) · [pipeline_stages](03-sales-and-relationships.md#pipeline_stages) · [pipelines](03-sales-and-relationships.md#pipelines) · [portal_access](04-delivery-and-client-portal.md#portal_access) · [positions](06-people-and-recruitment.md#positions) · [project_baselines](04-delivery-and-client-portal.md#project_baselines) · [project_forecasts](04-delivery-and-client-portal.md#project_forecasts) · [project_members](04-delivery-and-client-portal.md#project_members) · [project_phases](04-delivery-and-client-portal.md#project_phases) · [project_risks](04-delivery-and-client-portal.md#project_risks) · [projects](04-delivery-and-client-portal.md#projects) · [proposal_lines](03-sales-and-relationships.md#proposal_lines) · [proposals](03-sales-and-relationships.md#proposals) · [purchase_lines](08-finance-and-operations.md#purchase_lines) · [purchase_orders](08-finance-and-operations.md#purchase_orders) · [questionnaires](02-publishing-and-service-catalogue.md#questionnaires) · [questions](02-publishing-and-service-catalogue.md#questions) · [rating_bands](07-strategy-and-performance.md#rating_bands) · [report_runs](09-technology-and-reporting.md#report_runs) · [reports](09-technology-and-reporting.md#reports) · [resources](02-publishing-and-service-catalogue.md#resources) · [review_cycles](07-strategy-and-performance.md#review_cycles) · [review_decisions](07-strategy-and-performance.md#review_decisions) · [role_assignments](01-access-and-governance.md#role_assignments) · [role_permissions](01-access-and-governance.md#role_permissions) · [roles](01-access-and-governance.md#roles) · [service_groups](02-publishing-and-service-catalogue.md#service_groups) · [site_locales](02-publishing-and-service-catalogue.md#site_locales) · [sites](02-publishing-and-service-catalogue.md#sites) · [sprints](04-delivery-and-client-portal.md#sprints) · [stage_history](03-sales-and-relationships.md#stage_history) · [stakeholder_interests](07-strategy-and-performance.md#stakeholder_interests) · [stakeholders](07-strategy-and-performance.md#stakeholders) · [strategic_plans](07-strategy-and-performance.md#strategic_plans) · [sync_events](09-technology-and-reporting.md#sync_events) · [task_dependencies](04-delivery-and-client-portal.md#task_dependencies) · [tasks](04-delivery-and-client-portal.md#tasks) · [team_members](01-access-and-governance.md#team_members) · [teams](01-access-and-governance.md#teams) · [templates](05-documents-and-communication.md#templates) · [threads](04-delivery-and-client-portal.md#threads) · [tickets](04-delivery-and-client-portal.md#tickets) · [time_entries](04-delivery-and-client-portal.md#time_entries) · [units](01-access-and-governance.md#units) · [vacancies](06-people-and-recruitment.md#vacancies) · [vouchers](08-finance-and-operations.md#vouchers)

## memberships

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('memberships_id_seq'::regclass)` |
| `organization_id` | bigint | required | — |
| `user_id` | bigint | required | — |
| `status` | character varying(24) | required | `'invited'::character varying` |
| `created_at` | timestamp(0) with time zone | optional | — |
| `updated_at` | timestamp(0) with time zone | optional | — |

### Keys and checks

- `UNIQUE (organization_id, id)`
- `UNIQUE (organization_id, user_id)`
- `PRIMARY KEY (id)`

### Foreign keys

- `organization_id` → [organizations](00-starter.md#organizations) `id` · 1 parent per row · 0..many children per parent · delete RESTRICT
- `user_id` → [users](00-starter.md#users) `id` · 1 parent per row · 0..many children per parent · delete RESTRICT

**Referenced by** [accounts](03-sales-and-relationships.md#accounts) · [annual_plans](07-strategy-and-performance.md#annual_plans) · [approval_requests](01-access-and-governance.md#approval_requests) · [approval_steps](01-access-and-governance.md#approval_steps) · [assets](01-access-and-governance.md#assets) · [audit_events](01-access-and-governance.md#audit_events) · [campaigns](03-sales-and-relationships.md#campaigns) · [change_requests](04-delivery-and-client-portal.md#change_requests) · [control_reviews](04-delivery-and-client-portal.md#control_reviews) · [deliverable_versions](04-delivery-and-client-portal.md#deliverable_versions) · [document_versions](05-documents-and-communication.md#document_versions) · [documents](05-documents-and-communication.md#documents) · [employees](06-people-and-recruitment.md#employees) · [fiscal_periods](08-finance-and-operations.md#fiscal_periods) · [follow_ups](03-sales-and-relationships.md#follow_ups) · [goal_evidence](07-strategy-and-performance.md#goal_evidence) · [initiatives](07-strategy-and-performance.md#initiatives) · [integrations](09-technology-and-reporting.md#integrations) · [interview_scores](06-people-and-recruitment.md#interview_scores) · [invitations](01-access-and-governance.md#invitations) · [journal_entries](08-finance-and-operations.md#journal_entries) · [mail_queue](05-documents-and-communication.md#mail_queue) · [measurements](07-strategy-and-performance.md#measurements) · [media_attachments](10-shared-media-library.md#media_attachments) · [media_collections](10-shared-media-library.md#media_collections) · [media_events](10-shared-media-library.md#media_events) · [media_folders](10-shared-media-library.md#media_folders) · [media_grants](10-shared-media-library.md#media_grants) · [media_holds](10-shared-media-library.md#media_holds) · [media_items](10-shared-media-library.md#media_items) · [media_libraries](10-shared-media-library.md#media_libraries) · [media_publications](10-shared-media-library.md#media_publications) · [media_shares](10-shared-media-library.md#media_shares) · [media_uploads](10-shared-media-library.md#media_uploads) · [media_versions](10-shared-media-library.md#media_versions) · [member_profiles](01-access-and-governance.md#member_profiles) · [notifications](05-documents-and-communication.md#notifications) · [objectives](07-strategy-and-performance.md#objectives) · [onboarding_plans](06-people-and-recruitment.md#onboarding_plans) · [onboarding_tasks](06-people-and-recruitment.md#onboarding_tasks) · [opportunities](03-sales-and-relationships.md#opportunities) · [page_versions](02-publishing-and-service-catalogue.md#page_versions) · [pages](02-publishing-and-service-catalogue.md#pages) · [pay_rules](06-people-and-recruitment.md#pay_rules) · [pay_runs](06-people-and-recruitment.md#pay_runs) · [project_members](04-delivery-and-client-portal.md#project_members) · [project_risks](04-delivery-and-client-portal.md#project_risks) · [projects](04-delivery-and-client-portal.md#projects) · [report_runs](09-technology-and-reporting.md#report_runs) · [reports](09-technology-and-reporting.md#reports) · [review_decisions](07-strategy-and-performance.md#review_decisions) · [role_assignments](01-access-and-governance.md#role_assignments) · [stage_history](03-sales-and-relationships.md#stage_history) · [strategic_plans](07-strategy-and-performance.md#strategic_plans) · [tasks](04-delivery-and-client-portal.md#tasks) · [team_members](01-access-and-governance.md#team_members) · [teams](01-access-and-governance.md#teams) · [tickets](04-delivery-and-client-portal.md#tickets) · [time_entries](04-delivery-and-client-portal.md#time_entries) · [units](01-access-and-governance.md#units) · [vacancies](06-people-and-recruitment.md#vacancies)

## personal_notes

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('personal_notes_id_seq'::regclass)` |
| `user_id` | bigint | required | — |
| `content` | jsonb | required | — |
| `created_at` | timestamp(0) with time zone | optional | — |
| `updated_at` | timestamp(0) with time zone | optional | — |

### Keys and checks

- `PRIMARY KEY (id)`

### Foreign keys

- `user_id` → [users](00-starter.md#users) `id` · 1 parent per row · 0..many children per parent · delete CASCADE

## cache

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `key` | character varying(255) | required | — |
| `value` | text | required | — |
| `expiration` | bigint | required | — |

### Keys and checks

- `PRIMARY KEY (key)`

## cache_locks

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `key` | character varying(255) | required | — |
| `owner` | character varying(255) | required | — |
| `expiration` | bigint | required | — |

### Keys and checks

- `PRIMARY KEY (key)`

## jobs

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('jobs_id_seq'::regclass)` |
| `queue` | character varying(255) | required | — |
| `payload` | text | required | — |
| `attempts` | smallint | required | — |
| `reserved_at` | integer | optional | — |
| `available_at` | integer | required | — |
| `created_at` | integer | required | — |

### Keys and checks

- `PRIMARY KEY (id)`

## job_batches

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | character varying(255) | required | — |
| `name` | character varying(255) | required | — |
| `total_jobs` | integer | required | — |
| `pending_jobs` | integer | required | — |
| `failed_jobs` | integer | required | — |
| `failed_job_ids` | text | required | — |
| `options` | text | optional | — |
| `cancelled_at` | integer | optional | — |
| `created_at` | integer | required | — |
| `finished_at` | integer | optional | — |

### Keys and checks

- `PRIMARY KEY (id)`

## failed_jobs

| Field | PostgreSQL type and limit | Presence | Default |
|---|---|---|---|
| `id` | bigint | required | `nextval('failed_jobs_id_seq'::regclass)` |
| `uuid` | character varying(255) | required | — |
| `connection` | character varying(255) | required | — |
| `queue` | character varying(255) | required | — |
| `payload` | text | required | — |
| `exception` | text | required | — |
| `failed_at` | timestamp(0) without time zone | required | `CURRENT_TIMESTAMP` |

### Keys and checks

- `PRIMARY KEY (id)`
- `UNIQUE (uuid)`
