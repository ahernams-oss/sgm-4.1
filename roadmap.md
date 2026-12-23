# Tarefas
- [ ] Aplicativo Android/iPhone (pasta expo/), compartilhando usuários, permissões e dados do SGM. Feito: base, nome, ícone e cores Lasant, tela de entrada que abre o SGM no navegador. Falta: entrada com usuário e senha (o login do SGM usa a função auth-login; a conexão do aplicativo é gerada na próxima execução) e as telas das áreas escolhidas pelo usuário. Publicação nas lojas exige contas pagas de desenvolvedor Apple e Google.
- [x] Colocar o filtro Centro de Custo em destaque e acima dos demais em Requisições, Cotações, Ordens de Compra, Assinar PC em Lote, Recebimento e Mat. Rejeitados; incluído onde não existia, com busca e preservação do escopo. Quatro testes, tipos e seis telas com dados simulados conferidos; não testei com login.
- [x] Testar o agendamento: título “Agendamento Entrevista Técnica” e nome do entrevistador nos avisos diretos e geral; 36 testes e tipos OK. Texto da cópia pendente atualizado sem duplicar; candidato anterior enviado com texto antigo, cópia do entrevistador ainda sem confirmação real. Não testei com login nem confirmei entrega no aparelho.
- [x] Corrigir interrupção silenciosa da fila do entrevistador: avisar perda de autorização, retomar pendentes sem reagendar ou duplicar, e repetir após falhas temporárias na leitura periódica. Testes e tela com mensagens simuladas conferidos; não testei com login nem enviei mensagem real.
- [x] Campanha de cartões: pausa de 8 minutos a cada 24 cartões (48 envios), grupos de 3 com 12 a 36 segundos entre eles e 10 segundos entre grupos; 14 testes passaram e tipos OK; não testei com login nem enviei mensagens reais.
- [x] Aplicar a todos os envios de WhatsApp um intervalo aleatório de 12 a 180 segundos, com reserva global no banco; somente aprovação de SS Emergencial envia imediatamente. Texto, documentos, campanhas, avisos automáticos e setor crítico cobertos; campanhas processam um destinatário por chamada. 44 testes passaram; duas reservas simultâneas reais ficaram separadas pelo intervalo pedido; não testei com login nem enviei mensagens reais.
- [x] Gráfico de quantidade por tipo de O.S. no fechamento PDF e resumo Excel, preservando filtros e valores; 10 testes passaram e PDFs de exemplo conferidos. Não testei com login.
- [x] Comprovantes de pagamento: até três arquivos menores que 200 KB, formatos PDF/Excel/Word/imagem, armazenamento privado, validação e acesso pelo faturamento. 24 testes passaram; armazenamento e proteção conferidos; não testei com login nem envio real.
- [x] Incluir horário de retirada nos cartões, geração, regeneração, WhatsApp e Excel, preservando validade diária e cartões antigos. 21 testes, tipos e PDF de exemplo conferidos; não testei com login nem envio real.
- [x] Copiar medição salva para outro mês do contrato, com confirmação, datas ajustadas e envio atômico para aprovação; preservar original, vigência, permissões e meses existentes. 60 testes, tipos e compilação OK; datas de meses curtos e privilégios conferidos no banco. Não testei com login nem copiei medição real.
- [x] Relatórios de Mão de Obra em A4 paisagem, inclusive versões de fechamento, com cabeçalho Lasant e paginação em todas as páginas. Seis PDFs simulados e cinco testes conferidos; não testei com login.
- [x] Substituir funcionário por código/descrição SCO dos postos configurados nos apontamentos, preservando vínculos legados, horas e aprovações. 39 testes, compilação e tela computador/celular com salvamento simulado conferidos; não testei com login nem gravei medição real.
- [x] Permitir apontamento mensal de 2.220 horas na mão de obra, alinhando formulário e salvamento e preservando aprovações de excedentes. 32 testes e tela com salvamento simulado conferidos; função do banco sem limite antigo, autorização preservada. Não testei com login nem gravei apontamento real.
- [x] Mão de Obra e Medições nos contratos: postos e preços I0, apontamentos, saldo, aprovações e permissões explícitas, excedentes justificados, reaberturas e versões imutáveis do fechamento com seleção de O.S. sem alterá-las. 41 testes, cálculos e proteção sem sessão no banco, tela simulada computador/celular e PDF/Excel com saldo conferidos; não testei com login nem gravei medições reais. Perfis precisam autorizar as novas ações.
- [x] Gerar campanha por cliente e validar QR somente no dia da retirada em Brasília; regeneração de pendentes troca código sem alterar entregas. 15 testes, regra no banco, PDF e tela simulada computador/celular conferidos; não testei com login nem registrei retirada real.
- [x] Cartões SMART separados em SS à esquerda e OS à direita, agrupados por status; filtros, paginação de 20 e celular conferidos com dados simulados. Cinco testes passaram; não testei com login.
- [x] Botão Sair e Expandir/Recolher conferidos no navegador com dados simulados, tanto em tela cheia nativa quanto com bloqueio de permissão; não testei com login.
- [x] Adaptar Painel SMART para modo TV 43 polegadas Full HD, indicadores ampliados e sem rolagem, preservando atualização e acesso. Entrada/saída e encaixe 1920 × 1080 conferidos com dados simulados; não testei com login nem em TV física.
- [x] Criar Painel SMART SS / OS somente para acompanhamento, com cliente, etapas reais, cartões de até 20 por página, atualização pausável e autorização explícita pelo perfil. 22 testes passaram; computador e celular conferidos com dados simulados; não testei com login.
- [x] Criar planilha modelo e importação de Serviços Eventuais com conferência, vínculo ao cliente/contrato selecionado e preservação de itens existentes. Treze testes passaram; download Excel e confirmação conferidos com dados simulados, sem gravação real; não testei com login.
- [x] Acrescentar relatório Estrutura — Setores por Pavimento em PDF/Excel, com hierarquia Cliente/Local/Pavimento/Setores e subtotal por pavimento, preservando relatórios existentes e escopo de clientes.
- [x] Liberação automática de clientes atuais e futuros para Diretor Geral Lasant, com decisão no banco e atualização dos filtros da sessão; demais cargos seguem a seleção, sem alterar permissões de módulos. Nove testes e conferência de privilégios passaram; não testei com login.
- [x] Enviar cartão da campanha por WhatsApp individual ou em lote para funcionários selecionados, usando somente telefone WhatsApp da ficha, com confirmação, interrupção e resultado por cartão; oito testes e PDF individual conferidos, sem envio real e sem teste com login.
- [x] Avisar o WhatsApp Seleção nos envios parciais e na conclusão dos documentos pelos dois portais de candidato, sem desfazer documentos salvos em falha de aviso. Nove testes, tipos e build OK; não testei com login nem enviei mensagem real.
- [x] Corrigir envio de WhatsApp para telefones já cadastrados em candidatos, sem liberar destinatários fora do SGM; Lucas validado com telefone simples, formatado e com DDI, número inexistente permanece bloqueado. Não enviei mensagem real nem testei com login.
- [x] Criar exportação completa dos funcionários filtrados e relatórios Excel de situação/lotação, admissões/desligamentos, vencimentos e aniversariantes, com permissão própria. Cinco arquivos gerados no navegador e recalculados sem erros; 24 testes, tipos e build OK. Não testei com login.
- [x] Exportar Dashboard PLM em PDF e Excel com filtros atuais, indicadores, planos, atividades e execuções. Downloads conferidos com dados simulados; seis páginas PDF inspecionadas, contraste corrigido, Excel recalculado sem erros (29 fórmulas), seleção por plano conferida; seis testes passaram. Não testei com login.
- [x] Criar Dashboard PLM com filtros por cliente/plano/status, indicadores, gráficos e detalhe das atividades/execuções por plano, preservando acesso e cadastros existentes. Sete testes passaram; filtros, detalhe e histórico conferidos com dados simulados em computador/celular, sem erros ou transbordamento; build OK. Não testei com login.
- [x] Alerta sonoro opt-in na tela de SS para novas urgências ou alteração para Urgente; atualização a cada 15 segundos com filtro, sem repetir histórico, respeitando clientes acessíveis. Não testei com login.
- [x] Duplicar plano PMOC com título ajustável, dados e atividades copiados em uma transação, sem histórico nem alteração dos equipamentos do original; respeitar criação e escopo de clientes. Cinco testes passaram e build OK; não testei com login nem dupliquei plano real.
- [x] Incluir Programado na aprovação de SS com data/hora obrigatórias quando marcado, validação no banco e transporte automático do início para a O.S.; prioridades e avisos preservados. 23 testes passaram, controle visual conferido em computador/celular; não testei com login nem gravei aprovação real.
- [x] Adicionar segundo relatório de estrutura em PDF/Excel com Cliente, Local, Pavimento, Setor, contagem por local e total geral; relatório anterior e escopo preservados. PDF retrato/paisagem conferidos sem cortes ou sobreposição; Excel recalculado com zero erros e total 70 no teste. Não testei com login.
- [x] Filtro "Tipo de OS" na grade de Ordens de Serviço (Todos, Corretiva, Preventiva, Preditiva), combinado com os demais filtros, persistido e limpo pelo botão Limpar; cinco testes do comparador, tipos e build OK; não testei com login.

