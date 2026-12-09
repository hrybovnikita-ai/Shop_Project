import { query } from '../config/database.js';
import { id,text,integer,fail } from '../utils/validation.js';

export function present(row) {
  if (!row) return row;
  const { old_price, ...rest } = row;
  return {
    ...rest,
    price: Number(row.price),
    rating: row.rating == null ? undefined : Number(row.rating),
    badge: row.badge || undefined,
    oldPrice: old_price == null ? undefined : Number(old_price),
  };
}

function optionalMoney(value, name) {
  if (value == null || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 99999999) fail(`Invalid ${name}`);
  return value;
}

function optionalRating(value) {
  if (value == null || value === '') return 4.5;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 5) fail('Invalid rating');
  return Math.round(n * 10) / 10;
}

export async function execute(op,{params={},query:filters={},body={},user}={}) {
 if(op==='list') { const page=integer(filters.page||1,'page',1,100000);return (await query("SELECT * FROM products WHERE active=true AND ($1='' OR name ILIKE '%' || $1 || '%') AND ($2='' OR category=$2) ORDER BY id LIMIT 100 OFFSET $3",[String(filters.search||'').slice(0,200),String(filters.category||''),(page-1)*100])).rows.map(present); }
 if(op==='get'){const p=(await query('SELECT * FROM products WHERE id=$1 AND active=true',[id(params.id)])).rows[0];if(!p)fail('Product not found',404,'NOT_FOUND');return present(p);}
 if(!user||user.role!=='admin')fail('Administrator access required',403,'FORBIDDEN');
 if(op==='delete'){const r=await query('UPDATE products SET active=false, updated_at=NOW() WHERE id=$1 RETURNING id',[id(params.id)]);if(!r.rowCount)fail('Product not found',404,'NOT_FOUND');return r.rows[0];}
 if(op==='restore'){const r=await query('UPDATE products SET active=true, updated_at=NOW() WHERE id=$1 RETURNING *',[id(params.id)]);if(!r.rowCount)fail('Product not found',404,'NOT_FOUND');return present(r.rows[0]);}
 const name=text(body.name,'Name');const category=text(body.category,'Category');const image=text(body.image,'Image',2000);
 if(!/^(https?:\/\/|\/)/.test(image))fail('Invalid image URL');
 if(typeof body.price!=='number'||!Number.isFinite(body.price)||body.price<0||body.price>99999999)fail('Invalid price');
 const stock=integer(body.stock??100,'Stock',0);const sizes=body.sizes;const colors=body.colors;
 if(!Array.isArray(sizes)||!sizes.length||!Array.isArray(colors)||!colors.length||[...sizes,...colors].some(x=>typeof x!=='string'||!x.trim()||x.length>50))fail('Sizes and colors must be nonempty string arrays');
 if(!(await query('SELECT name FROM categories WHERE name=$1',[category])).rowCount)fail('Unknown category');
 const rating=optionalRating(body.rating);
 const badge=body.badge==null||body.badge===''?null:text(String(body.badge),'Badge',20);
 const oldPrice=optionalMoney(body.oldPrice,'oldPrice');
 const values=[name,category,body.price,image,String(body.description||'').slice(0,5000),JSON.stringify(sizes),JSON.stringify(colors),stock,rating,badge,oldPrice];
 const r=op==='create'?await query('INSERT INTO products(name,category,price,image,description,sizes,colors,stock,rating,badge,old_price) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *',values):await query('UPDATE products SET name=$1,category=$2,price=$3,image=$4,description=$5,sizes=$6,colors=$7,stock=$8,rating=$9,badge=$10,old_price=$11,updated_at=NOW() WHERE id=$12 RETURNING *',[...values,id(params.id)]);
 if(!r.rowCount)fail('Product not found',404,'NOT_FOUND');return present(r.rows[0]);
}
