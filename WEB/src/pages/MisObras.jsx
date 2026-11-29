
import { useCallback, useEffect, useState } from "react";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";
import ModalNuevaObra from "../components/ModalNuevaObra";

import { obtenerUsuario } from "../services/auth";

import "../styles/Home.css";
import "../styles/MisObras.css";
import "../styles/EditarObra.css";

const API = "/api";

// Obtener la URL de la imagen
function imagenObra(imagen) {
  if (!imagen) return "";

  if (imagen.startsWith("http")) {
    return imagen;
  }

  return `https://death-art.onrender.com/uploads/obras/${imagen}`;
}

// Interpretar correctamente errores del backend
async function procesarRespuesta(respuesta) {
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw new Error(
      datos.message || `Error HTTP ${respuesta.status}`
    );
  }

  return datos;
}

export default function MisObras() {
  const usuario = obtenerUsuario();
  const artistaId = usuario?.id;

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [obras, setObras] = useState([]);
  const [mostrarModal, setMostrarModal] = useState(false);

  const [editando, setEditando] = useState(null);
  const [imagenNueva, setImagenNueva] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState(null);

  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  // =====================================
  // CONSULTAR OBRAS DEL ARTISTA
  // Se conserva la ruta original
  // =====================================

  const obtenerObras = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      if (!artistaId) {
        throw new Error("No se encontró el ID del artista");
      }

      const respuesta = await fetch(
        `${API}/obras-artista/${artistaId}`,
        {
          credentials: "same-origin",
          cache: "no-store"
        }
      );

      const datos = await procesarRespuesta(respuesta);

      if (!Array.isArray(datos)) {
        throw new Error("Respuesta de obras inválida");
      }

      setObras(datos);

    } catch (err) {
      console.error("Error consultando obras:", err);
      setError(err.message);

    } finally {
      setCargando(false);
    }
  }, [artistaId]);

  useEffect(() => {
    obtenerObras();
  }, [obtenerObras]);

  // =====================================
  // ABRIR VENTANA DE EDICIÓN
  // =====================================

  const abrirEditar = (obra) => {
    setEditando({
      id: obra.id,
      titulo: obra.titulo || "",
      descripcion: obra.descripcion || "",
      categoria: obra.categoria || "",
      imagen: obra.imagen || ""
    });

    setImagenNueva(null);
    setAviso("");
  };

  const cerrarEditar = () => {
    if (guardando) return;

    setEditando(null);
    setImagenNueva(null);
  };

  // =====================================
  // GUARDAR CAMBIOS DE UNA OBRA
  // =====================================

  const guardarEdicion = async (e) => {
    e.preventDefault();

    if (!editando || guardando) return;

    if (!editando.titulo.trim()) {
      alert("El título es obligatorio.");
      return;
    }

    if (!editando.categoria.trim()) {
      alert("La categoría es obligatoria.");
      return;
    }

    if (imagenNueva) {
      const permitidos = [
        "image/jpeg",
        "image/png",
        "image/webp"
      ];

      if (!permitidos.includes(imagenNueva.type)) {
        alert("Selecciona una imagen JPG, PNG o WebP.");
        return;
      }

      if (imagenNueva.size > 5 * 1024 * 1024) {
        alert("La imagen no debe superar 5 MB.");
        return;
      }
    }

    const formulario = new FormData();

    formulario.append("titulo", editando.titulo.trim());
    formulario.append(
      "descripcion",
      editando.descripcion
    );
    formulario.append(
      "categoria",
      editando.categoria.trim()
    );

    if (imagenNueva) {
      formulario.append("imagen", imagenNueva);
    }

    setGuardando(true);
    setAviso("");

    try {
      const respuesta = await fetch(
        `${API}/artista/obras/${editando.id}`,
        {
          method: "PUT",
          credentials: "same-origin",
          body: formulario
        }
      );

      const datos = await procesarRespuesta(respuesta);

      setEditando(null);
      setImagenNueva(null);

      await obtenerObras();

      setAviso(
        datos.message || "Obra actualizada correctamente"
      );

    } catch (err) {
      console.error("Error editando obra:", err);
      alert(err.message);

    } finally {
      setGuardando(false);
    }
  };

  // =====================================
  // ELIMINAR UNA OBRA
  // =====================================

  const eliminarObra = async (obra) => {
    if (eliminandoId !== null) return;

    const confirmar = window.confirm(
      `¿Seguro que quieres eliminar "${obra.titulo}"?\n\n` +
      "La publicación se eliminará de Death-Art."
    );

    if (!confirmar) return;

    setEliminandoId(obra.id);
    setAviso("");

    try {
      const respuesta = await fetch(
        `${API}/artista/obras/${obra.id}`,
        {
          method: "DELETE",
          credentials: "same-origin"
        }
      );

      const datos = await procesarRespuesta(respuesta);

      setObras((anteriores) =>
        anteriores.filter(
          (item) => item.id !== obra.id
        )
      );

      setAviso(
        datos.message || "Obra eliminada correctamente"
      );

    } catch (err) {
      console.error("Error eliminando obra:", err);
      alert(err.message);

    } finally {
      setEliminandoId(null);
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

      <main className="mis-obras">

        <div className="mis-obras-header">
          <div>
            <h1>🎨 Mis Obras</h1>
            <p>
              Administra todas tus publicaciones.
            </p>
          </div>

          <button
            type="button"
            className="nueva-obra-btn"
            onClick={() => setMostrarModal(true)}
          >
            + Publicar Obra
          </button>
        </div>

        {aviso && (
          <p className="obras-aviso" role="status">
            {aviso}
          </p>
        )}

        {cargando && (
          <p className="obras-estado">
            Cargando tus obras...
          </p>
        )}

        {error && (
          <div className="obras-error" role="alert">
            <p>{error}</p>

            <button
              type="button"
              onClick={obtenerObras}
            >
              Reintentar
            </button>
          </div>
        )}

        {!cargando &&
          !error &&
          obras.length === 0 && (
            <div className="sin-obras">
              <h2>
                Aún no has publicado ninguna obra.
              </h2>

              <p>
                Comienza compartiendo tu primer
                trabajo artístico.
              </p>
            </div>
          )}

        {!cargando &&
          !error &&
          obras.length > 0 && (
            <div className="obras-grid">

              {obras.map((obra) => (
                <div
                  className="obra-card"
                  key={obra.id}
                >

                  {obra.imagen ? (
                    <img
                      src={imagenObra(obra.imagen)}
                      alt={obra.titulo}
                    />
                  ) : (
                    <div className="obra-sin-imagen">
                      Sin imagen
                    </div>
                  )}

                  <div className="obra-info">
                    <h3>{obra.titulo}</h3>

                    <p>{obra.categoria}</p>

                    <div className="botones">

                      <button
                        type="button"
                        className="editar"
                        onClick={() => abrirEditar(obra)}
                      >
                        ✏️ Editar
                      </button>

                      <button
                        type="button"
                        className="eliminar"
                        disabled={
                          eliminandoId === obra.id
                        }
                        onClick={() =>
                          eliminarObra(obra)
                        }
                      >
                        {eliminandoId === obra.id
                          ? "Eliminando..."
                          : "🗑 Eliminar"}
                      </button>

                    </div>
                  </div>
                </div>
              ))}

            </div>
          )}

      </main>

      {/* MODAL PARA PUBLICAR */}
      {mostrarModal && (
        <ModalNuevaObra
          cerrar={() => setMostrarModal(false)}
          actualizar={obtenerObras}
        />
      )}

      {/* MODAL PARA EDITAR */}
      {editando && (
        <div className="editar-obra-overlay">

          <form
            className="editar-obra-modal"
            onSubmit={guardarEdicion}
          >

            <h2>Editar Obra</h2>

            <p className="editar-obra-subtitulo">
              Modifica los datos de tu publicación.
            </p>

            {editando.imagen && (
              <img
                className="editar-obra-preview"
                src={imagenObra(editando.imagen)}
                alt="Imagen actual de la obra"
              />
            )}

            <label htmlFor="titulo-editar">
              Título
            </label>

            <input
              id="titulo-editar"
              type="text"
              required
              maxLength={150}
              value={editando.titulo}
              onChange={(e) =>
                setEditando({
                  ...editando,
                  titulo: e.target.value
                })
              }
            />

            <label htmlFor="categoria-editar">
              Categoría
            </label>

            <input
              id="categoria-editar"
              type="text"
              required
              maxLength={100}
              value={editando.categoria}
              onChange={(e) =>
                setEditando({
                  ...editando,
                  categoria: e.target.value
                })
              }
            />

            <label htmlFor="descripcion-editar">
              Descripción
            </label>

            <textarea
              id="descripcion-editar"
              rows={5}
              maxLength={5000}
              value={editando.descripcion}
              onChange={(e) =>
                setEditando({
                  ...editando,
                  descripcion: e.target.value
                })
              }
            />

            <label htmlFor="imagen-editar">
              Cambiar imagen (opcional)
            </label>

            <input
              id="imagen-editar"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                setImagenNueva(
                  e.target.files?.[0] || null
                )
              }
            />

            {imagenNueva && (
              <p className="editar-obra-archivo">
                Imagen seleccionada: {imagenNueva.name}
              </p>
            )}

            <div className="editar-obra-acciones">

              <button
                type="button"
                className="cancelar"
                disabled={guardando}
                onClick={cerrarEditar}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="guardar"
                disabled={guardando}
              >
                {guardando
                  ? "Guardando..."
                  : "Guardar cambios"}
              </button>

            </div>

          </form>
        </div>
      )}

      <Footer />
    </div>
  );
}
