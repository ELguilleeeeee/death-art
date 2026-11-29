require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const { crearToken } = require("./authTokens");
const { autenticar, permitirRoles } = require("./authMiddleware");
const { cookieSesion, opcionesCookie, limpiarCookie, validarOrigen } = require("./sessionHttp");
const enviarCorreo = require("./mailer");

const multer = require("multer");
const { v2: cloudinary } = require("cloudinary");


if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("Configure JWT_SECRET (mínimo 32 caracteres) en Render y en el backend local.");
}

const app = express();

const origenesPermitidos = [
  "https://death-art-web.onrender.com",
  "http://localhost:5173"
];

app.use(
  cors({
    
origin: (origin, callback) => {
  if (!origin || origenesPermitidos.includes(origin)) {
    return callback(null, true);
  }

  return callback(null, false);
},


    credentials: true,

    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With"
    ]
  })
);

app.use(express.json());


const db = require("./db");

function consulta(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
  });
}


const iniciarFirebase = require("./firebase");
const firebase = iniciarFirebase();

// ========================================
// CONFIGURACIÓN DE CLOUDINARY
// ========================================

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});


// ========================================
// CONFIGURACIÓN DE MULTER
// ========================================

// Las imágenes se mantienen temporalmente
// en memoria y NO se guardan en el disco
// de Render.

const storage = multer.memoryStorage();

const upload = multer({
  storage: storage
});

const uploadObra = multer({
  storage: storage
});


// ========================================
// FUNCIÓN PARA SUBIR A CLOUDINARY
// ========================================

const subirACloudinary = (buffer, carpeta) => {

  return new Promise((resolve, reject) => {

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: carpeta,
        resource_type: "image"
      },
      (error, result) => {

        if (error) {

          reject(error);
          return;

        }

        resolve(result);

      }
    );

    stream.end(buffer);

  });

};


// ========================================
// ARCHIVOS ANTIGUOS
// ========================================

// Se conserva temporalmente para imágenes
// antiguas que todavía existan en /uploads.

app.use(
  "/uploads",
  express.static("uploads")
);

app.post("/register", async (req, res) => {

  try {

    const {

      name,
      birthDate,
      category,
      accountType,
      email,
      password

    } = req.body;

    // Validar campos obligatorios
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Completa todos los campos obligatorios."
      });
    }

    // Validar correo electrónico
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailValido.test(email.trim())) {
      return res.status(400).json({
        message: "Ingresa un correo electrónico válido."
      });
    }

    // Validar contraseña
    if (password.length < 8) {
      return res.status(400).json({
        message: "La contraseña debe tener al menos 8 caracteres."
      });
    }

    // Impedir registros con roles no permitidos
    const rolesPermitidos = ["usuario", "artista"];

    if (!rolesPermitidos.includes(accountType)) {
      return res.status(400).json({
        message: "Tipo de cuenta no permitido."
      });
    }


    // Encriptar contraseña

    const hashedPassword = await bcrypt.hash(
      password,
      10
    );

    // Si es artista queda pendiente, usuario aprobado

    const estado =
      accountType === "artista"
        ? "pendiente"
        : "aprobado";

    // Insertar usuario

    const sqlUsuario = `
      INSERT INTO usuarios
      (
        nombre,
        correo,
        password,
        tipo,
        estado
      )
      VALUES (?, ?, ?, ?, ?)
    `;

    db.query(

      sqlUsuario,

      [

        name,
        email,
        hashedPassword,
        accountType,
        estado

      ],

      (err, result) => {

        if (err) {

          console.log(err);

          return res.status(500).json({

            message:
              "Error al registrar usuario"

          });

        }

        // ID del usuario recién creado

        const usuarioId = result.insertId;

        // Buscar el ID del rol

        const sqlRol = `
          SELECT id
          FROM roles
          WHERE nombre = ?
        `;

        db.query(

          sqlRol,

          [accountType],

          (err, rol) => {

            if (err) {

              console.log(err);

              return res.status(500).json({

                message:
                  "Error al obtener el rol"

              });

            }

            if (rol.length === 0) {

              return res.status(404).json({

                message:
                  "Rol no encontrado"

              });

            }

            const rolId = rol[0].id;

            // Insertar relación usuario-rol

            const sqlUsuarioRol = `
              INSERT INTO usuario_rol
              (
                usuario_id,
                rol_id
              )
              VALUES (?, ?)
            `;

            db.query(

              sqlUsuarioRol,

              [

                usuarioId,
                rolId

              ],

              (err) => {

                if (err) {

                  console.log(err);

                  return res.status(500).json({

                    message:
                      "Error al asignar el rol"

                  });

                }

                res.status(201).json({

                  message:
                    "Usuario registrado correctamente"

                });

              }

            );

          }

        );

      }

    );

  } catch (error) {

    console.log(error);

    res.status(500).json({

      message: "Error interno"

    });

  }

});


