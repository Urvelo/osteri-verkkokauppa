import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore/lite';

function productsCollection(db) {
  return collection(db, 'products');
}

export async function getProducts(db, includeHidden = false) {
  const baseQuery = includeHidden
    ? query(productsCollection(db), orderBy('name'))
    : query(productsCollection(db), where('active', '==', true));
  const snapshot = await getDocs(baseQuery);
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((product) => includeHidden || product.active === true)
    .sort((a, b) => a.name.localeCompare(b.name, 'fi'));
}

function normalizeProduct(input) {
  const name = String(input.name || '').trim();
  const price = Number(input.price);
  const description = String(input.description || '').trim();
  const imageUrl = String(input.imageUrl || '').trim();

  if (!name || name.length > 120) throw new Error('Anna tuotteelle nimi (enintään 120 merkkiä).');
  if (!Number.isFinite(price) || price <= 0) throw new Error('Hinnan pitää olla yli 0 euroa.');
  if (description.length > 2000) throw new Error('Kuvaus on liian pitkä.');
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) {
    throw new Error('Kuvan URL-osoitteen pitää alkaa https://');
  }

  return { name, price: Math.round(price * 100) / 100, description, imageUrl, active: input.active === true };
}

export async function saveProduct(db, id, input) {
  const product = normalizeProduct(input);
  if (id) {
    await updateDoc(doc(db, 'products', id), { ...product, updatedAt: serverTimestamp() });
    return id;
  }

  const result = await addDoc(productsCollection(db), {
    ...product,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return result.id;
}

export async function removeProduct(db, id) {
  await deleteDoc(doc(db, 'products', id));
}
