# Volcalink

Mis links (LinkedIn, web, portfolios, reel) para copiar y pegar desde el celu sin abrirlos por accidente. Instalable como app (Compartir → Añadir a pantalla de inicio).

- **Tocar** una tarjeta copia la URL. **Mantener apretado** copia `Nombre: URL`. El botón ↗ abre el link.
- **Editar** (arriba a la derecha) muestra agregar, editar, borrar y reordenar.

## Datos

Todo vive en `links.json`, en este mismo repo. La app lo lee y lo escribe con la API de GitHub, así que los cambios se ven al instante en todos los dispositivos sin esperar a que Pages vuelva a publicar.

- Copiar no necesita nada.
- Para editar hace falta un token *fine-grained* limitado a este repo (Contents: read & write). Se pega una vez por dispositivo en Ajustes y queda solo en ese navegador.
- El repo es público: no guardar acá links privados.

```json
{
  "version": 1,
  "links": [
    { "id": "lnkdin", "name": "LinkedIn", "url": "https://www.linkedin.com/in/lautaroferrandi/", "group": "Perfil" }
  ]
}
```

El orden del array es el orden en pantalla. Los grupos aparecen en el orden de su primer link.