// Todos los accesos desde la web pasan por /api/* (Rewrite en Render).
// Los datos de autorización siempre se resuelven en el servidor.
app.post("/login", validarOrigen, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return res.status(400).json({ message: "Ingresa correo y contraseña." });
  }

  try {
    const usuarios = await consulta(`
      SELECT u.id, u.nombre, u.password, u.estado, r.nombre AS rol
      FROM usuarios u
      INNER JOIN usuario_rol ur ON u.id = ur.usuario_id
      INNER JOIN roles r ON ur.rol_id = r.id
      WHERE u.correo = ?
      LIMIT 1
    `, [email.trim()]);

    if (!usuarios.length || !(await bcrypt.compare(password, usuarios[0].password))) {
      return res.status(401).json({ message: "Correo o contraseña incorrectos." });
    }
    const user = usuarios[0];
    if (user.rol === "artista" && user.estado !== "aprobado") {
      return res.status(403).json({
        message: user.estado === "pendiente"
          ? "Tu cuenta está pendiente de aprobación"
          : "Tu solicitud fue rechazada"
      });
    }
    const { token, identificador, expiracion } = crearToken(Number(user.id));
    await consulta(`
      INSERT INTO sesiones_usuario (usuario_id, identificador, fecha_expiracion)
      VALUES (?, ?, ?)
    `, [user.id, identificador, expiracion.toISOString().slice(0, 19).replace("T", " ")]);

    res.cookie(cookieSesion, token, opcionesCookie);
    return res.status(200).json({
      message: "Inicio de sesión correcto", id: user.id,
      nombre: user.nombre, tipo: user.rol
    });
  } catch (error) {
    console.error("Error de login:", error);
    return res.status(500).json({ message: "Error del servidor" });
  }
});

app.get("/auth/me", autenticar, (req, res) => {
  res.set("Cache-Control", "no-store");
  return res.json(req.usuario);
});

app.post("/logout", validarOrigen, autenticar, async (req, res) => {
  try {
    await consulta(`
      UPDATE sesiones_usuario SET fecha_revocacion = UTC_TIMESTAMP()
      WHERE identificador = ? AND usuario_id = ? AND fecha_revocacion IS NULL
    `, [req.auth.identificador, req.auth.usuarioId]);
    res.clearCookie(cookieSesion, limpiarCookie);
    return res.json({ message: "Sesión cerrada" });
  } catch (error) {
    console.error("Error de logout:", error);
    return res.status(500).json({ message: "No se pudo cerrar la sesión" });
  }
});


app.get("/artistas-pendientes", autenticar, permitirRoles("admin"), (req, res) => {

  const sql = `
    SELECT
      id,
      nombre,
      correo,
      estado
    FROM usuarios
    WHERE tipo = 'artista'
    AND estado = 'pendiente'
  `;

  db.query(sql, (err, result) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error al obtener artistas"
      });

    }

    res.json(result);

  });

});

app.put("/aprobar-artista/:id", validarOrigen, autenticar, permitirRoles("admin"), (req, res) => {

  const { id } = req.params;

  const obtenerUsuario = `
    SELECT nombre, correo
    FROM usuarios
    WHERE id=?
  `;

  db.query(obtenerUsuario, [id], async (err, usuario) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error al obtener usuario"
      });

    }

    if (usuario.length === 0) {

      return res.status(404).json({
        message: "Usuario no encontrado"
      });

    }

    const actualizar = `
      UPDATE usuarios
      SET estado='aprobado'
      WHERE id=?
    `;

    db.query(actualizar, [id], async (err) => {

      if (err) {

        console.log(err);

        return res.status(500).json({
          message: "Error al aprobar artista"
        });

      }

      try {

        await enviarCorreo(

          usuario[0].correo,

          "Solicitud aprobada",

          `Hola ${usuario[0].nombre},

¡Felicidades!

Tu solicitud para convertirte en artista de Death-Art ha sido APROBADA.

Ya puedes iniciar sesión y comenzar a publicar tus eventos.

Gracias por formar parte de nuestra comunidad.

Equipo Death-Art`

        );

      } catch (correoError) {

        console.log(correoError);

      }

      res.json({

        message: "Artista aprobado correctamente"

      });

    });

  });

});

app.put("/rechazar-artista/:id", validarOrigen, autenticar, permitirRoles("admin"), (req, res) => {

  const { id } = req.params;

  const obtenerUsuario = `
    SELECT nombre, correo
    FROM usuarios
    WHERE id=?
  `;

  db.query(obtenerUsuario, [id], async (err, usuario) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error al obtener usuario"
      });

    }

    if (usuario.length === 0) {

      return res.status(404).json({
        message: "Usuario no encontrado"
      });

    }

    const actualizar = `
      UPDATE usuarios
      SET estado='rechazado'
      WHERE id=?
    `;

    db.query(actualizar, [id], async (err) => {

      if (err) {

        console.log(err);

        return res.status(500).json({
          message: "Error al rechazar artista"
        });

      }

      try {

        await enviarCorreo(

          usuario[0].correo,

          "Solicitud rechazada",

          `Hola ${usuario[0].nombre},

Gracias por registrarte como artista en Death-Art.

Después de revisar tu solicitud, lamentablemente no ha sido aprobada en esta ocasión.

Puedes volver a intentarlo más adelante actualizando tu información.

Gracias por tu interés.

Equipo Death-Art`

        );

      } catch (correoError) {

        console.log(correoError);

      }

      res.json({

        message: "Artista rechazado correctamente"

      });

    });

  });

});

app.get("/test-email", autenticar, permitirRoles("admin"), async (req, res) => {

  try {

    await enviarCorreo(

      "TU_CORREO_PERSONAL@gmail.com",

      "Prueba Death-Art",

      "Si recibiste este correo, Nodemailer funciona correctamente."

    );

    res.json({

      message: "Correo enviado correctamente"

    });

  } catch (error) {

    console.log(error);

    res.status(500).json({

      message: "Error al enviar correo"

    });

  }

});

app.get("/galeria-mes/:mes", (req, res) => {

  const { mes } = req.params;

  const sql = `
    SELECT *
    FROM galeria_mes
    WHERE mes = ?
    LIMIT 1
  `;

  db.query(sql, [mes], (err, result) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error al obtener la galería"
      });

    }

    if (result.length === 0) {

      return res.status(404).json({
        message: "No hay galería para este mes"
      });

    }

    res.json(result[0]);

  });

});

app.get("/galeria-mes", (req, res) => {

  const sql = `
    SELECT *
    FROM galeria_mes
    ORDER BY mes
  `;

  db.query(sql, (err, result) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error al obtener la galería"
      });

    }

    res.json(result);

  });

});

