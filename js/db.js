const DB_NAME = "RX_Maintenance_DB";
const DB_VERSION = 1;
const STORE_NAME = "inspections";

let db = null;

function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("numeroSerie", "numeroSerie", { unique: false });
        store.createIndex("fecha", "fecha", { unique: false });
      }
    };

    request.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };

    request.onerror = (e) => {
      reject("Error al abrir IndexedDB: " + e.target.error);
    };
  });
}

function saveInspectionRecord(record) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject("Base de datos no inicializada.");
      return;
    }
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(true);
    req.onerror = (e) => reject(e.target.error);
  });
}

function getAllInspections() {
  if (!db) return Promise.resolve([]);
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
  });
}

function deleteInspectionRecord(id) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject("Base de datos no inicializada.");
      return;
    }
    const tx = db.transaction(STORE_NAME, "readwrite");
    const req = tx.objectStore(STORE_NAME).delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = (e) => reject(e.target.error);
  });
}
