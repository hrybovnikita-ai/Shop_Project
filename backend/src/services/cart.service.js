import { query,transaction } from '../config/database.js';
import { id,integer,text,fail } from '../utils/validation.js';
export async function execute(op,{user,body={},params={}}) {
 if(op==='get')return (await query('SELECT id,product_id,size,color,quantity FROM cart_items WHERE user_id=$1 ORDER BY id',[user.id])).rows;
 return transaction(async db=>{
 await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
 if(op==='removeItem'){await db.query('DELETE FROM cart_items WHERE id=$1 AND user_id=$2',[id(params.id),user.id]);return {removed:true};}
 const quantity=integer(body.quantity,'Quantity',1,99);
 if(op==='updateItem'){const r=await db.query('UPDATE cart_items SET quantity=$1 WHERE id=$2 AND user_id=$3 RETURNING *',[quantity,id(params.id),user.id]);if(!r.rowCount)fail('Cart item not found',404,'NOT_FOUND');return r.rows[0];}
 const productId=id(body.productId);const size=text(body.size,'Size',50);const color=text(body.color,'Color',50);
 const p=(await db.query('SELECT * FROM products WHERE id=$1 AND active=true',[productId])).rows[0];
 if(!p)fail('Product not found',404,'NOT_FOUND');if(!p.sizes.includes(size)||!p.colors.includes(color))fail('Unavailable size or color');if(quantity>p.stock)fail('Insufficient stock',409,'OUT_OF_STOCK');
 return (await db.query('INSERT INTO cart_items(user_id,product_id,size,color,quantity) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,product_id,size,color) DO UPDATE SET quantity=LEAST(99,cart_items.quantity+EXCLUDED.quantity) RETURNING *',[user.id,productId,size,color,quantity])).rows[0];
 });
}