app.post(
  "/galeria-mes",
  upload.single("imagen"),
  async (req, res) => {

    try {

      const {
        mes,
        movimiento,
        artista,
        frase
      } = req.body;

      let imagen = null;

      // Si viene una imagen, se sube a Cloudinary
      if (req.file) {

        const resultado = await subirACloudinary(
          req.file.buffer,
          "death-art/galeria"
        );

        imagen = resultado.secure_url;

      }

      const sql = `
        INSERT INTO galeria_mes
        (
          mes,
          movimiento,
          artista,
          frase,
          imagen
        )
        VALUES (?, ?, ?, ?, ?)
      `;

      db.query(
        sql,
        [
          mes,
          movimiento,
          artista,
          frase,
          imagen
        ],
        (err) => {

          if (err) {

            console.log(err);

            return res.status(500).json({
              message: "Error al guardar la galería"
            });

          }

          res.status(201).json({
            message: "Galería guardada correctamente",
            imagen: imagen
          });

        }
      );

    } catch (error) {

      console.log(
        "Error al subir imagen a Cloudinary:",
        error
      );

      res.status(500).json({
        message: "Error al subir la imagen"
      });

    }

  }
);

app.delete("/galeria-mes/:id", (req, res) => {

  const { id } = req.params;

  const sql = `
    DELETE
    FROM galeria_mes
    WHERE id = ?
  `;

  db.query(
    sql,
    [id],
    (err, result) => {

      if (err) {

        console.log(err);

        return res.status(500).json({
          message: "Error al eliminar la galería"
        });

      }

      if (result.affectedRows === 0) {

        return res.status(404).json({
          message: "Galería no encontrada"
        });

      }

      res.json({
        message: "Galería eliminada correctamente"
      });

    }
  );

});

app.put(
  "/galeria-mes/:id",
  upload.single("imagen"),
  async (req, res) => {

    try {

      const { id } = req.params;

      const {
        mes,
        movimiento,
        artista,
        frase
      } = req.body;

      let sql;
      let datos;

      // Si seleccionaron una imagen nueva
      if (req.file) {

        const resultado = await subirACloudinary(
          req.file.buffer,
          "death-art/galeria"
        );

        const imagen = resultado.secure_url;

        sql = `
          UPDATE galeria_mes
          SET
            mes = ?,
            movimiento = ?,
            artista = ?,
            frase = ?,
            imagen = ?
          WHERE id = ?
        `;

        datos = [
          mes,
          movimiento,
          artista,
          frase,
          imagen,
          id
        ];

      }

      // Si NO seleccionaron una imagen nueva
      else {

        sql = `
          UPDATE galeria_mes
          SET
            mes = ?,
            movimiento = ?,
            artista = ?,
            frase = ?
          WHERE id = ?
        `;

        datos = [
          mes,
          movimiento,
          artista,
          frase,
          id
        ];

      }

      db.query(
        sql,
        datos,
        (err, result) => {

          if (err) {

            console.log(err);

            return res.status(500).json({
              message: "Error al actualizar la galería"
            });

          }

          if (result.affectedRows === 0) {

            return res.status(404).json({
              message: "Galería no encontrada"
            });

          }

          res.json({
            message: "Galería actualizada correctamente"
          });

        }
      );

    } catch (error) {

      console.log(
        "Error al subir imagen a Cloudinary:",
        error
      );

      res.status(500).json({
        message: "Error al subir la imagen"
      });

    }

  }
);



app.get("/admin/dashboard", autenticar, permitirRoles("admin"), (req, res) => {

  const dashboard = {};

  db.query(
    "SELECT COUNT(*) total FROM usuarios WHERE tipo='artista'",
    (err, artistas) => {

      if (err) return res.sendStatus(500);

      dashboard.artistas = artistas[0].total;

      db.query(
        "SELECT COUNT(*) total FROM usuarios",
        (err, usuarios) => {

          if (err) return res.sendStatus(500);

          dashboard.usuarios = usuarios[0].total;

          db.query(
            "SELECT COUNT(*) total FROM eventos",
            (err, eventos) => {

              if (err) return res.sendStatus(500);

              dashboard.eventos = eventos[0].total;

              db.query(
                "SELECT COUNT(*) total FROM galeria_mes",
                (err, galeria) => {

                  if (err) return res.sendStatus(500);

                  dashboard.galeria = galeria[0].total;

                  res.json(dashboard);

                }
              );

            }
          );

        }
      );

    }
  );

});

// ========================================
// OBTENER TODAS LAS OBRAS
// ========================================

app.get("/obras", (req, res) => {

  const sql = `
    SELECT

      obras.id,
      obras.titulo,
      obras.descripcion,
      obras.categoria,
      obras.imagen,

      DATE_FORMAT(
        obras.fecha_publicacion,
        '%d/%m/%Y %H:%i'
      ) AS fecha,

      usuarios.id AS artista_id,
      usuarios.nombre,
      usuarios.foto

    FROM obras

    INNER JOIN usuarios
      ON obras.artista_id = usuarios.id

    ORDER BY obras.fecha_publicacion DESC
  `;

  db.query(sql, (err, result) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error al obtener obras"
      });

    }

    res.json(result);

  });

});


// ========================================
// OBTENER OBRAS DE UN ARTISTA
// ========================================

app.get("/obras-artista/:id", (req, res) => {

  const { id } = req.params;

  const sql = `
    SELECT *
    FROM obras
    WHERE artista_id = ?
    ORDER BY fecha_publicacion DESC
  `;

  db.query(
    sql,
    [id],
    (err, result) => {

      if (err) {

        console.log(err);

        return res.status(500).json({
          message: "Error al obtener las obras del artista"
        });

      }

      res.json(result);

    }
  );

});


