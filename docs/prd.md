# KeepComply Standard — Requisitos e Arquitectura

Versão 0.1 (proposta para validação) · 21 de Dezembro de 2026 · Base: documento «KeepComply Standard — Modelo de Negócio»

## 1. Objectivo e âmbito

Plataforma SaaS multi-tenant, em auto-subscrição, para entidades não financeiras sujeitas à Lei n.º 5/20 (advocacia, contabilidade, imobiliário, comércio e afins). Cada subscritor é um **tenant** isolado, com os seus utilizadores, clientes, consultas e avaliações.

**Dentro do âmbito:** subscrição e pagamento por referência, gestão de utilizadores, registo de clientes e beneficiários efectivos, consulta a listas de sanções e PEP, avaliação de risco, relatórios, trilho de auditoria e painel interno da KeepComply.

**Fora do âmbito:** integrações com sistemas do cliente, personalização por cliente, aconselhamento jurídico e submissão automática de comunicações à UIF.

## 2. Pontos a resolver antes de desenvolver

| # | Constatação | Proposta |
| --- | --- | --- |
| P1 | O modelo refere a Lei n.º 11/24, mas não as Leis n.º 7/26 (Beneficiário Efectivo) e n.º 8/26 (altera a Lei n.º 5/20, incluindo o regime PEP), de 19 de Agosto de 2026. | Revisão jurídica das secções 3, 4 e 8 e da matriz de risco. |
| P2 | O plano Starter indica «1 utilizador» e também «1 utilizador administrador». | Um único utilizador, que é o administrador. |
| P3 | A avaliação de risco por cliente é base em todos os planos, mas «perfis de risco por cliente» só surge no Profissional. | Definir o que é o «perfil» (por exemplo, evolução e reavaliação periódica). |
| P4 | O histórico só começa no Essencial, mas as consultas têm de ficar registadas para auditoria. | Guardar sempre em todos os planos; diferenciar apenas pesquisa avançada e exportação. |
| P5 | A suspensão por falta de pagamento não diz o que acontece aos dados. A Lei n.º 5/20 exige conservação (10 anos, art. 16.º). | Suspender em modo só de leitura, com exportação; nunca apagar por incumprimento. |
| P6 | Pagamento por referência não debita sozinho: a «renovação automática» só pode gerar uma nova referência. | Avisos aos 15, 7 e 1 dias e período de tolerância configurável (proposta: 7 dias). |
| P7 | A secção 8 pede campos de beneficiário efectivo, mas o âmbito funcional (secção 4) não tem módulo de identificação. | Incluir registo de clientes e beneficiários efectivos. |
| P8 | O canal de distribuição é critério na secção 4.4 e falta na 4.2. | Incluir como quinto critério. |
| P9 | Pesos, pontuações e limiares da matriz não estão definidos. | A equipa de compliance define e aprova antes da Fase 2. |
| P10 | A inclusão de «comércio em geral» pode depender da actividade concreta e de limites legais. | Confirmar com jurista antes de redigir a comunicação comercial. |
| P11 | Preços e fonte de listas estão por decidir. A fonte PEP é o maior custo provável e condiciona o preço. | Escolher a fonte (com licença que permita uso em SaaS) antes de fixar preços. |
| P12 | A Fase 1 (cobrança) antecede o produto (Fase 2). | Desenvolver em paralelo e só vender quando ambas estiverem prontas. |

## 3. Actores

| Actor | Descrição |
| --- | --- |
| Visitante | Consulta planos e subscreve. |
| Administrador do tenant | Gere utilizadores, plano e pagamentos; faz tudo o que o analista faz. |
| Analista | Regista clientes, consulta listas e avalia risco. |
| Operador KeepComply | Acompanha subscrições, gere listas, matriz e suporte. Não lê dados de clientes dos tenants por defeito. |
| Sistema de pagamentos | Emite referências e confirma pagamentos. |
| Fontes de listas | Fornecem sanções e PEP. |

*Diagram: Casos de uso: quem faz o quê (diagrama de casos de uso)*

+ KeepComply Standard
  + Subscrever plano e pagar
  + Gerir utilizadores e subscrição
  + Registar clientes e beneficiários
  + Consultar sanções e PEP
  + Avaliar risco do cliente
  + Exportar relatórios
  + Acompanhar subscrições
  + Gerir planos e matriz
  + Actualizar listas
