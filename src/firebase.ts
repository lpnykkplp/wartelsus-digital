import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Single authorized administrator configuration (Spark Plan compatible, zero billing)
export const AUTHORIZED_ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'benylakz19@gmail.com'
)
  .toLowerCase()
  .trim();

export const AUTHORIZED_ADMIN_UID = (
  import.meta.env.VITE_ADMIN_UID || ''
).trim();

export function isUserAuthorizedAdmin(user: User | null): boolean {
  if (!user) return false;
  if (!user.emailVerified) return false;
  const email = (user.email || '').toLowerCase().trim();
  if (email !== AUTHORIZED_ADMIN_EMAIL) return false;
  if (AUTHORIZED_ADMIN_UID && user.uid !== AUTHORIZED_ADMIN_UID) return false;
  return true;
}

// Startup Firestore connection validation
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error(
        'Koneksi Firestore gagal: klien offline. Periksa konfigurasi Firebase Anda.'
      );
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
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
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error: ', serialized);
  throw new Error(serialized);
}

export function formatFirestoreErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('permission-denied') || raw.includes('insufficient permissions')) {
    return 'Akses ditolak oleh aturan keamanan Firestore. Pastikan Anda masuk dengan akun administrator terotorisasi dan data sesuai format.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Kuota harian gratis Firestore (Spark Plan) telah tercapai. Kuota akan direset keesokan hari.';
  }
  if (raw.includes('the client is offline') || raw.includes('unavailable')) {
    return 'Koneksi ke Cloud Firestore terputus. Periksa jaringan internet Anda lalu coba lagi.';
  }
  try {
    const parsed = JSON.parse(raw) as FirestoreErrorInfo;
    if (parsed && parsed.error) {
      return formatFirestoreErrorMessage(new Error(parsed.error));
    }
  } catch {
    // Plain error string
  }
  return raw || 'Terjadi kesalahan saat berkomunikasi dengan Cloud Firestore.';
}
