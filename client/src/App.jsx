import './App.css';
import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useParams, useNavigate } from 'react-router-dom';
import { api, setToken, clearSession, markAuthenticated } from './api';
import Header from './compoents/Header/Header';
import Categories from './compoents/Categories/Categories';
import Products from './compoents/Products/Products';
import Footer from './compoents/Footer/Footer';
import AdminDashboard from './compoents/Admin/AdminDashboard';
import Navbar from './compoents/Navbar/Navbar';
import AuthPage from './compoents/Auth/AuthPage';
import AccountDashboard from './compoents/Account/AccountDashboard';
import ProtectedRoute from './compoents/Auth/ProtectedRoute';
import CheckoutPage from './compoents/Checkout/CheckoutPage';
import OrderConfirmation from './compoents/Checkout/OrderConfirmation';

export default function App() {
  return (
    <BrowserRouter>
      <Store />
    </BrowserRouter>
  );
}

function Store() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('featured');
  const navigate = useNavigate();

  const refresh = async () => {
    const [c, f] = await Promise.all([api('/cart'), api('/favorites')]);
    setCart(c.map((x) => ({ ...x, key: x.id, itemId: x.id, id: x.product_id })));
    setFavorites(f.map((x) => x.product_id));
  };

  useEffect(() => {
    let alive = true;
    Promise.all([api('/products'), api('/categories')])
      .then(([rows, cats]) => {
        if (!alive) return;
        setProducts(rows.map((p) => ({ ...p, price: Number(p.price) })));
        setCategories(cats);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });

    const restoreSession = async () => {
      try {
        const u = await api('/auth/me');
        if (!alive) return;
        markAuthenticated();
        setUser(u);
        await refresh();
      } catch {
        if (!alive) return;
        clearSession();
        setUser(null);
      } finally {
        if (alive) setAuthReady(true);
      }
    };
    restoreSession();

    return () => {
      alive = false;
    };
  }, []);

  const requireUser = () => {
    if (!user) {
      navigate('/account');
      return false;
    }
    return true;
  };

  const toggleFavorite = async (id) => {
    if (!requireUser()) return;
    try {
      await api(
        favorites.includes(id) ? `/favorites/items/${id}` : '/favorites/items',
        favorites.includes(id) ? 'DELETE' : 'POST',
        { productId: id },
      );
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  };

  const add = async (p, size, color, quantity) => {
    if (!requireUser()) throw new Error('Sign in to add items');
    await api('/cart/items', 'POST', { productId: p.id, size, color, quantity });
    await refresh();
  };

  const updateCart = async (itemId, quantity) => {
    try {
      await api(`/cart/items/${itemId}`, quantity ? 'PATCH' : 'DELETE', quantity ? { quantity } : undefined);
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  };

  const shop = (onlyFavorites) => (
    <>
      <Categories active={category} onChange={setCategory} categories={categories} />
      <div className="products-container">
        <div className="shop-tools">
          <label>
            Search
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Featured</option>
              <option value="low">Price low to high</option>
              <option value="high">Price high to low</option>
              <option value="rating">Top rated</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
              setSort('featured');
            }}
          >
            Reset
          </button>
        </div>
        <Products
          products={products}
          category={category}
          query={query}
          sort={sort}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          onlyFavorites={onlyFavorites}
          cart={{}}
          addToCart={(id) => navigate(`/product/${id}`)}
          onDetails={(p) => navigate(`/product/${p.id}`)}
        />
      </div>
    </>
  );

  const bagCount = cart.reduce((n, x) => n + x.quantity, 0);

  const handleLogout = async () => {
    try {
      await api('/auth/logout', 'POST');
    } catch {
      // Always clear local session even if the cookie already expired.
    } finally {
      clearSession();
      setUser(null);
      setCart([]);
      setFavorites([]);
      navigate('/account');
    }
  };

  const handleAuth = async (result, remember = true) => {
    markAuthenticated();
    // Keep a same-tab bearer mirror for tools that still send Authorization.
    if (result?.token) setToken(result.token, remember);
    setUser(result.user);
    setAuthReady(true);
    try {
      await refresh();
    } catch {
      // Cookie/session is valid; cart and favorites can load on the profile page.
    }
    navigate('/profile', { replace: true });
  };

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        favoritesCount={favorites.length}
        bagCount={bagCount}
        onLogout={handleLogout}
      />

      {error && (
        <p role="alert" className="app-banner">
          {error}
          <button type="button" onClick={() => setError('')}>
            Dismiss
          </button>
        </p>
      )}

      <div className="app-main">
        <Routes>
          <Route
            path="/account"
            element={user ? <Navigate to="/profile" replace /> : <AuthPage onAuth={handleAuth} />}
          />
          <Route path="/login" element={<Navigate to="/account" replace />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute user={user} authReady={authReady}>
                <AccountDashboard
                  user={user}
                  onUserUpdate={setUser}
                  onLogout={handleLogout}
                  onToggleFavorite={toggleFavorite}
                />
              </ProtectedRoute>
            }
          />
          <Route path="/orders" element={<Orders user={user} />} />
          <Route path="/admin" element={<AdminDashboard user={user} />} />
          <Route path="/" element={<><Header />{shop(false)}</>} />
          <Route path="/shop" element={shop(false)} />
          <Route path="/favorites" element={shop(true)} />
          <Route
            path="/product/:id"
            element={<Detail products={products} add={add} favorites={favorites} toggleFavorite={toggleFavorite} />}
          />
          <Route
            path="/cart"
            element={<CartPage cart={cart} products={products} updateCart={updateCart} />}
          />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute user={user} authReady={authReady}>
                <CheckoutPage user={user} cart={cart} products={products} onOrdered={refresh} />
              </ProtectedRoute>
            }
          />
          <Route path="/checkout/success/:orderId" element={<OrderConfirmation />} />
          <Route
            path="/about"
            element={
              <main className="product-page">
                <h1>Wear your own story.</h1>
                <p>NEXSHOP is a demo streetwear collection. Explore everyday silhouettes with a bold edge.</p>
                <Link to="/shop">Discover the collection</Link>
              </main>
            }
          />
          <Route
            path="*"
            element={
              <main className="product-page">
                <h1>Page not found</h1>
                <Link to="/shop">Back to shop</Link>
              </main>
            }
          />
        </Routes>
      </div>
      <Footer onCategoryChange={setCategory} />
    </div>
  );
}

