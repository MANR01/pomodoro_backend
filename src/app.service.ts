import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getPresentation(): string {
    const isDevelopment = process.env.NODE_ENV !== 'production';
    const documentation = isDevelopment
      ? `<a class="button primary" href="/api/docs" aria-label="Abrir documentación Swagger">Abrir documentación <span aria-hidden="true">↗</span></a>`
      : '';

    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#101c18" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Jardín Pomodoro | API</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; background: #0d1714; color: #edf5ee; }
    .glow { position: fixed; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 83% 16%,#34794b33,transparent 47%),radial-gradient(ellipse at 2% 86%,#286d6430,transparent 45%); }
    .wrap { position: relative; max-width: 1050px; margin: 0 auto; padding: 54px 28px 40px; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 12px; font-size: 15px; font-weight: 750; letter-spacing: .02em; }
    .logo { display: grid; place-items: center; width: 43px; height: 43px; border-radius: 14px; background: #294e37; font-size: 23px; }
    .status { display: inline-flex; gap: 8px; align-items: center; border: 1px solid #446651; background: #183126; color: #b8e9c4; border-radius: 999px; padding: 8px 12px; font-size: 12px; }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: #77d797; box-shadow: 0 0 0 4px #77d7971c; }
    main { padding: 88px 0 52px; max-width: 850px; }
    .eyebrow { color: #91c5a1; font-size: 12px; text-transform: uppercase; letter-spacing: .19em; font-weight: 800; }
    h1 { font-size: clamp(44px,8vw,82px); line-height: 1.03; letter-spacing: -.055em; margin: 19px 0 24px; font-weight: 790; }
    h1 span { color: #93d8a8; }
    .intro { color: #b9c9c0; font-size: clamp(16px,2vw,20px); line-height: 1.75; max-width: 680px; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }
    .button { border-radius: 12px; display: inline-flex; align-items: center; gap: 10px; text-decoration: none; padding: 13px 18px; font-size: 14px; font-weight: 700; border: 1px solid #526459; color: #e5eee7; }
    .button.primary { background: #a6e1b3; border-color: #a6e1b3; color: #132a19; }
    .button:hover { filter: brightness(1.08); }
    .section-title { display:flex; justify-content:space-between; align-items:baseline; gap:16px; margin-bottom:18px; }
    h2 { font-size: 23px; margin: 0; letter-spacing: -.025em; }
    .section-title small { color: #81948a; }
    .cards { display:grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap:14px; }
    .card { padding: 22px; border: 1px solid #2a4034; border-radius: 17px; background: #17251e; min-height: 160px; }
    .symbol { font-size: 25px; margin-bottom: 17px; }
    h3 { font-size: 16px; margin: 0 0 8px; }
    .card p { font-size: 13px; line-height: 1.65; margin: 0; color: #a8bbaf; }
    footer { color: #7e9688; border-top: 1px solid #2b4235; padding: 25px 0 0; font-size: 12px; display: flex; flex-wrap:wrap; justify-content:space-between; gap:12px; margin-top:52px; }
    code { color: #b8dbbf; }
    @media(max-width:700px) { .wrap { padding: 24px 20px; } main { padding: 65px 0 34px; } .cards { grid-template-columns: 1fr 1fr; } }
    @media(max-width:480px) { .cards { grid-template-columns: 1fr; } .status { font-size: 10px; } }
    @media(prefers-reduced-motion:no-preference) { .button { transition: filter .2s ease; } }
  </style>
</head>
<body>
  <div class="glow" aria-hidden="true"></div>
  <div class="wrap">
    <header class="top">
      <div class="brand"><div class="logo" aria-hidden="true">🌱</div> Jardín Pomodoro</div>
      <span class="status"><span class="dot" aria-hidden="true"></span> API en funcionamiento</span>
    </header>
    <main>
      <div class="eyebrow">Backend · API REST</div>
      <h1>Enfócate hoy.<br /><span>Cultiva mañana.</span></h1>
      <p class="intro">Una experiencia de productividad donde cada sesión de concentración nutre tus habilidades y hace crecer un jardín virtual. Organiza tus metas, mide tu constancia y observa tu progreso.</p>
      <nav class="actions" aria-label="Recursos de la API">
        ${documentation}
        <a class="button" href="#modulos">Explorar módulos <span aria-hidden="true">↓</span></a>
      </nav>
    </main>
    <section id="modulos" aria-labelledby="modules-title">
      <div class="section-title"><h2 id="modules-title">¿Qué hace Jardín Pomodoro?</h2><small>6 módulos principales</small></div>
      <div class="cards">
        <article class="card"><div class="symbol" aria-hidden="true">⏱️</div><h3>Pomodoro</h3><p>Sesiones de enfoque con pausas, reanudaciones y registro del tiempo.</p></article>
        <article class="card"><div class="symbol" aria-hidden="true">🎯</div><h3>Habilidades</h3><p>Organiza tus objetivos personales y consulta tu progreso por habilidad.</p></article>
        <article class="card"><div class="symbol" aria-hidden="true">🌻</div><h3>Jardín</h3><p>Cultiva plantas virtuales con el tiempo dedicado a cada objetivo.</p></article>
        <article class="card"><div class="symbol" aria-hidden="true">📊</div><h3>Estadísticas</h3><p>Visualiza minutos acumulados, sesiones y actividad diaria.</p></article>
        <article class="card"><div class="symbol" aria-hidden="true">🔐</div><h3>Autenticación</h3><p>Acceso mediante JWT y sesiones renovables y revocables.</p></article>
        <article class="card"><div class="symbol" aria-hidden="true">👥</div><h3>Usuarios</h3><p>Registro de cuentas, perfil y gestión administrativa con permisos.</p></article>
      </div>
    </section>
    <footer><span>Jardín Pomodoro · API REST con NestJS, TypeORM y PostgreSQL</span><span>Ruta base: <code>/api</code></span></footer>
  </div>
</body>
</html>`;
  }
}
