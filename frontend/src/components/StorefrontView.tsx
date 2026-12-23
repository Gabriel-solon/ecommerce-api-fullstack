import { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Cpu,
  Headphones,
  LampDesk,
  Package,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatBRL } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { Category, Product } from '../types';

interface StorefrontViewProps {
  onAddToCart: (product: Product, quantity: number) => Promise<void>;
  refreshTrigger: number;
}

function getCategoryIcon(slug?: string) {
  switch (slug) {
    case 'eletronicos':
      return <Cpu size={24} />;
    case 'livros':
      return <BookOpen size={24} />;
    case 'casa-escritorio':
      return <LampDesk size={24} />;
    case 'audio-games':
      return <Headphones size={24} />;
    case 'moda-acessorios':
      return <Briefcase size={24} />;
    default:
      return <Package size={24} />;
  }
}

export function StorefrontView({ onAddToCart, refreshTrigger }: StorefrontViewProps) {
  const { notify } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCategories()
      .then((res) => setCategories(res.items))
      .catch(() => {});
  }, [refreshTrigger]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .listProducts({
          search: search.trim() || undefined,
          categorySlug: selectedCategory || undefined,
          sort,
          inStockOnly,
          limit: 50,
        })
        .then((res) => {
          if (!cancelled) setProducts(res.items);
        })
        .catch((err) => {
          if (!cancelled) {
            notify(err instanceof ApiError ? err.message : 'Erro ao carregar produtos', 'error');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, selectedCategory, sort, inStockOnly, refreshTrigger, notify]);

  async function handleQuickAdd(product: Product, qty = 1) {
    setAddingId(product.id);
    try {
      await onAddToCart(product, qty);
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div>
      <section className="hero">
        <div>
          <div className="hero-eyebrow">
            <Sparkles size={14} />
            Frete grátis a partir de R$ 250,00
          </div>
          <h1>Tecnologia, escritório e leitura em um só lugar</h1>
          <p>
            Catálogo conectado em tempo real ao estoque transacional, carrinho inteligente e
            checkout simulado via Cartão, PIX e Boleto.
          </p>
        </div>

        <div className="hero-stats">
          <div className="hero-stat">
            <strong>{products.length}</strong>
            <span>Produtos ativos</span>
          </div>
          <div className="hero-stat">
            <strong>{categories.length}</strong>
            <span>Categorias</span>
          </div>
        </div>
      </section>

      <section className="filters-bar">
        <div className="filters-row">
          <div className="search-box">
            <Search size={17} />
            <input
              type="search"
              className="input"
              placeholder="Buscar por nome, SKU ou descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 185 }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Ordenar produtos"
          >
            <option value="newest">Mais recentes</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
            <option value="name_asc">Nome (A-Z)</option>
          </select>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.88rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
            />
            Somente em estoque
          </label>
        </div>

        <div className="category-chips">
          <button
            type="button"
            className={`chip ${selectedCategory === '' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('')}
          >
            Todos
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`chip ${selectedCategory === cat.slug ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat.slug)}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="card empty-state">Carregando catálogo da loja...</div>
      ) : products.length === 0 ? (
        <div className="card empty-state">
          Nenhum produto encontrado com os filtros selecionados.
        </div>
      ) : (
        <div className="products-grid">
          {products.map((product) => {
            const outOfStock = product.stockQuantity <= 0;
            const lowStock = !outOfStock && product.stockQuantity <= product.minStockAlert;

            return (
              <article key={product.id} className="product-card">
                <div className="product-visual">
                  <div className="product-visual-top">
                    <span className="sku-tag">{product.sku}</span>
                    {outOfStock ? (
                      <span className="badge badge-danger">Esgotado</span>
                    ) : lowStock ? (
                      <span className="badge badge-warning">
                        Restam {product.stockQuantity}
                      </span>
                    ) : (
                      <span className="badge badge-success">
                        {product.stockQuantity} disponíveis
                      </span>
                    )}
                  </div>
                  <div className="product-icon-wrap">
                    {getCategoryIcon(product.category?.slug)}
                  </div>
                </div>

                <div className="product-body">
                  <span className="product-cat">{product.category?.name ?? 'Geral'}</span>
                  <h3
                    className="product-title"
                    onClick={() => {
                      setSelectedProduct(product);
                      setDetailQty(1);
                    }}
                  >
                    {product.name}
                  </h3>
                  <p className="product-desc">{product.description}</p>

                  <div className="product-footer">
                    <span className="price">{formatBRL(product.priceCents)}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={outOfStock || addingId === product.id}
                      onClick={() => handleQuickAdd(product, 1)}
                    >
                      <Plus size={15} />
                      {addingId === product.id ? 'Adicionando...' : 'Adicionar'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedProduct && (
        <div className="backdrop" role="dialog" aria-modal="true" aria-label={selectedProduct.name}>
          <div className="modal">
            <div className="modal-header">
              <div>
                <span className="product-cat">
                  {selectedProduct.category?.name ?? 'Geral'} · {selectedProduct.sku}
                </span>
                <h3 style={{ marginTop: 4 }}>{selectedProduct.name}</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedProduct(null)}
                aria-label="Fechar detalhes"
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body form-grid">
              <p style={{ margin: 0, lineHeight: 1.6 }}>{selectedProduct.description}</p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 14,
                  borderRadius: 12,
                  background: 'var(--surface-muted)',
                }}
              >
                <div>
                  <div className="muted">Preço unitário</div>
                  <div className="price">{formatBRL(selectedProduct.priceCents)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="muted">Estoque disponível</div>
                  <strong>{selectedProduct.stockQuantity} un.</strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div className="qty-control">
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    aria-label="Diminuir quantidade"
                  >
                    -
                  </button>
                  <span>{detailQty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDetailQty((q) => Math.min(selectedProduct.stockQuantity, q + 1))
                    }
                    aria-label="Aumentar quantidade"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={selectedProduct.stockQuantity <= 0 || addingId === selectedProduct.id}
                  onClick={async () => {
                    await handleQuickAdd(selectedProduct, detailQty);
                    setSelectedProduct(null);
                  }}
                >
                  Adicionar {detailQty} ao carrinho ·{' '}
                  {formatBRL(selectedProduct.priceCents * detailQty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
