export async function startStripeCheckout(app, items) {
  if (!items.length) throw new Error('Ostoskori on tyhjä.');
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const functions = getFunctions(app, 'europe-west1');
  const createSession = httpsCallable(functions, 'createCheckoutSession');
  const result = await createSession({
    items: items.map(({ id, quantity }) => ({ id, quantity })),
  });

  if (!result.data?.url || typeof result.data.url !== 'string') {
    throw new Error('Maksupalvelu ei palauttanut kassalinkkiä.');
  }

  window.location.assign(result.data.url);
}
