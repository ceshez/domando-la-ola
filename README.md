# Domando la Ola

Arcade recreativo on-chain en Playa Hermosa, Garabito, Costa Rica. No hay apuestas, token del juego ni premios monetarios. Las maniobras modifican puntos sin valor económico. Solo requieren XLM de prueba para las comisiones de Stellar Testnet.

**Web:** https://domando-la-ola.vercel.app  

**Red:** Stellar Testnet  

**Contrato Testnet:** [`CA3J66JTH7EBLJ7DQRCGZOBMWMBLQH2MTLGPZPC4NZWRXRHBYK2MPBQD`](https://stellar.expert/explorer/testnet/contract/CA3J66JTH7EBLJ7DQRCGZOBMWMBLQH2MTLGPZPC4NZWRXRHBYK2MPBQD) · [Ver contrato en Stellar](https://stellar.expert/explorer/testnet/contract/CA3J66JTH7EBLJ7DQRCGZOBMWMBLQH2MTLGPZPC4NZWRXRHBYK2MPBQD)

## Cómo jugar

1. Conectá Freighter/Varial, xBull o Lobstr en Testnet. Podés pedir XLM de prueba en Friendbot.
2. Remá para comenzar. Cada maniobra pide firma de wallet y confirmación de la red.
3. Remar inicia la ola en la maniobra 1/5; todavía no completa ningún nivel. Desde la primera maniobra podés elegir Carving Seguro o Tubo Aéreo.
4. Elegí Carving Seguro para una maniobra de menor riesgo o Tubo Aéreo para una maniobra más arriesgada con una recompensa mayor si aterriza. Ambas opciones están disponibles desde el primer intento.
5. El progreso cuenta maniobras completadas: después de cuatro aciertos, queda pendiente el intento final. Si lo aterrizás, la Ola Perfecta se guarda automáticamente y termina esa corrida. Una caída descarta lo que todavía no guardaste; también podés salir antes para guardar la ola.

El PRNG de Soroban se usa para un juego recreativo. La semilla de la red es pública y puede estar bajo cierta influencia de validadores; no es una garantía para resultados de alto riesgo.

## Arquitectura

`contracts/domando-la-ola/` contiene el contrato modular: tipos y errores, eventos, helpers de almacenamiento y lógica. `frontend/` contiene Next.js App Router, TypeScript, Tailwind, SDK Stellar, Wallets Kit y los bindings generados desde WASM. No hay backend de puntuación. El escenario combina ilustración WebP, atlas PNG y recursos SVG locales.

La pantalla mantiene el juego visible a alto y bajo ancho, sin pie de página y usando todo el alto disponible. El escritorio usa una proporción 70/30; en móvil el panel cambia entre récord, ranking, eventos e historial de olas. Las animaciones solo muestran una jugada después de que la red la confirma. El historial combina eventos RPC con una caché local por wallet; el historial antiguo depende de la retención del proveedor RPC.

El encabezado identifica claramente si la wallet está conectada. Tras una acción, el estado ofrece **Ver en Stellar** y, mientras la ola siga activa, muestra su nivel, puntos y racha junto al enlace de la transacción. El detalle del explorador incluye la invocación y los eventos confirmados de esa jugada; el hash queda fuera de la interfaz habitual.

El sonido se activa después del primer toque o clic, cuando el navegador autoriza audio. La preferencia se conserva por navegador y puede silenciarse desde el encabezado. La guía interactiva aparece en la primera visita, se puede saltar y volver a iniciar con **Cómo se juega**. Señala directamente la wallet, Remar, ambas maniobras, Salir de la Ola y Ver contrato. Incluye una ola de demostración que permite probar los controles sin firmas ni transacciones. Sus puntos son ilustrativos: nunca se guardan en el perfil ni en el historial, y al cerrar se vuelve a la partida real. El contrato, sus reglas y los resultados reales siguen dependiendo de Stellar.

## Almacenamiento y TTL

| Storage | Datos | Objetivo | Comportamiento |
|---|---|---|---|
| Temporary | Ola activa | 15 ledgers, unos 75 segundos | El contrato también comprueba el vencimiento lógico; un acierto extiende la sesión. |
| Persistent | Estadísticas de jugador | 518.400 ledgers, unos 30 días | Solo se escribe al guardar una ola. |
| Instance | Top 5 | 120.960 ledgers, unos 7 días | Se extiende cuando cambia el podio. |

La red Testnet tiene un mínimo temporal observado de 720 ledgers y un mínimo persistente de 120.960. Por eso el vencimiento jugable y la eliminación física de las entradas son tiempos diferentes. Verificá los parámetros actuales antes de cambiar TTL.

## Requisitos

Rust/Cargo, `wasm32v1-none` y Stellar CLI 27 o compatible con el protocolo actual de Testnet; Node.js 24 y npm. PowerShell desde la raíz del repositorio.

## Comandos para probar localmente

```powershell
# 1. Ejecutar pruebas del contrato y formato
powershell -ExecutionPolicy Bypass -File scripts/test.ps1

# 2. Compilar contrato a WASM
powershell -ExecutionPolicy Bypass -File scripts/build.ps1

# 3. Regenerar los bindings tras cambiar el contrato
powershell -ExecutionPolicy Bypass -File scripts/bindings.ps1

# 4. Iniciar el arcade
cd frontend
npm ci
npm run dev
```

Abrí http://localhost:3000. Podés ejecutar también `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` desde `frontend/`.

Si ya estás en `C:\Users\carlo\juego\frontend` en PowerShell, no vuelvas a entrar a otra carpeta `frontend`. Desde ahí, los comandos de contrato llevan `..\scripts\` porque los scripts están en la raíz:

```powershell
npm ci
npm run dev
powershell -ExecutionPolicy Bypass -File ..\scripts\test.ps1
powershell -ExecutionPolicy Bypass -File ..\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File ..\scripts\bindings.ps1
```

Si `npm ci` muestra `EPERM` en el archivo de SWC, cerrá otra ventana que esté ejecutando `npm run dev` y repetí `npm ci`. Instalá dependencias antes de iniciar el servidor.

La prueba real de Testnet es optativa porque envía transacciones que consumen XLM de prueba. Usa la cuenta local `domando-la-ola-deployer`, nunca imprime ni exporta su clave privada, e intenta remar, hacer una maniobra y guardar puntos si la maniobra acierta:

```powershell
cd frontend
$env:RUN_TESTNET = '1'
npm test -- tests/testnet.test.ts
Remove-Item Env:RUN_TESTNET
```

## Despliegue de contrato

```powershell
# consultar mínimos y ledger objetivo de Testnet
powershell -ExecutionPolicy Bypass -File scripts/network.ps1

# compilar, crear/fondear la identidad dedicada y desplegar
powershell -ExecutionPolicy Bypass -File scripts/deploy-testnet.ps1

# mantener la instancia y el WASM cuando se acerque el archivado
powershell -ExecutionPolicy Bypass -File scripts/maintain.ps1 -Action extend
powershell -ExecutionPolicy Bypass -File scripts/maintain.ps1 -Action restore
```

Los archivos `.stellar/` guardan una identidad de prueba local y no se versionan. `deployments/testnet.json` registra el ID público desplegado. No subas secretos ni XLM de Testnet con valor.

## Vercel

La app está vinculada al proyecto `domando-la-ola` en la cuenta Vercel conectada. Para desplegar desde `frontend/`, ejecutá `npx vercel deploy --prod`. El `Contract ID` y el RPC Testnet por defecto están en `frontend/.env.example`; `.env.local` está ignorado por Git.
