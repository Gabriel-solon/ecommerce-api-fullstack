import { ArrowRight, ShoppingCart, Trash2, X } from 'lucide-react';
import { formatBRL } from '../lib/format';
import { Cart } from '../types';

interface CartDrawerProps {
  open: boolean;
  cart: Cart | null;
  loading: boolean;
  onClose: () => void;
  onUpdateQty: (itemId: string, quantity: number) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onClearCart: () => Promise<void>;
  onProceedCheckout: () => void;
}

export function CartDrawer({
  open,
  cart,
  loading,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onProceedCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const items = cart?.items ?? [];
  const summary = cart?.summary;
  const threshold = summary?.freeShippingThresholdCents ?? 25000;
  const subtotal = summary?.subtotalCents ?? 0;
  const missingForFreeShipping = Math.max(0, threshold - subtotal);
  const progress = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Carrinho">
      <div className="drawer">
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingCart size={20} />
            <h3>Seu Carrinho ({summary?.totalItems ?? 0})</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar carrinho">
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {missingForFreeShipping === 0
                  ? 'Você ganhou Frete Grátis neste pedido!'
                  : `Faltam ${formatBRL(missingForFreeShipping)} para Frete Grátis`}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {items.length === 0 ? (
            <div className="empty-state">
              <p>Seu carrinho está vazio.</p>
              <p className="muted">Adicione produtos da loja para iniciar uma compra.</p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="cart-item">
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '0.94rem' }}>{item.product.name}</strong>
                  <div className="muted">
                    {item.product.sku} · {formatBRL(item.unitPriceCents)} un.
                  </div>
                  {!item.available && (
                    <span className="badge badge-danger" style={{ marginTop: 4 }}>
                      Estoque insuficiente ({item.product.stockQuantity} disp.)
                    </span>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                    <div className="qty-control">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                      >
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        disabled={loading || item.quantity >= item.product.stockQuantity}
                        onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={loading}
                      title="Remover item"
                      onClick={() => onRemoveItem(item.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontWeight: 700 }}>
                  {formatBRL(item.lineTotalCents)}
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && summary && (
          <div className="drawer-footer">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span className="muted">Subtotal</span>
                <span>{formatBRL(summary.subtotalCents)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span className="muted">Frete estimado</span>
                <span>
                  {summary.estimatedShippingCents === 0
                    ? 'Grátis'
                    : formatBRL(summary.estimatedShippingCents)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '1.08rem',
                  fontWeight: 800,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <span>Total</span>
                <span>{formatBRL(summary.estimatedTotalCents)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loading}
                onClick={onClearCart}
              >
                Limpar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={loading || summary.hasUnavailableItems}
                onClick={onProceedCheckout}
              >
                Finalizar Compra
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
