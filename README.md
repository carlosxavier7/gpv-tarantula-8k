# Skin Tarantula 8K para o GamePad Viewer

Skin do controle **Tarantula 8K (laranja)** para o [GamePad Viewer](https://beta.gamepadviewer.com/generate), para usar no OBS durante a live.
Botões ABXY, d-pad, bumpers, gatilhos (com força), analógicos (movimento, inclinação, L3/R3), Home, Select e Start reagem em tempo real.

![Prévia da skin](previews/tarantula-8k-apertado.jpg)

- **Página com prévia e gerador de link:** `https://carlosxavier7.github.io/gpv-tarantula-8k/`
- **Link do CSS da skin:** `https://carlosxavier7.github.io/gpv-tarantula-8k/tarantula-8k.css`

## Link pronto para o OBS

```
https://overlay.gamepadviewer.com/?p=1&css=https://carlosxavier7.github.io/gpv-tarantula-8k/tarantula-8k.css
```

No OBS: **Fontes → + → Navegador**, cole o link em **URL**, largura **800**, altura **600**. Depois aperte qualquer botão do controle (ele fica cinza até o primeiro clique).

| Parâmetro | O que faz |
|---|---|
| `p=1` … `p=4` | Qual controle mostrar. Se o seu não reagir, troque o número. Use o que aparece como "XInput / STANDARD GAMEPAD". |
| `sc=0.5` | Tamanho (0.5 = metade). A fonte do OBS fica 800×600 vezes a escala. |
| `smeter=1` | Gatilho enche de baixo pra cima, como um medidor. |
| `nocurve=1` | Analógico só desliza, sem inclinação 3D. |
| `dz=0.15` | Zona morta dos analógicos (padrão 0.25). |
| `op=0.8` | Transparência da skin. |

Também dá pelo site do GamePad Viewer: **URL Generator → Skin → Custom Skin**, cole o link do CSS e clique em **Copy link**.

A faixa RGB do painel muda de cor devagar. Para deixar parada, coloque no **CSS personalizado** da fonte do OBS:

```css
.quadrant { animation: none !important; }
```

## Como editar

Tudo é desenhado em SVG pelo `build.js` (Node.js, sem dependências):

```
node build.js
```

Gera `assets/*.svg` (cada peça separada, para conferir) e `tarantula-8k.css` (a skin, com as imagens embutidas).

---
Skin feita por fã para uso em live, sem ligação com o fabricante do controle nem com o GamePad Viewer.
