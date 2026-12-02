// mongosh: la imagen de MongoDB ejecuta esta semilla al inicializar su volumen.
const tienda = db.getSiblingDB("tienda_nosql");
const categorias = ["Audio", "Iluminación", "Accesorios", "Hogar"];
const ids = categorias.map((name, index) => {
  const _id = ObjectId("68000000000000000000000" + index);
  tienda.categories.updateOne(
    { _id },
    { $setOnInsert: { name, createdAt: new Date(), updatedAt: new Date() } },
    { upsert: true },
  );
  return _id;
});
const productos = [
  [
    "Audífonos Arco",
    0,
    189900,
    16,
    "arco",
    "Almohadillas suaves y un arco de aluminio para acompañar tus sesiones de escucha.",
    { Color: "Marfil", Conexión: "Bluetooth", Autonomía: "32 horas" },
  ],
  [
    "Lámpara Domo",
    1,
    149000,
    4,
    "domo",
    "Una lámpara de mesa de luz cálida con pantalla de metal en acabado terracota.",
    { Color: "Terracota", Material: "Acero", Temperatura: "2700 K" },
  ],
  [
    "Morral Sendero",
    2,
    129900,
    12,
    "sendero",
    "Lona resistente de color salvia, bolsillo frontal y correas ajustables para recorrer la ciudad.",
    { Color: "Salvia", Capacidad: "18 L", Material: "Lona" },
  ],
  [
    "Botella Bruma",
    2,
    69900,
    8,
    "bruma",
    "Botella térmica de acero con tapa de rosca y acabado mate en lila.",
    { Color: "Lila", Capacidad: "600 ml", Material: "Acero inoxidable" },
  ],
  [
    "Parlante Órbita",
    0,
    114900,
    5,
    "orbita",
    "Un parlante portátil con cubierta textil y asa para llevar tu música contigo.",
    { Color: "Carbón", Conexión: "Bluetooth", Potencia: "10 W" },
  ],
  [
    "Taza Miel",
    3,
    45000,
    18,
    "miel",
    "Una taza de gres con asa redonda y esmalte ocre para tu café de la mañana.",
    { Color: "Ocre", Capacidad: "320 ml", Material: "Gres" },
  ],
  ["Tornamesa Surco", 0, 349900, 7, "surco", "Base de nogal y dos velocidades para escuchar discos de vinilo.", {"Material":"Nogal","Velocidades":"33 y 45 rpm"}],
  ["Radio Alba", 0, 89900, 11, "alba", "Radio portátil de sintonía analógica con dial frontal.", {"Bandas":"AM/FM","Color":"Crema"}],
  ["Micrófono Pulso", 0, 159900, 8, "pulso", "Micrófono de escritorio con soporte para grabar voz.", {"Conexión":"USB","Patrón":"Cardioide"}],
  ["Auriculares Eco", 0, 119900, 14, "eco", "Auriculares compactos con estuche de carga de bolsillo.", {"Color":"Blanco","Conexión":"Bluetooth"}],
  ["Flexo Latón", 1, 179900, 6, "flexo", "Lámpara articulada para dirigir la luz sobre el escritorio.", {"Acabado":"Latón","Casquillo":"E27"}],
  ["Lámpara Pliegue", 1, 169900, 9, "pliegue", "Pantalla colgante plisada que difunde la luz sobre la mesa.", {"Color":"Crema","Diámetro":"32 cm"}],
  ["Linterna Bosque", 1, 59900, 15, "bosque", "Linterna de mano con cuerpo metálico para llevar de paseo.", {"Color":"Verde","Recarga":"USB-C"}],
  ["Tote Arena", 2, 49900, 20, "arena", "Tela de algodón y asas largas para cargar libros o compras.", {"Material":"Lona","Capacidad":"14 L"}],
  ["Paraguas Cobre", 2, 54900, 13, "cobre", "Paraguas plegable de tono teja con correa de muñeca.", {"Color":"Teja","Diámetro":"92 cm"}],
  ["Billetera Siena", 2, 74900, 9, "siena", "Billetera plegable de cuero con espacio para seis tarjetas.", {"Material":"Cuero","Color":"Café"}],
  ["Reloj Minuto", 2, 199900, 5, "minuto", "Reloj de pulsera con esfera sencilla y acabado plateado.", {"Movimiento":"Cuarzo","Caja":"38 mm"}],
  ["Florero Brote", 3, 65900, 12, "brote", "Florero cerámico verde salvia para tallos y flores cortadas.", {"Material":"Cerámica","Altura":"20 cm"}],
  ["Bandeja Ronda", 3, 84900, 8, "ronda", "Bandeja circular de nogal con borde elevado para servir.", {"Material":"Nogal","Diámetro":"28 cm"}],
  ["Jarra Ámbar", 3, 79900, 10, "ambar", "Jarra de vidrio ámbar para servir agua o bebidas frías.", {"Material":"Vidrio","Capacidad":"1 L"}],
  ["Reloj Meridiano", 3, 99900, 7, "meridiano", "Reloj analógico de pared con esfera clara de fácil lectura.", {"Color":"Crema","Diámetro":"30 cm"}],
  ["Casetera Cinta",0,134900,8,"cinta","Reproductor portátil de casetes con salida para audífonos.",{"Conexión":"3,5 mm","Color":"Plata"}],
  ["Luz de lectura Luciérnaga",1,39900,17,"luciernaga","Luz de pinza con cuello ajustable para leer al anochecer.",{"Alimentación":"USB","Color":"Amarillo"}],
  ["Cartuchera Índigo",2,29900,18,"indigo","Estuche de tela con cremallera para lápices y marcadores.",{"Material":"Lona","Color":"Azul marino"}],
  ["Estuche Oliva",2,34900,13,"oliva","Carcasa rígida con interior suave para proteger tus gafas.",{"Interior":"Microfibra","Color":"Oliva"}],
  ["Cuaderno Naranja",2,24900,22,"naranja","Cuaderno de tapa dura con encuadernación en espiral.",{"Formato":"A5","Hojas":80}],
  ["Báscula Gramo",3,89900,9,"gramo","Báscula digital compacta con función de tara para la cocina.",{"Capacidad":"5 kg","Precisión":"1 g"}],
  ["Tabla Roble",3,64900,11,"roble","Tabla de corte de madera clara para preparar y servir alimentos.",{"Material":"Roble","Largo":"30 cm"}],
  ["Tetera Nube",3,99900,6,"nube","Tetera esmaltada de color marfil con asa superior.",{"Capacidad":"900 ml","Material":"Acero esmaltado"}],
  ["Frutero Laguna",3,72900,12,"laguna","Cuenco bajo de gres azul para presentar fruta en la mesa.",{"Diámetro":"25 cm","Material":"Gres"}],
];
productos.forEach(
  ([name, cat, price, stock, image, description, attributes], index) => {
    const _id = ObjectId("6810" + String(index).padStart(20, "0"));
    const date = new Date(Date.UTC(2026, 0, 10 - index));
    tienda.products.updateOne(
      { _id },
      {
        $setOnInsert: {
          name,
          categoryId: ids[cat],
          price,
          stock,
          description,
          attributes,
          images: ["/assets/" + image + ".webp"],
          active: true,
          createdAt: date,
          updatedAt: date,
        },
      },
      { upsert: true },
    );
  },
);
