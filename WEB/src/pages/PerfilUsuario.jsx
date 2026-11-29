
import { useEffect, useState } from "react";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";

import "../styles/Home.css";
import "../styles/PerfilUsuario.css";

export default function PerfilUsuario() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;

    const obtenerPerfil = async () => {
      try {
        const respuesta = await fetch(
          "/api/usuario/mi-perfil",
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
        console.error("Error obteniendo perfil:", err);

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

  const fotoPerfil = perfil?.foto
    ? perfil.foto.startsWith("http")
      ? perfil.foto
      : `https://death-art.onrender.com/uploads/perfiles/${perfil.foto}`
    : "";

  return (
    <div className="home-page">

      <Navbar
        openSidebar={() => setSidebarOpen(true)}
      />

      <Sidebar
        isOpen={sidebarOpen}
        closeSidebar={() => setSidebarOpen(false)}
      />

      <main className="perfil-usuario-pagina">

        <div className="perfil-usuario-tarjeta">

          <div className="perfil-usuario-encabezado">
            <h1>Mi Perfil</h1>

            <p>
              Información de tu cuenta de Death-Art
            </p>
          </div>

          {cargando && (
            <p className="perfil-usuario-estado">
              Cargando información...
            </p>
          )}

          {error && (
            <p
              className="perfil-usuario-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {!cargando && perfil && (
            <>
              <div className="perfil-usuario-avatar">

                {fotoPerfil ? (
                  <img
                    src={fotoPerfil}
                    alt="Foto de perfil"
                  />
                ) : (
                  <span>
                    {perfil.nombre
                      ?.charAt(0)
                      .toUpperCase() || "U"}
                  </span>
                )}

              </div>

              <div className="perfil-usuario-datos">

                <div className="perfil-usuario-campo">
                  <label>Nombre</label>
                  <p>{perfil.nombre || "No disponible"}</p>
                </div>

                <div className="perfil-usuario-campo">
                  <label>Correo electrónico</label>
                  <p>{perfil.correo || "No disponible"}</p>
                </div>

                <div className="perfil-usuario-campo">
                  <label>Tipo de cuenta</label>
                  <p>Usuario</p>
                </div>

                <div className="perfil-usuario-campo">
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

              <p className="perfil-usuario-nota">
                Esta información es de solo lectura.
              </p>
            </>
          )}

        </div>

      </main>

      <Footer />

    </div>
  );
}