- [x] Solicitações de setor crítico saem do topo da grade quando a situação é Concluída, seguindo a ordenação escolhida; demais continuam acima. Nove testes de ordenação, tipos e build OK; não testei com login.


- [x] Destacar o símbolo de setor crítico junto ao número e ao setor da SS; priorizar sempre os setores críticos antes da ordenação escolhida, sem alterar registros, filtros ou permissões. Testes de ordenação incluídos; não testei com login.

- [x] Corrigir a lista após abrir SS: inserir imediatamente a linha retornada pelo salvamento, cancelar leitura antiga e exibir o cliente cadastrado na primeira página por número decrescente, sem filtros incompatíveis. SS 91 confirmada no banco; envio preservado, não testei com login.

- [x] Avisar imediatamente o grupo de emergência do cliente na abertura de SS em setor crítico, sem aguardar aprovação nem exigir prioridade emergencial; confirmar a hierarquia salva no servidor e manter permissões de abertura/acesso. Não testei com login nem confirmei entrega real.

- [x] Avisar o grupo de emergência do respectivo cliente após aprovação emergencial de SS, incluindo aprovação direta, por orçamento e em lote; falha de gravação não envia e falha de aviso é exibida sem desfazer a aprovação. Entrega real depende de validação no WhatsApp; não testei com login.

