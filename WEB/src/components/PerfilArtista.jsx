
import { useEffect, useState } from "react";
import "../styles/PerfilArtista.css";

export default function PerfilArtista({ cerrar }) {
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;

    const obtenerPerfil = async () => {
      try {
        const respuesta = await fetch(
          "/api/artista/mi-perfil",
          {
            credentials: "same-origin",
            cache: "no-store"
          }
        );

        const datos = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok) {
          throw new Error(
            datos.message ||
            `Error al consultar perfil (${respuesta.status})`
          );
        }

        if (activo) {
          setPerfil(datos);
        }

      } catch (err) {
        if (activo) {
          setError(err.message);
        }

      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    obtenerPerfil();

    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="perfil-artista-overlay">

      <section
        className="perfil-artista-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="perfil-artista-titulo"
      >

        <div className="perfil-artista-encabezado">
          <div>
            <h2 id="perfil-artista-titulo">
              Mi Perfil
            </h2>

            <p>Información de tu cuenta de artista</p>
          </div>

          <button
            type="button"
            className="perfil-artista-cerrar"
            onClick={cerrar}
            aria-label="Cerrar perfil"
          >
            ✕
          </button>
        </div>

        {cargando && (
          <p className="perfil-artista-cargando">
            Cargando perfil...
          </p>
        )}

        {error && (
          <p className="perfil-artista-error" role="alert">
            {error}
          </p>
        )}

        {!cargando && perfil && (
          <>
            <div className="perfil-artista-avatar">

              {perfil.foto ? (
                <img
                  src={perfil.foto}
                  alt="Foto del artista"
                />
              ) : (
                <span>
                  {perfil.nombre?.charAt(0).toUpperCase() || "A"}
                </span>
              )}

            </div>

            <div className="perfil-artista-datos">

              <div>
                <label>Nombre</label>
                <p>{perfil.nombre}</p>
              </div>

              <div>
                <label>Correo electrónico</label>
                <p>{perfil.correo}</p>
              </div>

              <div>
                <label>Tipo de cuenta</label>
                <p>Artista</p>
              </div>

              <div>
                <label>Estado de cuenta</label>
                <p>
                  {perfil.estado === "aprobado"
                    ? "Aprobado"
                    : perfil.estado === "pendiente"
                      ? "Pendiente"
                      : perfil.estado === "rechazado"
                        ? "Rechazado"
                        : "No disponible"}
                </p>
              </div>

            </div>

            <button
              type="button"
              className="perfil-artista-cancelar"
              onClick={cerrar}
              style={{
                width: "100%",
                marginTop: 15,
                padding: 12,
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
                color: "#fff",
                background: "#39465b"
              }}
            >
              Cerrar
            </button>
          </>
        )}

      </section>
    </div>
  );
}
