
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import "../styles/PostCard.css";

const API = "https://death-art.onrender.com";

export default function PostCard({ post }) {
  const navigate = useNavigate();

  const [mostrarObra, setMostrarObra] = useState(false);

  // Obtener la imagen de la obra
  const imagenObra = post.imagen
    ? post.imagen.startsWith("http")
      ? post.imagen
      : `${API}/uploads/obras/${post.imagen}`
    : "";

  // Obtener la foto del artista
  const fotoArtista = post.foto
    ? post.foto.startsWith("http")
      ? post.foto
      : `${API}/uploads/perfiles/${post.foto}`
    : "/user.png";

  // Abrir imagen en grande
  const abrirObra = () => {
    if (!imagenObra) return;

    setMostrarObra(true);
  };

  // Cerrar imagen
  const cerrarObra = () => {
    setMostrarObra(false);
  };

  // Cerrar con ESC y bloquear scroll de fondo
  useEffect(() => {
    if (!mostrarObra) return;

    const scrollAnterior = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const manejarTecla = (event) => {
      if (event.key === "Escape") {
        cerrarObra();
      }
    };

    window.addEventListener("keydown", manejarTecla);

    return () => {
      document.body.style.overflow = scrollAnterior;

      window.removeEventListener(
        "keydown",
        manejarTecla
      );
    };
  }, [mostrarObra]);

  // Ir al chat con el artista
  
  // Abrir directamente la conversación
  // con el artista de la obra seleccionada
  const contactarArtista = () => {
    const artistaId = Number(post.artista_id);

    if (!Number.isSafeInteger(artistaId) || artistaId <= 0) {
      alert("No se pudo identificar al artista.");
      return;
    }

    navigate("/mensajes-usuario", {
      state: {
        artistaId,
        artistaNombre: post.nombre,
        obraTitulo: post.titulo
      }
    });
  };


  return (
    <>
      <div className="post-card">

        {/* INFORMACIÓN DEL ARTISTA */}
        <div className="post-header">

          <div className="post-user">

            <img
              className="avatar"
              src={fotoArtista}
              alt={post.nombre || "Artista"}
            />

            <div>
              <h3>{post.nombre}</h3>

              <span className="post-date">
                {post.fecha}
              </span>
            </div>

          </div>

        </div>

        {/* IMAGEN DE LA OBRA */}
        <div className="post-image-container">

          {imagenObra ? (
            <img
              className="post-image"
              src={imagenObra}
              alt={post.titulo}
              loading="lazy"
              onClick={abrirObra}
              style={{ cursor: "zoom-in" }}
            />
          ) : (
            <div className="post-sin-imagen">
              Imagen no disponible
            </div>
          )}

          {imagenObra && (
            <div className="post-overlay">

              <button
                type="button"
                onClick={abrirObra}
              >
                Ver Obra
              </button>

            </div>
          )}

        </div>

        {/* INFORMACIÓN DE LA PUBLICACIÓN */}
        <div className="post-body">

          <h2>{post.titulo}</h2>

          <h4>{post.categoria}</h4>

          <p>{post.descripcion}</p>

        </div>

        {/* ÚNICO BOTÓN: CONTACTAR */}
        <div className="post-footer">

          <button
            type="button"
            onClick={contactarArtista}
          >
            Contactar
          </button>

        </div>

      </div>

      {/* VISUALIZADOR DE OBRA EN GRANDE */}
      {mostrarObra &&
        createPortal(
          <div
            className="obra-visor-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                cerrarObra();
              }
            }}
          >

            <div
              className="obra-visor-contenido"
              role="dialog"
              aria-modal="true"
              aria-label={`Visualización de ${post.titulo}`}
            >

              {/* BOTÓN PARA CERRAR */}
              <button
                type="button"
                className="obra-visor-cerrar"
                onClick={cerrarObra}
                aria-label="Cerrar visualizador"
              >
                ✕
              </button>

              {/* IMAGEN COMPLETA */}
              <div className="obra-visor-imagen-container">

                <img
                  src={imagenObra}
                  alt={post.titulo}
                  className="obra-visor-imagen"
                />

              </div>

              {/* DATOS DE LA OBRA */}
              <div className="obra-visor-info">

                <h2>{post.titulo}</h2>

                <p className="obra-visor-artista">
                  Por {post.nombre}
                </p>

                {post.categoria && (
                  <span className="obra-visor-categoria">
                    {post.categoria}
                  </span>
                )}

                {post.descripcion && (
                  <p className="obra-visor-descripcion">
                    {post.descripcion}
                  </p>
                )}

              </div>

            </div>

          </div>,
          document.body
        )
      }
    </>
  );
}