- [x] Ligar a aba Eventuais da O.S. ao contrato do cliente: ocultar sem itens associados, pesquisar por nome, informar quantidade, mostrar disponibilidade e valor unitário com CITL, alertar saldo zero/negativo e persistir os itens selecionados. Oito testes, tipos e build OK; não testei com login.

- [x] Estruturar Serv. Eventuais conforme a planilha, com grupos/subgrupos, itens, quantidades, preços, CITL, totais e referência; vínculo obrigatório por cliente/contrato, cadastro/edição/exclusão e busca. Cinco testes passaram e build OK; não importei a planilha nem testei com login. Os 32 alertas anteriores de segurança permanecem fora deste pedido.

- [x] Permitir até cinco locais na Previsão do tempo, salvos por usuário neste navegador, com remoção e atualização a cada dez minutos enquanto a tela estiver aberta; destacar alertas oficiais severos/extremos e mostrar detalhes/orientações. Seis testes, tipos e build OK; consulta real retornou 200 sem alertas para Rio de Janeiro. Não testei com login.

- [x] Adicionar submenu Obras › Previsão do tempo com página própria, reutilizando a consulta WeatherAPI da tela inicial, sem mudar permissões existentes. Não testei com login.

- [x] Conectar WeatherAPI e exibir clima atual pesquisável por cidade na tela inicial, com chave protegida e sessão obrigatória. Conexão real retornou 200; três testes, tipos e build OK. Padrão Rio de Janeiro; não testei com login.

- [x] Adicionar exportação Excel dos usuários filtrados, modelo e importação XLSX/CSV de novos usuários com conferência, sem senhas ou sobrescrita; seis testes passaram e build OK. Não testei com login nem gravei usuários reais.

- [x] Corrigir Esqueci a senha: solicitar link sem depender da lista privada de usuários, concluir troca pela ação autenticada existente na credencial do SGM e tratar link inválido. Cinco testes passaram; solicitação simulada e link expirado conferidos no navegador, tipos/build OK. Não testei com login nem confirmei entrega real de e-mail; configuração de envio/redirecionamentos no Supabase externo não verificada.

- [x] Destacar o filtro de Cliente na tela de Ordem de Serviço, acima dos demais filtros, com busca por nome/CPF/CNPJ e opção Todos os Clientes; escolha continua salva e volta à primeira página. Tipos e build OK. Não testei com login.