// ========================================
// PUBLICAR NUEVA OBRA
// ========================================

app.post(
  "/obras",
  uploadObra.single("imagen"),
  async (req, res) => {

    try {

      const {
        titulo,
        descripcion,
        categoria,
        artista_id
      } = req.body;

      let imagen = null;

      // Si el usuario seleccionó una imagen
      if (req.file) {

        const resultado = await subirACloudinary(
          req.file.buffer,
          "death-art/obras"
        );

        imagen = resultado.secure_url;

      }

      const sql = `
        INSERT INTO obras
        (
          titulo,
          descripcion,
          categoria,
          imagen,
          artista_id
        )
        VALUES (?, ?, ?, ?, ?)
      `;

      db.query(
        sql,
        [
          titulo,
          descripcion,
          categoria,
          imagen,
          artista_id
        ],
        (err, result) => {

          if (err) {

            console.log(err);

            return res.status(500).json({
              message: "Error al guardar la obra"
            });

          }

          res.status(201).json({
            message: "Obra publicada correctamente",
            id: result.insertId,
            imagen: imagen
          });

        }
      );

    } catch (error) {

      console.log(
        "Error al subir obra a Cloudinary:",
        error
      );

      res.status(500).json({
        message: "Error al subir la imagen de la obra"
      });

    }

  }
);


/* ==========================================
   ARTISTA - MENSAJES PRIVADOS
========================================== */

// Obtener las conversaciones del artista autenticado
app.get(
  "/mensajes/mios",
  autenticar,
  permitirRoles("artista"),
  async (req, res) => {
    try {
      const miId = Number(req.usuario.id);

      const mensajes = await consulta(
        `SELECT
           m.id,
           m.remitente_id,
           m.receptor_id,
           m.mensaje,
           m.fecha_envio,
           CASE
             WHEN m.remitente_id = ?
             THEN m.receptor_id
             ELSE m.remitente_id
           END AS contacto_id,
           u.nombre AS contacto_nombre
         FROM mensajes m
         INNER JOIN usuarios u
           ON u.id = CASE
             WHEN m.remitente_id = ?
             THEN m.receptor_id
             ELSE m.remitente_id
           END
         WHERE m.remitente_id = ?
            OR m.receptor_id = ?
         ORDER BY m.fecha_envio ASC, m.id ASC`,
        [miId, miId, miId, miId]
      );

      res.set("Cache-Control", "no-store");
      return res.json(mensajes);

    } catch (error) {
      console.error("Error al obtener mensajes:", error);

      return res.status(500).json({
        message: "No se pudieron consultar los mensajes"
      });
    }
  }
);


// Responder a una conversación existente
app.post(
  "/mensajes/responder",
  validarOrigen,
  autenticar,
  permitirRoles("artista"),
  async (req, res) => {
    try {
      const remitenteId = Number(req.usuario.id);
      const receptorId = Number(req.body?.receptor_id);
      const mensaje = req.body?.mensaje;

      if (
        !Number.isSafeInteger(receptorId) ||
        receptorId <= 0 ||
        receptorId === remitenteId
      ) {
        return res.status(400).json({
          message: "Destinatario inválido"
        });
      }

      if (
        typeof mensaje !== "string" ||
        !mensaje.trim() ||
        mensaje.trim().length > 2000
      ) {
        return res.status(400).json({
          message: "El mensaje debe tener entre 1 y 2000 caracteres"
        });
      }

      // El artista solamente puede responder
      // a conversaciones en las que ya participa.
      const conversacion = await consulta(
        `SELECT id
         FROM mensajes
         WHERE
           (remitente_id = ? AND receptor_id = ?)
           OR
           (remitente_id = ? AND receptor_id = ?)
         LIMIT 1`,
        [
          remitenteId,
          receptorId,
          receptorId,
          remitenteId
        ]
      );

      if (conversacion.length === 0) {
        return res.status(403).json({
          message: "No existe una conversación con este usuario"
        });
      }

      const resultado = await consulta(
        `INSERT INTO mensajes
          (remitente_id, receptor_id, mensaje)
         VALUES (?, ?, ?)`,
        [
          remitenteId,
          receptorId,
          mensaje.trim()
        ]
      );

      return res.status(201).json({
        message: "Respuesta enviada correctamente",
        id: resultado.insertId
      });

    } catch (error) {
      console.error("Error al responder mensaje:", error);

      return res.status(500).json({
        message: "No se pudo enviar la respuesta"
      });
    }
  }
);


