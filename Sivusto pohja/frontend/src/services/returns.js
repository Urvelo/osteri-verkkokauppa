export async function submitReturnRequest(app, request) {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const functions = getFunctions(app, 'europe-west1');
  const submit = httpsCallable(functions, 'submitReturnRequest');
  const result = await submit(request);
  return result.data;
}