+ Visitante
+ Administrador
+ Analista
+ Pagamentos
+ Operador
+ Fontes de listas
+ Registar clientes e beneficiários — Consultar sanções e PEP, Avaliar risco do cliente, Exportar relatórios
+ Subscrever plano e pagar — Gerir utilizadores e subscrição
+ Acompanhar subscrições — Gerir planos e matriz

O Administrador herda tudo o que o Analista faz.

## 4. Requisitos funcionais

Prioridade: **M** obrigatório no lançamento, **S** desejável.

### 4.1 Subscrição e facturação

| ID | Requisito | P |
| --- | --- | --- |
| RF01 | Apresentar planos, preços e limites numa página pública. | M |
| RF02 | Recolher dados da entidade (nome, NIF, categoria do art. 2.º), administrador, e-mail e aceitação dos termos. | M |
| RF03 | Gerar referência Multicaixa ou pedido Multicaixa Express, com valor e validade. | M |
| RF04 | Receber a confirmação (webhook), validar a sua autenticidade e processá-la uma única vez. | M |
| RF05 | Reconciliar diariamente os pagamentos, para recuperar confirmações perdidas. | M |
| RF06 | Após pagamento, criar tenant e administrador e enviar ligação para definir a palavra-passe (nunca a palavra-passe por e-mail). | M |
| RF07 | Gerar nova referência antes do vencimento e avisar por e-mail. | M |
| RF08 | Suspender (só leitura) após a tolerância e reactivar automaticamente com o pagamento. | M |
| RF09 | Permitir mudar de plano e comprar utilizadores adicionais. | S |
| RF10 | Disponibilizar a factura ou recibo conforme as regras fiscais da AGT. | M |

### 4.2 Contas e utilizadores

| ID | Requisito | P |
| --- | --- | --- |
| RF11 | Autenticação com e-mail, palavra-passe e segundo factor (obrigatório para administradores). | M |
| RF12 | O administrador convida, edita e desactiva utilizadores até ao limite contratado. | M |
| RF13 | Perfis Administrador e Analista. | M |
| RF14 | Recuperação de palavra-passe e bloqueio após tentativas falhadas. | M |

### 4.3 Clientes e beneficiários efectivos

| ID | Requisito | P |
| --- | --- | --- |
| RF15 | Registar clientes, pessoas singulares ou colectivas, com os elementos mínimos legais. | M |
| RF16 | Registar beneficiários efectivos, cadeia de controlo e percentagem, sem tratar 25% como limite absoluto. | M |
| RF17 | Anexar documentos comprovativos. | S |
| RF18 | Alertar para dados a actualizar e reavaliações em atraso. | S |

### 4.4 Consulta a listas

| ID | Requisito | P |
| --- | --- | --- |
| RF19 | Pesquisa manual por nome, com data de nascimento e nacionalidade opcionais. | M |
| RF20 | Correspondência aproximada (acentos, ordem dos nomes, grafias) com pontuação de semelhança. | M |
| RF21 | O utilizador classifica cada resultado como confirmado, falso positivo ou em análise, com justificação. | M |
| RF22 | Guardar termos, data, utilizador, versão das listas, resultados e decisão. | M |
| RF23 | Actualizar as listas automaticamente e alertar o operador se uma actualização falhar. | M |
| RF24 | Gerar comprovativo da consulta em PDF. | M |

### 4.5 Avaliação de risco

| ID | Requisito | P |
| --- | --- | --- |
| RF25 | Questionário com natureza do cliente, origem dos fundos, geografia, relação de negócio e canal. | M |
| RF26 | Calcular o nível baixo, médio ou alto e mostrar os factores que o determinaram. | M |
| RF27 | Agravar automaticamente em casos definidos (PEP ou possível sanção), exigindo decisão humana. | M |
| RF28 | Versionar a matriz: cada avaliação conserva a versão usada. | M |
| RF29 | Uma avaliação concluída não se edita; corrige-se com uma nova. | M |
| RF30 | Exportar o relatório de avaliação em PDF. | M |

### 4.6 Operação KeepComply

| ID | Requisito | P |
| --- | --- | --- |
| RF31 | Painel de subscrições, renovações, incumprimentos e receita. | M |
| RF32 | Gerir planos, preços, limites e versões da matriz. | M |
| RF33 | Acesso de suporte a um tenant só com autorização deste, temporário e registado. | S |

## 5. Regras de negócio

