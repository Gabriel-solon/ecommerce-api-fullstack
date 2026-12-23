import {
  LogIn,
  LogOut,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type AppView = 'store' | 'orders' | 'account' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  cartItemCount: number;
  onOpenCart: () => void;
  onOpenAuth: () => void;
}

export function Navbar({
  activeView,
  onChangeView,
  cartItemCount,
  onOpenCart,
  onOpenAuth,
}: NavbarProps) {
  const { user, isAuthenticated, isStaffOrAdmin, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button type="button" className="brand" onClick={() => onChangeView('store')}>
          <span className="brand-mark">
            <ShoppingBag size={20} />
          </span>
          <span className="brand-title">NovaStore</span>
        </button>

        <nav className="nav-links" aria-label="Navegação principal">
          <button
            type="button"
            className={`nav-pill ${activeView === 'store' ? 'active' : ''}`}
            onClick={() => onChangeView('store')}
          >
            <Store size={16} />
            Loja
          </button>

          {isAuthenticated && (
            <>
              <button
                type="button"
                className={`nav-pill ${activeView === 'orders' ? 'active' : ''}`}
                onClick={() => onChangeView('orders')}
              >
                <Package size={16} />
                Meus Pedidos
              </button>
              <button
                type="button"
                className={`nav-pill ${activeView === 'account' ? 'active' : ''}`}
                onClick={() => onChangeView('account')}
              >
                <UserCircle size={16} />
                Minha Conta
              </button>
            </>
          )}

          {isStaffOrAdmin && (
            <button
              type="button"
              className={`nav-pill ${activeView === 'admin' ? 'active' : ''}`}
              onClick={() => onChangeView('admin')}
            >
              <ShieldCheck size={16} />
              Administração
            </button>
          )}
        </nav>

        <div className="nav-actions">
          <button type="button" className="cart-btn" onClick={onOpenCart}>
            <ShoppingCart size={18} />
            <span>Carrinho</span>
            {cartItemCount > 0 && <span className="cart-badge">{cartItemCount}</span>}
          </button>

          {isAuthenticated && user ? (
            <div className="user-chip">
              <span>{user.name.split(' ')[0]}</span>
              <span className="role-tag">{user.role}</span>
              <button
                type="button"
                className="icon-btn"
                title="Sair"
                onClick={() => {
                  logout();
                  if (activeView !== 'store') onChangeView('store');
                }}
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAuth}>
              <LogIn size={16} />
              Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
