import "./Categories.css";
import { LayoutGrid, Shirt, Footprints, Watch, Tag } from "lucide-react";

const iconFor = (name) => {
  if (name === "All") return LayoutGrid;
  if (name === "Shoes") return Footprints;
  if (name === "Accessories") return Watch;
  if (["T-Shirts", "Hoodies", "Sweatshirts", "Jackets", "Pants", "Jeans"].includes(name)) return Shirt;
  return Tag;
};

export default function Categories({ active, onChange, categories = [] }) {
  const items = [{ name: "All" }, ...categories.map((c) => ({ name: c.name || c }))];

  return (
    <section className="categories" id="categories">
      <div className="categories-heading">
        <h2>Shop by Category</h2>
        <p>Discover your own style</p>
      </div>

      <div className="categories-list">
        {items.map(({ name }) => {
          const Icon = iconFor(name);
          return (
            <button
              key={name}
              className={`category-btn ${active === name ? "selected" : ""}`}
              onClick={() => onChange(name)}
            >
              <Icon size={20} />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
