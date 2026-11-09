import { useEffect, useState } from "react";
import { criarCliente } from "./api";
import { mensagemDeErro } from "./modelos";

const cliente = criarCliente();

export function App() {
  const [api, setApi] = useState("verificando…");

  useEffect(() => {
    let ativo = true;
    cliente.saude().then((r) => {
      if (ativo) setApi(r.ok ? "ok" : mensagemDeErro(r.erro));
    });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <main className="p-8 text-center text-lg">
      <h1>Recursa</h1>
      <p>API: {api}</p>
    </main>
  );
}
