import bcrypt from 'bcryptjs';
import { pool } from '../src/config/database.js';
const products = [
  {
    id: 1,
    name: "Oversized T-Shirt",
    category: "T-Shirts",
    price: 29.99,
    oldPrice: 39.99,
    rating: 4.8,
    badge: "SALE",
    image: "/images/catalog/black-tshirt.png",
  },
  {
    id: 2,
    name: "Urban Hoodie",
    category: "Hoodies",
    price: 59.99,
    rating: 4.9,
    badge: "NEW",
    image: "/images/catalog/urban-hoodie.png",
  },
  {
    id: 3,
    name: "Streetwear Jacket",
    category: "Jackets",
    price: 89.99,
    oldPrice: 119.99,
    rating: 4.7,
    badge: "SALE",
    image:
      "https://images.unsplash.com/photo-1543076447-215ad9ba6923?w=600&auto=format&fit=crop",
  },
  {
    id: 4,
    name: "Urban Pants",
    category: "Pants",
    price: 49.99,
    rating: 4.8,
    image: "/images/catalog/blue-jeans.png",
  },
  {
    id: 5,
    name: "Urban Sneakers",
    category: "Shoes",
    price: 79.99,
    oldPrice: 99.99,
    rating: 4.9,
    badge: "SALE",
    image: "/images/catalog/urban-sneakers.png",
  },
  {
    id: 6,
    name: "Classic Cap",
    category: "Accessories",
    price: 19.99,
    rating: 4.6,
    badge: "NEW",
    image:
      "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=600&auto=format&fit=crop",
  },

  {
    id: 7,
    name: "Classic Blue Jeans",
    category: "Jeans",
    price: 49.99,
    oldPrice: 69.99,
    rating: 4.8,
    badge: "SALE",
    image: "/images/classic-blue-jeans.jpg",
  },
  {
    id: 8,
    name: "Black Slim Jeans",
    category: "Jeans",
    price: 59.99,
    rating: 4.9,
    badge: "NEW",
    image: "/images/black-slim-jeans.jpg",
  },
  {
    id: 9,
    name: "Baggy Streetwear Jeans",
    category: "Jeans",
    price: 69.99,
    rating: 4.7,
    image: "/images/baggy-streetwear-jeans.jpg",
  },
  {
    id: 10,
    name: "White Sneakers",
    category: "Shoes",
    price: 89.99,
    oldPrice: 119.99,
    rating: 4.9,
    badge: "SALE",
    image: "/images/white-sneakers.jpg",
  },
  {
    id: 11,
    name: "Black Running Sneakers",
    category: "Shoes",
    price: 99.99,
    rating: 4.8,
    badge: "NEW",
    image: "/images/black-running-sneakers.jpg",
  },
  {
    id: 12,
    name: "Retro Sneakers",
    category: "Shoes",
    price: 79.99,
    rating: 4.7,
    image: "/images/retro-sneakers.jpg",
  },
  {
    id: 13,
    name: "Black Oversized Hoodie",
    category: "Hoodies",
    price: 64.99,
    oldPrice: 84.99,
    rating: 4.9,
    badge: "SALE",
    image: "/images/black-oversized-hoodie.jpg",
  },
  {
    id: 14,
    name: "Classic Sweatshirt",
    category: "Sweatshirts",
    price: 44.99,
    rating: 4.8,
    badge: "NEW",
    image: "/images/classic-sweatshirt.jpg",
  },
  {
    id: 15,
    name: "Zip-Up Hoodie",
    category: "Hoodies",
    price: 69.99,
    rating: 4.9,
    image: "/images/zip-up-hoodie.jpg",
  },
];


try {
 for(const p of products){
 await pool.query('INSERT INTO categories(name) VALUES($1) ON CONFLICT DO NOTHING',[p.category]);
 const sizes=p.category==='Shoes'?['39','40','41','42','43','44']:p.category==='Accessories'?['One size']:['XS','S','M','L','XL'];
 const description=`An everyday ${p.category.toLowerCase()} essential for your streetwear rotation.`;
 await pool.query(
  `INSERT INTO products(id,name,category,price,image,description,sizes,rating,badge,old_price)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
   ON CONFLICT(id) DO UPDATE SET
     name=EXCLUDED.name, category=EXCLUDED.category, price=EXCLUDED.price, image=EXCLUDED.image,
     description=EXCLUDED.description, sizes=EXCLUDED.sizes, rating=EXCLUDED.rating,
     badge=EXCLUDED.badge, old_price=EXCLUDED.old_price`,
  [p.id,p.name,p.category,p.price,p.image,description,JSON.stringify(sizes),p.rating ?? 4.5,p.badge ?? null,p.oldPrice ?? null]
 );
 }
 await pool.query("SELECT setval(pg_get_serial_sequence('products','id'),COALESCE(MAX(id),1)) FROM products");

 const adminEmail = (process.env.ADMIN_EMAIL || 'admin@nexshop.local').toLowerCase();
 const adminPassword = process.env.ADMIN_PASSWORD || 'admin-password-123';
 const admins = await pool.query("SELECT id FROM users WHERE role='admin' LIMIT 1");
 if (!admins.rowCount) {
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await pool.query(
   `INSERT INTO users(email, name, password_hash, role) VALUES($1,$2,$3,'admin')
    ON CONFLICT(email) DO UPDATE SET role='admin', name=EXCLUDED.name`,
   [adminEmail, 'NEXSHOP Admin', passwordHash],
  );
  console.log(`Admin account ensured: ${adminEmail}`);
 } else {
  console.log('Admin account already present; left unchanged');
 }

 console.log('Catalog seeded');
} finally {await pool.end();}
