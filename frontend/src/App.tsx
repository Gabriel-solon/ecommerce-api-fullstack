import { useCallback, useEffect, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { AppView, Navbar } from './components/Navbar';
import { OrdersView } from './components/OrdersView';
import { PaymentModal } from './components/PaymentModal';
import { StorefrontView } from './components/StorefrontView';
import { useAuth } from './context/AuthContext';
import { useToast } from './context/ToastContext';
import { api, ApiError } from './lib/api';
import { Cart, Order, Product } from './types';

export function App() {
  const { isAuthenticated, isStaffOrAdmin } = useAuth();
  const { notify } = useToast();

  const [activeView, setActiveView] = useState<AppView>('store');
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

  const [authOpen, setAuthOpen] = useState(false);
  const [pendingCartAdd, setPendingCartAdd] = useState<{ product: Product; quantity: number } | null>(
    null,
  );
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [refreshCounter, setRefreshCounter] = useState(0);

  const bumpRefresh = useCallback(() => {
    setRefreshCounter((c) => c + 1);
  }, []);

  const loadCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(null);
      return;
    }
    try {
      const res = await api.getCart();
      setCart(res.cart);
    } catch {
      setCart(null);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  async function handleAddToCart(product: Product, quantity: number) {
    if (!isAuthenticated) {
      setPendingCartAdd({ product, quantity });
      setAuthOpen(true);
      notify('Faça login para adicionar produtos ao carrinho.', 'info');
      return;
    }

    setCartBusy(true);
    try {
      const res = await api.addToCart(product.id, quantity);
      setCart(res.cart);
      notify(`"${product.name}" adicionado ao carrinho!`, 'success');
      setCartOpen(true);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao adicionar ao carrinho', 'error');
    } finally {
      setCartBusy(false);
    }
  }

  async function handleUpdateCartQty(itemId: string, quantity: number) {
    setCartBusy(true);
    try {
      const res = await api.updateCartItem(itemId, quantity);
      setCart(res.cart);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao atualizar carrinho', 'error');
    } finally {
      setCartBusy(false);
    }
  }

  async function handleRemoveCartItem(itemId: string) {
    setCartBusy(true);
    try {
      const res = await api.removeCartItem(itemId);
      setCart(res.cart);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao remover item', 'error');
    } finally {
      setCartBusy(false);
    }
  }

  async function handleClearCart() {
    setCartBusy(true);
    try {
      const res = await api.clearCart();
      setCart(res.cart);
      notify('Carrinho esvaziado.', 'info');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao limpar carrinho', 'error');
    } finally {
      setCartBusy(false);
    }
  }

  return (
    <div>
      <Navbar
        activeView={activeView}
        onChangeView={(view) => {
          if (view !== 'store' && !isAuthenticated) {
            setAuthOpen(true);
            return;
          }
          if (view === 'admin' && !isStaffOrAdmin) {
            notify('Acesso restrito a STAFF ou ADMIN.', 'error');
            return;
          }
          setActiveView(view);
        }}
        cartItemCount={cart?.summary.totalItems ?? 0}
        onOpenCart={() => {
          if (!isAuthenticated) {
            setAuthOpen(true);
            return;
          }
          setCartOpen(true);
        }}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="container main-content">
        {activeView === 'store' && (
          <StorefrontView onAddToCart={handleAddToCart} refreshTrigger={refreshCounter} />
        )}
        {activeView === 'orders' && isAuthenticated && (
          <OrdersView
            onPayOrder={(order) => setPayingOrder(order)}
            refreshTrigger={refreshCounter}
          />
        )}
        {activeView === 'account' && isAuthenticated && <AccountView />}
        {activeView === 'admin' && isStaffOrAdmin && (
          <AdminView onCatalogMutated={bumpRefresh} />
        )}
      </main>

      <CartDrawer
        open={cartOpen}
        cart={cart}
        loading={cartBusy}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onProceedCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      {authOpen && (
        <AuthModal
          onClose={() => {
            setAuthOpen(false);
            setPendingCartAdd(null);
          }}
          onSuccess={async () => {
            if (pendingCartAdd) {
              const { product, quantity } = pendingCartAdd;
              setPendingCartAdd(null);
              const res = await api.addToCart(product.id, quantity);
              setCart(res.cart);
              setCartOpen(true);
              notify(`"${product.name}" adicionado ao carrinho!`, 'success');
            } else {
              await loadCart();
            }
          }}
        />
      )}

      {checkoutOpen && cart && (
        <CheckoutModal
          cart={cart}
          onClose={() => setCheckoutOpen(false)}
          onOrderCreated={(order) => {
            setCheckoutOpen(false);
            setCart(null);
            loadCart();
            bumpRefresh();
            setPayingOrder(order);
            setActiveView('orders');
          }}
        />
      )}

      {payingOrder && (
        <PaymentModal
          order={payingOrder}
          onClose={() => setPayingOrder(null)}
          onPaymentCompleted={() => {
            bumpRefresh();
          }}
        />
      )}
    </div>
  );
}

export default App;
