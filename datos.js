// Modelo de evaluación de 1º GIEIA (UPV), curso 2026-27.
// Fuente: sección «Evaluación» de cada guía docente oficial 2026
// https://www.upv.es/pls/soalu/sic_asi.ficha_asig?p_asi=<código>&p_caca=2026
// Fechas: INDICE.md de Archivos.Clase (calendario de la Guía Docente y de PoliformaT).
//
// Cada asignatura tiene grupos con un peso sobre la nota final (suman 1).
// Dentro de un grupo:
//   - sin "mejores": media ponderada por "w" de cada acto (w = 1 si no se indica)
//   - con "mejores": N  → media de las N mejores notas del grupo
// "max": escala en la que se introduce la nota (10 si no se indica).
// "sem": semestre del acto en asignaturas anuales (el asistente no pregunta por los del B antes de febrero).
// "rec": el acto tiene recuperación propia. "recGrupo": el grupo entero se recupera con una prueba.
// regla de recuperación:
//   "mejorOMedia"  → si la recuperación es mejor cuenta ella; si es peor, la media de ambas
//   "sustituye"    → la nota de la recuperación sustituye a la original, sea mejor o peor
//   "noEspecifica" → la guía no lo dice; el programa la trata como "sustituye"

window.ASIGNATURAS = [
  {
    id: "fis", nombre: "Física", codigo: 12134, ects: 9, sem: "T",
    profes: "Emilio Miguel (T) · María Antonia (P)",
    regla: "mejorOMedia",
    formula: "NOTA = 0,7·media(PE1..PE6) + 0,1·media(PO1..PO6) + 0,2·media de las 6 mejores de PL1..PL7",
    notaRec: "Si la recuperación es mejor, cuenta ella; si es peor, la media de las dos. Inscripción obligatoria: si te inscribes y no vas, es un 0. Las memorias de laboratorio (PL3 a PL7) no se recuperan.",
    grupos: [
      { id: "pe", nombre: "Pruebas escritas", peso: 0.70, actos: [
        { id: "PE1", nombre: "PE1 Cinemática", fecha: "2026-10-16", rec: true, fechaRec: "2027-01-11" },
        { id: "PE2", nombre: "PE2 Dinámica del punto y de los sistemas", fecha: "2026-11-06", rec: true, fechaRec: "2027-01-11" },
        { id: "PE3", nombre: "PE3 Dinámica del sólido rígido", fecha: "2026-11-27", rec: true, fechaRec: "2027-01-25" },
        { id: "PE4", nombre: "PE4 Estática y Elasticidad", fecha: "2026-12-18", rec: true, fechaRec: "2027-01-25" },
        { id: "PE5", nombre: "PE5 Oscilaciones", sem: "B", rec: true },
        { id: "PE6", nombre: "PE6 Ondas", sem: "B", rec: true },
      ]},
      { id: "po", nombre: "Exámenes on-line", peso: 0.10, actos: [
        { id: "PO1", nombre: "PO1 Cinemática", fecha: "2026-10-13", rec: true },
        { id: "PO2", nombre: "PO2 Dinámica del punto", fecha: "2026-11-04", rec: true },
        { id: "PO3", nombre: "PO3 Dinámica del sólido", fecha: "2026-11-25", rec: true },
        { id: "PO4", nombre: "PO4 Estática y Elasticidad", fecha: "2026-12-16", rec: true },
        { id: "PO5", nombre: "PO5 Oscilaciones", sem: "B", rec: true },
        { id: "PO6", nombre: "PO6 Ondas", sem: "B", rec: true },
      ]},
      { id: "pl", nombre: "Laboratorio", peso: 0.20, mejores: 6, actos: [
        { id: "PL1", nombre: "PL1 Incertidumbres (examen PoliformaT)", fecha: "2026-09-16", rec: true },
        { id: "PL2", nombre: "PL2 Propagación y ajustes (examen PoliformaT)", fecha: "2026-09-30", rec: true },
        { id: "PL3", nombre: "PL3 Lab3 Rozamiento (memoria)", fecha: "2026-10-21" },
        { id: "PL4", nombre: "PL4 Lab4 Caída de graves (memoria)", fecha: "2026-11-04" },
        { id: "PL5", nombre: "PL5 Lab5 Vuelco (memoria)", fecha: "2026-11-18" },
        { id: "PL6", nombre: "PL6 Práctica 6 Muelle (memoria)", fecha: "2026-12-02" },
        { id: "PL7", nombre: "PL7 Lab7 Óptica (memoria)", fecha: "2026-12-16" },
      ]},
    ],
  },
  {
    id: "mat", nombre: "Matemáticas I", codigo: 12131, ects: 9, sem: "T",
    profes: "Armando Nieto (T) · José Llop (P)",
    regla: "noEspecifica",
    formula: "NF = 0,28·PE1 + 0,28·PE2 + 0,24·PE3 + 0,05·PL1 + 0,05·PL2 + 0,05·EP1 + 0,05·EP2",
    notaRec: "Son recuperables PE1, PE2, PE3, EP1 y EP2 (90 % de la nota). Puedes ir a la recuperación para subir nota. La guía no dice qué pasa si sacas menos en la recuperación: el programa usa la nota de la recuperación.",
    grupos: [
      { id: "pe", nombre: "Pruebas escritas", peso: 0.80, actos: [
        { id: "PE1", nombre: "PE1 Unidades 1-2", w: 28, fecha: "2026-12-03", rec: true, fechaRec: "2027-01-19" },
        { id: "PE2", nombre: "PE2 Unidad 3 (cálculo integral y análisis vectorial)", w: 28, sem: "B", rec: true },
        { id: "PE3", nombre: "PE3 Unidad 4 (álgebra lineal)", w: 24, sem: "B", rec: true },
      ]},
      { id: "pla", nombre: "PL1 Pruebas en las sesiones (sem. A)", peso: 0.05,
        supuesto: "La guía no dice cómo se juntan las pruebas de cada sesión en PL1: aquí es la media de las sesiones.", actos: [
        { id: "PI1", nombre: "Práctica 1 (PoliformaT)", fecha: "2026-09-23" },
        { id: "PI2", nombre: "Práctica 2 (PoliformaT)", fecha: "2026-10-07" },
        { id: "PI3", nombre: "Práctica 3 (PoliformaT)", fecha: "2026-10-21" },
        { id: "PI4", nombre: "Práctica 4 (PoliformaT)", fecha: "2026-11-04" },
        { id: "PI5", nombre: "Práctica 5 (PoliformaT)", fecha: "2026-11-18" },
      ]},
      { id: "ep1", nombre: "EP1 Examen global de prácticas (sem. A)", peso: 0.05, actos: [
        { id: "EP1", nombre: "EP1 Examen global de prácticas (sem. A)", fecha: "2026-12-02", rec: true },
      ]},
      { id: "plb", nombre: "PL2 Pruebas en las sesiones (sem. B)", peso: 0.05, actos: [
        { id: "PL2", nombre: "PL2 Pruebas en las sesiones (sem. B)", sem: "B" },
      ]},
      { id: "ep2", nombre: "EP2 Examen global de prácticas (sem. B)", peso: 0.05, actos: [
        { id: "EP2", nombre: "EP2 Examen global de prácticas (sem. B)", fecha: "2027-04-29", sem: "B", rec: true },
      ]},
    ],
  },
  {
    id: "exg", nombre: "Expresión Gráfica", codigo: 12137, ects: 6, sem: "A",
    profes: "Paula Arciniega (T) · Vicente Bayarri (P)",
    regla: "sustituye",
    formula: "NOTA = 0,30·EX1 + 0,30·EX2 + 0,05·T1 + 0,05·T2 + 0,10·T3 + 0,15·Examen PL + 0,05·Portafolio PL",
    notaRec: "Hay dos recuperaciones independientes (teoría y prácticas). Si la nota final es menor que 5, los profesores dicen qué elementos recuperas; con 5 o más puedes recuperar voluntariamente. La nota de recuperación sustituye a la del elemento.",
    grupos: [
      { id: "teo", nombre: "Exámenes de teoría", peso: 0.60, actos: [
        { id: "EX1", nombre: "EX1 Examen de teoría 1", fecha: "2026-11-30", rec: true, fechaRec: "2027-01-20" },
        { id: "EX2", nombre: "EX2 Examen de teoría 2", fecha: "2027-01-13", rec: true, fechaRec: "2027-01-27" },
      ]},
      { id: "tar", nombre: "Trabajos (tareas de aula)", peso: 0.20, actos: [
        { id: "T1", nombre: "T1 PA2-T1 Vistas no convencionales", w: 5, fecha: "2026-10-26", rec: true },
        { id: "T2", nombre: "T2 PA2-T2 Cortes", w: 5, fecha: "2026-11-16", rec: true },
        { id: "T3", nombre: "T3 PA2-T3 Acotación", w: 10, fecha: "2026-12-21", rec: true },
      ]},
      { id: "pl", nombre: "Prácticas de AutoCAD", peso: 0.20, actos: [
        { id: "EXPL", nombre: "Examen de prácticas (PL-EX1)", w: 15, rec: true },
        { id: "PORT", nombre: "Portafolio de prácticas", w: 5, rec: true },
      ]},
    ],
  },
  {
    id: "inf", nombre: "Informática", codigo: 12139, ects: 6, sem: "A",
    profes: "Pedro A. Ruiz (T) · Santiago Jiménez y Christian Pérez (P)",
    regla: "sustituye",
    formula: "Nota final = T1 (2,5 ptos) + T2 (2,5) + P1 (2) + P2 (3)",
    notaRec: "Todo se recupera excepto el primer parcial de teoría (T1). La nota de la recuperación sustituye a la original aunque sea peor, y presentarte ya cuenta.",
    grupos: [
      { id: "teo", nombre: "Teoría", peso: 0.50, actos: [
        { id: "T1", nombre: "T1 Primer parcial de teoría", w: 2.5, max: 2.5, fecha: "2026-10-20" },
        { id: "T2", nombre: "T2 Segundo parcial de teoría", w: 2.5, max: 2.5, fecha: "2026-12-22", rec: true, fechaRec: "2027-01-15" },
      ]},
      { id: "pra", nombre: "Prácticas", peso: 0.50, actos: [
        { id: "P1", nombre: "P1 Primer parcial de prácticas", w: 2, max: 2, fecha: "2026-11-17", rec: true, fechaRec: "2027-01-20" },
        { id: "P2", nombre: "P2 Segundo parcial de prácticas", w: 3, max: 3, fecha: "2026-12-15", rec: true, fechaRec: "2027-01-20" },
      ]},
    ],
  },
  {
    id: "ing", nombre: "Inglés Técnico", codigo: 12200, ects: 6, sem: "A", optativa: true,
    profes: "",
    regla: "noEspecifica",
    formula: "NOTA = 0,3·media(EO1, EO2) + 0,15·media(12 prácticas) + 0,15·Proyecto + 0,4·media(PE1, PE2)",
    notaRec: "Cada uno de los cuatro apartados (orales, prácticas, proyecto y escritos) se recupera por separado. La guía no dice qué pasa si sacas menos: el programa usa la nota de la recuperación.",
    grupos: [
      { id: "eo", nombre: "Orales (presentación y entrevista)", peso: 0.30, recGrupo: true, actos: [
        { id: "EO1", nombre: "EO1 Oral 1" },
        { id: "EO2", nombre: "EO2 Oral 2" },
      ]},
      { id: "pi", nombre: "Prácticas (12 tareas)", peso: 0.15, recGrupo: true, actos:
        Array.from({ length: 12 }, (_, i) => ({ id: "PI" + (i + 1), nombre: "Práctica " + (i + 1) })) },
      { id: "pro", nombre: "Proyecto", peso: 0.15, recGrupo: true, actos: [
        { id: "PRO", nombre: "Proyecto de ingeniería" },
      ]},
      { id: "pe", nombre: "Exámenes escritos", peso: 0.40, recGrupo: true, actos: [
        { id: "PE1", nombre: "PE1 Examen escrito 1" },
        { id: "PE2", nombre: "PE2 Examen escrito 2" },
      ]},
    ],
  },
  {
    id: "ele", nombre: "Electricidad", codigo: 12135, ects: 6, sem: "B",
    profes: "",
    regla: "mejorOMedia",
    formula: "NOTA = 0,70·media(PE1..PE3) + 0,10·media(PO1..PO6) + 0,20·media de las 5 mejores de PL1..PL6",
    notaRec: "Se recuperan las pruebas escritas y las on-line. Si la recuperación es mejor cuenta ella; si es peor, la media de las dos. Para las escritas hay que inscribirse y es obligatorio presentarse. El laboratorio no se recupera.",
    grupos: [
      { id: "pe", nombre: "Pruebas escritas", peso: 0.70, actos: [
        { id: "PE1", nombre: "PE1 (bloques 1-2)", rec: true },
        { id: "PE2", nombre: "PE2 (bloques 3-4)", rec: true },
        { id: "PE3", nombre: "PE3 (bloques 5-6)", rec: true },
      ]},
      { id: "po", nombre: "Pruebas objetivas on-line", peso: 0.10, actos:
        Array.from({ length: 6 }, (_, i) => ({ id: "PO" + (i + 1), nombre: "PO" + (i + 1), rec: true })) },
      { id: "pl", nombre: "Laboratorio", peso: 0.20, mejores: 5, actos:
        Array.from({ length: 6 }, (_, i) => ({ id: "PL" + (i + 1), nombre: "PL" + (i + 1) + " Memoria" })) },
    ],
  },
  {
    id: "qui", nombre: "Química", codigo: 12136, ects: 6, sem: "B",
    profes: "",
    regla: "sustituye",
    formula: "NOTA = 0,32·RA1 + 0,05·TT1 + 0,32·RA2 + 0,05·TT2 + 0,04·TA + 0,16·TP + 0,06·RAF",
    notaRec: "Las pruebas no superadas se recuperan el día de la evaluación final; los dos test de prácticas se recuperan con un único test de las 4 prácticas. Si vas a subir nota, la nueva sustituye a la anterior aunque sea peor. Hay que avisar con 4 días hábiles.",
    grupos: [
      { id: "esc", nombre: "Pruebas escritas", peso: 0.80, actos: [
        { id: "RA1", nombre: "RA1 Respuesta abierta, 1er parcial", w: 32, rec: true },
        { id: "TT1", nombre: "TT1 Test de teoría, 1er parcial", w: 5, rec: true },
        { id: "RA2", nombre: "RA2 Respuesta abierta, 2º parcial", w: 32, rec: true },
        { id: "TT2", nombre: "TT2 Test de teoría, 2º parcial", w: 5, rec: true },
        { id: "RAF", nombre: "RAF Formulación", w: 6, rec: true },
      ]},
      { id: "tp", nombre: "Test de prácticas", peso: 0.16, recGrupo: true, actos: [
        { id: "TP1", nombre: "TP1 Test de prácticas 1" },
        { id: "TP2", nombre: "TP2 Test de prácticas 2" },
      ]},
      { id: "ta", nombre: "Trabajos de prácticas", peso: 0.04, actos: [
        { id: "TA1", nombre: "Trabajo práctica 1" },
        { id: "TA2", nombre: "Trabajo práctica 2" },
        { id: "TA3", nombre: "Trabajo práctica 3" },
        { id: "TA4", nombre: "Trabajo práctica 4" },
      ]},
    ],
  },
  {
    id: "emp", nombre: "Empresa I", codigo: 12138, ects: 6, sem: "B",
    profes: "",
    regla: "sustituye",
    formula: "NOTA = 0,18·PE1 + 0,20·PE2 + 0,40·PE3 + 0,10·OB + 0,12·PL",
    notaRec: "Si no llegas a 5, haces una prueba escrita final (test 39 % + respuesta abierta 39 %) que sustituye a las tres pruebas escritas. Si vas a subir nota, la nueva sustituye a la anterior aunque sea peor. Hay que avisar con 4 días hábiles.",
    grupos: [
      { id: "pe", nombre: "Pruebas escritas", peso: 0.78, recGrupo: true, actos: [
        { id: "PE1", nombre: "PE1 Test", w: 18 },
        { id: "PE2", nombre: "PE2 Test", w: 20 },
        { id: "PE3", nombre: "PE3 Test y casos", w: 40 },
      ]},
      { id: "ob", nombre: "Observación (actividades)", peso: 0.10, actos: [
        { id: "OB", nombre: "Actividades en aula o fuera" },
      ]},
      { id: "pl", nombre: "Prácticas de laboratorio", peso: 0.12, actos: [
        { id: "PL", nombre: "Prácticas de laboratorio" },
      ]},
    ],
  },
  {
    id: "lab", nombre: "Laboratorio de circuitos", corto: "Lab. de circuitos", codigo: 13967, ects: 6, sem: "B", optativa: true,
    profes: "",
    regla: "sustituye",
    formula: "Nota = 0,10·PM + 0,20·PF + 0,15·T1 + 0,20·T2 + 0,15·EP1 + 0,20·EP2",
    aviso: "La guía docente no cuadra: la tabla dice 10 % para las preguntas del minuto, pero su fórmula pone 0,20·PM y entonces todo suma 110 %. Aquí se usa el 10 % de la tabla. Confírmalo con el profesor.",
    notaRec: "Examen final con dos partes independientes: un test que sustituye a T1 y T2, y una prueba práctica que sustituye a EP1 y EP2. Si vas a subir nota, la nueva sustituye a la anterior aunque sea peor.",
    grupos: [
      { id: "pm", nombre: "Preguntas del minuto", peso: 0.10, actos: [
        { id: "PM", nombre: "Preguntas del minuto (media)" },
      ]},
      { id: "pf", nombre: "Portafolio", peso: 0.20, actos: [
        { id: "PF", nombre: "Portafolio digital" },
      ]},
      { id: "t", nombre: "Exámenes tipo test", peso: 0.35, recGrupo: true, actos: [
        { id: "T1", nombre: "T1 Test 1", w: 15 },
        { id: "T2", nombre: "T2 Test 2", w: 20 },
      ]},
      { id: "ep", nombre: "Exámenes prácticos", peso: 0.35, recGrupo: true, actos: [
        { id: "EP1", nombre: "EP1 Examen práctico 1", w: 15 },
        { id: "EP2", nombre: "EP2 Examen práctico 2", w: 20 },
      ]},
    ],
  },
];

window.ERASMUS_INFO = {
  fuente: "Bases generales Erasmus+ estudios 2027-28, UPV (Servicio de Internacionalización)",
  url: "https://www.upv.es/entidades/sint/convocatoria-erasmus-27-28_general/",
  puntos: [
    "No hay nota mínima oficial: se ordena por concurrencia competitiva.",
    "Criterios mínimos: nota media del expediente académico y conocimiento de idiomas. El baremo exacto de la ETSIADI está en el Anexo I de la llamada, en AIRE.",
    "En grado hay que estar matriculado al menos en 2º durante la estancia.",
    "Si te vas en 3º (2028-29), la solicitud sería del 1 al 20 de noviembre de 2027. Con las bases actuales contaría tu media hasta el curso 2026-27: la de 1º.",
    "El certificado de idioma solo vale si se entrega en plazo (hasta el 20 de noviembre), salvo que la escuela diga otra cosa.",
  ],
};
