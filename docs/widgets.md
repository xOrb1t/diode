# Widget studio

Start with the [local editor](../README.md#widget-studio) or the [Orbit screen](../web/boards/orbit.json).
A board describes the initial layout, style and values. The host app decides what a switch or a
level actually controls. Trying **Quiet mode** and **Volume** in the editor only changes local values.

## Build a screen

1. Use **+** beside the screen selector. Choose a widget to add it. On a phone, open **Widgets** first.
2. Select a layer to edit its label, width and starting value. Drag its handle to reorder it,
   use **Alt + Up/Down** on the layer, or use the position buttons in settings.
3. Pick an accent and color scheme. **Use Theme lab** applies the last saved accent, gap and
   radius from Theme lab on this browser origin. Open **Spacing & corners** to adjust the values.
4. Tap a clock, switch or matrix, or drag the level. Their new values become part of the design.
   Timers and breathing exercises always start idle in a fresh export.
5. Choose **Preview** to try an isolated copy. **Escape** closes it. **Export** downloads one screen.
   **Import** opens a JSON file as a new screen. Import accepts files up to 32 KiB.

Edits are stored in this browser under `diode-boards-1`. Undo and redo cover the most recent 60 edits
during the current session. Download JSON for a portable copy. Deleting a screen in the editor
leaves files on disk intact. Nothing is sent to a device or to a sync service.

## Choose a target

| Choice | File | How it runs |
| --- | --- | --- |
| HTML | `screen.html` | A self-contained screen with embedded JavaScript, styles and graphics. Use a modern browser with JavaScript and data URL modules enabled. |
| JSON | `screen.json` | Reopen in the editor, load in the Android catalogue or supply to any of the three renderers. |
| Compose | `MyScreen.kt` | A composable with embedded JSON for apps using this branch's `:design` module. |
| Flutter | `diode_board.dart` | The Flutter renderer and a `diodeScreenSource` constant with the current layout. Only the Flutter SDK is required. |

The editor uses the same Geist font loading as the rest of the catalogue. The standalone HTML
works offline with locally available fonts. In Flutter you can register Geist in the host app.

### Web Components

Install the [web package](../README.md#on-the-web) or import the modules directly from `web/lib/`.
Set `class="diode"` on the root element. Include a `<diode-board id="board"></diode-board>` on the page.

```js
import "@petouha/diode/diode.css";
import "@petouha/diode/widgets";

const board = document.querySelector("#board");
const response = await fetch("./screen.json");
if (!response.ok) throw new Error("Screen unavailable");
board.layout = await response.json();
board.addEventListener("diode-action", ({ detail }) => {
  const { id, kind, action, value } = detail;
  console.log(id, kind, action, value);
});
```

For one control, set `document.querySelector("diode-widget").widget` to a widget object.
Set a CSS height and a width appropriate to its span. The package includes TypeScript declarations.
`readBoard` and `readWidget` check untrusted input before a render. A rejected assignment keeps the
previous layout. The board getter returns a copy with current discrete values and level.
The clock and countdown render locally. A countdown uses a deadline to recover after delayed ticks.

### Android with Jetpack Compose

Run `./gradlew :catalogue:installDebug` with a connected Android 12+ device, then open
**Widget Studio → Open JSON** in the catalogue. Select the file you exported. The top line reports
widget actions. The system document picker grants access only to the file you choose.

For an app, [include the design module](../README.md#on-android) from this branch. Put the exported
`MyScreen.kt` in your package and call `MyScreen()`. Alternatively, pass the JSON yourself.

```kotlin
import com.petouha.diode.DiodeBoard

// Inside a composable, with screenJson supplied by your app
DiodeBoard(source = screenJson) { event ->
    if (event.kind == "switch" && event.action == "change") {
        onToggle(event.id, event.value == 1)
    }
}
```

Use `validateDiodeBoard(source)` before accepting a file. Invalid input raises
`IllegalArgumentException`. `DiodeWidget(source = widgetJson)` accepts one widget inside
`DiodeTheme`. `BoardLabels` supplies the wording of built-in controls. Changing the board's
source creates fresh runtime state. A running timer is a UI control, with no background alarm.

### Flutter

Place the downloaded Dart file under `lib/` and import it in your app. Inside a `Scaffold`, for example,

```dart
SafeArea(
  child: DiodeBoard(
    source: diodeScreenSource,
    onAction: (id, action, value) => debugPrint('$id $action $value'),
  ),
)
```

To load several screens, include the [renderer](../web/boards/diode_board.dart) once and supply
the chosen JSON string. Give the board a different key to reset all interactive state. Use a
bounded height, e.g. put the board in `Expanded` inside a `Column`. Invalid input throws `FormatException`.

## Screen format, version 1

```json
{
  "version": 1,
  "name": "Studio",
  "mode": "dark",
  "accent": "#D71921",
  "radius": 24,
  "gap": 12,
  "widgets": [
    { "id": "focus", "kind": "timer", "label": "Focus", "span": 1, "value": 25 },
    { "id": "power", "kind": "switch", "label": "Reading light", "span": 1, "value": 0 }
  ]
}
```

Use `light` or `dark`, an opaque six-digit RGB hex color, a radius of 0–40 and a gap of 4–20.
Use integers for all numeric fields. A board contains 0–12 widgets. Names and labels are nonblank
single-line strings of up to 24 Unicode code points. Each widget ID must be unique within its
screen and match `[a-zA-Z0-9_-]{1,32}`. The two-column grid preserves order. A span of 2 starts
a full row, even if a half-width slot was available above it. A span of 1 uses half the row.

| Kind | Initial integer | Action and reported value |
| --- | --- | --- |
| `clock` | 0 for 12-hour, 1 for 24-hour | `format` with the new setting |
| `timer` | 1–60 minutes | `start`, `pause`, `reset` or `finish` with whole seconds left, rounded up |
| `breathe` | 4–12 seconds per inhale and exhale cycle | `start` or `pause` with the cycle length |
| `level` | 0–100 percent | `change` with the new percentage |
| `switch` | 0 for off, 1 for on | `change` with the new state |
| `matrix` | 0 flower, 1 heart, 2 bolt, 3 star | `change` with the new motif index |

The three renderers share the data and event values. Typography, dates, animation scheduling
and placement inside a tile follow each platform. Web and Compose include the widget kind in the
event. Flutter emits the ID, action and value. Use the ID to look up the original kind when needed.

## Verify

Run the [project checks](../CONTRIBUTING.md#run-the-tests) and build the Android catalogue with
`./gradlew :catalogue:assembleDebug`. From `tests/flutter` run `flutter pub get`, `flutter analyze`
and `flutter test`. Use `flutter test --dart-define=DIODE_FULL_TIMER=true` to include a real
minute of elapsed time and the suspended-timer check.

For a manual check, start the timer, rename it and move it up a layer. Check that the time continues
to decrease. Duplicate the screen and switch to the copy. Its timer starts idle. Export the copy
as JSON, load it in the Android catalogue and check that the order and initial values match.
