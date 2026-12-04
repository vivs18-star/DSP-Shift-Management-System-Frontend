import { isNumericString } from '@api/utils/checkNumeric';
import { IDBPDatabase, openDB } from 'idb';

import { b64ToBuf, bufToB64 } from './base64';

export { bufToB64 };

// ===== DB CONFIG =====
const VITE_IND_DB_NAME = import.meta.env.VITE_DB_NAME || 'nurse-appointment';
/*
IDB Versoin History
version < 4 : Table[visits, meta, statistics, keys]
version 4 : Table[visits, meta, statistics, keys, patients]
version = 5 : Table[visits, meta, statistics, keys, patients, notifications]
*/
const DB_VERSION = 11; // add shiftMedicalProfessionalVisits store
// const DEVICE_KEY_ID = import.meta.env.VITE_DEVICE_KEY_ID || 'device-key';
const VITE_IND_DB_TABLE = import.meta.env.VITE_IND_DB_TABLE || 'visits';
type DB = IDBPDatabase;
// Text helpers
const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Generate random IV (12 bytes for AES-GCM)
const randomIV = () => {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  return iv;
};
class SecureDB {
  private dbPromise: Promise<DB>;
  private static readonly RSA_KEY_ID = 'rsa-keypair';
  private static readonly AES_KEY_ID = 'wrapped-aes-key';
  constructor() {
    this.dbPromise = openDB(VITE_IND_DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // MAIN DATA STORE
        if (!db.objectStoreNames.contains(VITE_IND_DB_TABLE)) {
          const store = db.createObjectStore(VITE_IND_DB_TABLE, {
            keyPath: 'id',
            autoIncrement: true
          });
          store.createIndex('synced', 'synced');
        }
        // META STORE
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }

        // STATISTICS STORE
        if (oldVersion < 3 && db.objectStoreNames.contains('statistics')) {
          db.deleteObjectStore('statistics');
        }
        if (!db.objectStoreNames.contains('statistics')) {
          db.createObjectStore('statistics');
        }

        // KEYS STORE
        if (!db.objectStoreNames.contains('keys')) {
          db.createObjectStore('keys');
        }

        if (!db.objectStoreNames.contains('patients')) {
          db.createObjectStore('patients', {
            keyPath: 'id'
          });
        }

        // NOTIFICATIONS STORE
        if (oldVersion < 6 && db.objectStoreNames.contains('notifications')) {
          db.deleteObjectStore('notifications');
        }
        if (!db.objectStoreNames.contains('notifications')) {
          db.createObjectStore('notifications', {
            keyPath: 'id',
            autoIncrement: true
          });
        }

        //System Settings store
        if (oldVersion < 7 && db.objectStoreNames.contains('systemSettings')) {
          db.deleteObjectStore('systemSettings');
        }
        if (!db.objectStoreNames.contains('systemSettings')) {
          db.createObjectStore('systemSettings', { keyPath: 'key' });
        }

        // v8-9 created these stores WITHOUT keyPath; secureDB.put needs keyPath:'id'
        // Drop and recreate on upgrade to v10 so the put contract works.
        if (oldVersion < 10) {
          for (const name of [
            'shiftCarePlanSnapshots',
            'shiftCarePlanItems',
            'shiftCarePlanPriorCache',
            'shiftEvidence'
          ] as const) {
            if (db.objectStoreNames.contains(name)) {
              db.deleteObjectStore(name);
            }
          }
        }
        if (!db.objectStoreNames.contains('shiftCarePlanSnapshots')) {
          db.createObjectStore('shiftCarePlanSnapshots', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('shiftCarePlanItems')) {
          db.createObjectStore('shiftCarePlanItems', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('shiftCarePlanPriorCache')) {
          db.createObjectStore('shiftCarePlanPriorCache', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('shiftEvidence')) {
          db.createObjectStore('shiftEvidence', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('shiftMedicalProfessionalVisits')) {
          db.createObjectStore('shiftMedicalProfessionalVisits', {
            keyPath: 'id'
          });
        }
      }
    });
  }

  // ----------------------------------------------------
  // 1. GET OR CREATE NON-EXTRACTABLE RSA KEYPAIR
  // ----------------------------------------------------
  private async getOrCreateRSAKeyPair(): Promise<{
    privateKey: CryptoKey;
    publicKey: CryptoKey;
  }> {
    const db = await this.dbPromise;
    // Try to load previously-stored keys
    const stored = await db.get('keys', SecureDB.RSA_KEY_ID);

    if (stored) {
      // stored.publicJwk is the exported public JWK (safe to store)
      // stored.privateKey is the CryptoKey object (structured-cloned)
      if (stored.privateKey && stored.publicKey) {
        // privateKey was stored as a CryptoKey (structured-cloned) — reuse it
        const privateKey = stored.privateKey as CryptoKey;

        // import public key from JWK to get usable CryptoKey (extractable true)
        const publicKey = await crypto.subtle.importKey(
          'jwk',
          stored.publicKey,
          { name: 'RSA-OAEP', hash: 'SHA-256' },
          true,
          ['encrypt', 'wrapKey']
        );

        return { privateKey, publicKey };
      }

      // fallback if structure unexpected: remove entry and regenerate below
    }

    // Generate new RSA pair:
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      false, // make keys non-extractable by default
      ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']
    );

    const privateKey = keyPair.privateKey;
    const publicKey = keyPair.publicKey;

    // export only public key (JWK) for storage / reuse
    const publicJWK = await crypto.subtle.exportKey('jwk', publicKey);

    // Persist into IndexedDB:
    // - store publicJWK (so other contexts can re-import public key)
    // - store privateKey CryptoKey itself (structured-clone) so we can use it later to unwrap
    await db.put(
      'keys',
      { publicKey: publicJWK, privateKey },
      SecureDB.RSA_KEY_ID
    );

    return { privateKey, publicKey };
  }