app.post("/mensajes", (req, res) => {

  const {

    remitente_id,

    receptor_id,

    mensaje

  } = req.body;

  // Primero guardamos el mensaje del usuario

  const guardarMensaje = `
    INSERT INTO mensajes
    (
      remitente_id,
      receptor_id,
      mensaje
    )
    VALUES (?, ?, ?)
  `;

  db.query(

    guardarMensaje,

    [

      remitente_id,

      receptor_id,

      mensaje

    ],

    (err) => {

      if (err) {

        console.log(err);

        return res.status(500).json({

          message: "Error al enviar mensaje"

        });

      }

      // Verificamos si ya existía conversación antes
      const verificar = `
        SELECT COUNT(*) total
        FROM mensajes
        WHERE
        (
          remitente_id = ?
          AND receptor_id = ?
        )
        OR
        (
          remitente_id = ?
          AND receptor_id = ?
        )
      `;

      db.query(

        verificar,

        [

          remitente_id,

          receptor_id,

          receptor_id,

          remitente_id

        ],

        (err, resultado) => {

          if (err) {

            console.log(err);

            return res.json({

              message: "Mensaje enviado correctamente"

            });

          }

          const total = resultado[0].total;

          /*
            Si hay más de 2 mensajes significa
            que la conversación ya existía.

            1 = mensaje del usuario
            2 = respuesta automática

            A partir del tercero ya no enviamos
            respuesta automática.
          */

          if (total > 1) {

            return res.json({

              message: "Mensaje enviado correctamente"

            });

          }

          // Obtenemos el nombre del artista

          const obtenerArtista = `
            SELECT nombre
            FROM usuarios
            WHERE id = ?
          `;

          db.query(

            obtenerArtista,

            [receptor_id],

            (err, artista) => {

              if (err) {

                console.log(err);

                return res.json({

                  message: "Mensaje enviado correctamente"

                });

              }

              const nombreArtista =

                artista.length > 0

                  ? artista[0].nombre

                  : "el artista";

              const respuesta = `Hola 👋

Soy ${nombreArtista}.

Gracias por comunicarte conmigo.

He recibido tu mensaje correctamente.

En cuanto revise tu mensaje me pondré en contacto contigo.

¡Saludos y gracias por visitar Death-Art!`;

              const guardarRespuesta = `
                INSERT INTO mensajes
                (
                  remitente_id,
                  receptor_id,
                  mensaje
                )
                VALUES (?, ?, ?)
              `;

              db.query(

                guardarRespuesta,

                [

                  receptor_id,

                  remitente_id,

                  respuesta

                ],

                (err) => {

                  if (err) {

                    console.log(err);

                  }

                  res.json({

                    message: "Mensaje enviado correctamente"

                  });

                }

              );

            }

          );

        }

      );

    }

  );

});

app.get("/mensajes/:id", (req, res) => {

  const { id } = req.params;

  const sql = `
    SELECT

      mensajes.*,

      usuarios.nombre

    FROM mensajes

    INNER JOIN usuarios

      ON mensajes.remitente_id = usuarios.id

    WHERE receptor_id = ?

    ORDER BY fecha_envio DESC
  `;

  db.query(sql,[id],(err,result)=>{

    if(err){

      console.log(err);

      return res.status(500).json({

        message:"Error"

      });

    }

    res.json(result);

  });

});




/* ==========================================
   PERFIL DEL ARTISTA - SOLO LECTURA
========================================== */

app.get(
  "/artista/mi-perfil",
  autenticar,
  permitirRoles("artista"),
  async (req, res) => {
    try {
      const artistaId = Number(req.usuario.id);

      const usuarios = await consulta(
        `SELECT
          id,
          nombre,
          correo,
          tipo,
          estado,
          foto
         FROM usuarios
         WHERE id = ?
         AND tipo = 'artista'
         LIMIT 1`,
        [artistaId]
      );

      if (usuarios.length === 0) {
        return res.status(404).json({
          message: "Perfil no encontrado"
        });
      }

      res.set("Cache-Control", "no-store");

      return res.status(200).json(usuarios[0]);

    } catch (error) {
      console.error(
        "Error consultando perfil del artista:",
        error
      );

      return res.status(500).json({
        message: "No se pudo consultar el perfil"
      });
    }
  }
);


app.get("/artista/:id", (req, res) => {

  const { id } = req.params;

  const sql = `
    SELECT
      id,
      nombre,
      foto
    FROM usuarios
    WHERE id = ?
    AND tipo = 'artista'
  `;

  db.query(sql, [id], (err, result) => {

    if (err) {

      console.log(err);

      return res.status(500).json({
        message: "Error"
      });

    }

    if (result.length === 0) {

      return res.status(404).json({
        message: "Artista no encontrado"
      });

    }

    res.json(result[0]);

  });

});

app.get("/chat/:remitente/:receptor", (req, res) => {

  const {

    remitente,

    receptor

  } = req.params;

  const sql = `

    SELECT *

    FROM mensajes

    WHERE

      (

        remitente_id = ?

        AND receptor_id = ?

      )

      OR

      (

        remitente_id = ?

        AND receptor_id = ?

      )

    ORDER BY fecha_envio ASC

  `;

  db.query(

    sql,

    [

      remitente,

      receptor,

      receptor,

      remitente

    ],

    (err, result) => {

      if (err) {

        console.log(err);

        return res.status(500).json({

          message: "Error"

        });

      }

      res.json(result);

    }

  );

});

 
// ========================================
// DEATH-ART SMART NOTIFICATIONS
// OBTENER NUEVAS OBRAS
// ========================================

app.get("/notificaciones/obras", (req, res) => {

    const desde = Number(req.query.desde ?? 0);

    if (
        !Number.isSafeInteger(desde) ||
        desde < 0
    ) {
        return res.status(400).json({
            message: "ID de referencia inválido"
        });
    }

    const sql = `
        SELECT
            obras.id,
            obras.titulo,
            obras.descripcion,
            obras.imagen,
            usuarios.nombre AS artista
        FROM obras
        INNER JOIN usuarios
            ON obras.artista_id = usuarios.id
        WHERE obras.id > ?
        ORDER BY obras.id ASC
    `;

    db.query(sql, [desde], (error, obras) => {

        if (error) {
            console.error(
                "Error en notificaciones:",
                error
            );

            return res.status(500).json({
                message: "Error al consultar notificaciones"
            });
        }

        res.json({
            nuevas: obras.length,
            obras: obras
        });
    });
});

 
// ========================================
// DEATH-ART - NOTIFICACIONES SMARTWATCH
// PRUEBA DE ENVÍO DESDE EL BACKEND
// ========================================

