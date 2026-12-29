<p align="center"><img src="web/icon.svg" width="120" alt="Diode logo: the electronic symbol of a diode, drawn in dots"></p>

# Diode

A dot-matrix design system for Android (Compose) and the web, inspired by Nothing OS. For any app that
shows something you can count: a charge, a duration, a track, a budget.

**[Widget studio](docs/widgets.md)** lets you assemble a screen once and use it in Web Components,
Jetpack Compose or Flutter. [Theme lab](#theme-lab) supplies colors, spacing and corners.
The [original catalogue](https://petouha.github.io/diode/) and [Studio](https://petouha.github.io/diode/studio/) are hosted upstream.

**Diode is an independent project. It is not made, endorsed or approved by Nothing Technology.**

## Widget studio

```bash
python3 -m http.server 8000 --bind 127.0.0.1 -d web
```

Open [Widget studio](http://127.0.0.1:8000/boards/). Select **+** for a blank screen, or open
**Screen options → Open Orbit example** to try all six widgets. Drag the layers to rearrange them.
Each screen has a live preview and exports to HTML, JSON, Kotlin and Dart.

![Widget studio with an orbital clock, countdown, breathing guide and waveform slider](docs/images/widget-studio.png)

[Use the library in an app](docs/widgets.md) · [Download the Orbit layout](web/boards/orbit.json)
· [Read the design guidelines](docs/design-system.md)

## Repository

| Folder       | What it holds                                                                   |
| ------------ | ------------------------------------------------------------------------------- |
| `tokens/`    | The values every platform shares, and the script that translates them.          |
| `design/`    | Diode for Android, in Compose.                                                  |
| `money/`     | Optional, for Android: how amounts are written, and a keypad to type them.      |
| `catalogue/` | A small Android app that shows every component.                                 |
| `web/lib/`   | Diode for the web: Web Components and styles, with optional widgets and money modules. |
| `web/`       | The showcase, Diode Studio and the interactive examples in `screens/`. |
| `web/boards/` | Widget studio, the Orbit example and the standalone Flutter renderer. |
| `web/theme/` | Theme lab, a local editor for cross-platform design tokens. |
| `drawings/`  | Dot drawings, to open in the studio.                                            |

When to use a dot, a color or a surface, and why: [docs/design-system.md](docs/design-system.md).

## Theme lab

Run this from the repository root with Python 3.

```bash
python3 -m http.server 8000 --bind 127.0.0.1 -d web
```

Open [Theme lab](http://127.0.0.1:8000/theme/) in a modern browser. Start the Dotform timer,
change the accent and move a slider. The timer keeps running. Use the tabs to try the same
settings on Focus, Music and Battery. Narrow screens have a switch for the light and dark previews.

![Dotform in light and dark with Theme lab’s live color, layout and contrast controls](docs/images/theme-lab.png)

To make your own icon, open **Drawing** in Dotform, place dots in Studio and select
**Use in Theme lab**. The design settings and drawing stay in this browser. You can restore the
sample flower without losing the Studio draft. For an SVG or PNG of the drawing, use Studio.

Choose **Export theme** to copy or download [the tokens for your app](docs/design-system.md#theme-lab).
Each platform keeps its own components and interaction code.

## On the web

```bash
npm install github:xOrb1t/diode#feature/widget-studio
```

```js
import "@petouha/diode/fonts.css"; // Geist, from Google Fonts
import "@petouha/diode/diode.css";
import "@petouha/diode"; // the <diode-…> elements
```

```html
<diode-grid total="100" unlit="59" signal="4" label="37% left"></diode-grid>
<diode-dial value="22" total="31" text="Dec"></diode-dial>
```

Put `class="diode"` on `<html>`. The theme follows the system; `data-theme="dark"` or `"light"`
sets it.

- **Svelte, Astro**: nothing to configure.
- **Vue**: tell Vite that these tags are not Vue components.

```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("diode-") } } })
```

The site loads modules, so it needs a small server:

```bash
python3 -m http.server -d web
```

## On Android

Clone this repository next to your app, as `diode`, then in `settings.gradle.kts`:

```kotlin
dependencyResolutionManagement {
    versionCatalogs {
        create("libs") { from(files("../diode/gradle/libs.versions.toml")) }
    }
}
include(":design")
project(":design").projectDir = file("../diode/design")
```

and in the app's `build.gradle.kts`, `implementation(project(":design"))`.

```kotlin
DotGrid(
    parts = listOf(DotPart(DotTone.Unlit, 59), DotPart(DotTone.Signal, 4)),
    total = 100,
    description = "37% left",
)
Dial(22, 31, "Dec", "December 22")
```

GitHub Actions runs the tests, builds the catalogue and takes a screenshot of each page in an
emulator. The APK and the screenshots are in the artifacts of the build. Each build is signed with
a throwaway debug key, so uninstall the previous catalogue before installing a new one.

## Money, if your app has any

Nothing in Diode depends on it. On Android, include `:money` the same way as `:design`, from
`../diode/money`. On the web:

```js
import "@petouha/diode/money.css"; // the keypad, after diode.css
import { format } from "@petouha/diode/money"; // 103230 → "$1,032.30"
```

Amounts are whole cents. They are written `$1,032.30` unless you say otherwise, once, at startup.
For French euros, `1 032,30 €`:

```kotlin
// Application.onCreate
Money.style = MoneyStyle(prefix = "", suffix = "\u00A0€", group = "\u00A0", decimal = ',')
```

```js
import { setMoneyStyle } from "@petouha/diode/money";
setMoneyStyle({ prefix: "", suffix: "\u00a0€", group: "\u00a0", decimal: "," });
```

## Language

The few words the components say themselves are in English and can be replaced. On Android, define
the same names as in the [`strings.xml`](design/src/main/res/values/strings.xml) of each module in your app: yours win.
On the web, they are attributes: `label` on `<diode-grid>` and `<diode-dial>`, `erase` and `decimal` on `<diode-keypad>`.

## Diode Studio

To draw in dots: a logo, a banner, a glyph. A drawing is a text file, one letter per dot: `w` white,
`g` gray, `r` red, `d` unlit, `.` empty. They live in `drawings/`.

| Format     | Dots          | Image                                                       |
| ---------- | ------------- | ----------------------------------------------------------- |
| `icon`     | 9 × 9         | 512 × 512, and the Android icon with its monochrome version |
| `profile`  | 11 × 11       | 1024 × 1024                                                 |
| `repo`     | 48 × 24       | 1280 × 640                                                  |
| `x`        | 48 × 16       | 1500 × 500                                                  |
| `linkedin` | 64 × 16       | 1584 × 396                                                  |
| `glyph`    | 7 × 7         | 512 × 512, and the line to paste into `tokens/dots.json`    |
| `free`     | up to 96 × 96 | 40 per dot                                                  |

The editor is `web/studio/`; it opens with the site. On the command line:

```bash
node scripts/draw.mjs view drawings/diode.txt
```

`view` takes several drawings and compares them large, small and in monochrome. There are also
`check`, `export` and `word`.

## Credits and licenses

Diode is under the [MIT license](LICENSE). It builds on:

| Source | What comes from it | License |
| ------ | ------------------ | ------- |
| [nothing-os5-concepts](https://github.com/newpink-cell/nothing-os5-concepts), Yehia Seyam | the dot character table, some icon outlines, the meter, the keypad and the glass frame | [MIT](docs/licenses/nothing-os5-concepts-MIT.txt) |
| [Geist](https://github.com/vercel/geist-font), Vercel | the typeface | [OFL 1.1](docs/licenses/Geist-OFL.txt) |
| [Haze](https://github.com/chrisbanes/haze), Chris Banes | the blur, as a dependency | Apache 2.0 |

Built with the help of Claude, Anthropic's AI assistant.

To take part, see [CONTRIBUTING.md](CONTRIBUTING.md).
