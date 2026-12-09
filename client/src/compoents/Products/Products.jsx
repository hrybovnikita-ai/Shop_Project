import { Link } from "react-router-dom";
import "./Product.css";

import { Heart, ShoppingCart, Star, PackageOpen } from "lucide-react";

export default function Products({ products = [], category = "All", query, sort, favorites, cart, toggleFavorite, addToCart, onDetails, onlyFavorites, maxPrice }) {
  const filteredProducts = products.filter(p => (category === "All" || p.category === category) && p.name.toLowerCase().includes((query || "").toLowerCase().trim()) && (!onlyFavorites || favorites.includes(p.id)) && (maxPrice == null || p.price <= maxPrice)).sort((a,b) => sort === "low" ? a.price-b.price : sort === "high" ? b.price-a.price : sort === "rating" ? (b.rating||0)-(a.rating||0) : a.id-b.id);
  return (
    <section className="products" id="products">
      <div className="products-heading">
        <div>
          <h2>{category === "All" ? "Featured Products" : category}</h2>

          <p>Discover our latest clothing collection.</p>
        </div>

        <span className="products-count">
          {filteredProducts.length}{" "}
          {filteredProducts.length === 1 ? "Product" : "Products"}
        </span>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="empty-products">
          <PackageOpen size={48} />
          <h3>No products found</h3>
          <p>Try selecting another category.</p>
        </div>
      ) : (
        <div className="products-grid">
          {filteredProducts.map((product) => (
            <article className="product-card" key={product.id}>
              <div className="product-image">
                <Link to={`/product/${product.id}`}><img src={product.image} alt={product.name} loading="lazy" /></Link>

                {product.badge && (
                  <span
                    className={`product-badge ${product.badge.toLowerCase()}`}
                  >
                    {product.badge}
                  </span>
                )}

                <button
                  className={`favorite-btn ${
                    favorites.includes(product.id) ? "selected" : ""
                  }`}
                  onClick={() => toggleFavorite(product.id)}
                  aria-label={`Favorite ${product.name}`}
                  aria-pressed={favorites.includes(product.id)}
                >
                  <Heart
                    size={20}
                    fill={
                      favorites.includes(product.id) ? "currentColor" : "none"
                    }
                  />
                </button>
              </div>

              <div className="product-info">
                <div className="product-meta">
                  <span>{product.category}</span>

                  <span className="product-rating">
                    <Star size={15} fill="currentColor" />
                    {product.rating}
                  </span>
                </div>

                <h3><button className="product-title" onClick={() => onDetails(product)}>{product.name}</button></h3>

                <div className="product-prices">
                  <span className="product-price">
                    ${product.price.toFixed(2)}
                  </span>

                  {product.oldPrice && (
                    <span className="old-price">
                      ${product.oldPrice.toFixed(2)}
                    </span>
                  )}
                </div>

                <button
                  className="add-cart-btn"
                  onClick={() => addToCart(product.id)}
                >
                  <ShoppingCart size={18} />

                  {cart[product.id]
                    ? `In Cart (${cart[product.id]})`
                    : "Add to Cart"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}