# PYSK · Maison Pysklevitz — Aplicativo de Gestão

Aplicativo web responsivo (computador e celular) para vendas, pedidos, clientes, estoque, produção, simulação de preços, financeiro e relatórios da perfumaria. **Não depende de Power Apps nem de e-mail corporativo Microsoft.**

| Camada | Tecnologia | Custo |
|---|---|---|
| Front-end | React 18 + Vite (SPA responsiva) | — |
| Banco de dados | PostgreSQL no **Supabase** | Plano gratuito atende o volume atual |
| Autenticação | Supabase Auth (e-mail e senha, qualquer provedor) | Incluso |
| Hospedagem | **Vercel** ou **Netlify** (estático) | Plano gratuito |
| Exportação | Excel (SheetJS) e PDF (jsPDF) no navegador | — |

Documentação completa em [`docs/`](docs/):

- [Manual do aplicativo](docs/manual_aplicativo.md)
- [Manual da planilha Excel](docs/manual_excel.md)
- [Dicionário de dados](docs/dicionario_dados.md)
- [Memória de cálculo dos indicadores](docs/memoria_calculo.md)
- [Regras de negócio](docs/regras_negocio.md)
- [Pendências identificadas nos documentos](docs/pendencias.md)

---

## 1. Testar agora, sem instalar nada no servidor (modo local)

Requisito: [Node.js 18+](https://nodejs.org).

```bash
npm install
npm run dev        # abre em http://localhost:5173
```

Sem o arquivo `.env`, o app roda em **modo local**: os dados (NFs 39005/43082, Manual de Ouro e vendas da planilha V4) ficam só neste navegador. Isso serve para conhecer o app. Para uso real, configure o Supabase.

## 2. Criar o banco (Supabase), cerca de 10 minutos

1. Crie uma conta em <https://supabase.com> com qualquer e-mail e clique em **New project**. Região sugerida: *South America (São Paulo)*.
2. No menu, abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Abra outra query, cole `supabase/seed.sql` e clique em **Run**. Isso carrega os dados iniciais, os mesmos da planilha.
4. Em **Project Settings → API**, copie a *Project URL* e a chave *anon public*.
5. Na pasta do app, copie `.env.example` para `.env` e preencha:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
6. Rode `npm run dev`. A tela de login aparece. Clique em **Criar conta**: **o primeiro usuário vira administrador**.
7. Opcional: em **Authentication → Providers → Email**, desative *Confirm email* para não precisar confirmar por e-mail.

### Usuários e permissões

| Papel | Pode |
|---|---|
| `admin` | Tudo, inclusive excluir registros |
| `operador` (padrão para novos usuários) | Consultar, lançar e editar. Não exclui |
| `leitura` | Só consultar |

Para trocar o papel de alguém: Supabase → **Table editor → perfis** → coluna `papel`.

## 3. Publicar na internet (Vercel), cerca de 5 minutos

1. Suba esta pasta para um repositório no GitHub (pode ser privado).
2. Em <https://vercel.com>, clique em **Add New → Project** e importe o repositório. O framework é detectado como *Vite*.
3. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Clique em **Deploy**. Você recebe um endereço `https://pysk-xxxx.vercel.app`.
5. No celular, abra o endereço e use **Adicionar à tela inicial**. O app abre como aplicativo.

No Netlify o processo é igual: comando de build `npm run build`, pasta de publicação `dist`.

## 4. Backup

- **Supabase**: a disponibilidade de backups automáticos depende do plano. Confira em **Database → Backups** no painel. Independentemente disso, use **Relatórios → Baixar backup (JSON)** toda semana.
- **Exportar Excel**: em Relatórios, gera todas as bases calculadas.

## 5. Fonte oficial dos dados, para evitar conflitos

| Fase | Fonte oficial | Planilha |
|---|---|---|
| Antes de publicar o app | Planilha Excel | Lançamentos feitos nela |
| **Depois de publicar o app** | **Banco Supabase** | Só consulta/análise: atualize com *Relatórios → Exportar Excel*. Não lance nas duas ao mesmo tempo |

A regra é uma só: **lança-se em um lugar só**. Ao migrar, confira que os saldos do app batem com a aba `15_AUDITORIA` e passe a lançar apenas no app.

## 6. Garantia de mesma lógica de cálculo

`src/lib/calc.js` replica as fórmulas da planilha, e cada função indica a aba e a coluna equivalentes. O teste de paridade compara o app com os valores recalculados do Excel:

```bash
npm test     # 14 verificações: investimento, estoque, CPV, custo do lote, margem da calculadora etc.
```

## 7. Estrutura

```
supabase/schema.sql   tabelas, views, travas de integridade e segurança (RLS)
supabase/seed.sql     dados iniciais (NFs, Manual, V4)
src/lib/calc.js       motor de cálculo (espelho do Excel)
src/lib/db.js         acesso a dados (Supabase ou modo local)
src/pages/*           telas: Dashboard, Vendas, Clientes, Produtos, Estoque, Produção,
                      Simulador, Compras e financeiro, Relatórios, Configurações
scripts/              teste de paridade com a planilha
```