app.post("/notificaciones/enviar-prueba", async (req, res) => {

    try {

        // Proteger el endpoint de pruebas
        const clave = req.get("x-notification-secret");

        if (
            !process.env.NOTIFY_ADMIN_SECRET ||
            clave !== process.env.NOTIFY_ADMIN_SECRET
        ) {
            return res.status(401).json({
                message: "No autorizado"
            });
        }

        if (!firebase) {
            return res.status(503).json({
                message: "Firebase no está configurado"
            });
        }

        const token = process.env.FCM_TEST_TOKEN;

        if (!token) {
            return res.status(400).json({
                message: "Falta configurar el token del reloj"
            });
        }

        const mensaje = {
            token: token,
            notification: {
                title: "Death-Art",
                body: "¡Nueva obra publicada en la galería!"
            },
            android: {
                priority: "high",
                notification: {
                    channelId: "death_art_notifications"
                }
            },
            data: {
                tipo: "nueva_obra",
                titulo: "Obra de prueba",
                artista: "Death-Art"
            }
        };

        const resultado =
            await firebase.messaging().send(mensaje);

        console.log(
            "Notificación enviada a Firebase:",
            resultado
        );

        res.json({
            message: "Firebase aceptó la notificación",
            resultado: resultado
        });

    } catch (error) {

        console.error(
            "Error enviando notificación:",
            error
        );

        res.status(500).json({
            message: "Error al enviar notificación",
            code: error.code || "unknown"
        });
    }
});



 
// ========================================
// NOTIFICACIONES AUTOMATICAS DE DEATH-ART
// ========================================

let verificacionActiva = false;

function consultaNotificaciones(sql, valores = []) {
    return new Promise((resolve, reject) => {
        db.query(sql, valores, (error, resultado) => {
            if (error) return reject(error);
            resolve(resultado);
        });
    });
}

app.post("/notificaciones/verificar", async (req, res) => {

    // Seguridad
    if (
        !process.env.NOTIFY_ADMIN_SECRET ||
        req.get("x-notification-secret") !==
        process.env.NOTIFY_ADMIN_SECRET
    ) {
        return res.status(401).json({
            message: "No autorizado"
        });
    }

    if (!firebase) {
        return res.status(503).json({
            message: "Firebase no configurado"
        });
    }

    if (!process.env.FCM_TEST_TOKEN) {
        return res.status(503).json({
            message: "Falta FCM_TEST_TOKEN"
        });
    }

    if (verificacionActiva) {
        return res.status(409).json({
            message: "Ya hay una verificacion en proceso"
        });
    }

    verificacionActiva = true;

    let enviadas = 0;

    try {

        // Crear tabla de seguimiento
        await consultaNotificaciones(`
            CREATE TABLE IF NOT EXISTS control_notificaciones (
                id INT PRIMARY KEY,
                ultimo_id INT NOT NULL DEFAULT 0
            )
        `);

        // Consultar el estado actual
        let estado = await consultaNotificaciones(`
            SELECT ultimo_id
            FROM control_notificaciones
            WHERE id = 1
        `);

        // Primera ejecucion: no avisar obras antiguas
        if (estado.length === 0) {

            await consultaNotificaciones(`
                INSERT IGNORE INTO control_notificaciones
                    (id, ultimo_id)
                SELECT 1, COALESCE(MAX(id), 0)
                FROM obras
            `);

            estado = await consultaNotificaciones(`
                SELECT ultimo_id
                FROM control_notificaciones
                WHERE id = 1
            `);

            return res.json({
                message: "Sistema inicializado correctamente",
                ultimo_id: estado[0].ultimo_id,
                enviadas: 0
            });
        }

        const ultimoId = estado[0].ultimo_id;

        // Buscar publicaciones nuevas
        const obras = await consultaNotificaciones(`
            SELECT
                obras.id,
                obras.titulo,
                obras.descripcion,
                usuarios.nombre AS artista
            FROM obras
            INNER JOIN usuarios
                ON obras.artista_id = usuarios.id
            WHERE obras.id > ?
            ORDER BY obras.id ASC
            LIMIT 50
        `, [ultimoId]);

        // Enviar notificacion por cada obra nueva
        for (const obra of obras) {

            const mensaje = {
                token: process.env.FCM_TEST_TOKEN,

                notification: {
                    title: "Nueva obra en Death-Art",
                    body: `${obra.titulo} - ${obra.artista}`
                },

                android: {
                    priority: "high",
                    notification: {
                        channelId: "death_art_notifications"
                    }
                },

                data: {
                    tipo: "nueva_obra",
                    obra_id: String(obra.id),
                    titulo: String(obra.titulo),
                    artista: String(obra.artista)
                }
            };

            // Firebase envia al smartwatch
            await firebase.messaging().send(mensaje);

            // Guardar el ID solo despues de enviar
            await consultaNotificaciones(`
                UPDATE control_notificaciones
                SET ultimo_id = ?
                WHERE id = 1
            `, [obra.id]);

            enviadas++;

            console.log(
                `Notificacion enviada: ${obra.titulo}`
            );
        }

        res.json({
            message: "Verificacion completada",
            obras_detectadas: obras.length,
            notificaciones_enviadas: enviadas
        });

    } catch (error) {

        console.error(
            "Error en verificacion automatica:",
            error
        );

        res.status(500).json({
            message: "Error verificando publicaciones",
            notificaciones_enviadas: enviadas
        });

    } finally {
        verificacionActiva = false;
    }
});



/* ==========================================
   ADMINISTRADOR - GESTIÓN DE USUARIOS
========================================== */

// Consultar usuarios normales y artistas
app.get(
  "/admin/usuarios",
  autenticar,
  permitirRoles("admin"),
  async (req, res) => {
    try {
      const usuarios = await consulta(`
        SELECT id, nombre, correo, tipo, estado,
               fecha_registro
        FROM usuarios
        WHERE tipo IN ('usuario', 'artista')
        ORDER BY fecha_registro DESC, id DESC
      `);

      res.json(usuarios);
    } catch (error) {
      console.error("Error consultando usuarios:", error);
      res.status(500).json({
        message: "No se pudieron consultar los usuarios"
      });
    }
  }
);

