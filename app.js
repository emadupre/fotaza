require("dotenv").config({ quiet: true });
const express = require("express");
const session = require("express-session");
const path = require("path");
const sequelize = require("./config/database");
const { Usuario } = require("./models");
const {
  paginasDeError,
  noEncontrado,
  falloInterno,
} = require("./middlewares/errores");

const app = express();

// estaticos
app.use(express.static(path.join(__dirname, "public")));

// para las sesiones
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }, // va true cuando esté en produccion
  }),
);

// middlewares
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// usuario de la sesión para todas las vistas; una cuenta inactivada pierde la sesión al instante
app.use(async (req, res, next) => {
  res.locals.usuario = null;
  if (!req.session.usuario) return next();

  try {
    const u = await Usuario.findByPk(req.session.usuario.id, {
      attributes: ["id", "nombre", "rol", "cuenta_activa"],
    });
    if (!u || !u.cuenta_activa) {
      return req.session.destroy(() => res.redirect("/login"));
    }
    req.session.usuario = { id: u.id, nombre: u.nombre, rol: u.rol };
    res.locals.usuario = req.session.usuario; // el layout lo usa para armar el menú
    next();
  } catch (error) {
    next(error);
  }
});

// mensaje de una sola vez (se muestra tras un redirect y se descarta)
app.use((req, res, next) => {
  res.locals.aviso = (req.session && req.session.aviso) || null;
  if (req.session) delete req.session.aviso;

  // si el redirect lleva un aviso, se guarda la sesión ANTES de redirigir
  const redirigir = res.redirect.bind(res);
  res.redirect = (...args) => {
    if (!req.session || !req.session.aviso) return redirigir(...args);
    req.session.save(() => redirigir(...args));
  };
  next();
});

// convierte los res.status(4xx/5xx).send("texto") en páginas con el diseño del sitio
app.use(paginasDeError);

// vistas pug
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// rutas
app.use("/", require("./routes/homeRoutes"));
app.use("/", require("./routes/authRoutes"));
app.use("/", require("./routes/perfilRoutes"));
app.use("/", require("./routes/publicacionRoutes"));
app.use("/", require("./routes/busquedaRoutes"));
app.use("/", require("./routes/validadorRoutes"));
app.use("/", require("./routes/notificacionRoutes"));
app.use("/", require("./routes/mensajeRoutes"));
app.use("/", require("./routes/coleccionRoutes"));
app.use("/", require("./routes/denunciaRoutes"));

// 404 y 500 (Express 5 envía acá también los errores de funciones async)
app.use(noEncontrado);
app.use(falloInterno);

//sync bd y arrancar el servidor
const PORT = process.env.PORT || 3000;

sequelize
  .authenticate()
  .then(() => {
    console.log("Conexion establecida");
    return sequelize.sync({ force: false, alter: false });
  })
  .then(() => {
    console.log("Base de datos sincronizada");
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Error:", err);
  });
