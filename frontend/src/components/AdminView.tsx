import React, { useCallback, useEffect, useState } from 'react';
import { Boxes, History, Plus, RefreshCw, RotateCcw, Users, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatBRL, formatDateTime, ORDER_STATUS_LABEL } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Category, InventoryItem, Order, Product, Role, StockMovement, User } from '../types';

interface AdminViewProps {
  onCatalogMutated: () => void;
}

type AdminTab = 'inventory' | 'products' | 'orders' | 'customers';

export function AdminView({ onCatalogMutated }: AdminViewProps) {
  const { isAdmin } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminTab>('inventory');
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [invStats, setInvStats] = useState({ totalProducts: 0, lowStockCount: 0, outOfStockCount: 0 });
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<User[]>([]);

  // New Product Form
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [sku, setSku] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [priceReais, setPriceReais] = useState('199.90');
  const [initialStock, setInitialStock] = useState(10);
  const [minStockAlert, setMinStockAlert] = useState(5);
  const [categoryId, setCategoryId] = useState('');

  // Adjust Stock Modal
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT'>('INBOUND');
  const [adjustQty, setAdjustQty] = useState(5);
  const [adjustReason, setAdjustReason] = useState('Reposição de estoque');

  // Movements Modal
  const [movementsProduct, setMovementsProduct] = useState<InventoryItem | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [invRes, prodRes, catRes, ordRes] = await Promise.all([
        api.getInventorySummary(lowStockOnly),
        api.listProducts({ includeInactive: true, limit: 100 }),
        api.listCategories(),
        api.listOrders({ limit: 50 }),
      ]);
      setInventory(invRes.items);
      setInvStats(invRes.summary);
      setProducts(prodRes.items);
      setCategories(catRes.items);
      setOrders(ordRes.items);

      if (isAdmin) {
        const custRes = await api.listAllCustomers();
        setCustomers(custRes.items);
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao carregar dados administrativos', 'error');
    }
  }, [lowStockOnly, isAdmin, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    try {
      const priceCents = Math.round(Number(priceReais.replace(',', '.')) * 100);
      await api.createProduct({
        sku: sku.trim().toUpperCase(),
        name: prodName.trim(),
        description: prodDesc.trim(),
        priceCents,
        stockQuantity: Number(initialStock),
        minStockAlert: Number(minStockAlert),
        categoryId: categoryId || null,
      });
      notify('Produto cadastrado na loja!', 'success');
      setShowNewProduct(false);
      setSku('');
      setProdName('');
      setProdDesc('');
      onCatalogMutated();
      await loadData();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao criar produto', 'error');
    }
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustItem) return;
    try {
      await api.adjustInventory(adjustItem.id, {
        type: adjustType,
        quantity: Number(adjustQty),
        reason: adjustReason,
      });
      notify(`Estoque de ${adjustItem.name} atualizado!`, 'success');
      setAdjustItem(null);
      onCatalogMutated();
      await loadData();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao ajustar estoque', 'error');
    }
  }

  async function openMovements(item: InventoryItem) {
    setMovementsProduct(item);
    try {
      const res = await api.getInventoryMovements(item.id);
      setMovements(res.items);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao buscar movimentações', 'error');
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2>Painel Operacional & Administrativo</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Controle de estoque auditado, catálogo, expedição de pedidos e permissões.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>
          <RefreshCw size={15} /> Atualizar Dados
        </button>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span>Produtos cadastrados</span>
          <strong>{invStats.totalProducts}</strong>
        </div>
        <div className="stat-card">
          <span>Alertas de estoque baixo</span>
          <strong style={{ color: 'var(--amber)' }}>{invStats.lowStockCount}</strong>
        </div>
        <div className="stat-card">
          <span>Produtos esgotados</span>
          <strong style={{ color: 'var(--rose)' }}>{invStats.outOfStockCount}</strong>
        </div>
        <div className="stat-card">
          <span>Pedidos recentes</span>
          <strong>{orders.length}</strong>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'inventory' ? 'active' : ''}`}
          onClick={() => setTab('inventory')}
        >
          <Boxes size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
          Estoque
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'products' ? 'active' : ''}`}
          onClick={() => setTab('products')}
        >
          Produtos
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'orders' ? 'active' : ''}`}
          onClick={() => setTab('orders')}
        >
          Pedidos
        </button>
        {isAdmin && (
          <button
            type="button"
            className={`tab-btn ${tab === 'customers' ? 'active' : ''}`}
            onClick={() => setTab('customers')}
          >
            <Users size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            Clientes & Permissões
          </button>
        )}
      </div>

      {tab === 'inventory' && (
        <div className="card">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <h3>Posição de Estoque</h3>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
              />
              Mostrar apenas estoque baixo
            </label>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Produto</th>
                  <th>Disponível</th>
                  <th>Reservado</th>
                  <th>Mínimo</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((item) => (
                  <tr key={item.id}>
                    <td>{item.sku}</td>
                    <td>{item.name}</td>
                    <td><strong>{item.stockQuantity}</strong></td>
                    <td>{item.reservedQuantity}</td>
                    <td>{item.minStockAlert}</td>
                    <td>
                      {item.stockQuantity === 0 ? (
                        <span className="badge badge-danger">Esgotado</span>
                      ) : item.isLowStock ? (
                        <span className="badge badge-warning">Estoque baixo</span>
                      ) : (
                        <span className="badge badge-success">Normal</span>
                      )}
                    </td>
                    <td style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setAdjustItem(item);
                          setAdjustType('INBOUND');
                          setAdjustQty(5);
                        }}
                      >
                        Ajustar
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openMovements(item)}
                      >
                        <History size={14} /> Histórico
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="card">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h3>Catálogo de Produtos</h3>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowNewProduct((v) => !v)}
            >
              <Plus size={15} /> Novo Produto
            </button>
          </div>

          {showNewProduct && (
            <form
              className="form-grid"
              style={{
                padding: 16,
                marginBottom: 18,
                borderRadius: 12,
                background: 'var(--surface-muted)',
              }}
              onSubmit={handleCreateProduct}
            >
              <div className="form-row">
                <div className="field">
                  <label>SKU</label>
                  <input
                    className="input"
                    required
                    placeholder="TECH-CAM-020"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Nome do Produto</label>
                  <input
                    className="input"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Categoria</label>
                  <select
                    className="select"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Descrição</label>
                <input
                  className="input"
                  required
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                />
              </div>
              <div className="form-row">
                <div className="field">
                  <label>Preço (R$)</label>
                  <input
                    className="input"
                    required
                    value={priceReais}
                    onChange={(e) => setPriceReais(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Estoque Inicial</label>
                  <input
                    type="number"
                    className="input"
                    min={0}
                    required
                    value={initialStock}
                    onChange={(e) => setInitialStock(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label>Alerta Mínimo</label>
                  <input
                    type="number"
                    className="input"
                    min={0}
                    required
                    value={minStockAlert}
                    onChange={(e) => setMinStockAlert(Number(e.target.value))}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                Cadastrar Produto
              </button>
            </form>
          )}

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Nome</th>
                  <th>Categoria</th>
                  <th>Preço</th>
                  <th>Estoque</th>
                  <th>Ativo</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.sku}</td>
                    <td>{p.name}</td>
                    <td>{p.category?.name ?? '—'}</td>
                    <td>{formatBRL(p.priceCents)}</td>
                    <td>{p.stockQuantity}</td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${p.isActive ? 'btn-secondary' : 'btn-danger'}`}
                        onClick={async () => {
                          await api.updateProduct(p.id, { isActive: !p.isActive });
                          notify('Status do produto atualizado', 'success');
                          onCatalogMutated();
                          loadData();
                        }}
                      >
                        {p.isActive ? 'Ativo' : 'Inativo'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Gestão de Pedidos</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const approvedPayment = order.payments.find((p) => p.status === 'APPROVED');
                  return (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.orderNumber}</strong>
                        <div className="muted">{formatDateTime(order.createdAt)}</div>
                      </td>
                      <td>{order.user?.name ?? order.userId}</td>
                      <td>{formatBRL(order.totalCents)}</td>
                      <td>
                        <span className="badge badge-info">
                          {ORDER_STATUS_LABEL[order.status]}
                        </span>
                      </td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {order.status === 'PAID' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await api.updateOrderStatus(order.id, 'PROCESSING');
                              notify('Pedido em preparação', 'success');
                              loadData();
                            }}
                          >
                            Preparar
                          </button>
                        )}
                        {order.status === 'PROCESSING' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await api.updateOrderStatus(order.id, 'SHIPPED');
                              notify('Pedido marcado como enviado', 'success');
                              loadData();
                            }}
                          >
                            Enviar
                          </button>
                        )}
                        {order.status === 'SHIPPED' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await api.updateOrderStatus(order.id, 'DELIVERED');
                              notify('Pedido entregue!', 'success');
                              loadData();
                            }}
                          >
                            Entregar
                          </button>
                        )}
                        {isAdmin && approvedPayment && order.status !== 'SHIPPED' && order.status !== 'DELIVERED' && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={async () => {
                              await api.refundPayment(approvedPayment.id, 'Estorno pelo painel admin');
                              notify('Pagamento estornado e estoque devolvido', 'info');
                              onCatalogMutated();
                              loadData();
                            }}
                          >
                            <RotateCcw size={13} /> Estornar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'customers' && isAdmin && (
        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Clientes e Permissões</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.email}</td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto' }}
                        value={c.role}
                        onChange={async (e) => {
                          try {
                            await api.adminUpdateCustomer(c.id, { role: e.target.value as Role });
                            notify('Permissão atualizada!', 'success');
                            loadData();
                          } catch (err) {
                            notify(err instanceof ApiError ? err.message : 'Erro ao alterar perfil', 'error');
                          }
                        }}
                      >
                        <option value="CUSTOMER">CUSTOMER</option>
                        <option value="STAFF">STAFF</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${c.isActive ? 'btn-secondary' : 'btn-danger'}`}
                        onClick={async () => {
                          try {
                            await api.adminUpdateCustomer(c.id, { isActive: !c.isActive });
                            notify('Status do cliente atualizado!', 'success');
                            loadData();
                          } catch (err) {
                            notify(err instanceof ApiError ? err.message : 'Erro ao atualizar status', 'error');
                          }
                        }}
                      >
                        {c.isActive ? 'Ativo' : 'Desativado'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {adjustItem && (
        <div className="backdrop" role="dialog" aria-modal="true" aria-label="Ajustar Estoque">
          <div className="modal">
            <div className="modal-header">
              <h3>Ajustar Estoque · {adjustItem.name}</h3>
              <button type="button" className="icon-btn" onClick={() => setAdjustItem(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form className="form-grid" onSubmit={handleAdjustStock}>
                <div className="field">
                  <label>Tipo de Movimentação</label>
                  <select
                    className="select"
                    value={adjustType}
                    onChange={(e) =>
                      setAdjustType(e.target.value as 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT')
                    }
                  >
                    <option value="INBOUND">Entrada (INBOUND)</option>
                    <option value="OUTBOUND">Saída (OUTBOUND)</option>
                    <option value="ADJUSTMENT">Ajuste Direto (+/-)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Quantidade</label>
                  <input
                    type="number"
                    className="input"
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label>Motivo</label>
                  <input
                    className="input"
                    required
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  Confirmar Ajuste
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {movementsProduct && (
        <div className="backdrop" role="dialog" aria-modal="true" aria-label="Histórico de Estoque">
          <div className="modal modal-wide">
            <div className="modal-header">
              <h3>Movimentações · {movementsProduct.name}</h3>
              <button type="button" className="icon-btn" onClick={() => setMovementsProduct(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>Qtd.</th>
                      <th>Saldo</th>
                      <th>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td>{formatDateTime(m.createdAt)}</td>
                        <td><span className="badge badge-neutral">{m.type}</span></td>
                        <td>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                        <td>
                          {m.previousStock} → <strong>{m.newStock}</strong>
                        </td>
                        <td>{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