- [x] Avisar WhatsApp Seleção e solicitante original em criação/edição/status da RP, candidatos, avaliações, agendamento, documentos/ficha do portal, exame, liberação e contratação; vínculo original protegido no banco, falhas de envio visíveis na tela. Testes e tipos verificados; preservada PlugSend para grupos. Não testei com login nem confirmei entrega real; 32 alertas anteriores do banco permanecem fora deste pedido.

- [x] Adaptar teste para Omni Z-API (Meta Cloud API/Coexistência): conexão segura vinculada; canal SGM identificado pelo usuário; cinco eventos no formato Z_API e autenticação Bearer confirmados no provedor. Recebimento protegido publicado respondeu 200, chamada sem proteção 401; 18 testes e tipos passaram. PlugSend preservada; não testei com login.
- [x] Preparar webhook isolado Z-API para recebimento, envio/entrega, leitura e conexão/desconexão; validar origem com segredo compartilhado e registrar somente tipo/status, sem dados pessoais. Dezesseis testes passaram; GET local 200, POST sem configuração bloqueado com 503; build OK. PlugSend preservada.
- [ ] Confirmar evento real do Omni Z-API: imagem do provedor mostra READ para outro ID de mensagem, mas callback recusado com 400 por channel_id sem instanceId. Compatibilidade de channel_id e ErrorCallback corrigida; aguarda publicação e reenvio do evento para confirmar recebimento real. Não atribuir essa leitura às tentativas com IDs diferentes.
- [x] Enviar mensagem de teste ao número informado: Omni Z-API aceitou com HTTP 200 e messageId 01A1C8E4FA3B71E2BE7498A23F31AA5E; texto "Teste de integração Z-API — SGM Lasant" para 5521971244891. Entrega/leitura no aparelho ainda não confirmadas; não reenviar automaticamente.
- [ ] Revisar alertas de segurança: análise aprofundada concluída com riscos em arquivamento de auditoria, acesso a candidatos, recuperação de senha do portal e envio de relatórios/e-mails; correções pendentes, nenhuma permissão alterada. Publicação do webhook posteriormente autorizada pelo usuário.

- [x] Tratar desconexão da PlugSend como resultado recuperável na consulta de grupos, com aviso visível e sem expor respostas brutas. Reconexão do aparelho depende do responsável pela conta PlugSend; não testei com login.

- [x] Corrigir leitura do número fiscal no XML do faturamento: reconhecer nNFSe nacional, manter NF-e/ABRASF e nunca usar DPS/RPS ou número do arquivo; reanexar atualiza o campo.

- [x] Criar seleção explícita das 16 abas de Funcionários nos perfis; abas não autorizadas não são exibidas/montadas e ações existentes permanecem independentes. 22 testes passaram, tipos e build OK. Perfis existentes precisam marcar as novas opções; controle de abas aplicado na tela, sem mudar RLS. Não testei com login.

- [x] Adicionar marcador visual Cliente, persistido nos usuários e perfis, sem alterar permissões ou clientes liberados; cadastro, edição e duplicação preservam a marcação. Três testes passaram, tipos e build OK; campos conferidos no banco. Não testei com login.

- [x] Corrigir a recusa no download oficial: usar a sessão já validada e a autorização SQL do módulo, sem a ponte legada; leitura da nota continua sujeita às restrições de cliente, conferidas no banco. Dezessete testes passaram, tipos e build OK; falhas de consulta agora têm mensagem própria. Não testei com login nem consultei o PDF real no provedor.

- [x] Tornar o download do PDF oficial das NFS-e visível na grade e preparar arquivo antes do clique de salvar, com compartilhamento em celulares compatíveis e URLs revogadas com atraso para PDF/XML; consulta e permissões preservadas. Dezesseis testes e tipos passaram, build OK; download auxiliar no navegador preservou os bytes. Não testei com login nem baixei nota real nesta verificação.

- [x] Corrigir carregamento de módulo antigo da Operação SMART: recuperar falhas de pré-carregamento antes da barreira React, sem loops ou repetição de gravações; sete testes, tipos e build OK. Navegador confirmou recarga única e abertura sem erros até o login. Não testei com login.

- [x] Criar PMOC › Operação SMART com cartões, etapas por toque, captura/anexo de fotos privadas e observações com salvamento automático; gravação transacional sincroniza execução/O.S. e preserva confirmação/faturamento. Quinze testes passaram e tipos/build sem erros. Sem sessão, celular/tablet redirecionaram ao login sem erros; cartões autenticados, salvamento real e câmera física não verificados. Não testei com login.

