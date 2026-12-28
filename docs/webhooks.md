# Webhooks de pagamento da Bereshit

## Decisão de rota

Manter uma URL HTTPS estável por provedor, com POST em `/webhook/hotmart` e `/webhook/cakto`. A Vercel já encaminha esses caminhos ao Express. A versão do formato recebido deve ser tratada pelo adaptador de cada provedor. Trocar o prefixo para `/api/v2` não altera o contrato da plataforma. O painel usa o domínio de produção, inclusive durante uma prévia.

## Estado da revisão

- O bloqueio em `server/routes.ts` responde 503 antes da autenticação do site. O painel permite copiar endereços reservados e informa que os eventos estão desativados. O estado do catálogo deve ser atualizado com a ativação individual das rotas.
- Os arquivos antigos em `server/routes/webhook-*.ts` estão desconectados. Eles registram cabeçalhos e corpos completos, não autenticam a origem e podem atualizar o acesso por e-mail antes da gravação da transação. Não montar esses arquivos diretamente.
- Hotmart usa `PURCHASE_CHARGEBACK`. O adaptador antigo espera `CHARGEBACK`. O cancelamento da renovação e a reversão de um pagamento exigem decisões distintas sobre o acesso já pago.
- Cakto pode entregar vários pedidos em `data`. O código antigo presume um objeto único, tenta adivinhar o plano pelo nome e chega a gerar um identificador com a hora local, o que impede reconhecer reenvios.
- Greenn possui um adaptador legado desconectado. Kiwify tem endereço reservado e ainda precisa de adaptador.

## Condições para ativação

1. Associar produto e oferta de cada plataforma ao plano correto. Separar credenciais por ambiente, apenas no servidor. Registrar eventos de teste em ambiente isolado.
2. Na [Hotmart 2.0.0](https://developers.hotmart.com/docs/pt-BR/2.0.0/webhook/purchase-webhook/), conferir `X-HOTMART-HOTTOK` antes de processar o evento. Deduplicar por provedor e identificador de evento. Conciliar por transação e assinatura. Consultar também o [cancelamento de assinatura](https://developers.hotmart.com/docs/pt-BR/2.0.0/webhook/cancel-subscription-webhook/).
3. Na [Cakto](https://docs.cakto.com.br/conceitos/webhooks), capturar os bytes originais antes de `express.json` e validar `X-Cakto-Timestamp` e `X-Cakto-Signature` conforme o guia. Testar com o corpo efetivamente entregue pela Vercel. Para eventos de pedido, distinguir aprovação e estorno do mesmo pedido na chave de deduplicação. Considerar cada item do lote.
4. Persistir os eventos autenticados em uma fila durável antes de confirmar 2xx. Guardar somente os campos necessários, sem tokens e sem corpo bruto. Processar transação e direito de acesso atomicamente. Tratar eventos fora de ordem, duplicados, assinatura paralela e fim do período pago. Registrar falhas para reprocessamento. Uma resposta HTTP de erro da aplicação não provoca reenvio automático na Cakto.
5. Validar aprovação, renovação, reembolso, contestação, cancelamento, produto desconhecido, assinatura inválida e reenvio. Ativar uma plataforma de cada vez e conferir a primeira entrega pelo histórico do provedor.

## Ícones

A tabela `public.webhook_provider_icons` armazena os 12 SVGs e as URLs de origem. O painel recebe os ícones em uma consulta autenticada. Ao migrar de ambiente, transferir os campos `provider`, `mime`, `content` e `source_url` junto com o esquema. Algumas marcas fornecem o símbolo dentro do logotipo completo.

A aba Conectados lista os gateways que o administrador vinculou ao painel por meio de `connected_at`. Esse campo é independente do recebimento financeiro. A ativação exige um adaptador validado e uma entrega de teste do provedor. Não usar o vínculo local como autorização de acesso.
