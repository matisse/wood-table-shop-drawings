# Table Shop Drawings

A browser tool that turns a few dimensions into a complete set of shop drawings for a wood dining table. Change a size and every view, joint, cut list entry and build step updates with it.

![The app, with the size form on the left and the overview sheet on the right](docs/app.png)

## Features

- **Dimensioned drawing set:** 11 × 17 in sheets with orthographic, section, isometric and exploded views.
- **Automatic joinery:** apron mortise and tenon sizes follow from the parts around them, and can be overridden.
- **Glued-up parts:** the top is divided into equal boards no wider than your limit, and the legs are laminated from thinner stock.
- **Edge-doweled top:** holes are laid out in pairs for the Grizzly PRO T32540 dual-spindle doweling joiner, with setup notes.
- **Breadboard ends:** on by default, with one glued tenon and the rest slotted so the top can move. Plain ends are also available.
- **Wood movement:** seasonal width change is estimated by species and used to size the tabletop button and breadboard clearances.
- **Checks as you type:** the tool flags parts that collide, joints that do not fit and sizes the joiner cannot drill.

## Getting started

There is nothing to install or build. Clone or download the repository, then open `site/index.html` in a current browser.

To serve it locally instead:

```sh
python3 -m http.server 8000 --directory site
```

Then open <http://localhost:8000>. The app is entirely static, so any static host can serve the `site` folder, including GitHub Pages through a workflow that publishes that folder.

## Using the app

1. Enter sizes in inches. Decimals and fractions both work, such as `1.25` or `1-1/4`. The up and down arrow keys change a size by 1/8 in.
2. Open **Joinery** or **Top dowels** to override automatic sizes. Clear a field to return it to automatic.
3. Fix any errors shown above the drawing. Downloads are disabled until the design is valid.
4. Download the files you need.

| Download | Contents |
|---|---|
| PDF set | Every sheet at 11 × 17 in. Print at 100% to keep the stated scales. |
| DXF | Orthographic views at full size in inches, on separate layers (R12 format) |
| Cut list CSV | Finished and rough sizes, quantities, stock thickness and board feet |
| Setup file | Your inputs as JSON. **Open setup** restores them. |

Nothing is uploaded or stored by the app. Use **Save setup** to keep a design.

### Sheets

| Sheet | Contents |
|---|---|
| 1 | Overview and notes |
| 2 | General assembly |
| 3 | Table top, dowel layout and joiner setup |
| 4 | Legs |
| 5 | Aprons |
| 6 | Joinery details |
| 7 | Cut list and build sequence |
| 8 | Breadboard ends (only when that option is on) |

![Sheet 8, showing the breadboard tenons, mortises and pins](docs/breadboard-sheet.png)

### Starting sizes

| Part | Size |
|---|---|
| Top | 42 × 72 × 1-1/4 in, including the breadboard ends |
| Top boards | Six at 7 in wide, from a limit of 7-3/4 in |
| Breadboard ends | 3 in wide |
| Legs | 3 × 3 in, laminated from 1-1/2 in stock |
| Aprons | 3 × 1-1/4 in |
| Overall height | 30 in |
| Top overhang | 6 in at the ends, 3 in at the sides |
| Dowels | 8 × 38 mm, in pairs 24 in apart |
| Chamfer | 1/8 in × 45° on exposed edges and corners |
| Species | Monterey pine (*Pinus radiata*) |

## How wood movement is estimated

```text
width change = top width × coefficient × moisture change (percentage points)
```

At the starting sizes this is 42 × 0.0027 × 4 = 0.45 in, which the drawings round up to 1/2 in. The tool uses tangential coefficients, which suit flat-sawn boards. Quarter-sawn boards generally move less.

| Species | Coefficient per 1% moisture change |
|---|---|
| Monterey pine | 0.0027 |
| White oak | 0.00365 |
| Red oak | 0.00369 |
| Black walnut | 0.00274 |
| Hard maple | 0.00353 |
| Black cherry | 0.00248 |
| White ash | 0.00274 |
| American beech | 0.00431 |
| Hickory | 0.00411 |

## Sources of information

| Source | Publisher | Used for |
|---|---|---|
| [Radiata pine](https://www.business.qld.gov.au/industries/farms-fishing-forestry/forests-wood/properties-timbers/radiata-pine) | Business Queensland, Queensland Government | Monterey pine movement: 0.27% tangential unit shrinkage. The page gives this value for timber reconditioned after seasoning. |
| [Wood Handbook: Wood as an Engineering Material](https://research.fs.usda.gov/download/treesearch/37440.pdf), FPL-GTR-190, Table 13-5 (2010) | USDA Forest Service, Forest Products Laboratory | Tangential movement coefficients for all other species |
| [T32540 owner's manual](https://cdn0.grizzly.com/manuals/t32540_m.pdf) | Grizzly Industrial | Hole spacing (1-1/4 in), maximum drilling depth (1-1/2 in), fence height range (3/8 to 1-11/16 in) and bit part numbers |
| [T32540 product page](https://www.grizzly.com/products/grizzly-pro-doweling-joiner/t32540) | Grizzly Industrial | Cross-check of the joiner limits, and the supplied 8 mm bits |

Joint proportions, clearances and the remaining checks are design rules chosen for this tool. They do not come from these sources.

## Limitations

- The tool checks fit and geometry, **not structural strength**. Shallow aprons, in particular, resist racking less than deep ones.
- Movement figures are estimates. Actual movement depends on the boards, how they were dried and where the table is kept.
- Check critical dimensions and cut test joints before working on final stock.
- Follow the tool manufacturer's instructions. This project is not affiliated with Grizzly Industrial.

## Project structure

```text
site/
  index.html     Page layout
  style.css      Styles
  app.js         Form, sheet tabs, downloads and saved setups
  model.js       Starting sizes, geometry, checks, species data and cut list
  sheets.js      Content of each drawing sheet
  draw.js        SVG, PDF and DXF output
  vendor/        Bundled jsPDF and fonts
docs/            README images
licenses/        Licenses for the bundled components
LICENSE          MIT License for this project
site.FLOWS.md    Main user flows for manual testing
```

To change the starting sizes, edit `DEFAULTS` in `site/model.js`. To add a species, add its tangential coefficient to `SPECIES` in the same file. The source note on sheet 1 is in `site/sheets.js`, so update it if the new figure is not from Table 13-5.

## Third-party components

| Component | License |
|---|---|
| [jsPDF](https://github.com/parallax/jsPDF) 2.5.2 | [MIT](licenses/jsPDF-MIT.txt) |
| Shop Drawing Sans Condensed, a renamed font with a reduced character set, based on [IBM Plex Sans Condensed](https://github.com/IBM/plex) | [SIL Open Font License 1.1](licenses/IBM-Plex-OFL.txt) |

## How this app was made

The code, drawings and this README were generated with [Perplexity Computer](https://www.perplexity.ai/computer) from a series of written requests.

| Detail | Value |
|---|---|
| Tool | Perplexity Computer Version 26.51.1 (196)|
| Main model | Claude Opus 5.6, as reported by the Computer session |
| Date | December 28-29 2026 |


## License

This project is released under the [MIT License](LICENSE). The bundled components listed above keep their own licenses.
