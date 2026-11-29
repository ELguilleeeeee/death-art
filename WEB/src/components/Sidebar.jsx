
import "../styles/Sidebar.css";

import { Link, useNavigate } from "react-router-dom";

import {
  obtenerUsuario,
  cerrarSesion
} from "../services/auth";

export default function Sidebar({
  isOpen,
  closeSidebar,
  abrirPerfil
}) {
  const navigate = useNavigate();
  const usuario = obtenerUsuario();

  // Ruta inicial según el rol
  const rutaInicio =
    usuario?.tipo === "artista"
      ? "/home-artista"
      : usuario?.tipo === "admin"
        ? "/home-admin"
        : "/home";

  // Mostrar perfil de solo lectura
  const mostrarPerfil = () => {
    closeSidebar();

    if (typeof abrirPerfil === "function") {
      abrirPerfil();
    } else if (usuario?.tipo === "artista") {
      navigate("/home-artista");
    } else {
      navigate("/perfil");
    }
  };

  // Cerrar la sesión
  const salir = async () => {
    const confirmar = window.confirm(
      "¿Quieres cerrar la sesión actual?"
    );

    if (!confirmar) return;

    try {
      await cerrarSesion();

      closeSidebar();

      navigate("/login", {
        replace: true
      });

    } catch (error) {
      console.error(
        "Error al cerrar sesión:",
        error
      );

      alert(
        "No se pudo cerrar la sesión en el servidor."
      );
    }
  };

  return (
    <>
      {/* Fondo oscuro del menú */}
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      <div className={`sidebar ${isOpen ? "open" : ""}`}>

        {/* Cerrar menú */}
        <button
          type="button"
          className="close-btn"
          onClick={closeSidebar}
          aria-label="Cerrar menú"
        >
          ✕
        </button>

        <h2>
          Hola, {usuario?.nombre || "Usuario"}
        </h2>

        {/* INICIO */}
        <Link
          className="sidebar-item"
          to={rutaInicio}
          onClick={closeSidebar}
        >
          Inicio
        </Link>

        {/* PERFIL */}
        <button
          type="button"
          className="sidebar-item"
          onClick={mostrarPerfil}
        >
          Mi Perfil
        </button>

        {/* OPCIONES PARA ARTISTA */}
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

        {/* OPCIONES EXCLUSIVAS PARA ADMIN */}
        {usuario?.tipo === "admin" && (
          <>
            <Link
              className="sidebar-item"
              to="/home-admin"
              onClick={closeSidebar}
            >
              Administración
            </Link>

            <Link
              className="sidebar-item"
              to="/eventos"
              onClick={closeSidebar}
            >
              Artistas
            </Link>
          </>
        )}

        {/* CERRAR SESIÓN */}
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
