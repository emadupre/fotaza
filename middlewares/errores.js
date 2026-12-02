const TITULOS = {
  400: "No pudimos completar la acción",
  401: "Necesitás iniciar sesión",
  403: "No tenés acceso a esto",
  404: "No encontramos lo que buscabas",
  500: "Algo salió mal",
};

function datosDeError(req, codigo, mensaje) {
  const conSesion = !!(req.session && req.session.usuario);

  // volver solo si la página anterior es de este mismo sitio
  let volver = null;
  try {
    const anterior = req.get("Referer");
    if (anterior && new URL(anterior).host === req.get("host"))
      volver = anterior;
  } catch (e) {
    volver = null;
  }

  return {
    codigo,
    titulo: TITULOS[codigo] || (codigo >= 500 ? TITULOS[500] : TITULOS[400]),
    mensaje,
    pedirLogin: !conSesion && (codigo === 401 || codigo === 403), // sin sesión, se resuelve entrando
    volver,
  };
}

// convierte cualquier res status en una página con el diseño
function paginasDeError(req, res, next) {
  const enviar = res.send.bind(res);
  res.send = (cuerpo) => {
    const tipo = res.get("Content-Type");
    const esTexto =
      typeof cuerpo === "string" &&
      !cuerpo.trimStart().startsWith("<") &&
      (!tipo || /text\/(html|plain)/.test(tipo));
    if (res.statusCode < 400 || !esTexto) return enviar(cuerpo);

    res.render(
      "error",
      datosDeError(req, res.statusCode, cuerpo),
      (err, html) => enviar(err ? cuerpo : html),
    );
  };
  next();
}

// 404: ninguna ruta respondió
function noEncontrado(req, res) {
  res.status(404).send("La página que buscás no existe o fue eliminada.");
}

// 500: error no capturado
function falloInterno(err, req, res, next) {
  console.error(err);
  if (res.headersSent) return next(err);
  res
    .status(500)
    .send("Algo salió mal de nuestro lado. Probá de nuevo en un momento.");
}

module.exports = { paginasDeError, noEncontrado, falloInterno };
