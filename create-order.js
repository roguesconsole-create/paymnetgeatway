// api/create-order.js
// Vercel serverless function. Creates a Cashfree order using your secret key
// (kept safely on the server, never sent to the browser) and returns a
// payment_session_id that the front-end uses to open Cashfree's checkout.

export default async function handler(req, res) {
  // Allow the browser to call this from your site
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { courseId, courseTitle, amount, name, email, phone, siteUrl } = req.body || {};

    if (!courseId || !courseTitle || !amount || !phone || !siteUrl) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID;
    const CASHFREE_SECRET_KEY = process.env.CASHFREE_SECRET_KEY;
    const CASHFREE_ENV = (process.env.CASHFREE_ENV || 'SANDBOX').toUpperCase();

    if (!CASHFREE_APP_ID || !CASHFREE_SECRET_KEY) {
      return res.status(500).json({ error: 'Server is missing Cashfree API keys. Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY as environment variables in Vercel.' });
    }

    const baseUrl = CASHFREE_ENV === 'PRODUCTION'
      ? 'https://api.cashfree.com'
      : 'https://sandbox.cashfree.com';

    // Unique order id: course id + timestamp + random digits
    const orderId = `ASGCRS${Date.now()}${Math.floor(Math.random() * 9000 + 1000)}`;

    // A simple, valid customer_id (letters/numbers only, Cashfree requires this)
    const customerId = `cust${Date.now()}`;

    const returnUrl = `${siteUrl}?order_id={order_id}&course=${encodeURIComponent(courseId)}`;

    const response = await fetch(`${baseUrl}/pg/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-version': '2023-08-01',
        'x-client-id': CASHFREE_APP_ID,
        'x-client-secret': CASHFREE_SECRET_KEY,
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: 'INR',
        order_note: courseTitle,
        customer_details: {
          customer_id: customerId,
          customer_name: name || 'Customer',
          customer_email: email || 'customer@example.com',
          customer_phone: phone,
        },
        order_meta: {
          return_url: returnUrl,
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ error: data.message || 'Cashfree order creation failed', details: data });
    }

    return res.status(200).json({
      orderId: data.order_id,
      paymentSessionId: data.payment_session_id,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Server error creating order', details: String(err) });
  }
}
