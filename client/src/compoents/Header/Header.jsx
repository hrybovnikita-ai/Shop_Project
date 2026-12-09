import "./Header.css";
import { Truck, ShieldCheck, PackageCheck } from "lucide-react";

export default function Header() {
  return (
    <>
      <header className="hero">
        <div className="hero-content">
          <span className="hero-label">NEW COLLECTION — 2026</span>

          <h1>
            Discover Your <br />
            <span>Unique Style.</span>
          </h1>

          <p>
            Explore premium clothing, modern fashion and everyday essentials.
            Your style starts here.
          </p>

          <div className="hero-buttons">
            <a href="#categories" className="shop-btn">
              Shop Now →
            </a>

            <a href="#categories" className="explore-btn">
              Explore Collection
            </a>
          </div>
        </div>
      </header>

      <main className="main">
        <div className="features">
          <div className="feature-card">
            <Truck size={32} />
            <h3>Fast Delivery</h3>
            <p>Worldwide shipping</p>
          </div>

          <div className="feature-card">
            <ShieldCheck size={32} />
            <h3>Account Protected</h3>
            <p>Signed-in checkout</p>
          </div>

          <div className="feature-card">
            <PackageCheck size={32} />
            <h3>Premium Quality</h3>
            <p>Carefully selected products</p>
          </div>
        </div>


      </main>
    </>
  );
}
