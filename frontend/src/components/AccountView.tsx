import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, Star, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CustomerProfile } from '../types';

export function AccountView() {
  const { notify } = useToast();
  const { logout } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [showAddrForm, setShowAddrForm] = useState(false);
  const [label, setLabel] = useState('Casa');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('SP');
  const [zipCode, setZipCode] = useState('');
  const [isDefault, setIsDefault] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getProfile();
      setProfile(res.customer);
      setName(res.customer.name);
      setCpfCnpj(res.customer.cpfCnpj ?? '');
      setPhone(res.customer.phone ?? '');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao carregar perfil', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile({
        name,
        cpfCnpj: cpfCnpj.trim() || null,
        phone: phone.trim() || null,
      });
      notify('Perfil atualizado com sucesso!', 'success');
      await loadProfile();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao salvar perfil', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createAddress({
        label,
        street,
        number,
        complement: complement.trim() || undefined,
        district,
        city,
        state: state.toUpperCase(),
        zipCode,
        country: 'BR',
        isDefault,
      });
      notify('Endereço cadastrado!', 'success');
      setShowAddrForm(false);
      setStreet('');
      setNumber('');
      setComplement('');
      setDistrict('');
      setCity('');
      setZipCode('');
      await loadProfile();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao adicionar endereço', 'error');
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      notify(res.message, 'info');
      await logout();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao alterar senha', 'error');
    }
  }

  if (loading) {
    return <div className="card empty-state">Carregando dados da conta...</div>;
  }

  return (
    <div className="grid-2">
      <div className="card">
        <h3 style={{ marginBottom: 14 }}>Dados Pessoais</h3>
        <form className="form-grid" onSubmit={handleSaveProfile}>
          <div className="field">
            <label>Nome completo</label>
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label>E-mail</label>
            <input className="input" disabled value={profile?.email ?? ''} />
          </div>
          <div className="form-row">
            <div className="field">
              <label>CPF / CNPJ</label>
              <input
                className="input"
                value={cpfCnpj}
                onChange={(e) => setCpfCnpj(e.target.value)}
                placeholder="Somente números"
              />
            </div>
            <div className="field">
              <label>Telefone</label>
              <input
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="11999998888"
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={savingProfile}>
            {savingProfile ? 'Salvando...' : 'Salvar Dados'}
          </button>
        </form>

        <hr className="divider" />
        <h4 style={{ marginBottom: 12 }}>Alterar Senha</h4>
        <form className="form-grid" onSubmit={handleChangePassword}>
          <div className="field">
            <label>Senha atual</label>
            <input
              type="password"
              className="input"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Nova senha</label>
            <input
              type="password"
              className="input"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary">
            Atualizar Senha
          </button>
        </form>
      </div>

      <div className="card">
        <div className="section-header" style={{ marginBottom: 14 }}>
          <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={18} /> Endereços de Entrega
          </h3>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddrForm((v) => !v)}
          >
            <Plus size={14} /> Novo Endereço
          </button>
        </div>

        {showAddrForm && (
          <form className="form-grid" style={{ marginBottom: 18 }} onSubmit={handleAddAddress}>
            <div className="form-row">
              <div className="field">
                <label>Identificação</label>
                <input className="input" required value={label} onChange={(e) => setLabel(e.target.value)} />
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
            <div className="form-row">
              <div className="field">
                <label>Rua</label>
                <input className="input" required value={street} onChange={(e) => setStreet(e.target.value)} />
              </div>
              <div className="field">
                <label>Número</label>
                <input className="input" required value={number} onChange={(e) => setNumber(e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Complemento</label>
                <input className="input" value={complement} onChange={(e) => setComplement(e.target.value)} />
              </div>
              <div className="field">
                <label>Bairro</label>
                <input className="input" required value={district} onChange={(e) => setDistrict(e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Cidade</label>
                <input className="input" required value={city} onChange={(e) => setCity(e.target.value)} />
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
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
              />
              Definir como endereço padrão
            </label>
            <button type="submit" className="btn btn-primary btn-sm">
              Salvar Endereço
            </button>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {profile?.addresses.length === 0 ? (
            <p className="muted">Nenhum endereço cadastrado.</p>
          ) : (
            profile?.addresses.map((addr) => (
              <div key={addr.id} className="cart-item">
                <div>
                  <strong>
                    {addr.label}{' '}
                    {addr.isDefault && <span className="badge badge-info">Padrão</span>}
                  </strong>
                  <div className="muted" style={{ marginTop: 4 }}>
                    {addr.street}, {addr.number}
                    {addr.complement ? ` (${addr.complement})` : ''}
                  </div>
                  <div className="muted">
                    {addr.district} · {addr.city}/{addr.state} · {addr.zipCode}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {!addr.isDefault && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      title="Tornar padrão"
                      onClick={async () => {
                        await api.updateAddress(addr.id, { isDefault: true });
                        notify('Endereço padrão atualizado', 'success');
                        loadProfile();
                      }}
                    >
                      <Star size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    title="Excluir endereço"
                    onClick={async () => {
                      await api.deleteAddress(addr.id);
                      notify('Endereço removido', 'info');
                      loadProfile();
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
