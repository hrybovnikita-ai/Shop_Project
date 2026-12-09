import "./Footer.css";
import {
  ShoppingBag,
  Camera,
  Users,
  Play,
  Mail,
  Phone,
  MapPin,
  ArrowUpRight,
} from "lucide-react";

export default function Footer({ onCategoryChange }) {
  const categories = [
    "T-Shirts",
    "Hoodies",
    "Sweatshirts",
    "Jackets",
    "Pants",
    "Jeans",
    "Shoes",
    "Accessories",
  ];

  return (
    <footer className="footer" id="footer">
      <div className="footer-container">
        <div className="footer-grid">
          {/* Brand */}
          <div className="footer-brand">
            <a href="/" className="footer-logo">
              <ShoppingBag size={30} />
              <h2>
                NEX<span>SHOP</span>
              </h2>
            </a>

            <p>
              Discover modern streetwear, premium clothing and accessories.
              Create your own style with NEXSHOP.
            </p>

            <div className="footer-socials">
              <a
                href="https://instagram.com"
                aria-label="Instagram"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Camera size={20} />
              </a>

              <a
                href="https://facebook.com"
                aria-label="Facebook"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Users size={20} />
              </a>

              <a
                href="https://youtube.com"
                aria-label="YouTube"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Play size={20} />
              </a>
            </div>
          </div>

          {/* Navigation */}
          <div className="footer-column">
            <h3>Quick Links</h3>

            <a href="/">Home</a>
            <a href="/shop">Shop</a>
            <a href="/shop">Categories</a>
            <a href="/about">About Us</a>
          </div>

          {/* Categories */}
          <div className="footer-column">
            <h3>Categories</h3>

            {categories.map((category) => (
              <a
                key={category}
                href="/shop"
                onClick={() => onCategoryChange?.(category)}
              >
                {category}
              </a>
            ))}
          </div>

          {/* Customer Support */}
          <div className="footer-column">
            <h3>Customer Support</h3>

            <a href="#footer">Help Center</a>
            <a href="#footer">Shipping & Delivery</a>
            <a href="#footer">Returns & Refunds</a>
            <a href="#footer">Privacy Policy</a>
            <a href="#footer">Terms of Service</a>
          </div>

          {/* Contacts */}
          <div className="footer-column">
            <h3>Contact Us</h3>

            <div className="footer-contact">
              <Mail size={18} />
              <span>support@nexshop.example</span>
            </div>

            <div className="footer-contact">
              <Phone size={18} />
              <span>+380 XX XXX XX XX</span>
            </div>

            <div className="footer-contact">
              <MapPin size={18} />
              <span>Ukraine</span>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} NEXSHOP. All rights reserved.</p>

          <button
            className="back-to-top"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              })
            }
          >
            Back to top
            <ArrowUpRight size={18} />
          </button>
        </div>
      </div>
    </footer>
  );
}
