import React, { useState } from 'react';
import { CheckCircle2, Copy, CreditCard, FileText, QrCode, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatBRL, PAYMENT_STATUS_LABEL } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { Order, Payment, PaymentMethod } from '../types';

interface PaymentModalProps {
  order: Order;
  onClose: () => void;
  onPaymentCompleted: () => void;
}

export function PaymentModal({ order, onClose, onPaymentCompleted }: PaymentModalProps) {
  const { notify } = useToast();

  const [method, setMethod] = useState<PaymentMethod>('CREDIT_CARD');
  const [holderName, setHolderName] = useState('Cliente Exemplo');
  const [cardNumber, setCardNumber] = useState('4111111111114242');
  const [expMonth, setExpMonth] = useState(12);
  const [expYear, setExpYear] = useState(2029);
  const [cvv, setCvv] = useState('123');
  const [simulateOutcome, setSimulateOutcome] = useState<'' | 'APPROVED' | 'DECLINED' | 'PENDING'>(
    '',
  );

  const [loading, setLoading] = useState(false);
  const [paymentResult, setPaymentResult] = useState<Payment | null>(null);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.checkoutPayment({
        orderId: order.id,
        method,
        ...(simulateOutcome ? { simulateOutcome } : {}),
        ...(method === 'CREDIT_CARD'
          ? {
              card: {
                holderName,
                number: cardNumber,
                expMonth: Number(expMonth),
                expYear: Number(expYear),
                cvv,
              },
            }
          : {}),
      });
      setPaymentResult(res.payment);

      if (res.payment.status === 'APPROVED') {
        notify('Pagamento aprovado com sucesso!', 'success');
      } else if (res.payment.status === 'DECLINED') {
        notify(res.payment.failureReason ?? 'Pagamento recusado', 'error');
      } else {
        notify('Pagamento gerado e aguardando confirmação.', 'info');
      }
      onPaymentCompleted();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao processar pagamento', 'error');
    } finally {
      setLoading(false);
    }
  }

  function copyText(text: string) {
    navigator.clipboard?.writeText(text);
    notify('Código copiado para a área de transferência', 'info');
  }

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-label="Pagamento Simulado">
      <div className="modal">
        <div className="modal-header">
          <div>
            <h3>Pagamento do Pedido {order.orderNumber}</h3>
            <span className="muted">Total a pagar: {formatBRL(order.totalCents)}</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {paymentResult && paymentResult.status !== 'DECLINED' ? (
            <div className="form-grid">
              <div
                className="card"
                style={{
                  background:
                    paymentResult.status === 'APPROVED'
                      ? 'var(--emerald-soft)'
                      : 'var(--primary-soft)',
                  borderColor: 'transparent',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CheckCircle2 size={22} />
                  <div>
                    <strong>Status: {PAYMENT_STATUS_LABEL[paymentResult.status]}</strong>
                    <div className="muted">Transação: {paymentResult.transactionId}</div>
                  </div>
                </div>
              </div>

              {paymentResult.pixCode && (
                <div className="field">
                  <label>Código PIX Copia-e-Cola (Simulado)</label>
                  <div className="code-box">{paymentResult.pixCode}</div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copyText(paymentResult.pixCode!)}
                  >
                    <Copy size={14} /> Copiar código PIX
                  </button>
                </div>
              )}

              {paymentResult.boletoCode && (
                <div className="field">
                  <label>Linha Digitável do Boleto (Simulado)</label>
                  <div className="code-box">{paymentResult.boletoCode}</div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copyText(paymentResult.boletoCode!)}
                  >
                    <Copy size={14} /> Copiar linha digitável
                  </button>
                </div>
              )}

              <button type="button" className="btn btn-primary" onClick={onClose}>
                Concluir
              </button>
            </div>
          ) : (
            <form className="form-grid" onSubmit={handlePay}>
              {paymentResult?.status === 'DECLINED' && (
                <div className="badge badge-danger" style={{ padding: '10px 12px', borderRadius: 10 }}>
                  {paymentResult.failureReason ?? 'Pagamento recusado. Tente outro meio.'}
                </div>
              )}

              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${method === 'CREDIT_CARD' ? 'active' : ''}`}
                  onClick={() => setMethod('CREDIT_CARD')}
                >
                  <CreditCard size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
                  Cartão
                </button>
                <button
                  type="button"
                  className={`tab-btn ${method === 'PIX' ? 'active' : ''}`}
                  onClick={() => setMethod('PIX')}
                >
                  <QrCode size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
                  PIX
                </button>
                <button
                  type="button"
                  className={`tab-btn ${method === 'BOLETO' ? 'active' : ''}`}
                  onClick={() => setMethod('BOLETO')}
                >
                  <FileText size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
                  Boleto
                </button>
              </div>

              {method === 'CREDIT_CARD' && (
                <div className="form-grid">
                  <div className="muted">
                    Dica de simulação: final <strong>4242</strong> aprova, final{' '}
                    <strong>0000</strong> recusa, final <strong>9999</strong> fica pendente.
                  </div>
                  <div className="field">
                    <label>Nome impresso no cartão</label>
                    <input
                      className="input"
                      required
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Número do cartão</label>
                    <input
                      className="input"
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                    />
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label>Mês</label>
                      <input
                        type="number"
                        className="input"
                        min={1}
                        max={12}
                        required
                        value={expMonth}
                        onChange={(e) => setExpMonth(Number(e.target.value))}
                      />
                    </div>
                    <div className="field">
                      <label>Ano</label>
                      <input
                        type="number"
                        className="input"
                        min={2025}
                        max={2045}
                        required
                        value={expYear}
                        onChange={(e) => setExpYear(Number(e.target.value))}
                      />
                    </div>
                    <div className="field">
                      <label>CVV</label>
                      <input
                        className="input"
                        required
                        maxLength={4}
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {(method === 'PIX' || method === 'BOLETO') && (
                <div className="card" style={{ padding: 14, background: 'var(--surface-muted)' }}>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>
                    {method === 'PIX'
                      ? 'Um código PIX Copia-e-Cola será gerado imediatamente. Por padrão inicia como PENDING até confirmação do webhook, ou você pode simular a aprovação direta abaixo.'
                      : 'Uma linha digitável de Boleto será gerada. Você pode simular a compensação imediata selecionando APPROVED abaixo.'}
                  </p>
                </div>
              )}

              <div className="field">
                <label>Resultado Simulado (opcional)</label>
                <select
                  className="select"
                  value={simulateOutcome}
                  onChange={(e) =>
                    setSimulateOutcome(e.target.value as '' | 'APPROVED' | 'DECLINED' | 'PENDING')
                  }
                >
                  <option value="">Automático (regra padrão do gateway)</option>
                  <option value="APPROVED">Forçar APPROVED (Aprovar na hora)</option>
                  <option value="PENDING">Forçar PENDING (Aguardando confirmação)</option>
                  <option value="DECLINED">Forçar DECLINED (Recusar)</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Processando pagamento...' : `Pagar ${formatBRL(order.totalCents)}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