- [x] Restringir listas e registros vinculados aos clientes selecionados com políticas restritivas e filtros de cache; impedir bypass por cargo e nas ações fiscais/exclusão de OS. Testes específicos passaram; não testei com login. A suíte geral ainda apresenta falhas antigas de envio e consulta de senhas vazadas.

- [x] Adicionar Benefícios e Insumos em reais, preencher seu trecho na descrição e corrigir Deduções como Valor do serviço − Material aplicado − Benefícios e Insumos; sem emitir notas. Não testei com login.

- [x] Adicionar valores de mão de obra e material abaixo do período de execução, somar no valor do serviço e preencher somente os trechos correspondentes da descrição, inclusive ao trocar de contrato; não emitir notas.

- [x] Adicionar ao contrato o bloco Local de prestação e codigo do serviço abaixo de Texto para NF, com UF, município e códigos nacional/municipal selecionáveis e salvos pelo cadastro existente. Não testei com login.

- [x] Corrigir recuperação de módulo antigo da NFS-e após atualização: nova versão disponível, recarga única por erro e botão de recuperação manual, sem repetir emissão. Não testei com login.

- [x] Adicionar início/fim do período de execução na emissão, preencher o trecho correspondente na descrição e preservar ajustes manuais e texto do contrato; validação e testes incluídos. Não testei com login nem emiti notas.

- [x] Preparar instalação do SGM na tela inicial com nome e ícone Lasant, sem modo offline; metadados, três ícones e login em tamanho de celular conferidos no navegador, sem erros e build OK. Não testei com login nem instalação em aparelho físico.

- [x] Preencher Descrição do Serviço pelo Texto para NF do contrato do tomador selecionado, mantendo edição manual e limpando o texto anterior ao trocar para um contrato sem texto.

- [x] Mostrar o valor calculado da CSLL mesmo sem retenção no formulário, preservando a retenção exclusiva pela seleção explícita; 11 testes passaram e build OK. Não testei com login nem emiti notas; PDF oficial não alterado.

- [ ] Incluir Exclusões e Reduções da Base de Cálculo no DANFSe oficial: bloqueado pela ausência de campo documentado de exclusões IBS/CBS na Brasil NFe. ValorDeducoes é do bloco de serviços/ISS e não pode ser reutilizado como exclusão IBS/CBS sem confirmação fiscal do provedor. Imagem recebida mostra R$ 4.986,59, mas não estabelece a origem do cálculo; nenhum PDF/XML autorizado foi modificado.

- [x] Corrigir retenção para que a opção PIS/COFINS não inclua CSLL: cálculo automático, campo e envio seguem seleção explícita; servidor ignora valores residuais para CSLL não selecionado. Dezenove testes passaram, tipos sem erros e build OK. Não testei com login nem emiti notas; nota 592 autorizada não alterada.

- [x] Corrigir recusa do DANFSe quando Brasil NFe retorna CpfCnpjPrestador nulo no JSON: validar emit/CNPJ no XML autorizado do mesmo retorno, com número fiscal, DPS e ambiente. Nove testes passaram; retorno real da nota 592 validado e PDF oficial conferido visualmente sem cortes ou alterações. Build OK; não testei com login e nenhuma nota reenviada.

- [x] Ligar o download de NFS-e ao DANFSe oficial da Brasil NFe, conforme o modelo enviado, sem emitir ou reenviar notas. Vinte testes passaram, tipos sem erros e build OK; download auxiliar preservou integralmente o PDF do anexo, página única conferida visualmente sem alterações. Não testei com login nem consultei o PDF real de uma nota no provedor; notas antigas sem código de lote recuperável podem exigir identificação pelo provedor.

- [x] Corrigir envio de controles documentados de PIS/COFINS, CSLL e IRRF, com destaque de apuração própria e retenções explícitas, mantendo ISS e INSS. Rejeitar CST/alíquotas/base incompatíveis antes de consumir número. 17 testes passaram e build OK; não testei com login nem emiti/reenviei notas.
- [ ] Enviar percentuais aproximados federal/estadual/municipal exatamente como preenchidos: bloqueado por ausência de campos correspondentes no contrato público Brasil NFe; requer suporte documentado do provedor, sem inventar parâmetros ou modificar XML autorizado. Confirmação dos controles federais no XML de nova emissão permanece não verificada.

