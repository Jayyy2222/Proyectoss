const admin = require("firebase-admin");
const path = require("path");

// El archivo de credenciales de Firebase debe estar en backend/database/serviceAccountKey.json
// o bien en la ruta especificada por GOOGLE_APPLICATION_CREDENTIALS.
const serviceAccountPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.join(__dirname, "serviceAccountKey.json");

let serviceAccount;
try {
  serviceAccount = require(serviceAccountPath);
} catch (error) {
  throw new Error(
    `No se pudo cargar el archivo de credenciales de Firebase en ${serviceAccountPath}. ` +
    "Coloque el JSON de la cuenta de servicio o establezca GOOGLE_APPLICATION_CREDENTIALS."
  );
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

module.exports = { admin, db };