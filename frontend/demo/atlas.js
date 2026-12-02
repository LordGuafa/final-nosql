// Este proceso ejecuta únicamente el cliente mongosh.
try {
  const uri = process.env.MONGO_URI;
  const target = new URL(uri);
  if (target.protocol !== "mongodb+srv:" ||
      !target.hostname.endsWith(".mongodb.net") ||
      target.pathname !== "/tienda_nosql") {
    throw new Error("URI");
  }
  db = connect(uri);
  db.runCommand({ ping: 1 });
  load("/init/catalogo.js");
  print("Atlas conectado. Catálogo inicializado en tienda_nosql.");
} catch (error) {
  print("No se pudo preparar Atlas. Revisa la URI SRV, la base tienda_nosql, los permisos y la IP autorizada.");
  quit(1);
}