- [x] Resolver série após E0010: usuário autorizou série 30000 para Produção, dentro da faixa de aplicativo próprio. Configuração alterada, início 539 preservado; nenhuma nota reenviada. Não testei com login nem emissão real.

- [x] Configurar Produção com série 70000 e início 539 sem reutilizar números; próximo número 539 confirmado no banco, gatilho respeita configuração e números existentes. Corrigidas exibição na tela/PDF e gravação de retornos sem horário; 20 testes passaram e build OK. Não testei com login nem emiti notas.

- [x] Adicionar seletor Homologação / Produção na NFS-e, com autorização existente de emissão, confirmação para Produção e persistência da configuração; 17 testes passaram e build OK. Página sem sessão redireciona ao login sem erros. Não testei com login, não verifiquei a gravação autenticada e nenhuma nota foi emitida.

- [x] Recuperar o ISS cadastrado no contrato na emissão de NFS-e; contrato único selecionado automaticamente, demais disponíveis na lista do tomador; decimais e zero preservados, padrão restaurado quando não há ISS. Quatro testes passaram; build OK. Não testei com login e nenhuma nota emitida.

- [x] Exibir os quatro submenus de Faturamento em Perfis de Acesso usando as chaves existentes, preservando as restrições de acesso; quatro testes passaram. Não testei com login.

- [x] Bloquear Usuários e Perfis de Acesso para Coordenadores Técnico/Administrativo Lasant e Gerente Executivo; exigir permissões explícitas de perfil para os itens Gerencial, sem liberação automática por cargo; regras compartilhadas no navegador/servidor e migração dos validadores SQL aplicadas. Quatorze testes passaram; regras SQL conferidas para os cargos e módulos; build OK. Não testei com login.

- [x] Adicionar dashboard no cadastro I0 com totais por tabela, mês e ano, usando todos os registros carregados e preservando o cadastro na aba Registros. Quatro testes passaram; filtros, totais e consulta por período conferidos visualmente com dados de teste; build OK. Não testei com login.

- [x] Adicionar Baixar PDF na grade e nos detalhes para notas emitidas/canceladas; representação local identificada como distinta do DANFSe oficial, número fiscal extraído do XML sem confundir com DPS. Doze testes passaram e build OK. PDF normal e duas páginas de descrição longa conferidos visualmente, sem cortes ou sobreposição. Não testei com login e nenhuma nota emitida.

- [x] Ajustar a data de emissão da DPS ao formato YYYY-MM-DD documentado pela Brasil NFe e ao dia de São Paulo, sem avanço na virada UTC; competência explícita preservada. Quinze testes passaram e build OK. Não testei com login; nenhuma nota reenviada e emissão real não verificada.

- [x] Remover a dependência da consulta IBGE indisponível na emissão: tabela local com 5.571 códigos únicos, origem/licença incluídas; validações de município retornam mensagem sem erro 500, antes de gravar ou enviar. Dez testes passaram, incluindo rede indisponível; build OK. Não testei com login e nenhuma nota foi reenviada.

- [x] Corrigir município do tomador na emissão NFS-e: endereço usa a cidade/UF do cliente, consulta o IBGE antes de criar o rascunho e bloqueia códigos ausentes ou zero; mesma validação para endereço brasileiro da obra. Nove testes passaram e build OK; nenhuma nota reenviada; não testei com login.

- [x] Corrigir o erro 500 ao gravar o rascunho da NFS-e: o problema era o cast implícito de texto vazio para smallint na chave de bloqueio da numeração, não os campos do formulário. Migração aplicada; testes do gatilho em tabela temporária passaram em homologação, produção e número explícito; três testes Brasil NFe passaram e build OK. Nenhuma nota enviada; não testei com login.

- [x] Substituir Focus por Brasil NFe na emissão de NFS-e com envio e consulta de lote conforme documentação oficial; três testes passaram. Emissão real e compatibilidade nacional do município não verificadas; não testei com login.

- [x] Melhorar os seletores de códigos de tributação nacional e municipal na NFS-e com busca por código e descrição sem acentos/pontuação, descrições completas e contagem dos resultados; três testes passaram e build OK. Não testei com login.

