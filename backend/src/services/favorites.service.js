import { query } from '../config/database.js';
import { id,fail } from '../utils/validation.js';
export async function execute(op,{user,body={},params={}}) {
 if(op==='get')return (await query(
  `SELECT f.product_id, p.id, p.name, p.price, p.image, p.category, p.active
   FROM favorites f JOIN products p ON p.id=f.product_id
   WHERE f.user_id=$1 ORDER BY f.product_id`,
  [user.id],
 )).rows.map((row)=>({
  product_id: row.product_id,
  id: row.id,
  name: row.name,
  price: Number(row.price),
  image: row.image,
  category: row.category,
  active: row.active,
 }));
 if(op==='removeItem'){await query('DELETE FROM favorites WHERE user_id=$1 AND product_id=$2',[user.id,id(params.id)]);return {removed:true};}
 const productId=id(body.productId);if(!(await query('SELECT id FROM products WHERE id=$1 AND active=true',[productId])).rowCount)fail('Product not found',404,'NOT_FOUND');
 await query('INSERT INTO favorites(user_id,product_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[user.id,productId]);return {productId};
}
