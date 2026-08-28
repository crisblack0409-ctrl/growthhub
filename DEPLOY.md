# Guia de Deploy em Produção — GrowthHub

Este guia cobre os 4 pontos pedidos: preparação do código, deploy automatizado
(GitHub + Vercel), apontamento de domínio próprio, e os arquivos de
configuração já gerados no projeto.

## 1. Preparação do código para produção

### 1.1 Build

O projeto já builda limpo (validado nesta sessão):

```bash
npm install
npm run build      # tsc -b && vite build — o build FALHA se houver erro de TypeScript
npm run preview    # serve o build de /dist localmente em http://localhost:4173, para conferir antes do deploy
```

`tsc -b` roda antes do `vite build` de propósito: isso garante que nenhum erro
de tipo vá parar em produção silenciosamente.

### 1.2 Roteamento SPA (evitar 404 ao recarregar `/leads`, `/estudio` etc.)

Como o app usa `react-router-dom` com rotas do lado do cliente, o servidor
precisa devolver `index.html` para qualquer caminho — senão recarregar a
página em `/suprimentos`, por exemplo, dá 404. Já criei os dois arquivos:

- **`vercel.json`** (raiz do projeto) — rewrites de SPA + headers de segurança.
- **`public/_redirects`** (Netlify) — `/*  /index.html  200`. O Vite copia
  automaticamente tudo que está em `public/` para a raiz de `dist/` no build
  (já conferido: `dist/_redirects` existe após `npm run build`).

Você só precisa do arquivo correspondente à plataforma que escolher — os dois
convivem sem conflito no repositório.

### 1.3 Variáveis de ambiente de produção

Atualizei `.env.example` com todas as variáveis relevantes. Nunca commite um
`.env` ou `.env.production` com valores reais — configure-as direto no painel
da Vercel/Netlify:

| Variável | Onde configurar | Observação |
|---|---|---|
| `VITE_SUPABASE_URL` | Vercel/Netlify (Environment Variables) | Pública — vai para o bundle do navegador |
| `VITE_SUPABASE_ANON_KEY` | Vercel/Netlify (Environment Variables) | Pública por design — a segurança real é o RLS no Postgres, não o sigilo desta chave |
| `VITE_APP_BASE_URL` | Vercel/Netlify (Environment Variables) | URL final do site (ex: `https://app.seudominio.com.br`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Apenas** se você deployar `server/functions/webhooks/leadWebhook.ts` como função serverless | **Nunca** prefixar com `VITE_`, nunca expor no client — ignora RLS completamente |

Importante: variáveis `VITE_*` são embutidas no JavaScript no momento do
**build**, não em runtime. Se você trocar a URL do Supabase depois, precisa
rodar um novo build/deploy — não basta reiniciar o servidor.

## 2. Deploy automatizado (GitHub + Vercel)

### 2.1 Subir o repositório para o GitHub

Na pasta do projeto (no seu computador, não neste ambiente):

```bash
git init
git add .
git commit -m "GrowthHub: versão inicial pronta para deploy"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/growthhub.git
git push -u origin main
```

Confirme antes que `.env` está no `.gitignore` (já está, conferido) — nunca
suba a chave real do Supabase para um repositório público.

### 2.2 Conectar à Vercel

1. Acesse [vercel.com](https://vercel.com) → **Add New Project**.
2. Importe o repositório `growthhub` do GitHub (autorize o acesso se for a
   primeira vez).
3. A Vercel detecta automaticamente o framework Vite (o `vercel.json` já
   reforça isso com `"framework": "vite"`). Confirme:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Em **Environment Variables**, adicione `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_ANON_KEY` e `VITE_APP_BASE_URL` (valores de produção).
5. Clique em **Deploy**. Em 1–2 minutos você tem uma URL pública tipo
   `growthhub-xyz.vercel.app`, já com HTTPS/SSL automático (Let's Encrypt via
   Vercel, renovado sozinho).

### 2.3 CI/CD automático

Isso já vem de graça ao conectar via GitHub: todo `git push` para `main` dispara
um novo deploy de produção automaticamente, e todo push para qualquer outra
branch (ou Pull Request) gera um **deploy de preview** com uma URL própria —
ótimo para testar uma mudança antes de ir para o domínio real. Não precisa
configurar nenhum workflow de GitHub Actions à parte para isso.

Se preferir Netlify, o fluxo é equivalente: **Add new site → Import from
Git**, mesmo build command/output directory, variáveis de ambiente em **Site
settings → Environment variables**, e o `public/_redirects` cuida do
roteamento SPA automaticamente.

## 3. Apontamento de domínio próprio

Depois do deploy funcionando na URL temporária (`.vercel.app` ou
`.netlify.app`), configure o domínio:

### 3.1 Na Vercel: adicionar o domínio

Vá em **Project → Settings → Domains** e adicione `seudominio.com.br` e
`www.seudominio.com.br`. A Vercel mostra exatamente os registros DNS que você
precisa criar — confira sempre a tela dela, mas o padrão é:

### 3.2 Registros DNS a criar (no Registro.br, Hostinger, Cloudflare, etc.)

| Tipo | Host/Nome | Valor | Uso |
|---|---|---|---|
| `A` | `@` (raiz) | `76.76.21.21` | `seudominio.com.br` → aponta para a Vercel |
| `CNAME` | `www` | `cname.vercel-dns.com` | `www.seudominio.com.br` |
| `CNAME` | `app` | `cname.vercel-dns.com` | `app.seudominio.com.br` (se usar subdomínio para a área logada) |

Observações importantes:

- O IP `76.76.21.21` é o IP padrão atual da Vercel para registros `A` na raiz — **sempre confirme o valor exato na tela "Domains" do seu projeto**, porque a Vercel pode atualizar esse IP e ela mostra o valor correto e atual para a sua conta.
- Registro `A` só existe para o domínio raiz (`@`). Subdomínios (`www`, `app`) **sempre** usam `CNAME` apontando para `cname.vercel-dns.com`, nunca `A`.
- Se o seu domínio está no **Registro.br**, o painel de DNS fica em "Meus Domínios → DNS". Se você usa **Cloudflare** como DNS (mesmo com o domínio registrado em outro lugar), crie os mesmos registros lá — mas deixe o proxy (ícone da nuvem laranja) **desativado** ("DNS only") nesses registros, senão a Vercel não consegue emitir o certificado SSL corretamente.
- Propagação de DNS leva de alguns minutos a até 24–48h, mas normalmente fica pronto em menos de 1 hora.

### 3.3 Estrutura de domínio: uma raiz só ou subdomínio para o app?

Como o GrowthHub é uma SPA única (não tem um "site institucional" separado do
"app logado"), a forma mais simples é manter tudo sob a mesma raiz:

- `seudominio.com.br` → o próprio app (rotas `/`, `/leads`, `/estudio`,
  `/suprimentos`, `/recursos`, `/configuracoes` todas dentro do mesmo deploy).
- `www.seudominio.com.br` → redirect automático para a raiz (a Vercel já
  oferece essa opção com um clique em "Redirect to..." na tela de Domains).

Só vale separar em `app.seudominio.com.br` se no futuro você quiser um site de
marketing/institucional diferente na raiz (ex: uma landing page estática) e o
sistema logado isolado no subdomínio — nesse caso, o subdomínio `app` aponta
para este mesmo projeto Vercel, e a raiz aponta para outro projeto/hospedagem.

## 4. Checklist final antes de anunciar para clientes

- [ ] `npm run build` local sem erros (já validado nesta sessão).
- [ ] Variáveis de ambiente de produção configuradas na Vercel/Netlify (não só
      no `.env` local).
- [ ] Testar em produção: criar uma conta nova, confirmar e-mail (ou confirmar
      direto no Supabase se o hook de confirmação ainda não estiver ativo),
      logar, navegar por todas as rotas e testar o fluxo de checkout do
      Marketplace de Insumos.
- [ ] Conferir no Supabase (**Authentication → URL Configuration**) que a
      **Site URL** e as **Redirect URLs** apontam para o domínio de produção
      (`https://seudominio.com.br`), não mais para `localhost:5173` — senão o
      link de confirmação de e-mail leva o cliente para o endereço errado.
- [ ] SSL ativo (cadeado no navegador) — automático via Vercel/Netlify, não
      precisa comprar certificado.
