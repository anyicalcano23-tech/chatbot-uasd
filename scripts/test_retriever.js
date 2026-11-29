const { search } = require("../server/retriever");
["¿Qué es el Claustro Mayor?", "¿Cuáles son las funciones del Rector?", "¿Quiénes integran el Consejo Universitario?", "¿Qué establece el Estatuto sobre el patrimonio universitario?"]
  .forEach((q) => console.log(q, "→ Arts.", search(q, 4).map((d) => d.articulo).join(", ")));