function Detail(props) {
  const { id } = useParams();
  const p = props.products.find((x) => x.id === Number(id));
  return p ? (
    <ProductDetail key={id} p={p} {...props} />
  ) : (
    <main className="product-page">
      <h1>Product not found</h1>
      <Link to="/shop">Back to shop</Link>
    </main>
  );
}

function ProductDetail({ p, products, add, favorites, toggleFavorite }) {
  const [size, setSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  const sizes =
    Array.isArray(p.sizes) && p.sizes.length
      ? p.sizes
      : p.category === 'Shoes'
        ? ['39', '40', '41', '42', '43', '44']
        : p.category === 'Accessories'
          ? ['One size']
          : ['XS', 'S', 'M', 'L', 'XL'];
  const colors = Array.isArray(p.colors) && p.colors.length ? p.colors : ['Original'];
  const [color, setColor] = useState(colors[0]);

  const buy = async () => {
    if (!size) {
      setMessage('Please select a size.');
      return;
    }
    try {
      await add(p, size, color, quantity);
      setMessage('Opening checkout...');
      navigate('/checkout');
    } catch (e) {
      setMessage(e.message);
    }
  };

  return (
    <main className="product-page">
      <Link to="/shop">Back to collection</Link>
      <div className="detail-grid">
        <div>
          <img className="product-hero" src={p.image} alt={p.name} />
          <p>Original product photograph</p>
        </div>
        <div>
          <span className="eyebrow">{p.category} / NEXSHOP</span>
          <h1>{p.name}</h1>
          <p>Rated {p.rating ?? '—'}/5</p>
          <h2 className="product-price">${p.price.toFixed(2)}</h2>
          <p>
            An everyday {p.category.toLowerCase()} essential for your streetwear rotation. Pair it with your favorite
            pieces and make the look your own.
          </p>
          <fieldset>
            <legend>Select size</legend>
            {sizes.map((s) => (
              <button key={s} type="button" aria-pressed={s === size} onClick={() => setSize(s)}>
                {s}
              </button>
            ))}
          </fieldset>
          <label>
            Color
            <select value={color} onChange={(e) => setColor(e.target.value)}>
              {colors.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input
              type="number"
              min="1"
              max="99"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
            />
          </label>
          <button className="add-cart-btn" type="button" onClick={buy}>Add to Cart</button>
          <button className="buy-now" type="button" onClick={buy}>Buy Now</button>
          <button type="button" aria-pressed={favorites.includes(p.id)} onClick={() => toggleFavorite(p.id)}>
            {favorites.includes(p.id) ? 'Saved to favorites' : 'Save to favorites'}
          </button>
          <p role="status">{message}</p>
          <p>Select a size, then Add to Cart or Buy Now to open demo checkout. No real payment is processed.</p>
        </div>
      </div>
      <h2>You may also like</h2>
      <div className="related">
        {products
          .filter((x) => x.id !== p.id)
          .sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category))
          .slice(0, 3)
          .map((x) => (
            <Link key={x.id} to={`/product/${x.id}`}>
              <img src={x.image} alt={x.name} />
              <h3>{x.name}</h3>
              <p>${x.price.toFixed(2)}</p>
            </Link>
          ))}
      </div>
    </main>
  );
}

