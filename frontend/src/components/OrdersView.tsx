import { useCallback, useEffect, useState } from 'react';
import { CreditCard, RefreshCw, XCircle } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  formatBRL,
  formatDateTime,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import { Order, OrderStatus } from '../types';

interface OrdersViewProps {
  onPayOrder: (order: Order) => void;
  refreshTrigger: number;
}

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'PAID':
    case 'DELIVERED':
      return 'badge badge-success';
    case 'PENDING_PAYMENT':
    case 'PROCESSING':
      return 'badge badge-warning';
    case 'SHIPPED':
      return 'badge badge-info';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'badge badge-danger';
  }
}

export function OrdersView({ onPayOrder, refreshTrigger }: OrdersViewProps) {
  const { notify } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listOrders({ limit: 30 });
      setOrders(res.items);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao carregar pedidos', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, refreshTrigger]);

  async function handleCancel(order: Order) {
    setBusyId(order.id);
    try {
      await api.cancelOrder(order.id, 'Cancelado pelo cliente no painel');
      notify(`Pedido ${order.orderNumber} cancelado e estoque restituído.`, 'info');
      await loadOrders();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao cancelar pedido', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2>Meus Pedidos</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Acompanhe pagamentos, status logístico e cancelamentos.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadOrders}>
          <RefreshCw size={15} /> Atualizar
        </button>
      </div>

      {loading ? (
        <div className="card empty-state">Carregando seus pedidos...</div>
      ) : orders.length === 0 ? (
        <div className="card empty-state">Você ainda não realizou nenhum pedido.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {orders.map((order) => {
            const canPay = order.status === 'PENDING_PAYMENT';
            const canCancel = order.status === 'PENDING_PAYMENT' || order.status === 'PAID';

            return (
              <article key={order.id} className="card">
                <div className="section-header" style={{ marginBottom: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <strong>{order.orderNumber}</strong>
                      <span className={getStatusBadgeClass(order.status)}>
                        {ORDER_STATUS_LABEL[order.status]}
                      </span>
                    </div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      Criado em {formatDateTime(order.createdAt)} · Entrega:{' '}
                      {order.shippingAddress.street}, {order.shippingAddress.number} —{' '}
                      {order.shippingAddress.city}/{order.shippingAddress.state}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <strong className="price">{formatBRL(order.totalCents)}</strong>
                    {canPay && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onPayOrder(order)}
                      >
                        <CreditCard size={15} /> Pagar
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === order.id}
                        onClick={() => handleCancel(order)}
                      >
                        <XCircle size={15} />
                        {busyId === order.id ? 'Cancelando...' : 'Cancelar'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Produto</th>
                        <th>SKU</th>
                        <th>Qtd.</th>
                        <th>Unitário</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr key={item.id}>
                          <td>{item.productName}</td>
                          <td>{item.productSku}</td>
                          <td>{item.quantity}</td>
                          <td>{formatBRL(item.unitPriceCents)}</td>
                          <td>{formatBRL(item.totalCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {order.payments.length > 0 && (
                  <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {order.payments.map((pay) => (
                      <span key={pay.id} className="badge badge-neutral">
                        {PAYMENT_METHOD_LABEL[pay.method]} · {PAYMENT_STATUS_LABEL[pay.status]} ·{' '}
                        {pay.transactionId}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