- **RN01** A conta só é activada com pagamento confirmado pelo sistema de pagamentos.
- **RN02** A metodologia é comum a todos; os dados e resultados pertencem a um único tenant.
- **RN03** O preço depende do plano e do número de utilizadores, não do volume de consultas. Prever um limite de uso razoável contra abusos.
- **RN04** Um resultado de lista é um indício: só o utilizador confirma a correspondência.
- **RN05** Risco alto exige diligência reforçada e decisão humana registada.
- **RN06** Suspensão ou cancelamento não elimina registos dentro do prazo legal.

## 6. Requisitos não funcionais

| ID | Área | Meta proposta |
| --- | --- | --- |
| RNF01 | Isolamento | Nenhum tenant acede a dados de outro; testes automáticos em cada versão. |
| RNF02 | Segurança | TLS, cifra em repouso, controlo por perfis e testes contra o OWASP Top 10. |
| RNF03 | Auditoria | Registo imutável (só acréscimo) de acessos e alterações. |
| RNF04 | Desempenho | Consulta a listas em menos de 3 segundos em 95% dos casos. |
| RNF05 | Disponibilidade | 99,5% mensal. |
| RNF06 | Recuperação | Perda máxima de 1 hora de dados e reposição em 4 horas; restauro testado. |
| RNF07 | Protecção de dados | Conformidade com a Lei n.º 22/11; validar requisitos para alojamento fora de Angola. |
| RNF08 | Usabilidade | Português, utilizável no telemóvel, primeira consulta sem formação. |
| RNF09 | Escala | Suportar milhares de tenants sem alterar o desenho. |

## 7. Arquitectura recomendada

**Monólito modular, multi-tenant, com base de dados partilhada e isolamento por tenant\_id reforçado com Row-Level Security (RLS) no PostgreSQL, mais processos em segundo plano.**

### 7.1 Porquê

- O produto é igual para todos e sem personalização: uma só aplicação e um só esquema servem todos.
- O preço é acessível: uma base de dados por cliente multiplicaria custos, migrações e cópias de segurança.
- A activação é imediata: criar um tenant é inserir registos, não provisionar infra-estrutura.
- O domínio é pequeno: microsserviços acrescentariam complexidade sem benefício nesta fase.
- Os módulos têm fronteiras claras, pelo que a consulta a listas pode ser separada mais tarde.

### 7.2 Alternativas avaliadas

| Opção | Vantagem | Desvantagem | Decisão |
| --- | --- | --- | --- |
| Base partilhada, tenant\_id e RLS | Barata, simples, activação instantânea | Exige disciplina e testes de isolamento | **Escolhida** |
| Um esquema por tenant | Separação lógica maior | Migrações difíceis com muitos tenants | Rejeitada |
| Uma base por tenant | Isolamento forte | Cara para planos de entrada | Só se um contrato o exigir |
| Microsserviços | Escala independente | Operação complexa | Rejeitada por agora |

### 7.3 Componentes

- **Site público e aplicação web:** Next.js.
- **API (monólito modular):** NestJS, com módulos de identidade, tenants, subscrições, clientes, consultas, risco, relatórios e auditoria.
- **Processos em segundo plano:** actualização de listas, webhooks, renovações, e-mails e PDF (BullMQ sobre Redis).
- **Dados:** PostgreSQL com pg\_trgm e unaccent para a pesquisa aproximada; armazenamento de objectos para documentos.
- **Externos:** prestador de pagamentos (por exemplo ProxyPay ou AppyPay, a avaliar), fontes de listas e serviço de e-mail.

A tecnologia é uma sugestão: Django, .NET ou Laravel servem a mesma arquitectura se a equipa os dominar melhor.

*Diagram: Uma aplicação e uma base para todos, isoladas por RLS (arquitectura multi-tenant)*

+ Utilizadores dos tenants
+ Operador KeepComply
+ Site e aplicação web (Next.js)
+ API: monólito modular (NestJS) · o tenant vem sempre da sessão autenticada
  + Identidade
  + Tenants
  + Subscrições
  + Clientes
  + Consultas
  + Risco
  + Relatórios
  + Auditoria
+ PostgreSQL · dados por tenant (RLS) · listas e matriz globais
+ Ficheiros · por tenant
+ Fila · Redis
+ Tarefas · listas, PDF, · renovações
+ Pagamentos · Multicaixa
+ E-mail
+ Fontes de listas · sanções e PEP
+ Utilizadores dos tenants → Site e aplicação web (Next.js)
+ Operador KeepComply → Site e aplicação web (Next.js)
+ Site e aplicação web (Next.js) → API: monólito modular (NestJS)
+ API: monólito modular (NestJS) → PostgreSQL
+ API: monólito modular (NestJS) → Ficheiros
+ API: monólito modular (NestJS) → Fila
+ Fila → Tarefas
+ Tarefas → PostgreSQL
+ API: monólito modular (NestJS) ↔ Pagamentos
+ Tarefas → E-mail
+ Fontes de listas → Tarefas

