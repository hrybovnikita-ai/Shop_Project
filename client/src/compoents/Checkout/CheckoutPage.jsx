import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Apple, CreditCard, Lock, CircleCheck } from 'lucide-react';
import { api } from '../../api';
import './CheckoutPage.css';

const METHODS = [
  { id: 'apple_pay', label: 'Apple Pay' },
  { id: 'google_pay', label: 'Google Pay' },
  { id: 'mastercard', label: 'Mastercard' },
  { id: 'visa', label: 'VISA' },
];

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function formatCardNumber(value) {
  return onlyDigits(value).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function formatExpiry(value) {
  const digits = onlyDigits(value).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function luhnValid(number) {
  const digits = onlyDigits(number);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function expiryValid(value) {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const exp = new Date(year, month, 0, 23, 59, 59);
  return exp >= now;
}

function GoogleG() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.1 35.2 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.6-6.5 7.1l.1.1 6.2 5.2C36.6 39.1 44 34 44 24c0-1.3-.1-2.5-.4-3.5z" />
    </svg>
  );
}

function MethodMark({ id }) {
  if (id === 'apple_pay') return <Apple size={22} />;
  if (id === 'google_pay') return <GoogleG />;
  if (id === 'mastercard') {
    return (
      <span className="checkout-mc" aria-hidden="true">
        <i /><i />
      </span>
    );
  }
  return <span className="checkout-visa">VISA</span>;
}

export default function CheckoutPage({ user, cart, products, onOrdered }) {
  const navigate = useNavigate();
  const [method, setMethod] = useState('visa');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    shippingName: user?.name || 'TEST USER',
    shippingAddress: '123 Demo Street',
    shippingCity: 'Kyiv',
    shippingPhone: user?.phone || '+380000000000',
    note: '',
    cardholderName: user?.name || 'TEST USER',
    cardNumber: '4242 4242 4242 4242',
    expiry: '12/30',
    cvv: '123',
  });

  const lines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((p) => p.id === item.id);
          if (!product) return null;
          return { ...item, product, lineTotal: Number(product.price) * item.quantity };
        })
        .filter(Boolean),
    [cart, products],
  );

  const total = lines.reduce((sum, line) => sum + line.lineTotal * 100, 0) / 100;
  const walletSelected = method === 'apple_pay' || method === 'google_pay';

  if (!user) return <Navigate to="/account" replace state={{ from: '/checkout' }} />;

  if (!lines.length) {
    return (
      <main className="checkout-page">
        <section className="checkout-shell checkout-empty">
          <h1>Checkout</h1>
          <p>Your bag is empty. Select a size on a product, then Add to Cart or Buy Now.</p>
          <Link to="/shop">Browse the collection</Link>
        </section>
      </main>
    );
  }

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    if (!form.shippingName.trim() || !form.shippingAddress.trim() || !form.shippingCity.trim() || !form.shippingPhone.trim()) {
      return 'Please complete the shipping address.';
    }
    if (walletSelected) return '';
    if (!form.cardholderName.trim()) return 'Enter the cardholder name.';
    if (!luhnValid(form.cardNumber)) return 'Enter a valid test card number (e.g. 4242 4242 4242 4242).';
    if (!expiryValid(form.expiry)) return 'Enter a valid expiration date (MM/YY).';
    if (!/^\d{3,4}$/.test(form.cvv)) return 'Enter a valid CVV.';
    return '';
  };

  const payNow = async (event) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    setError('');
    try {
      // Demo authorization only — card fields never leave the browser / are not sent to the API.
      await new Promise((resolve) => window.setTimeout(resolve, 650));

      const last4 = onlyDigits(form.cardNumber).slice(-4) || '0000';
      const methodLabel = METHODS.find((item) => item.id === method)?.label || method;
      const paymentNote = walletSelected
        ? `Demo payment authorized via ${methodLabel}. No real charge.`
        : `Demo payment authorized via ${methodLabel} ****${last4}. No real charge. Card details were not stored.`;

      const order = await api('/orders', 'POST', {
        shippingName: form.shippingName.trim(),
        shippingAddress: form.shippingAddress.trim(),
        shippingCity: form.shippingCity.trim(),
        shippingPhone: form.shippingPhone.trim(),
        note: [form.note.trim(), paymentNote].filter(Boolean).join(' | '),
      });

      await onOrdered?.();
      navigate(`/checkout/success/${order.id}`, {
        replace: true,
        state: { order, method: methodLabel, total: Number(order.total) },
      });
    } catch (err) {
      setError(err.message || 'Checkout failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="checkout-page">
      <section className="checkout-shell">
        <h1>Checkout</h1>
        <p className="checkout-lead">Choose your payment method</p>

        {error && <p className="checkout-alert" role="alert">{error}</p>}

        <div className="checkout-methods" role="radiogroup" aria-label="Payment method">
          {METHODS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={method === item.id}
              className={`checkout-method${method === item.id ? ' is-active' : ''}`}
              onClick={() => setMethod(item.id)}
            >
              <MethodMark id={item.id} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <form className="checkout-form" onSubmit={payNow}>
          <div className="checkout-panel">
            <h2>Shipping address</h2>
            <label>
              Full name
              <input required value={form.shippingName} onChange={(e) => setField('shippingName', e.target.value)} autoComplete="name" />
            </label>
            <label>
              Street address
              <input required value={form.shippingAddress} onChange={(e) => setField('shippingAddress', e.target.value)} autoComplete="street-address" />
            </label>
            <div className="checkout-row">
              <label>
                City
                <input required value={form.shippingCity} onChange={(e) => setField('shippingCity', e.target.value)} autoComplete="address-level2" />
              </label>
              <label>
                Phone
                <input required value={form.shippingPhone} onChange={(e) => setField('shippingPhone', e.target.value)} autoComplete="tel" />
              </label>
            </div>
          </div>

          {!walletSelected && (
            <div className="checkout-panel">
              <h2>Card details</h2>
              <label>
                Cardholder name
                <input required value={form.cardholderName} onChange={(e) => setField('cardholderName', e.target.value)} autoComplete="cc-name" />
              </label>
              <label>
                Card number
                <div className="checkout-input-icon">
                  <CreditCard size={18} aria-hidden="true" />
                  <input
                    required
                    inputMode="numeric"
                    value={form.cardNumber}
                    onChange={(e) => setField('cardNumber', formatCardNumber(e.target.value))}
                    autoComplete="cc-number"
                    placeholder="4242 4242 4242 4242"
                  />
                </div>
              </label>
              <div className="checkout-row">
                <label>
                  Expiration date
                  <input
                    required
                    inputMode="numeric"
                    value={form.expiry}
                    onChange={(e) => setField('expiry', formatExpiry(e.target.value))}
                    autoComplete="cc-exp"
                    placeholder="MM/YY"
                  />
                </label>
                <label>
                  CVV
                  <input
                    required
                    inputMode="numeric"
                    value={form.cvv}
                    onChange={(e) => setField('cvv', onlyDigits(e.target.value).slice(0, 4))}
                    autoComplete="cc-csc"
                    placeholder="123"
                  />
                </label>
              </div>
            </div>
          )}

          {walletSelected && (
            <div className="checkout-panel">
              <p className="checkout-wallet-note">
                {method === 'apple_pay' ? 'Apple Pay' : 'Google Pay'} is simulated for this demo. No wallet charge is made.
              </p>
            </div>
          )}

          <div className="checkout-summary">
            <h2>Order summary</h2>
            {lines.map((line) => (
              <article key={line.key} className="checkout-summary-item">
                <img src={line.product.image} alt={line.product.name} />
                <div>
                  <h3>{line.product.name}</h3>
                  <p>Size: {line.size} · Quantity: {line.quantity}</p>
                </div>
                <strong>${line.lineTotal.toFixed(2)}</strong>
              </article>
            ))}
            <div className="checkout-total">
              <span>Total</span>
              <strong>${total.toFixed(2)}</strong>
            </div>
          </div>

          <button className="checkout-pay" disabled={busy} type="submit">
            <Lock size={18} aria-hidden="true" />
            {busy ? 'Authorizing...' : `Pay $${total.toFixed(2)}`}
          </button>
          <p className="checkout-disclaimer">
            <CircleCheck size={16} aria-hidden="true" />
            Demo payment · No real charges
          </p>
        </form>
      </section>
    </main>
  );
}
