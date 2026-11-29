
import { useCallback, useEffect, useMemo, useState } from "react";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";

import { obtenerUsuario } from "../services/auth";

import "../styles/MensajesArtista.css";

async function leerRespuesta(respuesta) {
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw new Error(
      datos.message || `Error HTTP ${respuesta.status}`
    );
  }

  return datos;
}

export default function MensajesArtista() {
  const usuario = obtenerUsuario();
  const miId = Number(usuario?.id);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mensajes, setMensajes] = useState([]);

  const [contactoId, setContactoId] = useState(null);
  const [respuesta, setRespuesta] = useState("");

  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  // Obtener mensajes desde Aiven
  const obtenerMensajes = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const respuesta = await fetch(
        "/api/mensajes/mios",
        {
          credentials: "same-origin",
          cache: "no-store"
        }
      );

      const datos = await leerRespuesta(respuesta);

      if (!Array.isArray(datos)) {
        throw new Error("Respuesta de mensajes inválida");
      }

      setMensajes(datos);

    } catch (err) {
      console.error("Error consultando mensajes:", err);
      setError(err.message);

    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    obtenerMensajes();
  }, [obtenerMensajes]);

  // Agrupar mensajes por persona
  const conversaciones = useMemo(() => {
    const grupos = new Map();

    for (const mensaje of mensajes) {
      const id = Number(mensaje.contacto_id);

      if (!Number.isSafeInteger(id) || id <= 0) {
        continue;
      }

      if (!grupos.has(id)) {
        grupos.set(id, {
          id,
          nombre: mensaje.contacto_nombre,
          mensajes: []
        });
      }

      grupos.get(id).mensajes.push(mensaje);
    }

    return Array.from(grupos.values()).reverse();
  }, [mensajes]);

  const conversacionActual =
    conversaciones.find((c) => c.id === contactoId) || null;

  // Abrir conversación completa
  const abrirChat = (conversacion) => {
    setContactoId(conversacion.id);
    setRespuesta("");
    setAviso("");
  };

  // Responder desde la sesión del artista
  const responder = async () => {
    if (
      !conversacionActual ||
      !respuesta.trim() ||
      enviando
    ) {
      return;
    }

    if (respuesta.trim().length > 2000) {
      setError("El mensaje no puede superar 2000 caracteres");
      return;
    }

    setEnviando(true);
    setError("");
    setAviso("");

    try {
      const respuestaServidor = await fetch(
        "/api/mensajes/responder",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            receptor_id: conversacionActual.id,
            mensaje: respuesta.trim()
          })
        }
      );

      const datos = await leerRespuesta(respuestaServidor);

      setRespuesta("");
      setAviso(datos.message);

      await obtenerMensajes();

    } catch (err) {
      console.error("Error enviando respuesta:", err);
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

      <main className="mensajes-container">

        {/* LISTA DE CONVERSACIONES */}
        <aside className="lista-chats">

          <h2>Mensajes</h2>

          <button
            type="button"
            onClick={obtenerMensajes}
            disabled={cargando}
          >
            {cargando ? "Actualizando..." : "Actualizar"}
          </button>

          {cargando && (
            <p>Cargando conversaciones...</p>
          )}

          {!cargando &&
            !error &&
            conversaciones.length === 0 && (
              <p>Todavía no tienes mensajes.</p>
            )}

          {conversaciones.map((conversacion) => {
            const ultimo =
              conversacion.mensajes.at(-1);

            return (
              <button
                type="button"
                key={conversacion.id}
                className="chat-item"
                onClick={() => abrirChat(conversacion)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  cursor: "pointer",
                  border:
                    contactoId === conversacion.id
                      ? "1px solid #d4af37"
                      : "1px solid transparent"
                }}
              >
                <h3>{conversacion.nombre}</h3>

                <p>
                  {ultimo?.mensaje || "Sin mensajes"}
                </p>
              </button>
            );
          })}

        </aside>

        {/* CONVERSACIÓN SELECCIONADA */}
        <section className="chat-panel">

          {error && (
            <p role="alert" style={{ color: "#ffaaaa" }}>
              {error}
            </p>
          )}

          {aviso && (
            <p role="status" style={{ color: "#d4af37" }}>
              {aviso}
            </p>
          )}

          {conversacionActual ? (
            <>
              <h2>{conversacionActual.nombre}</h2>

              <div
                className="chat-mensajes"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  maxHeight: 380,
                  overflowY: "auto",
                  padding: "15px 0"
                }}
              >
                {conversacionActual.mensajes.map((mensaje) => {
                  const esMio =
                    Number(mensaje.remitente_id) === miId;

                  return (
                    <div
                      key={mensaje.id}
                      className={
                        esMio
                          ? "mensaje-propio"
                          : "mensaje-recibido"
                      }
                      style={{
                        alignSelf: esMio
                          ? "flex-end"
                          : "flex-start",
                        maxWidth: "85%",
                        padding: "12px 16px",
                        borderRadius: 12,
                        overflowWrap: "anywhere",
                        background: esMio
                          ? "#d4af37"
                          : "#29364a",
                        color: esMio
                          ? "#111"
                          : "#fff"
                      }}
                    >
                      <p style={{ margin: 0 }}>
                        {mensaje.mensaje}
                      </p>
                    </div>
                  );
                })}
              </div>

              <textarea
                placeholder="Escribe tu respuesta..."
                value={respuesta}
                maxLength={2000}
                onChange={(e) =>
                  setRespuesta(e.target.value)
                }
              />

              <button
                type="button"
                onClick={responder}
                disabled={enviando || !respuesta.trim()}
              >
                {enviando
                  ? "Enviando..."
                  : "Enviar respuesta"}
              </button>
            </>
          ) : (
            <h2>Selecciona una conversación</h2>
          )}

        </section>

      </main>

      <Footer />

    </div>
  );
}
