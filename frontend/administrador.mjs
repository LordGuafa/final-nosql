import { createRequire } from "node:module";

const require = createRequire(
  new URL("../services/users-service/package.json", import.meta.url),
);
const mongoose = require("mongoose");
const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Indica el correo de una cuenta registrada en esta tienda.");
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  const result = await mongoose.connection
    .collection("users")
    .updateOne({ email }, { $set: { role: "administrador" } });
  if (!result.matchedCount)
    throw new Error(
      "No se encontró la cuenta. Regístrala primero en la tienda.",
    );
  console.log("Rol administrador asignado. Cierra sesión y vuelve a ingresar.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
