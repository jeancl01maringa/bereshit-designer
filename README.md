# Bereshit Designer

Base de desenvolvimento para uma plataforma de artes gospel por assinatura. O guia visual fica em client/public/design-system.html. A fonte de estilos compartilhados é design/tokens.json. A página inicial usa o catálogo do Stitch enquanto não houver posts publicados.

Use Node.js 22 ou superior. Execute `npm ci`, copie `.env.example` para `.env` e configure um banco isolado. Use apenas uma chave pública em `VITE_SUPABASE_KEY`. Inicie com `npm run dev`. Para gerar o frontend e a API, execute `npm run build`.

Antes de publicar, valide as migrações, os acessos, os webhooks, a recuperação de senha, os endereços de e-mail e os planos. O esquema do Supabase está em supabase/migrations. Não aplicar a migração legada de migrations em conjunto. Nenhum dado de produção é necessário para o desenvolvimento.

## Implantação inicial

O cadastro, login e catálogo são a primeira etapa. Funções de conta adicionais e webhooks aguardam revisão. A Vercel aceita POSTGRES_URL ou DATABASE_URL. Use somente variáveis do ambiente do cliente.
