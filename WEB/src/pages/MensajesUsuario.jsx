
import { useCallback, useEffect, useMemo, useState } from "react";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";

import { obtenerUsuario } from "../services/auth";

import "../styles/Home.css";
import "../styles/MensajesUsuario.css";
import { useLocation } from "react-router-dom";

async function procesarRespuesta(respuesta) {
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw new Error(
      datos.message || `Error HTTP ${respuesta.status}`
    );
  }

  return datos;
}

export default function MensajesUsuario() {
  const usuario = obtenerUsuario();
  const miId = Number(usuario?.id);
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [artistas, setArtistas] = useState([]);
  const [mensajes, setMensajes] = useState([]);
  const [artistaId, setArtistaId] = useState(null);

  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const cargarDatos = useCallback(async (inicial = false) => {
    if (inicial) {
      setCargando(true);
    } else {
      setActualizando(true);
    }

    setError("");

    try {
      const [respuestaArtistas, respuestaMensajes] =
        await Promise.all([
          fetch("/api/usuario/artistas", {
            credentials: "same-origin",
            cache: "no-store"
          }),
          fetch("/api/usuario/mensajes", {
            credentials: "same-origin",
            cache: "no-store"
          })
        ]);

      const listaArtistas =
        await procesarRespuesta(respuestaArtistas);

      const listaMensajes =
        await procesarRespuesta(respuestaMensajes);

      if (
        !Array.isArray(listaArtistas) ||
        !Array.isArray(listaMensajes)
      ) {
        throw new Error("El servidor devolvió datos inválidos");
      }

      setArtistas(listaArtistas);
      setMensajes(listaMensajes);

    } catch (err) {
      console.error("Error cargando mensajes:", err);
      setError(err.message);

    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos(true);
  }, [cargarDatos]);

  // Seleccionar automáticamente al artista
  // desde el botón Contactar de una obra
  useEffect(() => {
    const idRecibido = Number(location.state?.artistaId);

    if (
      Number.isSafeInteger(idRecibido) &&
      idRecibido > 0 &&
      idRecibido !== miId
    ) {
      setArtistaId(idRecibido);
      setTexto("");
      setAviso("");
    }
  }, [location.state, miId]);

  // Identificar conversaciones existentes
  const contactos = useMemo(() => {
    const mapa = new Map();

    for (const artista of artistas) {
      mapa.set(Number(artista.id), {
        ...artista,
        id: Number(artista.id)
      });
    }

    // Conservar conversaciones con artistas existentes,
    // aunque ya no aparezcan en la lista de aprobados.
    for (const mensaje of mensajes) {
      const id = Number(mensaje.contacto_id);

      if (
        Number.isSafeInteger(id) &&
        id > 0 &&
        !mapa.has(id)
      ) {
        mapa.set(id, {
          id,
          nombre: `Artista #${id}`,
          foto: null
        });
      }
    }

    return Array.from(mapa.values());
  }, [artistas, mensajes]);

  const contactosFiltrados = contactos.filter((artista) =>
    artista.nombre
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase())
  );

  const artistaActual =
    contactos.find((artista) => artista.id === artistaId) ||
    null;

  const conversacion = mensajes.filter(
    (mensaje) => Number(mensaje.contacto_id) === artistaId
  );

  const abrirChat = (artista) => {
    setArtistaId(artista.id);
    setTexto("");
    setAviso("");
  };

  const enviarMensaje = async (e) => {
    e.preventDefault();

    if (!artistaActual || !texto.trim() || enviando) {
      return;
    }

    if (texto.trim().length > 2000) {
      setError("El mensaje no debe superar 2000 caracteres");
      return;
    }

    setEnviando(true);
    setError("");
    setAviso("");

    try {
      const respuesta = await fetch(
        "/api/usuario/mensajes",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            artista_id: artistaActual.id,
            mensaje: texto.trim()
          })
        }
      );

      const datos = await procesarRespuesta(respuesta);

      setTexto("");
      setAviso(datos.message);

      await cargarDatos();

    } catch (err) {
      console.error("Error enviando mensaje:", err);
      setError(err.message);

    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="home-page">

      <Navbar
        openSidebar={() => setSidebarOpen(true)}
      />

      <Sidebar
        isOpen={sidebarOpen}
        closeSidebar={() => setSidebarOpen(false)}
      />

      <main className="mensajes-usuario">

        <div className="mensajes-usuario-header">
          <h1>Mis Mensajes</h1>
          <p>
            Comunícate con los artistas de Death-Art.
          </p>
        </div>

        <div className="mensajes-usuario-layout">

          {/* LISTA DE ARTISTAS */}
          <aside className="mensajes-usuario-contactos">

            <div className="mensajes-usuario-contactos-header">
              <h2>Artistas</h2>

              <button
                type="button"
                onClick={() => cargarDatos()}
                disabled={actualizando || cargando}
              >
                {actualizando
                  ? "Actualizando..."
                  : "Actualizar"}
              </button>
            </div>

            <input
              type="search"
              placeholder="Buscar artista..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />

            {cargando && <p>Cargando artistas...</p>}

            {!cargando && contactosFiltrados.length === 0 && (
              <p>No se encontraron artistas.</p>
            )}

            <div className="mensajes-usuario-lista">
              {contactosFiltrados.map((artista) => {
                const ultimos = mensajes.filter(
                  (m) => Number(m.contacto_id) === artista.id
                );

                const ultimo = ultimos.at(-1);

                return (
                  <button
                    type="button"
                    key={artista.id}
                    className={
                      "mensajes-usuario-contacto" +
                      (artistaId === artista.id
                        ? " activo"
                        : "")
                    }
                    onClick={() => abrirChat(artista)}
                  >
                    <div className="mensajes-usuario-avatar">
                      {artista.foto ? (
                        <img
                          src={artista.foto}
                          alt=""
                        />
                      ) : (
                        artista.nombre.charAt(0).toUpperCase()
                      )}
                    </div>

                    <div>
                      <strong>{artista.nombre}</strong>
                      <p>
                        {ultimo
                          ? ultimo.mensaje
                          : "Iniciar conversación"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* CHAT */}
          <section className="mensajes-usuario-chat">

            {error && (
              <p
                className="mensajes-usuario-error"
                role="alert"
              >
                {error}
              </p>
            )}

            {aviso && (
              <p
                className="mensajes-usuario-aviso"
                role="status"
              >
                {aviso}
              </p>
            )}

            {artistaActual ? (
              <>
                <div className="mensajes-usuario-chat-header">
                  <h2>{artistaActual.nombre}</h2>
                  <p>Conversación con el artista</p>
                </div>

                <div className="mensajes-usuario-historial">
                  {conversacion.length === 0 && (
                    <p className="mensajes-usuario-vacio">
                      Aún no tienen mensajes.
                      Escribe el primero.
                    </p>
                  )}

                  {conversacion.map((mensaje) => {
                    const propio =
                      Number(mensaje.remitente_id) === miId;

                    return (
                      <div
                        key={mensaje.id}
                        className={
                          "mensajes-usuario-burbuja " +
                          (propio ? "propio" : "recibido")
                        }
                      >
                        <p>{mensaje.mensaje}</p>
                      </div>
                    );
                  })}
                </div>

                <form
                  className="mensajes-usuario-form"
                  onSubmit={enviarMensaje}
                >
                  <textarea
                    placeholder="Escribe un mensaje..."
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    maxLength={2000}
                    rows={3}
                  />

                  <button
                    type="submit"
                    disabled={enviando || !texto.trim()}
                  >
                    {enviando
                      ? "Enviando..."
                      : "Enviar mensaje"}
                  </button>
                </form>
              </>
            ) : (
              <div className="mensajes-usuario-sin-chat">
                <h2>Selecciona un artista</h2>
                <p>
                  Elige un artista para consultar
                  sus mensajes o comenzar una conversación.
                </p>
              </div>
            )}

          </section>
        </div>

      </main>

      <Footer />
    </div>
  );
}