  // ----------------------------------------------------
  // 2. GET OR CREATE AES KEY (WRAPPED STORAGE)
  // ----------------------------------------------------
  /**
   * The AES key unwrapped from the stored wrapped bytes, reused while those
   * bytes are unchanged (#1122). Every encrypt/decrypt used to re-import the
   * RSA public key and RSA-unwrap the AES key: on `/dsp/main` the first sync
   * decrypts every visit and client row, so the access-token read in front of
   * `GET /visit/me/active` and `GET /announcements/me` queued behind hundreds
   * of RSA operations, and the header pill / Clock In stayed on "Loading
   * shift" while the announcements sat on skeleton tiles. The wrapped bytes
   * are still read on every call, so a key regenerated by another tab or
   * cleared on logout is picked up instead of the cached one.
   */
  private cachedAesKey: { wrapped: string; key: Promise<CryptoKey> } | null =
    null;

  private async getOrCreateKey(): Promise<CryptoKey> {
    const db = await this.dbPromise;

    const storedWrapped: unknown = await db.get('keys', SecureDB.AES_KEY_ID);
    const cached = this.cachedAesKey;
    if (
      cached &&
      typeof storedWrapped === 'string' &&
      cached.wrapped === storedWrapped
    ) {
      try {
        return await cached.key;
      } catch {
        if (this.cachedAesKey === cached) this.cachedAesKey = null;
      }
    }

    const { privateKey, publicKey } = await this.getOrCreateRSAKeyPair();
    const wrappedKeyB64 = await db.get('keys', SecureDB.AES_KEY_ID);

    if (wrappedKeyB64) {
      try {
        const wrappedKey = b64ToBuf(wrappedKeyB64);

        // Unwrap AES key using the stored private CryptoKey
        const keyPromise = crypto.subtle.unwrapKey(
          'raw',
          wrappedKey,
          privateKey,
          { name: 'RSA-OAEP' },
          { name: 'AES-GCM', length: 256 },
          true,
          ['encrypt', 'decrypt']
        );
        const entry = { wrapped: String(wrappedKeyB64), key: keyPromise };
        this.cachedAesKey = entry;
        try {
          return await keyPromise;
        } catch (error) {
          if (this.cachedAesKey === entry) this.cachedAesKey = null;
          throw error;
        }
      } catch {
        console.warn('SecureDB: stale wrapped AES key detected, regenerating.');
        await db.delete('keys', SecureDB.AES_KEY_ID);
      }
    }

    // Create new AES key
    const aesKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    // Wrap the AES key using RSA publicKey and store wrapped bytes
    const wrapped = await crypto.subtle.wrapKey('raw', aesKey, publicKey, {
      name: 'RSA-OAEP'
    });

    const wrappedB64 = bufToB64(wrapped);
    await db.put('keys', wrappedB64, SecureDB.AES_KEY_ID);
    this.cachedAesKey = { wrapped: wrappedB64, key: Promise.resolve(aesKey) };
    return aesKey;
  }

