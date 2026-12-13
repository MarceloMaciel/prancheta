// O tsc não entende .svelte; a checagem dos componentes ficaria com o svelte-check (não instalado no spike).
declare module "*.svelte" {
  import type { Component } from "svelte";
  const componente: Component<any>;
  export default componente;
}
