# Draftmaster Companion

App de escritorio (Electron) con overlay para el champ select de League of Legends.

- Lee el cliente de LoL por su API local (igual que Blitz/Itero): carga sola tus aliados, los picks rivales y los bans de ambos equipos.
- Durante el draft muestra picks y bans recomendados; al cerrarse el draft, runas e ítems razonados según tu equipo y el rival.
- El rival solo aparece como "Pick N" (sin rol) durante el draft.
- **Solo lectura**: no elige, banea ni confirma nada por vos.

## Instalación

Ver la sección **Instalar la app de escritorio** del README principal (instalador `.exe` desde Actions/Releases o `npm run desktop:dist`). El botón "Instalar app" del navegador no incluye el overlay.

## Uso (Windows, PowerShell)

```powershell
npm install            # en la raíz del repo, una sola vez
npm run desktop:start  # compila la web + app y la abre
```

Instalador `.exe`: `npm run desktop:dist` (queda en `desktop/release/`) o el workflow **Companion (Windows)** de GitHub Actions (artefacto descargable).

- **Ctrl+Mayús+O**: mostrar/ocultar overlay · **Ctrl+Mayús+C**: clic a través (el overlay deja pasar el mouse).
- Icono de bandeja: mostrar solo en champ select, iniciar con Windows, abrir Draftmaster.
- El overlay funciona con el cliente en ventana o sin bordes (champ select ocurre en el cliente, no dentro de la partida).
- Vista previa sin LoL: `npm run dev` y abrir `http://localhost:3000/?overlay=1` (modo demo).

## Actualizaciones

La interfaz del overlay y el motor de recomendaciones se cargan desde el deploy de producción (`https://draftmaster-five.vercel.app`, configurable con la variable `DRAFTMASTER_URL`): cada push a `main` se refleja solo, sin reinstalar. El overlay se recarga al terminar un champ select (como máximo cada 10 min) y cada 30 min en reposo; nunca en medio de un draft. Sin conexión se usa la copia empaquetada.

Solo hace falta un instalador nuevo (workflow **Companion (Windows)**) si cambia el proceso principal: lectura del cliente, bandeja o atajos.
