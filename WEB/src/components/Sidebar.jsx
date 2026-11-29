
import "../styles/Sidebar.css";

import { Link, useNavigate } from "react-router-dom";
import { obtenerUsuario, cerrarSesion } from "../services/auth";

export default function Sidebar({ isOpen, closeSidebar }) {
  const navigate = useNavigate();
  const usuario = obtenerUsuario();

  // Inicio correcto para cada tipo de usuario
  const rutaInicio =
    usuario?.tipo === "artista"
      ? "/home-artista"
      : usuario?.tipo === "admin"
        ? "/home-admin"
        : "/home";

  const salir = async () => {
    if (!window.confirm("¿Quieres cerrar la sesión actual?")) {
      return;
    }

    try {
      await cerrarSesion();

      closeSidebar();
      navigate("/login", { replace: true });

    } catch (error) {
      console.error("Error cerrando sesión:", error);

      alert(
        "No se pudo cerrar la sesión en el servidor."
      );
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      <div className={`sidebar ${isOpen ? "open" : ""}`}>

        <button
          type="button"
          className="close-btn"
          onClick={closeSidebar}
          aria-label="Cerrar menú"
        >
          ✕
        </button>

        <h2>Hola, {usuario?.nombre || "Usuario"}</h2>

        <Link
          className="sidebar-item"
          to={rutaInicio}
          onClick={closeSidebar}
        >
          Inicio
        </Link>

        <Link
          className="sidebar-item"
          to="/perfil"
          onClick={closeSidebar}
        >
          Mi Perfil
        </Link>

        <Link
          className="sidebar-item"
          to="/eventos"
          onClick={closeSidebar}
        >
          Artistas
        </Link>

        {usuario?.tipo === "artista" && (
          <>
            <Link
              className="sidebar-item"
              to="/mis-obras"
              onClick={closeSidebar}
            >
              Mis Obras
            </Link>

            <Link
              className="sidebar-item"
              to="/mensajes"
              onClick={closeSidebar}
            >
              Mensajes
            </Link>
          </>
        )}

        {usuario?.tipo === "admin" && (
          <Link
            className="sidebar-item"
            to="/home-admin"
            onClick={closeSidebar}
          >
            Administración
          </Link>
        )}

        <button
          type="button"
          className="logout-btn"
          onClick={salir}
        >
          Cerrar Sesión
        </button>

      </div>
    </>
  );
}