### 7.4 Regras de isolamento multi-tenant

1. Todas as tabelas de clientes, consultas, avaliações, documentos e auditoria têm tenant\_id.
2. O tenant vem da sessão autenticada, nunca de um parâmetro enviado pelo browser.
3. RLS activada e forçada; a aplicação liga-se com um utilizador sem permissão para a contornar.
4. O tenant é definido por transacção (SET LOCAL), para não passar entre ligações do pool.
5. Chaves estrangeiras e índices incluem o tenant\_id; ficheiros, cache e tarefas também o levam.
6. Listas, planos e matriz são dados globais, só de leitura para os tenants.

## 8. Casos de uso principais

### UC01 Subscrever plano

**Actor:** Visitante. **Fluxo:** escolhe o plano; preenche os dados; recebe a referência; paga; o sistema confirma, cria o tenant e envia a ligação de activação. **Excepções:** referência expirada (gerar nova); valor divergente (não activar e alertar o operador); confirmação repetida (ignorar).

*Diagram: A conta só nasce depois do pagamento confirmado (sequência de subscrição · 9 passos)*

+ Cliente
+ KeepComply
+ Pagamentos
+ Base de dados
+ Cliente → KeepComply: 1. plano e dados
+ KeepComply → Pagamentos: 2. pede referência
+ Pagamentos → KeepComply: 3. referência e validade
+ KeepComply → Cliente: 4. mostra referência
+ Cliente → Pagamentos: 5. paga (ATM, banco ou Express)
+ Pagamentos → KeepComply: 6. webhook de confirmação
+ KeepComply → KeepComply: 7. valida, ignora duplicados
+ KeepComply → Base de dados: 8. cria tenant e administrador
+ KeepComply → Cliente: 9. e-mail de activação

### UC02 Consultar listas

**Actor:** Analista ou Administrador. **Pré-condição:** subscrição activa. **Fluxo:** introduz o nome; vê correspondências; classifica cada uma; o sistema regista. **Excepções:** sem resultados (regista na mesma); listas desactualizadas (mostrar a data e avisar).

### UC03 Avaliar risco

**Actor:** Analista ou Administrador. **Pré-condição:** cliente registado e consulta feita. **Fluxo:** responde ao questionário; o sistema calcula e explica o nível; o utilizador regista a decisão; exporta o relatório. **Excepção:** risco alto exige justificação e medidas reforçadas.

*Diagram: Os casos sensíveis passam sempre por decisão humana (fluxo de consulta e avaliação de risco)*

+ Registar cliente
+ Consultar sanções e PEP
+ Possível match?
+ Classificar: confirmado, falso · positivo ou em análise
+ Responder questionário
+ Calcular nível de risco
+ Alto, PEP ou sanção?
+ Diligência reforçada ou recusa, · com justificação
+ Guardar e exportar PDF
+ Registar cliente → Consultar sanções e PEP
+ Consultar sanções e PEP → Possível match?
+ Possível match? → Classificar: confirmado, falso: sim
+ Possível match? → Responder questionário: não
+ Classificar: confirmado, falso → Responder questionário
+ Responder questionário → Calcular nível de risco
+ Calcular nível de risco → Alto, PEP ou sanção?
+ Alto, PEP ou sanção? → Diligência reforçada ou recusa,: sim
+ Alto, PEP ou sanção? → Guardar e exportar PDF: não
+ Diligência reforçada ou recusa, → Guardar e exportar PDF

## 9. Critérios de aceitação e faseamento

| Fase | Entrega | Aceite quando |
| --- | --- | --- |
| 0 | Decisões P1 a P12, fonte de listas, matriz e preços | Aprovado por negócio e compliance |
| 1 | Base multi-tenant, identidade, auditoria e subscrição | Pagamento de teste cria a conta sem intervenção; testes de isolamento passam |
| 2 | Clientes, consultas, risco e relatórios | Casos de teste de nomes e de matriz validados por compliance |
| 3 | Piloto com 5 a 10 entidades e lançamento | Sem falhas críticas; restauro de cópia testado |
| 4 | Ajuste de preços e evolução | Relatório de adopção |