function CartPage({ cart, products, updateCart }) {
  const navigate = useNavigate();
  const subtotal =
    cart.reduce((n, x) => n + (products.find((p) => p.id === x.id)?.price || 0) * 100 * x.quantity, 0) / 100;

  return (
    <main className="product-page">
      <h1>Your bag</h1>
      {!cart.length && (
        <p>
          Your bag is empty. <Link to="/shop">Explore the collection</Link>
        </p>
      )}
      {cart.map((x) => {
        const p = products.find((p) => p.id === x.id);
        if (!p) return null;
        return (
          <div className="bag-row" key={x.key}>
            <img src={p.image} alt={p.name} />
            <div>
              <Link to={`/product/${p.id}`}>{p.name}</Link>
              <p>{x.size} / {x.color} / ${p.price.toFixed(2)}</p>
              <input
                aria-label={`Quantity for ${p.name} ${x.size}`}
                type="number"
                min="1"
                max="99"
                value={x.quantity}
                onChange={(e) => updateCart(x.itemId, Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
              />
              <button type="button" onClick={() => updateCart(x.itemId, 0)}>Remove</button>
            </div>
          </div>
        );
      })}
      {!!cart.length && (
        <>
          <h2>Subtotal: ${subtotal.toFixed(2)}</h2>
          <button type="button" className="add-cart-btn" onClick={() => navigate('/checkout')}>
            Proceed to checkout
          </button>
          <p>Demo checkout simulates payment and saves the order in PostgreSQL. No real charges.</p>
        </>
      )}
    </main>
  );
}

function Orders({ user }) {
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    api('/orders').then(setOrders).catch((e) => setError(e.message));
  }, [user]);

  const openOrder = async (orderId) => {
    try {
      setSelected(await api(`/orders/${orderId}`));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <main className="product-page">
      <h1>Your orders</h1>
      {!user ? (
        <Link to="/account">Sign in to view orders</Link>
      ) : orders.length ? (
        orders.map((o) => (
          <article key={o.id} className="order-card">
            <h2>Order #{o.id}</h2>
            <p>{o.status} / ${Number(o.total).toFixed(2)} / {new Date(o.created_at).toLocaleString()}</p>
            <button type="button" onClick={() => openOrder(o.id)}>View items</button>
            {selected?.id === o.id && (
              <div className="order-items">
                {(selected.shipping_name || selected.shipping_address) && (
                  <p>
                    Ship to: {selected.shipping_name}, {selected.shipping_address}, {selected.shipping_city}
                    {selected.shipping_phone ? ` · ${selected.shipping_phone}` : ''}
                  </p>
                )}
                {selected.note && <p>Note: {selected.note}</p>}
                <ul>
                  {selected.items.map((item) => (
                    <li key={item.id}>
                      {item.name} — {item.size}/{item.color} × {item.quantity} @ ${Number(item.price).toFixed(2)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))
      ) : (
        <p>No orders yet.</p>
      )}
      <p role="alert">{error}</p>
    </main>
  );
}