// Editar usuario
app.put(
  "/admin/usuarios/:id",
  validarOrigen,
  autenticar,
  permitirRoles("admin"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { nombre, correo, estado } = req.body || {};

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          message: "ID inválido"
        });
      }

      if (
        typeof nombre !== "string" ||
        !nombre.trim() ||
        nombre.trim().length > 100 ||
        typeof correo !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim()) ||
        correo.trim().length > 150
      ) {
        return res.status(400).json({
          message: "Nombre o correo inválido"
        });
      }

      const resultado = await consulta(
        `SELECT tipo FROM usuarios
         WHERE id = ? AND tipo IN ('usuario','artista')`,
        [id]
      );

      if (!resultado.length) {
        return res.status(404).json({
          message: "Usuario no encontrado"
        });
      }

      const tipo = resultado[0].tipo;

      if (
        tipo === "artista" &&
        !["pendiente", "aprobado", "rechazado"].includes(estado)
      ) {
        return res.status(400).json({
          message: "Estado no permitido"
        });
      }

      const estadoFinal =
        tipo === "usuario" ? "aprobado" : estado;

      await consulta(
        `UPDATE usuarios
         SET nombre = ?, correo = ?, estado = ?
         WHERE id = ? AND tipo IN ('usuario','artista')`,
        [
          nombre.trim(),
          correo.trim().toLowerCase(),
          estadoFinal,
          id
        ]
      );

      res.json({
        message: "Usuario actualizado correctamente"
      });

    } catch (error) {
      console.error("Error editando usuario:", error);

      res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500)
        .json({
          message: error.code === "ER_DUP_ENTRY"
            ? "Ese correo ya está registrado"
            : "No se pudo actualizar el usuario"
        });
    }
  }
);




//ADMIN

// Eliminar usuario
app.delete(
  "/admin/usuarios/:id",
  validarOrigen,
  autenticar,
  permitirRoles("admin"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          message: "ID inválido"
        });
      }

      const resultado = await consulta(
        `DELETE FROM usuarios
         WHERE id = ?
         AND tipo IN ('usuario', 'artista')`,
        [id]
      );

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          message: "Usuario no encontrado"
        });
      }

      res.json({
        message: "Usuario eliminado correctamente"
      });

    } catch (error) {
      console.error("Error eliminando usuario:", error);

      res.status(
        error.code === "ER_ROW_IS_REFERENCED_2" ? 409 : 500
      ).json({
        message:
          error.code === "ER_ROW_IS_REFERENCED_2"
            ? "Este usuario tiene registros relacionados. No se puede eliminar directamente."
            : "No se pudo eliminar el usuario"
      });
    }
  }
);

//artista CRUD

/* ==========================================
   CRUD DE OBRAS DEL ARTISTA
   EDITAR Y ELIMINAR
========================================== */

// EDITAR UNA OBRA
app.put(
  "/artista/obras/:id",
  validarOrigen,
  autenticar,
  permitirRoles("artista"),
  uploadObra.single("imagen"),
  async (req, res) => {
    try {
      const obraId = Number(req.params.id);
      const artistaId = Number(req.usuario.id);

      const { titulo, descripcion, categoria } = req.body;

      if (!Number.isSafeInteger(obraId) || obraId <= 0) {
        return res.status(400).json({
          message: "ID de obra inválido"
        });
      }

      if (
        typeof titulo !== "string" ||
        !titulo.trim() ||
        titulo.trim().length > 150 ||
        typeof categoria !== "string" ||
        !categoria.trim() ||
        categoria.trim().length > 100 ||
        typeof descripcion !== "string" ||
        descripcion.length > 5000
      ) {
        return res.status(400).json({
          message: "Verifica los datos de la obra"
        });
      }

      // Verificar que la obra sea del artista autenticado
      const obras = await consulta(
        `SELECT id
         FROM obras
         WHERE id = ? AND artista_id = ?
         LIMIT 1`,
        [obraId, artistaId]
      );

      if (obras.length === 0) {
        return res.status(404).json({
          message: "Esta obra no pertenece a tu cuenta o no existe"
        });
      }

      let imagenNueva = null;

      // La imagen es opcional al editar
      if (req.file) {
        const tiposPermitidos = [
          "image/jpeg",
          "image/png",
          "image/webp"
        ];

        if (!tiposPermitidos.includes(req.file.mimetype)) {
          return res.status(400).json({
            message: "Solo se permiten imágenes JPG, PNG o WebP"
          });
        }

        if (req.file.size > 5 * 1024 * 1024) {
          return res.status(400).json({
            message: "La imagen no puede superar 5 MB"
          });
        }

        const resultado = await subirACloudinary(
          req.file.buffer,
          "death-art/obras"
        );

        imagenNueva = resultado.secure_url;
      }

      let sql = `
        UPDATE obras
        SET titulo = ?,
            descripcion = ?,
            categoria = ?
      `;

      const valores = [
        titulo.trim(),
        descripcion.trim(),
        categoria.trim()
      ];

      if (imagenNueva) {
        sql += ", imagen = ?";
        valores.push(imagenNueva);
      }

      sql += " WHERE id = ? AND artista_id = ?";
      valores.push(obraId, artistaId);

      const resultado = await consulta(sql, valores);

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          message: "Obra no encontrada"
        });
      }

      return res.json({
        message: "Obra actualizada correctamente"
      });

    } catch (error) {
      console.error("Error al editar obra:", error);

      return res.status(500).json({
        message: "No se pudo actualizar la obra"
      });
    }
  }
);


