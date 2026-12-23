# E-Commerce API — Plataforma de Vendas

API REST completa para E-Commerce construída com **Node.js**, **TypeScript**, **Express**, **Prisma (SQLite)**, **Zod**, **JWT** e **Swagger/OpenAPI**.

## Funcionalidades

- **Autenticação JWT & Permissões (RBAC)**:
  - Cadastro de clientes (`CUSTOMER`), login, rotação de `refreshToken`, alteração de senha e logout.
  - Controle granular de permissões por perfil (`CUSTOMER`, `STAFF`, `ADMIN`).
- **Cadastro de Clientes e Endereços**:
  - Gestão de perfil próprio (`CPF/CNPJ`, telefone) e múltiplos endereços de entrega.
  - Listagem e administração de contas para equipe (`STAFF` / `ADMIN`).
- **Catálogo de Produtos e Categorias**:
  - CRUD completo com busca, filtros por categoria/preço/disponibilidade, ordenação e paginação.
  - Preservação de histórico (soft delete automático quando o produto já possui pedidos).
- **Controle de Estoque Auditado**:
  - Estoque disponível (`stockQuantity`), estoque reservado (`reservedQuantity`) e alerta de estoque mínimo (`minStockAlert`).
  - Reserva atômica transacional no checkout (evita overselling em concorrência) e restituição automática em cancelamentos/estornos.
  - Histórico completo de movimentações (`INBOUND`, `OUTBOUND`, `RESERVATION`, `RELEASE`, `ADJUSTMENT`).
- **Carrinho e Processamento de Pedidos**:
  - Cálculo automático de subtotais, frete grátis configurável e snapshots de preço/endereço no pedido.
  - Máquina de estados (`PENDING_PAYMENT` -> `PAID` -> `PROCESSING` -> `SHIPPED` -> `DELIVERED`, além de `CANCELLED` e `REFUNDED`).
- **Gateway de Pagamento Simulado**:
  - Suporte a `CREDIT_CARD`, `PIX` (código EMV simulado) e `BOLETO` (linha digitável simulada).
  - Suporte a `idempotencyKey` para evitar cobranças duplicadas.
  - Simulação automática por cartão (final `0000` recusa, final `9999` fica pendente, demais aprovam) ou via `simulateOutcome`.
  - Webhook assíncrono (`/api/payments/webhook`) protegido por assinatura **HMAC-SHA256** (`x-webhook-signature`) e estorno administrativo.

## Como executar localmente

```bash
# 1. Instalar dependências
npm install

# 2. Gerar cliente Prisma e criar banco SQLite
npx prisma generate
npx prisma db push

# 3. Popular banco com usuários, categorias e produtos iniciais
npm run db:seed

# 4. Iniciar servidor em desenvolvimento
npm run dev
```

Documentação interativa Swagger disponível em: `http://localhost:3000/api/docs`

### Contas criadas pelo Seed

| Perfil | E-mail | Senha |
| --- | --- | --- |
| `ADMIN` | `admin@ecommerce.local` | `Admin@123456` |
| `STAFF` | `staff@ecommerce.local` | `Staff@123456` |
| `CUSTOMER` | `cliente@ecommerce.local` | `Customer@123` |

## Scripts disponíveis

- `npm run dev`: inicia em modo desenvolvimento com reload (`tsx watch`).
- `npm run build`: compila TypeScript para `dist/`.
- `npm start`: executa build de produção (`node dist/server.js`).
- `npm run db:seed`: popula dados de exemplo no banco SQLite.
- `npm test`: executa a suíte de testes automatizados (`vitest`).

## Front-end (React + TypeScript + Vite)

O front-end completo está em `frontend/` e se conecta à API via proxy (`/api` → `http://localhost:3000`):

```bash
cd frontend
npm install
npm run dev
```

Acesse em: `http://localhost:5173`
