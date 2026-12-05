# Blank Space — E-commerce & Taller de Personalización de Prendas

**Blank Space** es una aplicación web frontend para el diseño y compra de prendas personalizadas (camisetas, gorras y medias). Permite explorar el catálogo, personalizar diseños directamente sobre la prenda en un taller interactivo 2D, gestionar el carrito de compras y administrar inventario con variantes de color y talla.

**Demo en vivo:** https://jhonatanreyes276.github.io/ProyectoFinal-Frontend/

---

## Funcionalidades principales

- **Inicio (`index.html`):** presentación de la marca, carrusel principal y acceso directo a las secciones del sitio.
- **Catálogo (`HTML/catalogo.html`):** visualización dinámica de productos con precios, tallas y colores disponibles.
- **Taller 2D (`HTML/taller.html`):** editor interactivo sobre HTML5 `<canvas>` que permite:
  - Elegir prenda, talla y color.
  - Subir un logotipo o imagen propia.
  - Ajustar tamaño, rotación, posición (X/Y), volteo horizontal (espejo) y guías visuales.
  - Alternar entre acabado **estampado** y **bordado** con cálculo automático del recargo y total.
- **Carrito de compras (`HTML/vista-carrito.html`):** gestión de productos seleccionados y resumen del pedido persistido en `localStorage`.
- **Login y Registro (`HTML/login.html`):** formulario con animación de cambio de vista, validación en tiempo real y manejo de sesión en `localStorage`.
- **Panel de Administración (`HTML/Admin/admin.html`):**
  - Gestión de catálogo y stock detallado por combinación de **color y talla**.
  - Búsqueda en tiempo real con **Fuse.js** y selectores avanzados con **Choices.js**.
  - Vista de gestión de pedidos (`HTML/vistasPedidos.html`).
- **Sobre nosotros y Contacto (`HTML/sobre-nosotros.html`, `HTML/contacto.html`):** historia del proyecto, presentación del equipo y formulario de contacto.

---

## Tecnologías utilizadas

- **Frontend:** HTML5, CSS3 (Custom Properties, diseño responsive), JavaScript (ES6+, Canvas API, `localStorage`).
- **UI & Tipografía:** Bootstrap 5.3.8, Bootstrap Icons 1.11.3, Font Awesome, Google Fonts (`Space Grotesk` e `Inter`).
- **Librerías JS:** [Fuse.js](https://www.fusejs.io/) (búsqueda difusa) y [Choices.js](https://choices-js.github.io/Choices/) (selectores múltiples en admin).
- **Base de datos (modelado):** PostgreSQL (`data-base/BlankSpace DataBase.sql` y diagrama ER).

---

## Estructura del proyecto

```text
proyecto-final-frontend/
├── index.html                  # Página principal
├── HTML/
│   ├── catalogo.html           # Catálogo de prendas
│   ├── taller.html             # Taller interactivo 2D
│   ├── vista-carrito.html      # Carrito de compras
│   ├── login.html              # Inicio de sesión y registro
│   ├── sobre-nosotros.html     # Información de la marca y equipo
│   ├── contacto.html           # Formulario de contacto
│   ├── vistasPedidos.html      # Gestión de pedidos
│   └── Admin/
│       └── admin.html          # Panel de administración de inventario
├── CSS/
│   ├── estilos.css             # Estilos globales y tema visual
│   ├── carrito.css             # Estilos específicos del carrito
│   └── styleLogin.css          # Estilos y animación del login
├── JS/
│   ├── datos.js                # Catálogo base y variantes iniciales
│   ├── catalogo.js             # Lógica del catálogo
│   ├── taller.js               # Motor de personalización en Canvas 2D
│   ├── carrito.js              # Lógica del carrito y localStorage
│   ├── scriptLogin.js          # Registro, login y sesión
│   ├── contacto.js             # Validación del formulario de contacto
│   └── admin.js                # CRUD de productos y stock por variante
├── IMG/                        # Recursos gráficos y favicon (favicon.svg)
└── data-base/
    ├── BlankSpace DataBase.sql # Script SQL (PostgreSQL)
    └── Diagrama Blank Space.png# Diagrama entidad-relación
```

---

## Cómo ejecutar el proyecto en local

No requiere instalación de dependencias ni paso de compilación.

1. Clona el repositorio:
   ```bash
   git clone https://github.com/Camilo-Forero04/proyecto-final-frontend.git
   cd proyecto-final-frontend
   ```
2. Abre el proyecto con un servidor local (recomendado para evitar restricciones del navegador con `file://`):
   - **VS Code:** clic derecho en `index.html` → **Open with Live Server**.
   - **Python:**
     ```bash
     python3 -m http.server 5500
     ```
     Luego abre `http://localhost:5500` en tu navegador.

---

## Base de datos

En la carpeta `data-base/` se incluye el diseño relacional del proyecto preparado para integración con backend:

- **Script SQL:** [BlankSpace DataBase.sql](data-base/BlankSpace%20DataBase.sql) (PostgreSQL), con las tablas `usuario`, `rol`, `producto`, `productos_variantes`, `categoria_prenda`, `colores`, `tallas`, `imagenes_productos`, `disenio`, `categoria_disenio`, `pedido` y `detalle_envio`.
- **Diagrama ER:** [Diagrama Blank Space.png](data-base/Diagrama%20Blank%20Space.png).

---

## Equipo — Grupo 1 (Generation)

| Integrante | GitHub |
| --- | --- |
| Camilo Alexander Forero Macilla | [@Camilo-Forero04](https://github.com/Camilo-Forero04) |
| Isaac Alarcón | [@IzaacAO](https://github.com/IzaacAO) |
| David Marca | [@DeVdMarca](https://github.com/DeVdMarca) |
| Jhonatan Reyes | [@JhonatanReyes276](https://github.com/JhonatanReyes276) |
| Nycol Vanesa Vera Montaño | [@nyckveramon-dotcom](https://github.com/nyckveramon-dotcom) |