- [x] Transformar Pago em botão no faturamento de clientes e exigir data do crédito em conta e senha do usuário antes da gravação; quatro testes passaram e a página sem sessão redirecionou ao login sem erros. Não testei com login.

- [x] Corrigir recuperação de fotos e memória antes da impressão individual e em lote e acesso às fotos privadas; sete testes passaram e PDF de teste confirmou foto e memória com valores sem sobreposição. Não testei com login.

- [x] Exibir valores unitários, por setor, subtotais e total na memória de cálculo dos PDFs combinados de O.S., com e sem fotos, individuais e em lote; três testes passaram e as duas folhas foram conferidas visualmente. Não testei com login.

- [x] Corrigir aprovação de orçamento sem limite no diálogo compartilhado (desktop e celular), impor proteção no banco e testar os critérios de bloqueio (4 testes).

Limite desta correção: aprovação autenticada não testada; não testei com login no Supabase externo.

- [x] Preparar base de sugestões somente com O.S. validadas de 2025 e 2026, associada aos cadastros atuais.
- [x] Exibir e permitir aceitar sugestões de categoria e serviço na abertura de O.S., sem substituir a classificação manual.
- [x] Testar critérios de elegibilidade e correspondência, verificar a integração disponível sem login.

Limite da verificação: fluxo autenticado de aceitar e salvar uma O.S. não testado, conforme a preferência do projeto de não testar com login.
- [x] Criar Operação SMART PLM abaixo de Plano de Manutenção, com cartões, pesquisa, atividades atrasadas/pendentes, checklist e registro de execução no histórico existente; sete testes, tipos e build OK. Visual e fluxo conferidos com dados simulados em computador/celular; não testei com login nem gravei execução real.

- [x] Carregar materiais da requisição em blocos de 25 com cinco itens por página e antecipação nas páginas 4, 9 etc.; oito testes passaram, blocos e pesquisa conferidos no catálogo real, visual com dados simulados em computador/celular. Não testei com login.
- [x] Acelerar a busca de materiais: normalização única por item, abertura sem cálculo de pesquisa e reutilização de buscas equivalentes; nove testes passaram, quatro consultas reais mantiveram resultados e ordem, navegação simulada conferida em computador/celular. Não testei com login.

- [x] Fechar os alertas de segurança dos três grupos escolhidos: portal do candidato (cadastro só com CPF e nascimento que conferem, chamadas fora do formato recusadas), links de arquivos (documentos do RH, holerites, XMLs das notas, anexos e fotos de contratos, comprovantes e fotos do PMOC passam a abrir como cópia na memória, sem link durável; PDFs usam link curto) e permissões de medição, holerite, fornecedores, usuário desativado e fluxo de caixa. O link do relatório de férias mantém 60 dias, mas é conferido a cada abertura e pode ser cortado. Onze testes passaram, tipos e build OK; abertura conferida no servidor nos casos válido, desativado, vencido e inválido. Não testei com login.


- [x] Criar Enviar ao Portal para cartões selecionados, com publicação individual segura e consulta/PDF na aba Campanha; sem disparar WhatsApp. 29 testes passaram; consulta e download conferidos com dados simulados em computador/celular. Não testei com login nem publiquei cartões reais.

## Aplicativo de celular (Android e iPhone)
- [x] Entrada com o mesmo e-mail e senha do SGM (mesmo bloqueio após 3 erros), abas Solicitações, Ordens, Aprovações e Conta, detalhe de SS e O.S., e aprovação direta de SS que abre a O.S. (permissão "Pode Aprovar SS" + limite de aprovação). 5 testes da regra; telas conferidas na Quick view com dados simulados. Não testei com login nem em aparelho.
- [ ] Abrir Solicitação de Serviço pelo celular, com fotos tiradas na hora.
- [ ] Aprovar orçamento de SS (respeitando o limite), cotações e requisições de compra pelo celular.
- [ ] Publicar o site antes de gerar a versão das lojas; envio à App Store e ao Google Play aguarda as contas de desenvolvedor.

## Recadastramento de funcionários
- [x] Campanha única para todos os ativos, aberta/encerrada pela permissão "Pode Liberar/Encerrar Recadastramento"; envio pelo Portal do Colaborador com a lista de documentos da admissão; funcionário conclui e trava; RH aprova ou recusa cada documento (recusado volta para reenvio); painel no menu Funcionários e aba Recadastramento no cadastro. 10 testes das travas passaram; não testei com login nem no portal.
