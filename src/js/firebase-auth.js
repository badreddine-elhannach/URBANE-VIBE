import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function onAuthChanged(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signUpWithEmail(name, email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
  }
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-fatal if verification email rate limit triggers
  }
  return cred;
}

export async function signInWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutUser() {
  return signOut(auth);
}

export async function syncUserProfile(user, fallbackLang, localWishlist) {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName,
        email: data.email,
        preferredLanguage: data.preferredLanguage || fallbackLang,
        wishlistIds: Array.isArray(data.wishlistIds) ? data.wishlistIds : [],
      };
    }

    if (!user.emailVerified) {
      return null;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Member').slice(0, 80);
    const email = (user.email || 'member@urbanvibe.studio').slice(0, 160);
    const boundedWishlist = localWishlist.filter((id) => typeof id === 'string').slice(0, 50);

    await setDoc(docRef, {
      uid: user.uid,
      displayName,
      email,
      preferredLanguage: fallbackLang,
      wishlistIds: boundedWishlist,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName,
      email,
      preferredLanguage: fallbackLang,
      wishlistIds: boundedWishlist,
    };
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function saveWishlistToFirestore(user, wishlistIds, fallbackLang) {
  if (!user || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const bounded = wishlistIds.filter((id) => typeof id === 'string').slice(0, 50);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await syncUserProfile(user, fallbackLang, bounded);
      return;
    }
    await updateDoc(docRef, {
      wishlistIds: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLanguageToFirestore(user, lang) {
  if (!user || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return;
    await updateDoc(docRef, {
      preferredLanguage: lang,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createFirestoreOrder(user, order, paymentMethodCode) {
  if (!user || !user.emailVerified) return;
  const orderId = `${order.orderNumber.toLowerCase()}-${Date.now()}`;
  const path = `orders/${orderId}`;
  const docRef = doc(db, 'orders', orderId);
  const itemCount = Math.min(
    100,
    Math.max(1, order.items.reduce((sum, item) => sum + item.quantity, 0))
  );
  const itemsSummary = order.items
    .map((item) => `${item.name} (${item.size} x${item.quantity})`)
    .join(', ')
    .slice(0, 1000);

  try {
    await setDoc(docRef, {
      orderNumber: order.orderNumber.slice(0, 20),
      userId: user.uid,
      customerName: order.customerName.slice(0, 100),
      email: order.email.slice(0, 160),
      shippingAddress: order.shippingAddress.slice(0, 240),
      paymentMethod: paymentMethodCode,
      itemCount,
      itemsSummary,
      total: Number(order.total),
      status: 'confirmed',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrders(uid) {
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        orderNumber: String(data.orderNumber || ''),
        customerName: String(data.customerName || ''),
        email: String(data.email || ''),
        shippingAddress: String(data.shippingAddress || ''),
        paymentMethod: data.paymentMethod === 'cod' ? 'cod' : 'card',
        itemCount: Number(data.itemCount || 1),
        itemsSummary: String(data.itemsSummary || ''),
        total: Number(data.total || 0),
        status: data.status || 'confirmed',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
