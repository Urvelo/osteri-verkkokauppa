const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { defineSecret, defineString } = require('firebase-functions/params');
const { HttpsError, onCall, onRequest } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const Stripe = require('stripe');

initializeApp();
setGlobalOptions({ region: 'europe-west1' });

const db = getFirestore();
const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY');
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET');
const publicSiteUrl = defineString('PUBLIC_SITE_URL');
const shippingFeeCents = defineString('SHIPPING_FEE_CENTS', { default: '0' });

function stripeClient() {
  return new Stripe(stripeSecretKey.value());
}

function siteUrl() {
  const value = publicSiteUrl.value();
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('PUBLIC_SITE_URL ei ole kelvollinen URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
    throw new Error('PUBLIC_SITE_URL pitää käyttää HTTPS-yhteyttä.');
  }
  return parsed.origin;
}

exports.createCheckoutSession = onCall({ secrets: [stripeSecretKey] }, async (request) => {
  const requestedItems = request.data && request.data.items;
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 30) {
    throw new HttpsError('invalid-argument', 'Ostoskorin sisältö ei kelpaa.');
  }

  const seen = new Set();
  const lineItems = [];
  for (const item of requestedItems) {
    if (!item || typeof item.id !== 'string' || item.id.length > 150
      || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20
      || seen.has(item.id)) {
      throw new HttpsError('invalid-argument', 'Tuote tai määrä ei kelpaa.');
    }
    seen.add(item.id);

    const snapshot = await db.collection('products').doc(item.id).get();
    if (!snapshot.exists || snapshot.data().active !== true) {
      throw new HttpsError('failed-precondition', 'Yksi tuotteista ei ole enää saatavilla.');
    }
    const product = snapshot.data();
    const amount = Math.round(Number(product.price) * 100);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100000000) {
      throw new HttpsError('failed-precondition', `Tuotteen "${product.name}" hinta ei kelpaa.`);
    }

    lineItems.push({
      quantity: item.quantity,
      price_data: {
        currency: 'eur',
        unit_amount: amount,
        product_data: {
          name: String(product.name).slice(0, 250),
          ...(product.description ? { description: String(product.description).slice(0, 500) } : {}),
          ...(product.imageUrl && /^https:\/\//i.test(product.imageUrl) ? { images: [product.imageUrl] } : {}),
        },
      },
    });
  }

  let origin;
  try {
    origin = siteUrl();
  } catch (error) {
    throw new HttpsError('failed-precondition', error.message);
  }

  const shippingAmount = Number(shippingFeeCents.value());
  if (!Number.isInteger(shippingAmount) || shippingAmount < 0 || shippingAmount > 10000000) {
    throw new HttpsError('failed-precondition', 'Toimituskulun asetus ei kelpaa.');
  }

  try {
    const session = await stripeClient().checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      success_url: `${origin}/?checkout=success`,
      cancel_url: `${origin}/?checkout=cancelled`,
      billing_address_collection: 'required',
      shipping_address_collection: { allowed_countries: ['FI'] },
      shipping_options: [{
        shipping_rate_data: {
          type: 'fixed_amount',
          fixed_amount: { amount: shippingAmount, currency: 'eur' },
          display_name: 'Toimitus',
        },
      }],
      phone_number_collection: { enabled: true },
      metadata: {
        productIds: [...seen].join(',').slice(0, 500),
        userId: request.auth?.uid || '',
      },
    });
    return { url: session.url };
  } catch (error) {
    console.error('Stripe-kassaa ei voitu luoda:', error);
    throw new HttpsError('internal', 'Maksukassaa ei voitu avata. Yritä myöhemmin uudelleen.');
  }
});

exports.stripeWebhook = onRequest({ secrets: [stripeSecretKey, stripeWebhookSecret] }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  let event;
  try {
    event = stripeClient().webhooks.constructEvent(
      req.rawBody,
      req.headers['stripe-signature'],
      stripeWebhookSecret.value(),
    );
  } catch (error) {
    console.warn('Stripe-webhookin allekirjoitus ei kelpaa:', error.message);
    res.status(400).send('Invalid signature');
    return;
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    if (session.payment_status !== 'paid') {
      res.status(200).send('Payment not completed');
      return;
    }

    try {
      const stripe = stripeClient();
      const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });
      await db.collection('orders').doc(session.id).set({
        status: 'paid',
        currency: session.currency,
        total: session.amount_total / 100,
        customer: {
          name: session.customer_details?.name || '',
          email: session.customer_details?.email || '',
          phone: session.customer_details?.phone || '',
          address: session.customer_details?.address || null,
        },
        userId: session.metadata?.userId || null,
        items: lineItems.data.map((item) => ({
          name: item.description || 'Tuote',
          quantity: item.quantity || 0,
          total: (item.amount_total || 0) / 100,
        })),
        stripeSessionId: session.id,
        createdAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    } catch (error) {
      console.error('Maksetun tilauksen tallennus epäonnistui:', error);
      res.status(500).send('Order save failed');
      return;
    }
  }

  res.status(200).send('Received');
});

exports.submitReturnRequest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Kirjaudu sisään ennen palautuspyynnön lähettämistä.');
  }

  const orderId = typeof request.data?.orderId === 'string' ? request.data.orderId : '';
  const reason = typeof request.data?.reason === 'string' ? request.data.reason : '';
  const description = typeof request.data?.description === 'string'
    ? request.data.description.trim().slice(0, 2000)
    : '';
  const allowedReasons = new Set(['changed-mind', 'damaged', 'wrong-item', 'other']);

  if (!orderId || orderId.length > 200 || !allowedReasons.has(reason)) {
    throw new HttpsError('invalid-argument', 'Palautuspyynnön tiedot eivät kelpaa.');
  }

  const orderRef = db.collection('orders').doc(orderId);
  const order = await orderRef.get();
  if (!order.exists || order.data().userId !== request.auth.uid) {
    throw new HttpsError('permission-denied', 'Tilausta ei löydy tältä asiakastililtä.');
  }

  const returnRef = await db.collection('returns').add({
    orderId,
    userId: request.auth.uid,
    reason,
    description,
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: returnRef.id };
});
