# Efeitos para web · Códigos&Projetos

Animações para web feitas só com HTML, CSS e JavaScript, sem bibliotecas. Cada pasta tem um efeito pronto para usar, e cada efeito tem um Short no canal [@codigosprojetos](https://www.youtube.com/@codigosprojetos) que mostra como ele funciona por baixo do capô.

| # | Efeito | Ao vivo | Código |
|---|---|---|---|
| 1 | Gota em água rasa (Canvas 2D) | [aactary.github.io/efeitos/gota](https://aactary.github.io/efeitos/gota/) | [`gota/`](gota/) |

## Como usar a gota como fundo do seu site

1. Copie `gota/agua.js` para o seu projeto.
2. Coloque o canvas no `body` e carregue o script no fim da página:

   ```html
   <canvas id="agua" aria-hidden="true"></canvas>
   <script src="agua.js"></script>
   ```

3. Prenda o canvas atrás de tudo com este CSS:

   ```css
   #agua {
     position: fixed;
     inset: 0;
     width: 100%;
     height: 100%;
     z-index: -1;
     display: block;
     touch-action: none;
   }
   ```

   Deixe o `body` sem cor de fundo (`background: transparent`). Se o `body` tiver fundo próprio, ele cobre o canvas.

Para ver o efeito atrás de uma página de exemplo, abra [`gota/?pagina=1`](https://aactary.github.io/efeitos/gota/?pagina=1). Mexa o mouse ou o dedo na água: ele deixa rastro, e um clique solta uma gota.

## Como a gota funciona

- **A água é uma grade de números.** Cada ponto guarda a altura atual e a anterior. A cada passo, ele olha os 8 vizinhos e calcula a próxima altura (a equação de onda). É só isso que faz a onda andar, bater na borda e cruzar com outra.
- **A gota cava uma cratera, não um furo.** O impacto afunda um círculo suave com a borda levantada. Com um pixel só, a onda sairia quadrada.
- **A inclinação entorta a luz.** Onde a água inclina, o desenho lê a areia um pouco ao lado, e é isso que entorta as pedrinhas. Onde ela curva, a luz se concentra no fundo e forma a cáustica.

## Licença

[MIT](LICENSE): use, copie e modifique à vontade, inclusive em projetos comerciais.
