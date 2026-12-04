const STORAGE_KEY = 'store-template-cart-v1';

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) =>
      item && typeof item.id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0
    );
  } catch {
    return [];
  }
}

let items = readCart();

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function getCart() {
  return items;
}

export function addToCart(product) {
  const existing = items.find((item) => item.id === product.id);
  if (existing) existing.quantity = Math.min(existing.quantity + 1, 20);
  else items.push({ id: product.id, name: product.name, price: product.price, imageUrl: product.imageUrl || '', quantity: 1 });
  persist();
}

export function changeQuantity(id, amount) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;
  item.quantity += amount;
  items = items.filter((entry) => entry.quantity > 0);
  persist();
}

export function clearCart() {
  items = [];
  persist();
}

export function cartCount() {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function cartTotal() {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
}
