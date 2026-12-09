import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import "./AdminDashboard.css";

const STATUSES = ["placed", "processing", "shipped", "delivered", "cancelled"];
const emptyProduct = {
  name: "",
  category: "",
  price: "",
  image: "",
  description: "",
  stock: 100,
  sizes: "XS,S,M,L,XL",
  colors: "Original",
  rating: 4.5,
  badge: "",
  oldPrice: "",
};

export default function AdminDashboard({ user }) {
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyProduct);
  const [categoryName, setCategoryName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [s, o, p, c] = await Promise.all([
      api("/admin/stats"),
      api("/admin/orders"),
      api("/admin/products"),
      api("/categories"),
    ]);
    setStats(s);
    setOrders(o);
    setProducts(p);
    setCategories(c);
  };

  useEffect(() => {
    if (!user || user.role !== "admin") return undefined;
    let alive = true;
    const timer = window.setTimeout(() => {
      Promise.all([
        api("/admin/stats"),
        api("/admin/orders"),
        api("/admin/products"),
        api("/categories"),
      ])
        .then(([s, o, p, c]) => {
          if (!alive) return;
          setStats(s);
          setOrders(o);
          setProducts(p);
          setCategories(c);
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [user]);

  if (!user) {
    return (
      <main className="admin-page">
        <h1>Admin Dashboard</h1>
        <p>
          <Link to="/account">Sign in</Link> with an administrator account to open your profile.
        </p>
      </main>
    );
  }

  if (user.role !== "admin") {
    return (
      <main className="admin-page">
        <h1>Admin Dashboard</h1>
        <p>Administrator access required.</p>
        <Link to="/shop">Back to shop</Link>
      </main>
    );
  }

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const startEdit = (product) => {
    setEditingId(product.id);
    setTab("products");
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      image: product.image,
      description: product.description || "",
      stock: product.stock ?? 100,
      sizes: (product.sizes || []).join(","),
      colors: (product.colors || []).join(","),
      rating: product.rating ?? 4.5,
      badge: product.badge || "",
      oldPrice: product.oldPrice == null ? "" : String(product.oldPrice),
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({
      ...emptyProduct,
      category: categories[0]?.name || "",
    });
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        name: form.name,
        category: form.category,
        price: Number(form.price),
        image: form.image,
        description: form.description,
        stock: Number(form.stock),
        sizes: form.sizes.split(",").map((s) => s.trim()).filter(Boolean),
        colors: form.colors.split(",").map((s) => s.trim()).filter(Boolean),
        rating: Number(form.rating),
        badge: form.badge || null,
        oldPrice: form.oldPrice === "" ? null : Number(form.oldPrice),
      };
      if (editingId) await api(`/products/${editingId}`, "PUT", payload);
      else await api("/products", "POST", payload);
      setMessage(editingId ? "Product updated." : "Product created.");
      resetForm();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const removeProduct = async (productId) => {
    if (!window.confirm("Deactivate this product?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/products/${productId}`, "DELETE");
      setMessage("Product deactivated.");
      if (editingId === productId) resetForm();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (orderId, status) => {
    setBusy(true);
    setError("");
    try {
      await api(`/admin/orders/${orderId}`, "PATCH", { status });
      setMessage(`Order #${orderId} marked ${status}.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const restoreProduct = async (productId) => {
    setBusy(true);
    setError("");
    try {
      await api(`/admin/products/${productId}/restore`, "POST");
      setMessage(`Product #${productId} restored.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveStock = async (product) => {
    const next = window.prompt(`Set stock for ${product.name}`, String(product.stock ?? 0));
    if (next == null) return;
    const stock = Number(next);
    if (!Number.isInteger(stock) || stock < 0) {
      setError("Stock must be a non-negative integer.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/admin/products/${product.id}/stock`, "PATCH", { stock });
      setMessage(`Stock updated for #${product.id}.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const createCategory = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/categories", "POST", { name: categoryName });
      setCategoryName("");
      setMessage("Category created.");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-page">
      <h1>Admin Dashboard</h1>
      <p>Manage catalog inventory, order fulfillment, and store metrics.</p>

      <div className="admin-tabs" role="tablist">
        {["overview", "orders", "products", "categories"].map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-pressed={tab === name}
            onClick={() => setTab(name)}
          >
            {name[0].toUpperCase() + name.slice(1)}
          </button>
        ))}
      </div>

      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      {tab === "overview" && stats && (
        <>
          <div className="admin-stats">
            <div className="admin-stat"><span>Active products</span><strong>{stats.products}</strong></div>
            <div className="admin-stat"><span>Open orders</span><strong>{stats.orders}</strong></div>
            <div className="admin-stat"><span>Customers</span><strong>{stats.users}</strong></div>
            <div className="admin-stat"><span>Revenue</span><strong>${Number(stats.revenue).toFixed(2)}</strong></div>
          </div>
          <h2>Orders by status</h2>
          <ul>
            {(stats.ordersByStatus || []).map((row) => (
              <li key={row.status} className="admin-status">
                {row.status}: {row.count}
              </li>
            ))}
          </ul>
          {!!stats.lowStock?.length && (
            <>
              <h2>Low stock</h2>
              <ul>
                {stats.lowStock.map((item) => (
                  <li key={item.id}>#{item.id} {item.name}: {item.stock}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {tab === "orders" && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Status</th>
              <th>Placed</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>#{order.id}</td>
                <td>
                  {order.customer_name}
                  <br />
                  <small>{order.customer_email}</small>
                </td>
                <td>${Number(order.total).toFixed(2)}</td>
                <td className="admin-status">{order.status}</td>
                <td>{new Date(order.created_at).toLocaleString()}</td>
                <td>
                  <div className="admin-actions">
                    <select
                      aria-label={`Status for order ${order.id}`}
                      value={order.status}
                      disabled={busy}
                      onChange={(e) => updateStatus(order.id, e.target.value)}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === "products" && (
        <>
          <form className="admin-form" onSubmit={saveProduct}>
            <h2>{editingId ? `Edit product #${editingId}` : "Create product"}</h2>
            <label>Name<input required value={form.name} onChange={(e) => setField("name", e.target.value)} /></label>
            <label>
              Category
              <select required value={form.category} onChange={(e) => setField("category", e.target.value)}>
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </label>
            <label>Price<input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setField("price", e.target.value)} /></label>
            <label>Old price<input type="number" min="0" step="0.01" value={form.oldPrice} onChange={(e) => setField("oldPrice", e.target.value)} /></label>
            <label>Image URL<input required value={form.image} onChange={(e) => setField("image", e.target.value)} /></label>
            <label>Stock<input required type="number" min="0" value={form.stock} onChange={(e) => setField("stock", e.target.value)} /></label>
            <label>Sizes (comma-separated)<input required value={form.sizes} onChange={(e) => setField("sizes", e.target.value)} /></label>
            <label>Colors (comma-separated)<input required value={form.colors} onChange={(e) => setField("colors", e.target.value)} /></label>
            <label>Rating<input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={(e) => setField("rating", e.target.value)} /></label>
            <label>Badge<input value={form.badge} onChange={(e) => setField("badge", e.target.value)} /></label>
            <label>Description<textarea value={form.description} onChange={(e) => setField("description", e.target.value)} /></label>
            <div className="admin-actions">
              <button className="admin-primary" disabled={busy} type="submit">
                {busy ? "Saving..." : editingId ? "Update product" : "Create product"}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm}>Cancel edit</button>
              )}
            </div>
          </form>

          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Active</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>{product.id}</td>
                  <td>{product.name}</td>
                  <td>{product.category}</td>
                  <td>${Number(product.price).toFixed(2)}</td>
                  <td>{product.stock}</td>
                  <td>{product.active ? "yes" : "no"}</td>
                  <td>
                    <div className="admin-actions">
                      <button type="button" onClick={() => startEdit(product)}>Edit</button>
                      <button type="button" onClick={() => saveStock(product)}>Stock</button>
                      {product.active ? (
                        <button type="button" className="admin-danger" onClick={() => removeProduct(product.id)}>
                          Deactivate
                        </button>
                      ) : (
                        <button type="button" onClick={() => restoreProduct(product.id)}>
                          Restore
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {tab === "categories" && (
        <>
          <form className="admin-form" onSubmit={createCategory}>
            <h2>Create category</h2>
            <label>
              Name
              <input required value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            </label>
            <div className="admin-actions">
              <button className="admin-primary" disabled={busy} type="submit">
                {busy ? "Saving..." : "Create category"}
              </button>
            </div>
          </form>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.name}>
                  <td>{category.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
