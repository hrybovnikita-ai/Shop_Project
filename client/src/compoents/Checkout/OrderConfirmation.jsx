import { Link, useLocation, useParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import './CheckoutPage.css';

export default function OrderConfirmation() {
  const { orderId } = useParams();
  const location = useLocation();
  const order = location.state?.order;
  const method = location.state?.method || 'Demo payment';
  const total = Number(location.state?.total ?? order?.total ?? 0);

  return (
    <main className="confirm-page">
      <section className="confirm-card" aria-live="polite">
        <div className="confirm-badge" aria-hidden="true">
          <Check size={34} strokeWidth={3} />
        </div>
        <h1>Payment successful</h1>
        <p>Your demo payment was authorized and the order was saved to PostgreSQL.</p>
        <p>
          Order <strong>#{orderId}</strong>
          {total ? <> · ${total.toFixed(2)}</> : null}
        </p>
        <p>{method} · No real charge · Card details were not stored</p>
        <div className="confirm-actions">
          <Link className="primary" to="/orders">View orders</Link>
          <Link className="secondary" to="/shop">Continue shopping</Link>
        </div>
      </section>
    </main>
  );
}