  // -----------------------------
  // AES KEY MANAGEMENT
  // -----------------------------

  // private async getOrCreateKey(): Promise<CryptoKey> {
  //   const db = await this.dbPromise;
  //   const stored = await db.get('keys', DEVICE_KEY_ID);

  //   if (stored) {
  //     return crypto.subtle.importKey(
  //       'raw',
  //       b64ToBuf(stored),
  //       { name: 'AES-GCM' },
  //       true,
  //       ['encrypt', 'decrypt']
  //     );
  //   }

  //   const key = await crypto.subtle.generateKey(
  //     { name: 'AES-GCM', length: 256 },
  //     true, // extractable: false = HIGH SECURITY
  //     ['encrypt', 'decrypt']
  //   );

  //   const rawKey = await crypto.subtle.exportKey('raw', key);
  //   await db.put('keys', bufToB64(rawKey), DEVICE_KEY_ID);

  //   return key;
  // }

  // -----------------------------
  // ENCRYPT / DECRYPT HELPERS
  // -----------------------------

  private async preprocessData(value: unknown): Promise<unknown> {
    if (value instanceof Blob) {
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(value);
      });
    }
    if (Array.isArray(value)) {
      return Promise.all(value.map((item) => this.preprocessData(item)));
    }
    if (value !== null && typeof value === 'object') {
      const newObj: Record<string, unknown> = {};
      const obj = value as Record<string, unknown>;
      for (const key in obj) {
        newObj[key] = await this.preprocessData(obj[key]);
      }
      return newObj;
    }
    return value;
  }

  async encrypt<T>(value: T) {
    const processedValue = await this.preprocessData(value);
    const key = await this.getOrCreateKey();
    const iv = randomIV();
    const encoded = encoder.encode(JSON.stringify(processedValue));

    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoded
    );

    const ivB64 = bufToB64(iv);
    const cipherB64 = bufToB64(cipherBuf);
    return `${ivB64}.${cipherB64}`;
  }

  async decrypt<T>(data: string) {
    const key = await this.getOrCreateKey();
    const [ivB64, cipherB64] = data.split('.');

    const iv = new Uint8Array(b64ToBuf(ivB64));
    const cipher = b64ToBuf(cipherB64);

    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipher
    );
    return JSON.parse(decoder.decode(plainBuf)) as T;
  }

  // -----------------------------
  // PUBLIC API (USABLE ANYWHERE)
  // -----------------------------

  async set<T>(store: string, value: T, key?: IDBValidKey) {
    const db = await this.dbPromise;
    const encrypted = await this.encrypt(value);
    return db.put(store, encrypted, key);
  }

  async get<T>(store: string, key: IDBValidKey) {
    const db = await this.dbPromise;
    const encrypted = await db.get(store, key);
    if (!encrypted) return null;
    const dataToDecrypt = encrypted.data ? encrypted.data : encrypted;
    //in some tables we are not storing id in value, so we have to decrypt whole value.
    return this.decrypt<T>(dataToDecrypt);
  }

  async getAll<T>(store: string) {
    const db = await this.dbPromise;
    const rows = await db.getAll(store);
    const results: T[] = [];
    for (const e of rows) {
      try {
        const decrypted = await this.decrypt<T>(e.data);
        results.push({
          ...decrypted,
          ...(store === 'notifications' ? { id: e.id.toString() } : {}),
          ...(store === VITE_IND_DB_TABLE && isNumericString(e.id.toString())
            ? { tempId: e.id }
            : {})
        } as T);
      } catch {
        console.warn(
          `SecureDB: failed to decrypt row in "${store}" (id=${e.id}), skipping stale entry.`
        );
      }
    }
    return results;
  }

  async delete(store: string, key: IDBValidKey) {
    const db = await this.dbPromise;
    return db.delete(store, key);
  }

  async deleteMany(store: string, ids: IDBValidKey[]) {
    const db = await this.dbPromise;
    const tx = db.transaction(store, 'readwrite');
    for (const id of ids) {
      tx.store.delete(id);
    }
    await tx.done;
  }

  async add<T>(store: string, value: T) {
    const db = await this.dbPromise;
    const { id } = value as { id?: IDBValidKey };
    const encrypted = await this.encrypt(value);
    return db.add(store, { ...(id && { id }), data: encrypted });
  }

  // -----------------------------
  // put() → insert or update (encrypted)
  // -----------------------------
  async put<T>(store: string, value: T, key?: IDBValidKey) {
    const db = await this.dbPromise;
    const encrypted = await this.encrypt(value);
    return db.put(store, { id: key, data: encrypted });
  }

  async setMeta<T>(key: string, value: T) {
    const db = await this.dbPromise;

    const tx = db.transaction('meta', 'readwrite');
    const store = tx.objectStore('meta');

    store.put({ key, value });

    return tx.done;
  }

  async getMeta<T>(key: string): Promise<T | null> {
    const db = await this.dbPromise;

    const tx = db.transaction('meta', 'readonly');
    const store = tx.objectStore('meta');

    const result = await store.get(key);
    return result ? (result.value as T) : null;
  }

  async deleteMeta(key: string) {
    const db = await this.dbPromise;

    const tx = db.transaction('meta', 'readwrite');
    const store = tx.objectStore('meta');

    store.delete(key);

    return tx.done;
  }

  async getAllMeta() {
    const db = await this.dbPromise;

    const tx = db.transaction('meta', 'readonly');
    const store = tx.objectStore('meta');

    const items = await store.getAll();
    return items; // already in plain text
  }
  async clearStore(storeName: string): Promise<void> {
    const db = await this.dbPromise;

    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);

    await store.clear();
    await tx.done;
  }
  async bulkAdd<T>(storeName: string, items: T[]): Promise<void> {
    const db = await this.dbPromise;
    // 1. Pre-encrypt everything BEFORE transaction
    const encryptedItems = [];

    for (const item of items) {
      try {
        const enc = await this.encrypt<T>(item); // OK here
        encryptedItems.push(enc);
      } catch (err) {
        console.error('Encryption failed for item:', item, err);
        throw err; // stop early
      }
    }

    // 2. Start transaction
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);

    // 3. Bulk insert without ANY await
    for (const [i, enc] of encryptedItems.entries()) {
      const item = items[i] as { id: IDBValidKey };
      store.add({ id: item.id, data: enc });
    }

    // 4. Final single await
    await tx.done;
  }

  async bulkAddKeyValueData<T>(storeName: string, items: T[]): Promise<void> {
    const db = await this.dbPromise;
    // 1. Pre-encrypt everything BEFORE transaction
    const encryptedItems = [];

    for (const item of items) {
      try {
        const enc = await this.encrypt((item as { value: unknown }).value); // OK here
        encryptedItems.push(enc);
      } catch (err) {
        console.error('Encryption failed for item:', item, err);
        throw err; // stop early
      }
    }

    // 2. Start transaction
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);

    // 3. Bulk insert without ANY await
    for (const [i, enc] of encryptedItems.entries()) {
      const item = items[i] as { key: IDBValidKey; value: unknown };
      store.put({ key: item.key, data: enc });
    }

    // 4. Final single await
    await tx.done;
  }

  async clearDatabase() {
    const db = await this.dbPromise;
    // The `keys` store is wiped below: never reuse the old AES key afterwards.
    this.cachedAesKey = null;
    const storeNames = db.objectStoreNames;
    // Create a transaction for all stores
    const tx = db.transaction(storeNames, 'readwrite');

    // Clear each store
    for (const storeName of storeNames) {
      await tx.objectStore(storeName).clear();
    }

    await tx.done;
  }

  /** Clears user data but keeps `keys`, so this instance stays usable without a reload. */
  async clearUserDataStores() {
    const db = await this.dbPromise;
    const storeNames = Array.from(db.objectStoreNames).filter(
      (name) => name !== 'keys'
    );
    if (storeNames.length === 0) return;
    const tx = db.transaction(storeNames, 'readwrite');
    for (const storeName of storeNames) {
      await tx.objectStore(storeName).clear();
    }
    await tx.done;
  }
}

// Create SINGLE GLOBAL INSTANCE
export const secureDB = new SecureDB();
