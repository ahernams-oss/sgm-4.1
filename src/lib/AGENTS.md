- Cancelamento de NFS-e vai oficialmente pela Brasil NFe; só marca cancelada com Status 1 confirmado, sem reenvio automático.
- SS/OS first-column freezing is opt-in per screen in browser storage and pins the selection cell plus the first displayed data column with opaque semantic backgrounds; presentation never changes record selection, order or filters.
- I0 summaries display catalog items with type SCO and an exact LST-plus-digits code as LST; this presentation alias separates the imported list without changing stored catalog fields or prices.
- Fornecedores grid sorting is presentation-only through ordenarFornecedores (accent/case-insensitive text, numeric codes, blanks last); clicking a header never changes stored records and resets to page 1.
- OS analítico reports group and chart by CATEGORIA (never by serviço) through agruparPorCategoria; a missing category is shown as SEM CATEGORIA so no order is dropped from totals.
- OS report headers wrap and separate title, totals, filters and generation time through cabecalhoRelatoriosOs; use its returned content position for tables and charts to prevent overlap.
- The local analytical PDF starts with graficoPizzaOsLocal using percentuaisOsPorLocal by order count, including unassigned and zero-value orders; financial percentages and category charts remain independent.
- Eventual services use a separate client/contract-scoped table with immutable links and database-calculated CITL totals; servicosEventuais mirrors unit-price rounding for form previews without changing O.S. BDI.
- Budget eventual selections keep catalog and contract IDs in the existing itens_sco JSON, are displayed separately, and map to servicos_eventuais on OS creation; this preserves existing saves and exports without a schema change.
- Structure reports count actual sector records through estruturaComContagem (local totals) or estruturaPorPavimento (hierarchical floor totals), never merge homonymous levels or count placeholders; use the dialog's scoped clients and formula-based Excel totals.
- PMOC duplication uses an authenticated server function and an invoker-rights transactional RPC to copy plan configuration and activities with fresh IDs, without execution history or equipment reassignment.
- SS sound monitoring: scoped query snapshots, opt-in Web Audio, 15-second refreshes only while the filtered screen is open; no sound for the initial backlog or unchanged urgency, urgent requests repeat every 3 min.
- OS material-usage reports rank by summed quantity of SCO and stock materials via rankingMateriais; category is the alphabetic code prefix (AD, MAT, IT), blanks as SEM CATEGORIA.
- Christmas-basket cards encode SGM-CESTA:<random hex>; registrar_retirada_cesta locks rows and checks module, client scope and the exact Sao Paulo pickup day. Explicit pickup-date updates rotate pending QR tokens in a trigger, never delivered cards, so old cards cannot regain validity.
- Christmas-card WhatsApp sends resolve card, employee and phone with the authenticated RLS client, render one PDF server-side and send the approved text ahead of the card (two requests per card; the card's outcome decides the reported status); no auto-retry of uncertain sends.
- Candidate document notifications reuse the registered recruitment destinations after successful saves in both portals; explicit completion is a separate event and messaging failures never undo attachments.
- Client-scope hooks consume effective IDs from the session-scoped invoker RPC, mirrored by the private SQL permission helper; invalidate that query on client changes and exclude it from scope resets to avoid refresh loops and browser-only authorization.
- SMART SS/OS monitoring is read-only, uses a separate profile-required module mirrored in SQL, and loads minimal client-filtered paginated rows through an authenticated RLS server function; never infer an OS execution state from dates or linked SS status.

- OS closing reports (validated/invoiced, overall/by location) and grid totals reuse calcularValorTotalOS with the saved order BDI; raw-value columns in category reports remain explicitly separate to avoid confusing net and BDI-inclusive amounts.

- Contract labor lives in separate client-scoped tables; explicit mao_obra profile grants govern every transactional action. Approval consumes hours, reopening releases them, and immutable closing snapshots hold explicit invoiced OS selections without OS writes. Catalog hourly prices freeze from the selected I0 reference; configuration locks after the first measurement.

- Labor entry feedback uses validarApontamentoMaoObra with positive finite hours and no calendar-based cap to distinguish selection, hours, competence and validity failures without conflating contracted totals with monthly entries.

- Labor PDF/Excel resolve catalog code and original description from the snapshot configuration by posto ID (unique function fallback for legacy balances), never employee names or edited function labels; legacy employee links remain unchanged.

- Labor entries select configured posto IDs with original catalog code/description, never require an employee; optional legacy employee links survive saves. RPC and trigger validate contract posto and client location so removing employee selection does not broaden access.
- Labor tab reports share maoObraRelatoriosAbas with grid and highlighted totals; all labor PDFs, including saved closing versions, use A4 landscape and maoObraCabecalhoPdf to repeat the Lasant header/footer with reserved table margins.
- Closing-report cover art is a reusable template with no printed data: maoObraCapasPdf draws the client, contract and the month's first-to-last-day period onto the cover at assembly time.

- Christmas kit pickup time is a nullable civil time separate from the pickup date; shared formatarRetiradaKit renders PDF, WhatsApp and grid without device-timezone conversion. New generation requires a time; legacy cards remain date-only and QR validity remains day-based.

- Payment receipts are validated by extension, decoded byte size and signature before storage; server-only uploads verify password and client scope, merge only stored references and remove new objects on persistence failure.
- Overall OS closing PDF/Excel use quantidadesPorTipoOs on the same filtered orders; native PDF bars preserve every registered type and unclassified orders without changing financial totals or fetching unrelated records.
- Christmas-basket campaigns use their own 'campanhas' profile module in the menu, route, WhatsApp send and cestas_natal RLS/RPC, independent of 'funcionarios', so access is granted per profile.

- Catalog types come from tiposSco in ScoContext and are shared by the listing, the budget-table filter and the labor catalog search; add a type in all three together so no screen hides items that already exist.
- WhatsApp sends use aguardarEnvioWhatsApp: DB-serialized random 12–180 s, except approved Emergency SS (immediate) and Christmas cards, which follow intervaloCampanhaCestaSegundos (groups of 3 at 12–36 s, 10 s between groups, 8 min every 24 cards; owner rule). Campaigns persist proximo_destinatario and process one recipient per invocation.
- SS budget detail groups saved items through agruparItensPorTabela using unique catalog code/description matches; keep unidentified items visible and subtotal integer cents without changing stored totals or exports.
- OS approval remarks use the exact director-role helper for read-only editing and omit the field from other users' saves; a database update trigger independently enforces the same role, preserving original SS approval transfers and preventing stale overwrites.
- Requisitions use fabricantesParaRequisicao group links (unlinked: all). Material RPC blocks hold 100, show five, prefetch at page 19; normalized caches avoid duplicates. RPC normalizes once per row, skipping empty searches.
- Private files open as in-memory copies (arquivoPrivado in the browser, arquivoEmBase64 on the server) instead of a signed URL; the emailed vacation report uses a revocable system link checked on every open (relatorioFeriasLink).
- Personnel-requisition free search uses filtrarRequisicoesPessoal (all terms, accent/case-insensitive, every grid column including the number; #/RP prefixes mean the exact number); presentation-only and resets to page 1.
- clientes INSERT RLS branches by tipo: suppliers need fornecedores.criar, everything else clientes.criar, mirroring the update/delete policies so the screen and the database agree.
- usuarios.time_compras grants only the keys in PERMISSOES_TIME_COMPRAS through permissoesComTimeCompras (browser hook, server permissao.ts) and the SQL permission helpers; change the list in all of them together. The user trigger blocks self-assignment. Supplier inserts/updates reach open screens through a debounced realtime invalidation of the clientes query; deletes are not subscribed.