// ELIMINAR UNA OBRA
app.delete(
  "/artista/obras/:id",
  validarOrigen,
  autenticar,
  permitirRoles("artista"),
  async (req, res) => {
    try {
      const obraId = Number(req.params.id);
      const artistaId = Number(req.usuario.id);

      if (!Number.isSafeInteger(obraId) || obraId <= 0) {
        return res.status(400).json({
          message: "ID de obra inválido"
        });
      }

      const resultado = await consulta(
        `DELETE FROM obras
         WHERE id = ? AND artista_id = ?`,
        [obraId, artistaId]
      );

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          message: "Obra no encontrada en tu cuenta"
        });
      }

      return res.json({
        message: "Obra eliminada correctamente"
      });

    } catch (error) {
      console.error("Error al eliminar obra:", error);

      if (
        error.code === "ER_ROW_IS_REFERENCED_2" ||
        error.code === "ER_ROW_IS_REFERENCED"
      ) {
        return res.status(409).json({
          message:
            "La obra tiene registros relacionados y no puede eliminarse directamente"
        });
      }

      return res.status(500).json({
        message: "No se pudo eliminar la obra"
      });
    }
  }
);


//mensajes usuario

/* ==========================================
   USUARIO - MENSAJES CON ARTISTAS
========================================== */

// Obtener artistas con los que el usuario puede conversar
app.get(
  "/usuario/artistas",
  autenticar,
  permitirRoles("usuario"),
  async (req, res) => {
    try {
      const artistas = await consulta(`
        SELECT id, nombre, foto
        FROM usuarios
        WHERE tipo = 'artista'
          AND estado = 'aprobado'
        ORDER BY nombre ASC, id ASC
      `);

      res.set("Cache-Control", "no-store");
      return res.json(artistas);

    } catch (error) {
      console.error("Error consultando artistas:", error);
      return res.status(500).json({
        message: "No se pudieron consultar los artistas"
      });
    }
  }
);


// Obtener todos mis mensajes y respuestas
app.get(
  "/usuario/mensajes",
  autenticar,
  permitirRoles("usuario"),
  async (req, res) => {
    try {
      const usuarioId = Number(req.usuario.id);

      const mensajes = await consulta(
        `SELECT
           m.id,
           m.remitente_id,
           m.receptor_id,
           m.mensaje,
           m.fecha_envio,
           CASE
             WHEN m.remitente_id = ?
             THEN m.receptor_id
             ELSE m.remitente_id
           END AS contacto_id
         FROM mensajes m
         WHERE m.remitente_id = ?
            OR m.receptor_id = ?
         ORDER BY m.fecha_envio ASC, m.id ASC`,
        [usuarioId, usuarioId, usuarioId]
      );

      res.set("Cache-Control", "no-store");
      return res.json(mensajes);

    } catch (error) {
      console.error("Error consultando mensajes:", error);
      return res.status(500).json({
        message: "No se pudieron consultar tus mensajes"
      });
    }
  }
);


// Enviar un mensaje a un artista aprobado
app.post(
  "/usuario/mensajes",
  validarOrigen,
  autenticar,
  permitirRoles("usuario"),
  async (req, res) => {
    try {
      const usuarioId = Number(req.usuario.id);
      const artistaId = Number(req.body?.artista_id);
      const mensaje = req.body?.mensaje;

      if (
        !Number.isSafeInteger(artistaId) ||
        artistaId <= 0 ||
        artistaId === usuarioId
      ) {
        return res.status(400).json({
          message: "Artista inválido"
        });
      }

      if (
        typeof mensaje !== "string" ||
        !mensaje.trim() ||
        mensaje.trim().length > 2000
      ) {
        return res.status(400).json({
          message: "El mensaje debe tener entre 1 y 2000 caracteres"
        });
      }

      const artistas = await consulta(
        `SELECT id
         FROM usuarios
         WHERE id = ?
           AND tipo = 'artista'
           AND estado = 'aprobado'
         LIMIT 1`,
        [artistaId]
      );

      if (artistas.length === 0) {
        return res.status(404).json({
          message: "El artista no está disponible"
        });
      }

      const resultado = await consulta(
        `INSERT INTO mensajes
           (remitente_id, receptor_id, mensaje)
         VALUES (?, ?, ?)`,
        [usuarioId, artistaId, mensaje.trim()]
      );

      return res.status(201).json({
        message: "Mensaje enviado correctamente",
        id: resultado.insertId
      });

    } catch (error) {
      console.error("Error enviando mensaje:", error);
      return res.status(500).json({
        message: "No se pudo enviar el mensaje"
      });
    }
  }
);



/* ==========================================
   PERFIL DEL USUARIO - SOLO LECTURA
========================================== */

app.get(
  "/usuario/mi-perfil",
  autenticar,
  permitirRoles("usuario"),
  async (req, res) => {
    try {
      const usuarioId = Number(req.usuario.id);

      const usuarios = await consulta(
        `SELECT
           id,
           nombre,
           correo,
           tipo,
           estado,
           foto
         FROM usuarios
         WHERE id = ?
           AND tipo = 'usuario'
         LIMIT 1`,
        [usuarioId]
      );

      if (usuarios.length === 0) {
        return res.status(404).json({
          message: "Perfil no encontrado"
        });
      }

      res.set("Cache-Control", "no-store");

      return res.status(200).json(usuarios[0]);

    } catch (error) {
      console.error(
        "Error consultando perfil del usuario:",
        error
      );

      return res.status(500).json({
        message: "No se pudo consultar el perfil"
      });
    }
  }
);






app.get("/", (req, res) => {

  res.json({
    message: "API Eventos funcionando 🚀"
  });

});

app.listen(process.env.PORT, () => {

  console.log(
    `Servidor ejecutándose en puerto ${process.env.PORT}`
  );

});