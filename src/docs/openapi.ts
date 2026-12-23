export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'E-Commerce Platform API',
    version: '1.0.0',
    description:
      'Plataforma completa de E-Commerce com autenticação JWT, controle de permissões (RBAC), cadastro de clientes e produtos, carrinho, processamento transacional de pedidos, controle de estoque auditado e gateway de pagamento simulado.',
  },
  servers: [{ url: '/api', description: 'API Base URL' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  tags: [
    { name: 'Auth', description: 'Autenticação JWT, refresh token e perfil da sessão' },
    { name: 'Customers', description: 'Cadastro de clientes, endereços e gestão administrativa' },
    { name: 'Products', description: 'Catálogo de categorias e produtos' },
    { name: 'Inventory', description: 'Controle de estoque, alertas e movimentações' },
    { name: 'Cart', description: 'Carrinho de compras do cliente' },
    { name: 'Orders', description: 'Checkout e ciclo de vida de pedidos' },
    { name: 'Payments', description: 'Gateway de pagamento simulado (Cartão, PIX, Boleto, Webhook e Estorno)' },
  ],
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Cadastrar novo cliente',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Maria Silva' },
                  email: { type: 'string', format: 'email', example: 'maria@example.com' },
                  password: { type: 'string', minLength: 8, example: 'SenhaForte123' },
                  cpfCnpj: { type: 'string', example: '12345678909' },
                  phone: { type: 'string', example: '11999998888' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Cliente criado com accessToken e refreshToken' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Autenticar usuário e obter tokens JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@ecommerce.local' },
                  password: { type: 'string', example: 'Admin@123456' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Login realizado com sucesso' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Renovar accessToken usando refreshToken (rotação)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Novo par de tokens emitido' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Encerrar sessão (revoga refreshToken)',
        responses: { 204: { description: 'Logout concluído' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Retornar dados e permissões do usuário autenticado',
        responses: { 200: { description: 'Usuário autenticado' } },
      },
    },
    '/customers/me': {
      get: {
        tags: ['Customers'],
        security: [{ bearerAuth: [] }],
        summary: 'Obter perfil completo e endereços do cliente logado',
        responses: { 200: { description: 'Perfil do cliente' } },
      },
      patch: {
        tags: ['Customers'],
        security: [{ bearerAuth: [] }],
        summary: 'Atualizar dados do próprio perfil',
        responses: { 200: { description: 'Perfil atualizado' } },
      },
    },
    '/customers/me/addresses': {
      get: {
        tags: ['Customers'],
        security: [{ bearerAuth: [] }],
        summary: 'Listar endereços do cliente',
        responses: { 200: { description: 'Lista de endereços' } },
      },
      post: {
        tags: ['Customers'],
        security: [{ bearerAuth: [] }],
        summary: 'Cadastrar novo endereço de entrega',
        responses: { 201: { description: 'Endereço criado' } },
      },
    },
    '/customers': {
      get: {
        tags: ['Customers'],
        security: [{ bearerAuth: [] }],
        summary: 'Listar clientes (STAFF / ADMIN)',
        responses: { 200: { description: 'Lista paginada de clientes' } },
      },
    },
    '/customers/{id}': {
      patch: {
        tags: ['Customers'],
        security: [{ bearerAuth: [] }],
        summary: 'Alterar role ou status ativo de um usuário (ADMIN)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Cliente atualizado' } },
      },
    },
    '/products/categories': {
      get: {
        tags: ['Products'],
        summary: 'Listar categorias',
        responses: { 200: { description: 'Lista de categorias' } },
      },
      post: {
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        summary: 'Criar categoria (STAFF / ADMIN)',
        responses: { 201: { description: 'Categoria criada' } },
      },
    },
    '/products': {
      get: {
        tags: ['Products'],
        summary: 'Listar produtos com filtros, busca e paginação',
        responses: { 200: { description: 'Lista paginada de produtos' } },
      },
      post: {
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        summary: 'Cadastrar produto com estoque inicial (STAFF / ADMIN)',
        responses: { 201: { description: 'Produto criado' } },
      },
    },
    '/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Obter detalhes de um produto',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Detalhes do produto' } },
      },
      patch: {
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        summary: 'Atualizar produto (STAFF / ADMIN)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Produto atualizado' } },
      },
      delete: {
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        summary: 'Excluir ou desativar produto (ADMIN)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 204: { description: 'Produto removido' } },
      },
    },
    '/inventory': {
      get: {
        tags: ['Inventory'],
        security: [{ bearerAuth: [] }],
        summary: 'Resumo de estoque e alertas de estoque baixo (STAFF / ADMIN)',
        responses: { 200: { description: 'Resumo do inventário' } },
      },
    },
    '/inventory/{productId}/movements': {
      get: {
        tags: ['Inventory'],
        security: [{ bearerAuth: [] }],
        summary: 'Histórico auditado de movimentações de estoque',
        parameters: [{ name: 'productId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Movimentações de estoque' } },
      },
    },
    '/inventory/{productId}/adjust': {
      post: {
        tags: ['Inventory'],
        security: [{ bearerAuth: [] }],
        summary: 'Registrar entrada, saída ou ajuste manual de estoque (STAFF / ADMIN)',
        parameters: [{ name: 'productId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Estoque atualizado' } },
      },
    },
    '/cart': {
      get: {
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Obter carrinho atual com totais e frete estimado',
        responses: { 200: { description: 'Carrinho atual' } },
      },
      delete: {
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Esvaziar carrinho',
        responses: { 200: { description: 'Carrinho vazio' } },
      },
    },
    '/cart/items': {
      post: {
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Adicionar item ao carrinho (valida estoque disponível)',
        responses: { 200: { description: 'Carrinho atualizado' } },
      },
    },
    '/cart/items/{itemId}': {
      patch: {
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Alterar quantidade de um item do carrinho',
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Carrinho atualizado' } },
      },
      delete: {
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Remover item do carrinho',
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Carrinho atualizado' } },
      },
    },
    '/orders': {
      post: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Criar pedido a partir do carrinho (reserva estoque atomicamente)',
        responses: { 201: { description: 'Pedido criado em PENDING_PAYMENT' } },
      },
      get: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Listar pedidos do cliente (ou todos para STAFF / ADMIN)',
        responses: { 200: { description: 'Lista de pedidos' } },
      },
    },
    '/orders/{id}': {
      get: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Obter detalhes do pedido',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Detalhes do pedido' } },
      },
    },
    '/orders/{id}/status': {
      patch: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Atualizar status logístico do pedido (STAFF / ADMIN)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Status atualizado' } },
      },
    },
    '/orders/{id}/cancel': {
      post: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancelar pedido e restituir estoque automaticamente',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Pedido cancelado/estornado' } },
      },
    },
    '/payments/checkout': {
      post: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Processar pagamento simulado (CREDIT_CARD, PIX ou BOLETO) com idempotência',
        responses: { 201: { description: 'Pagamento processado pelo gateway simulado' } },
      },
    },
    '/payments/webhook': {
      post: {
        tags: ['Payments'],
        summary: 'Receber notificação assíncrona do gateway (assinada via HMAC-SHA256)',
        parameters: [
          {
            name: 'x-webhook-signature',
            in: 'header',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: { 200: { description: 'Evento de webhook processado' } },
      },
    },
    '/payments/order/{orderId}': {
      get: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Listar tentativas de pagamento de um pedido',
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Pagamentos do pedido' } },
      },
    },
    '/payments/{id}/refund': {
      post: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Estornar pagamento aprovado e restituir estoque (ADMIN)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Pagamento estornado' } },
      },
    },
  },
};
