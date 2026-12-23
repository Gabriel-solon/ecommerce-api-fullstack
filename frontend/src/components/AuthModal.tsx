import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';

interface AuthModalProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const { login, register } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        notify(`Bem-vindo(a), ${user.name}!`, 'success');
      } else {
        const user = await register({
          name,
          email,
          password,
          ...(cpfCnpj.trim() ? { cpfCnpj: cpfCnpj.trim() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        });
        notify(`Conta criada com sucesso! Olá, ${user.name}.`, 'success');
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erro ao autenticar';
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(demoEmail: string, demoPass: string) {
    setLoading(true);
    try {
      const user = await login(demoEmail, demoPass);
      notify(`Conectado como ${user.name} (${user.role})`, 'success');
      onSuccess?.();
      onClose();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erro no login rápido';
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-label="Autenticação">
      <div className="modal">
        <div className="modal-header">
          <h3>{mode === 'login' ? 'Entrar na NovaStore' : 'Criar conta de cliente'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => setMode('login')}
            >
              Já tenho conta
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => setMode('register')}
            >
              Cadastrar-se
            </button>
          </div>

          <form className="form-grid" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Nome completo</label>
                <input
                  id="auth-name"
                  className="input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Maria Oliveira"
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">E-mail</label>
              <input
                id="auth-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Senha</label>
              <input
                id="auth-password"
                type="password"
                className="input"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Mínimo 8 caracteres' : 'Sua senha'}
              />
            </div>

            {mode === 'register' && (
              <div className="form-row">
                <div className="field">
                  <label htmlFor="auth-cpf">CPF/CNPJ (opcional)</label>
                  <input
                    id="auth-cpf"
                    className="input"
                    value={cpfCnpj}
                    onChange={(e) => setCpfCnpj(e.target.value)}
                    placeholder="Somente dígitos"
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-phone">Telefone (opcional)</label>
                  <input
                    id="auth-phone"
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="11999998888"
                  />
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Processando...' : mode === 'login' ? 'Entrar' : 'Criar Conta'}
            </button>
          </form>

          <hr className="divider" />
          <div>
            <p className="muted" style={{ marginTop: 0, marginBottom: 8 }}>
              Acesso rápido com contas de demonstração:
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={loading}
                onClick={() => quickLogin('cliente@ecommerce.local', 'Customer@123')}
              >
                Cliente
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={loading}
                onClick={() => quickLogin('staff@ecommerce.local', 'Staff@123456')}
              >
                Staff (Estoque)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={loading}
                onClick={() => quickLogin('admin@ecommerce.local', 'Admin@123456')}
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
