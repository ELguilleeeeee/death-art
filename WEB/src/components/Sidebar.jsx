
import "../styles/Sidebar.css";

import { useState } from "react";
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

  const [cerrando, setCerrando] = useState(false);

  // Ruta de inicio según el tipo de cuenta
  const rutaInicio =
    usuario?.tipo === "artista"
      ? "/home-artista"
      : usuario?.tipo === "admin"
        ? "/home-admin"
        : "/home";

  // Mostrar perfil
  
  // Abrir el perfil correspondiente a cada cuenta
  const mostrarPerfil = () => {
    closeSidebar();

    if (usuario?.tipo === "usuario") {
      navigate("/perfil-usuario");
      return;
    }

    if (typeof abrirPerfil === "function") {
      abrirPerfil();
      return;
    }

    if (usuario?.tipo === "artista") {
      navigate("/home-artista");
      return;
    }

    navigate("/perfil");
  };


  // Cerrar sesión
  const salir = async () => {
    if (cerrando) return;

    const confirmar = window.confirm(
      "¿Quieres cerrar la sesión actual?"
    );

    if (!confirmar) return;

    setCerrando(true);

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

    } finally {
      setCerrando(false);
    }
  };

  return (
    <>
      {/* FONDO OSCURO */}
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      {/* MENÚ LATERAL */}
      <div className={`sidebar ${isOpen ? "open" : ""}`}>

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

        {/* MI PERFIL */}
        <button
          type="button"
          className="sidebar-item"
          onClick={mostrarPerfil}
        >
          Mi Perfil
        </button>

        {/* MENSAJES DEL USUARIO NORMAL */}
        {usuario?.tipo === "usuario" && (
          <Link
            className="sidebar-item"
            to="/mensajes-usuario"
            onClick={closeSidebar}
          >
            Mensajes
          </Link>
        )}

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
          disabled={cerrando}
        >
          {cerrando
            ? "Cerrando sesión..."
            : "Cerrar Sesión"}
        </button>

      </div>
    </>
  );
}
