import React, { useEffect, useState } from 'react';
import { MapPin, Plus, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatBRL } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { Address, Cart, Order } from '../types';

interface CheckoutModalProps {
  cart: Cart;
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
}

export function CheckoutModal({ cart, onClose, onOrderCreated }: CheckoutModalProps) {
  const { notify } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [useInlineAddress, setUseInlineAddress] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('SP');
  const [zipCode, setZipCode] = useState('');

  useEffect(() => {
    api
      .getProfile()
      .then((res) => {
        const list = res.customer.addresses;
        setAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) ?? list[0];
          setSelectedAddressId(def.id);
        } else {
          setUseInlineAddress(true);
        }
      })
      .catch(() => {
        setUseInlineAddress(true);
      });
  }, []);

  async function handleConfirmOrder(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = useInlineAddress
        ? {
            shippingAddress: {
              street,
              number,
              ...(complement.trim() ? { complement: complement.trim() } : {}),
              district,
              city,
              state: state.toUpperCase(),
              zipCode,
              country: 'BR',
            },
            ...(notes.trim() ? { notes: notes.trim() } : {}),
          }
        : {
            addressId: selectedAddressId,
            ...(notes.trim() ? { notes: notes.trim() } : {}),
          };

      const res = await api.createOrder(payload);
      notify(`Pedido ${res.order.orderNumber} criado e estoque reservado!`, 'success');
      onOrderCreated(res.order);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao criar pedido', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-label="Checkout">
      <div className="modal">
        <div className="modal-header">
          <h3>Finalizar Pedido</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <form className="form-grid" onSubmit={handleConfirmOrder}>
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={16} /> Endereço de Entrega
                </strong>
                {addresses.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setUseInlineAddress((v) => !v)}
                  >
                    <Plus size={14} />
                    {useInlineAddress ? 'Usar endereço salvo' : 'Novo endereço'}
                  </button>
                )}
              </div>

              {!useInlineAddress && addresses.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className="card"
                      style={{
                        padding: 12,
                        display: 'flex',
                        gap: 10,
                        cursor: 'pointer',
                        borderColor:
                          selectedAddressId === addr.id ? 'var(--primary)' : 'var(--border)',
                      }}
                    >
                      <input
                        type="radio"
                        name="addressId"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                      />
                      <div>
                        <strong>
                          {addr.label} {addr.isDefault ? '(Padrão)' : ''}
                        </strong>
                        <div className="muted">
                          {addr.street}, {addr.number}
                          {addr.complement ? ` - ${addr.complement}` : ''} · {addr.district},{' '}
                          {addr.city}/{addr.state} · CEP {addr.zipCode}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="form-grid">
                  <div className="form-row">
                    <div className="field" style={{ gridColumn: 'span 2' }}>
                      <label>Rua / Avenida</label>
                      <input
                        className="input"
                        required
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Número</label>
                      <input
                        className="input"
                        required
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label>Complemento</label>
                      <input
                        className="input"
                        value={complement}
                        onChange={(e) => setComplement(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Bairro</label>
                      <input
                        className="input"
                        required
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label>Cidade</label>
                      <input
                        className="input"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>UF</label>
                      <input
                        className="input"
                        required
                        maxLength={2}
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>CEP</label>
                      <input
                        className="input"
                        required
                        placeholder="01310-100"
                        value={zipCode}
                        onChange={(e) => setZipCode(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="field">
              <label>Observações do pedido (opcional)</label>
              <textarea
                className="textarea"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Entregar em horário comercial"
              />
            </div>

            <div
              className="card"
              style={{ padding: 14, background: 'var(--surface-muted)', boxShadow: 'none' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span className="muted">Itens ({cart.summary.totalItems})</span>
                <span>{formatBRL(cart.summary.subtotalCents)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="muted">Frete</span>
                <span>
                  {cart.summary.estimatedShippingCents === 0
                    ? 'Grátis'
                    : formatBRL(cart.summary.estimatedShippingCents)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 800,
                  fontSize: '1.08rem',
                }}
              >
                <span>Total do Pedido</span>
                <span>{formatBRL(cart.summary.estimatedTotalCents)}</span>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Criando pedido...' : 'Confirmar Pedido e Ir para Pagamento'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
